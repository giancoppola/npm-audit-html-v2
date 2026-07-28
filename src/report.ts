import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

import { CliError } from './errors.js'
import { renderTemplate } from './render/template.js'

export type Theme = 'light' | 'dark' | 'auto'

interface AuditReport {
  metadata?: { vulnerabilities?: Record<string, number> }
  updated?: unknown
}

export interface GenerateReportOptions {
  data: unknown
  templatePath: string
  theme: Theme
  generatedAt?: Date
}

export interface GenerateReportResult {
  html: string
  totalVulnerabilities: number
}

const assertAuditReport = (data: unknown): AuditReport => {
  if (typeof data !== 'object' || data === null) {
    throw new CliError(
      "The provided data doesn't look like an npm audit report.",
      'Did you run `npm audit --json`?'
    )
  }

  const report = data as AuditReport

  if (!report.metadata) {
    if (report.updated !== undefined) {
      throw new CliError(
        'This looks like `npm audit fix` output, which cannot be turned into a report.',
        'Run `npm audit --json` instead — see https://github.com/eventOneHQ/npm-audit-html/issues/3'
      )
    }

    throw new CliError(
      "The provided data doesn't look like an npm audit report.",
      'Did you run `npm audit --json`?'
    )
  }

  return report
}

export const generateReport = async ({
  data,
  templatePath,
  theme,
  generatedAt = new Date()
}: GenerateReportOptions): Promise<GenerateReportResult> => {
  const report = assertAuditReport(data)

  const counts = report.metadata?.vulnerabilities ?? {}
  const totalVulnerabilities = Object.values(counts).reduce(
    (sum, count) => sum + count,
    0
  )

  const html = await renderTemplate(templatePath, {
    ...report,
    metadata: {
      ...report.metadata,
      vulnerabilities: { ...counts, total: totalVulnerabilities }
    },
    theme,
    date: generatedAt.getTime()
  })

  return { html, totalVulnerabilities }
}

/**
 * `fs-extra`'s `ensureFile` created missing parent directories, so
 * `-o reports/audit.html` has always worked. `fs.writeFile` does not, hence
 * the explicit mkdir.
 */
export const writeReport = async (
  html: string,
  output: string
): Promise<void> => {
  const target = resolve(output)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, html, 'utf8')
}
