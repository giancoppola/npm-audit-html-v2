export type Severity = 'info' | 'low' | 'moderate' | 'high' | 'critical'

/** Most severe first — this is the report's default sort order. */
export const SEVERITIES: readonly Severity[] = [
  'critical',
  'high',
  'moderate',
  'low',
  'info'
]

const RANK: Record<Severity, number> = {
  critical: 1,
  high: 2,
  moderate: 3,
  low: 4,
  info: 5
}

export const severityRank = (severity: Severity): number => RANK[severity]

export const isSeverity = (value: unknown): value is Severity =>
  typeof value === 'string' && value in RANK

/**
 * The `npm audit --json` report format introduced in npm 7
 * (`auditReportVersion: 2`).
 *
 * These interfaces describe the raw wire format and nothing else — see
 * ../view-model.ts for the shape templates actually consume.
 */

export interface AuditAdvisory {
  source: number
  name: string
  dependency: string
  title: string
  url: string
  severity: Severity
  cwe: string[]
  cvss: { score: number; vectorString: string | null }
  range: string
}

export interface FixTarget {
  name: string
  version: string
  isSemVerMajor: boolean
}

/**
 * `false` when nothing fixes it, `true` when a plain `npm audit fix` will, and
 * an object when the fix means moving a named dependency to a given version.
 */
export type FixAvailable = boolean | FixTarget

export interface AuditVulnerability {
  name: string
  severity: Severity
  isDirect: boolean
  /**
   * Mixed on purpose: an object is an advisory against this package, a string
   * is the name of another vulnerable package that drags this one in.
   */
  via: (string | AuditAdvisory)[]
  effects: string[]
  range: string
  nodes: string[]
  fixAvailable: FixAvailable
}

export interface AuditMetadata {
  vulnerabilities: Record<Severity, number> & { total: number }
  dependencies: {
    prod: number
    dev: number
    optional: number
    peer: number
    peerOptional: number
    total: number
  }
}

export interface AuditReportV2 {
  auditReportVersion: 2
  vulnerabilities: Record<string, AuditVulnerability>
  metadata: AuditMetadata
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const isAuditReportV2 = (data: unknown): data is AuditReportV2 =>
  isRecord(data) &&
  data.auditReportVersion === 2 &&
  isRecord(data.vulnerabilities) &&
  isRecord(data.metadata)

/**
 * npm 6's report. It had a top-level `advisories` map and put the dependency
 * count in `metadata.totalDependencies`.
 */
export const isAuditReportV1 = (data: unknown): boolean =>
  isRecord(data) &&
  data.auditReportVersion === undefined &&
  (isRecord(data.advisories) ||
    (isRecord(data.metadata) && data.metadata.totalDependencies !== undefined))

/**
 * Output of `npm audit fix`, which reports what it changed rather than what is
 * vulnerable. Piping it here has confused people since 2019.
 */
export const isAuditFixOutput = (data: unknown): boolean =>
  isRecord(data) && data.metadata === undefined && data.updated !== undefined
