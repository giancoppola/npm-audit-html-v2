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
