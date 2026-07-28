import { formatDate, severityClass } from '../render/helpers.js'
import type {
  AdvisoryView,
  FixView,
  PackageView,
  ReportViewModel,
  SeverityCount
} from '../view-model.js'
import {
  SEVERITIES,
  severityRank,
  type AuditAdvisory,
  type AuditReportV2,
  type AuditVulnerability,
  type FixAvailable,
  type Severity
} from './types.js'

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  high: 'High',
  moderate: 'Moderate',
  low: 'Low',
  info: 'Info'
}

const toAdvisoryView = (advisory: AuditAdvisory): AdvisoryView => ({
  source: advisory.source,
  title: advisory.title,
  url: advisory.url,
  severity: advisory.severity,
  severityClass: severityClass(advisory.severity),
  cwe: advisory.cwe,
  cvssScore: advisory.cvss.score > 0 ? advisory.cvss.score : null,
  cvssVector: advisory.cvss.vectorString,
  range: advisory.range
})

const toFixView = (fixAvailable: FixAvailable): FixView => {
  if (fixAvailable === false) {
    return { kind: 'none', isSemVerMajor: false, available: false }
  }

  if (fixAvailable === true) {
    return { kind: 'patch', isSemVerMajor: false, available: true }
  }

  return {
    kind: fixAvailable.isSemVerMajor ? 'major' : 'patch',
    name: fixAvailable.name,
    version: fixAvailable.version,
    isSemVerMajor: fixAvailable.isSemVerMajor,
    available: true
  }
}

const toPackageView = (vulnerability: AuditVulnerability): PackageView => {
  const advisories: AdvisoryView[] = []
  const viaPackages: string[] = []

  for (const via of vulnerability.via) {
    if (typeof via === 'string') {
      viaPackages.push(via)
    } else {
      advisories.push(toAdvisoryView(via))
    }
  }

  advisories.sort((a, b) => severityRank(a.severity) - severityRank(b.severity))

  return {
    name: vulnerability.name,
    severity: vulnerability.severity,
    severityClass: severityClass(vulnerability.severity),
    severityRank: severityRank(vulnerability.severity),
    isDirect: vulnerability.isDirect,
    range: vulnerability.range,
    advisories,
    viaPackages,
    effects: [...vulnerability.effects].sort((a, b) => a.localeCompare(b)),
    nodes: vulnerability.nodes,
    fix: toFixView(vulnerability.fixAvailable)
  }
}

export interface NormalizeOptions {
  theme: 'light' | 'dark' | 'auto'
  generatedAt: Date
}

export const normalize = (
  report: AuditReportV2,
  { theme, generatedAt }: NormalizeOptions
): ReportViewModel => {
  const packages = Object.values(report.vulnerabilities)
    .map(toPackageView)
    .sort(
      (a, b) => a.severityRank - b.severityRank || a.name.localeCompare(b.name)
    )

  const bySeverity: SeverityCount[] = SEVERITIES.map(severity => ({
    severity,
    label: SEVERITY_LABEL[severity],
    count: report.metadata.vulnerabilities[severity]
  }))

  return {
    generatedAt: formatDate(generatedAt),
    generatedAtISO: generatedAt.toISOString(),
    theme,
    totals: {
      // Read npm's own total rather than summing the counts. The previous
      // implementation summed every key of metadata.vulnerabilities, which in
      // v2 includes `total` itself and so double-counted.
      vulnerabilities: report.metadata.vulnerabilities.total,
      dependencies: report.metadata.dependencies.total,
      bySeverity
    },
    packages,
    hasVulnerabilities: packages.length > 0
  }
}
