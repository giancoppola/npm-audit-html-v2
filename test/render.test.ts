import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { test } from 'node:test'

import type { AuditReportV2 } from '../src/audit/types.js'
import { defaultTemplatePath } from '../src/paths.js'
import { generateReport, type Theme } from '../src/report.js'
import { FIXED_DATE, fixturePath, readJsonFixture } from './support/fixtures.js'

const renderFixture = async (
  name = 'audit-v2.json',
  theme: Theme = 'light',
  templatePath = defaultTemplatePath
): Promise<string> => {
  const { html } = await generateReport({
    data: await readJsonFixture(name),
    templatePath,
    theme,
    generatedAt: FIXED_DATE
  })
  return html
}

/** Git normalises the golden file to LF; Windows checkouts must still match. */
const normalise = (value: string): string => value.replace(/\r\n/g, '\n')

test('the rendered report matches the committed golden file', async () => {
  const html = await renderFixture()
  const goldenPath = fixturePath('expected-report.html')

  // `npm run test:golden` rewrites the fixture after an intentional change.
  if (process.env.UPDATE_GOLDEN === '1') {
    await writeFile(goldenPath, html, 'utf8')
  }

  const expected = await readFile(goldenPath, 'utf8')
  assert.equal(normalise(html), normalise(expected))
})

test('the report loads nothing over the network', async () => {
  const html = await renderFixture()

  // Deliberately a positive assertion rather than a denylist of the CDNs this
  // template used to use: anything that fetches a subresource is a failure.
  const subresources = html.match(
    /<(?:script|link|img|source|iframe|embed|object)\b[^>]*\b(?:src|href|data)\s*=\s*"https?:\/\/[^"]*"/gi
  )

  assert.equal(subresources, null)
})

test('severity classes survive into the markup', async () => {
  const html = await renderFixture()

  // Regression test: `severityClass` was registered as a Handlebars helper as
  // well as being a view-model field. Handlebars resolves helpers first, so
  // inside {{#each}} the helper shadowed the field, was called with no
  // arguments, and every badge in the report rendered as sev-unknown.
  //
  // Matched on usage rather than on the bare string: the stylesheet defines a
  // .sev-unknown fallback rule, which is meant to be there.
  assert.equal(html.match(/class="[^"]*\bsev-unknown\b/g), null)
  assert.match(html, /class="badge sev-critical"/)
  assert.match(html, /class="badge sev-info"/)

  for (const rank of ['data-rank="1"', 'data-rank="5"']) {
    assert.ok(html.includes(rank), `expected ${rank} in the markup`)
  }
  assert.doesNotMatch(html, /data-rank="9007199254740991"/)
})

test('values are HTML-escaped', async () => {
  const hostile = '<script>alert(1)</script>'
  const report: AuditReportV2 = {
    auditReportVersion: 2,
    vulnerabilities: {
      evil: {
        name: hostile,
        severity: 'high',
        isDirect: true,
        via: [
          {
            source: 1,
            name: hostile,
            dependency: hostile,
            title: hostile,
            url: 'https://example.invalid/"onload="alert(1)',
            severity: 'high',
            cwe: [hostile],
            cvss: { score: 7.5, vectorString: hostile },
            range: hostile
          }
        ],
        effects: [hostile],
        range: hostile,
        nodes: [hostile],
        fixAvailable: false
      }
    },
    metadata: {
      vulnerabilities: {
        info: 0,
        low: 0,
        moderate: 0,
        high: 1,
        critical: 0,
        total: 1
      },
      dependencies: {
        prod: 1,
        dev: 0,
        optional: 0,
        peer: 0,
        peerOptional: 0,
        total: 1
      }
    }
  }

  const { html } = await generateReport({
    data: report,
    templatePath: defaultTemplatePath,
    theme: 'light',
    generatedAt: FIXED_DATE
  })

  assert.ok(!html.includes(hostile), 'raw <script> reached the output')
  assert.match(html, /&lt;script&gt;/)
  // The quote in the URL must not be able to close the href attribute.
  assert.doesNotMatch(html, /href="https:\/\/example\.invalid\/"onload/)
})

test('theme selection drives the data-theme attribute', async () => {
  for (const theme of ['light', 'dark', 'auto'] as const) {
    const html = await renderFixture('audit-v2.json', theme)
    assert.match(html, new RegExp(`<html lang="en" data-theme="${theme}"`))
  }
})

test('a clean project renders the empty state', async () => {
  const html = await renderFixture('audit-v2-empty.json')

  assert.match(html, /No known vulnerabilities/)
  assert.doesNotMatch(html, /<table/)
})

test('a custom template receives the documented view model', async () => {
  const html = await renderFixture(
    'audit-v2.json',
    'light',
    fixturePath('minimal.hbs')
  )

  assert.equal(
    html.trim(),
    [
      '7 vulnerabilities in 255 dependencies',
      'lodash critical patch',
      'minimist high patch',
      'mkdirp high patch',
      '@octokit/core moderate patch',
      'ajv moderate major',
      'tough-cookie low none',
      'debug info patch'
    ].join('\n')
  )
})
