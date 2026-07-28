import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  isAuditFixOutput,
  isAuditReportV1,
  isAuditReportV2
} from '../src/audit/types.js'
import { CliError } from '../src/errors.js'
import { generateReport, writeReport } from '../src/report.js'
import { fixturePath, readJsonFixture } from './support/fixtures.js'

const templatePath = fixturePath('minimal.hbs')

const render = async (data: unknown) =>
  generateReport({ data, templatePath, theme: 'light' })

test('the v2 guard accepts only v2 reports', async () => {
  assert.equal(isAuditReportV2(await readJsonFixture('audit-v2.json')), true)
  assert.equal(
    isAuditReportV2(await readJsonFixture('audit-v2-empty.json')),
    true
  )
  assert.equal(
    isAuditReportV2(await readJsonFixture('audit-v1-legacy.json')),
    false
  )
  assert.equal(isAuditReportV2(null), false)
  assert.equal(isAuditReportV2([]), false)
  assert.equal(isAuditReportV2({ auditReportVersion: 2 }), false)
})

test('v1 reports and audit-fix output are told apart', async () => {
  assert.equal(
    isAuditReportV1(await readJsonFixture('audit-v1-legacy.json')),
    true
  )
  assert.equal(isAuditReportV1(await readJsonFixture('audit-v2.json')), false)

  assert.equal(
    isAuditFixOutput(await readJsonFixture('audit-fix-output.json')),
    true
  )
  assert.equal(isAuditFixOutput(await readJsonFixture('audit-v2.json')), false)
})

/**
 * These three inputs used to produce the same message ("Failed to parse NPM
 * Audit JSON!"), or in the v1 case a silently empty report.
 */
test('a v1 report is rejected as such, not rendered empty', async () => {
  await assert.rejects(
    render(await readJsonFixture('audit-v1-legacy.json')),
    (error: unknown) => {
      assert.ok(error instanceof CliError)
      assert.match(error.message, /npm 6|v1/)
      return true
    }
  )
})

test('`npm audit fix` output is rejected with its own message', async () => {
  await assert.rejects(
    render(await readJsonFixture('audit-fix-output.json')),
    (error: unknown) => {
      assert.ok(error instanceof CliError)
      assert.match(error.message, /audit fix/)
      return true
    }
  )
})

test('unrecognised data is rejected without mentioning v1 or audit fix', async () => {
  await assert.rejects(render({ hello: 'world' }), (error: unknown) => {
    assert.ok(error instanceof CliError)
    assert.doesNotMatch(error.message, /audit fix|npm 6/)
    return true
  })
})

test('writeReport creates missing parent directories', async () => {
  const base = await mkdtemp(join(tmpdir(), 'npm-audit-html-'))

  try {
    // fs-extra's ensureFile did this; plain writeFile does not, so
    // `-o reports/audit.html` would have started failing with ENOENT.
    const target = join(base, 'nested', 'deeper', 'report.html')
    await writeReport('<!doctype html>', target)

    assert.equal(await readFile(target, 'utf8'), '<!doctype html>')
  } finally {
    await rm(base, { recursive: true, force: true })
  }
})
