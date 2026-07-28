import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

import { normalize } from './audit/normalize.js'
import {
  isAuditFixOutput,
  isAuditReportV1,
  isAuditReportV2,
  type AuditReportV2
} from './audit/types.js'
import { CliError } from './errors.js'
import { renderTemplate } from './render/template.js'
import type { ReportViewModel } from './view-model.js'

export type Theme = 'light' | 'dark' | 'auto'

export interface GenerateReportOptions {
  data: unknown
  templatePath: string
  theme: Theme
  /** Injectable so rendered output is reproducible in tests. */
  generatedAt?: Date
}

export interface GenerateReportResult {
  html: string
  viewModel: ReportViewModel
}

/**
 * Rejects anything that is not an audit v2 report, saying which of the three
 * ways it went wrong. Collapsing these into one message is what made the
 * original "Failed to parse NPM Audit JSON!" so unhelpful.
 */
const assertAuditReportV2 = (data: unknown): AuditReportV2 => {
  if (isAuditReportV2(data)) return data

  if (isAuditFixOutput(data)) {
    throw new CliError(
      'This looks like `npm audit fix` output, which reports what changed rather than what is vulnerable.',
      'Run `npm audit --json` instead.'
    )
  }

  if (isAuditReportV1(data)) {
    throw new CliError(
      'This is an npm 6 audit report (audit format v1), which is no longer supported.',
      'npm 7 and later emit the v2 format this tool reads. Upgrade npm, or use npm-audit-html v1.x.'
    )
  }

  throw new CliError(
    "The provided data doesn't look like an npm audit report.",
    'Did you run `npm audit --json`?'
  )
}

export const generateReport = async ({
  data,
  templatePath,
  theme,
  generatedAt = new Date()
}: GenerateReportOptions): Promise<GenerateReportResult> => {
  const report = assertAuditReportV2(data)
  const viewModel = normalize(report, { theme, generatedAt })
  const html = await renderTemplate(templatePath, viewModel)

  return { html, viewModel }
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
