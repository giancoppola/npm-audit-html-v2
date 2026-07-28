import assert from 'node:assert/strict'
import { test } from 'node:test'

import { normalize } from '../src/audit/normalize.js'
import type { AuditReportV2 } from '../src/audit/types.js'
import { FIXED_DATE, readJsonFixture } from './support/fixtures.js'

const loadReport = async (name: string): Promise<AuditReportV2> =>
  (await readJsonFixture(name)) as AuditReportV2

const build = async (name = 'audit-v2.json') =>
  normalize(await loadReport(name), {
    theme: 'light',
    generatedAt: FIXED_DATE
  })

test('totals come from npm rather than being recomputed', async () => {
  const model = await build()

  // The old implementation summed every key of metadata.vulnerabilities. In v2
  // that object contains `total` itself, so the sum was double the real count.
  assert.equal(model.totals.vulnerabilities, 7)
  assert.notEqual(model.totals.vulnerabilities, 14)
  assert.equal(model.totals.dependencies, 255)
})

test('every severity is reported, including zeroes, most severe first', async () => {
  const model = await build()

  assert.deepEqual(
    model.totals.bySeverity.map(entry => [entry.severity, entry.count]),
    [
      ['critical', 1],
      ['high', 2],
      ['moderate', 2],
      ['low', 1],
      ['info', 1]
    ]
  )

  const empty = await build('audit-v2-empty.json')
  assert.equal(empty.totals.bySeverity.length, 5)
  assert.deepEqual(
    empty.totals.bySeverity.map(entry => entry.count),
    [0, 0, 0, 0, 0]
  )
})

test('packages sort by severity, then by name', async () => {
  const model = await build()

  assert.deepEqual(
    model.packages.map(pkg => pkg.name),
    [
      'lodash',
      'minimist',
      'mkdirp',
      '@octokit/core',
      'ajv',
      'tough-cookie',
      'debug'
    ]
  )
})

test('via splits into advisories and the packages that pull them in', async () => {
  const model = await build()

  const octokit = model.packages.find(pkg => pkg.name === '@octokit/core')
  assert.ok(octokit)
  assert.deepEqual(octokit.viaPackages, [
    '@octokit/graphql',
    '@octokit/request'
  ])
  assert.equal(octokit.advisories.length, 0)
  assert.deepEqual(octokit.effects, ['@octokit/rest'])

  const lodash = model.packages.find(pkg => pkg.name === 'lodash')
  assert.ok(lodash)
  assert.equal(lodash.viaPackages.length, 0)
  assert.equal(lodash.advisories.length, 1)
  assert.equal(
    lodash.advisories[0]?.url,
    'https://github.com/advisories/GHSA-jf85-cpcp-j695'
  )
  assert.deepEqual(lodash.advisories[0]?.cwe, ['CWE-1321'])
})

test('fixAvailable maps to none, patch or major', async () => {
  const model = await build()
  const fix = (name: string) =>
    model.packages.find(pkg => pkg.name === name)?.fix

  // false
  assert.deepEqual(fix('tough-cookie'), {
    kind: 'none',
    isSemVerMajor: false,
    available: false
  })

  // true
  assert.deepEqual(fix('mkdirp'), {
    kind: 'patch',
    isSemVerMajor: false,
    available: true
  })

  // object, not a major bump
  assert.equal(fix('lodash')?.kind, 'patch')
  assert.equal(fix('lodash')?.name, 'lodash')
  assert.equal(fix('lodash')?.version, '4.17.21')

  // object, major bump — the case the report warns about
  assert.equal(fix('ajv')?.kind, 'major')
  assert.equal(fix('ajv')?.isSemVerMajor, true)
  assert.equal(fix('ajv')?.name, 'har-validator')
})

test('a zero CVSS score is reported as absent rather than as 0', async () => {
  const model = await build()
  const advisory = model.packages.find(pkg => pkg.name === 'debug')
    ?.advisories[0]

  assert.ok(advisory)
  assert.equal(advisory.cvssScore, null)
  assert.equal(advisory.cvssVector, null)
})

test('severity classes are semantic, not Bootstrap badge names', async () => {
  const model = await build()

  for (const pkg of model.packages) {
    assert.equal(pkg.severityClass, `sev-${pkg.severity}`)
    assert.notEqual(pkg.severityClass, 'sev-unknown')
  }
})

test('direct and transitive dependencies are distinguished', async () => {
  const model = await build()
  const direct = model.packages.filter(pkg => pkg.isDirect).map(pkg => pkg.name)

  assert.deepEqual(direct.sort(), ['lodash', 'tough-cookie'])
})

test('a clean project produces an empty model, not a broken one', async () => {
  const model = await build('audit-v2-empty.json')

  assert.equal(model.hasVulnerabilities, false)
  assert.deepEqual(model.packages, [])
  assert.equal(model.totals.vulnerabilities, 0)
  assert.equal(model.totals.dependencies, 255)
})

test('the generated timestamp is injected, formatted and reproducible', async () => {
  const model = await build()

  assert.equal(model.generatedAtISO, '2026-01-15T09:30:00.000Z')
  // Pinned to en-US/UTC, so this does not vary with host locale or TZ.
  assert.equal(model.generatedAt, 'January 15, 2026 at 9:30 AM')
})
