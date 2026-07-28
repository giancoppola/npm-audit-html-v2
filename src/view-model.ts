import type { Severity } from './audit/types.js'

/**
 * The data a template receives.
 *
 * This is the contract for `--template`: everything below is addressable from a
 * custom Handlebars template, and nothing else is. It is deliberately flat and
 * pre-formatted — templates should not have to do arithmetic, date formatting
 * or severity sorting, and helpers should not have to reach back into the raw
 * npm audit report.
 *
 * The package is CLI-only, so this type is not importable by consumers; the
 * README documents the same shape for template authors.
 */

export type FixKind = 'none' | 'patch' | 'major'

export interface FixView {
  kind: FixKind
  /** Present when npm named a package to move, i.e. `fixAvailable` was an object. */
  name?: string
  version?: string
  isSemVerMajor: boolean
  available: boolean
}

export interface AdvisoryView {
  source: number
  title: string
  url: string
  severity: Severity
  severityClass: string
  cwe: string[]
  cvssScore: number | null
  cvssVector: string | null
  range: string
}

export interface PackageView {
  name: string
  severity: Severity
  severityClass: string
  severityRank: number
  isDirect: boolean
  range: string
  /** Advisories filed against this package (the object entries of `via`). */
  advisories: AdvisoryView[]
  /** Names of other vulnerable packages that pull this one in (the string entries of `via`). */
  viaPackages: string[]
  /** Packages made vulnerable by this one. */
  effects: string[]
  /** Paths in node_modules where this package was found. */
  nodes: string[]
  fix: FixView
}

export interface SeverityCount {
  severity: Severity
  label: string
  count: number
}

export interface ReportViewModel {
  /** Formatted for display; pinned to en-US / UTC so output is reproducible. */
  generatedAt: string
  /** Machine-readable equivalent, for <time datetime>. */
  generatedAtISO: string
  theme: 'light' | 'dark' | 'auto'
  totals: {
    vulnerabilities: number
    dependencies: number
    /** Always all five severities, in descending order, including zeroes. */
    bySeverity: SeverityCount[]
  }
  packages: PackageView[]
  hasVulnerabilities: boolean
}
