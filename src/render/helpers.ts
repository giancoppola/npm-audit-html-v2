import type Handlebars from 'handlebars'

import { isSeverity, severityRank } from '../audit/types.js'

/**
 * Locale and time zone are pinned rather than left to the host.
 *
 * The test suite compares rendered output against a committed golden report and
 * CI runs on Linux, macOS and Windows, so anything that varies with the host's
 * ICU data or TZ would make that comparison flaky. Report output should also
 * not silently change shape depending on who generated it.
 */
const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'UTC'
})

const NUMBER_FORMAT = new Intl.NumberFormat('en-US')

export const formatDate = (value: Date | number | string): string =>
  DATE_FORMAT.format(new Date(value))

export const formatNumber = (value: number): string => NUMBER_FORMAT.format(value)

/**
 * Semantic class names. The previous implementation returned Bootstrap badge
 * classes (`primary`, `danger`, ...), which coupled the data layer to a CSS
 * framework the report no longer loads.
 */
export const severityClass = (severity: string): string =>
  isSeverity(severity) ? `sev-${severity}` : 'sev-unknown'

export const registerHelpers = (handlebars: typeof Handlebars): void => {
  handlebars.registerHelper('formatDate', formatDate)
  handlebars.registerHelper('formatNumber', formatNumber)
  handlebars.registerHelper('severityClass', severityClass)
  handlebars.registerHelper('severityRank', (severity: string): number =>
    isSeverity(severity) ? severityRank(severity) : Number.MAX_SAFE_INTEGER
  )
}
