import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

/**
 * This module compiles to .tmp-test/test/support/, so three levels up is the
 * repository root. Fixtures are read from the source tree rather than a copy,
 * so a stale build cannot silently pass against old data.
 */
const fixturesDir = new URL('../../../test/fixtures/', import.meta.url)

export const fixturePath = (name: string): string =>
  fileURLToPath(new URL(name, fixturesDir))

export const readFixture = async (name: string): Promise<string> =>
  readFile(fixturePath(name), 'utf8')

export const readJsonFixture = async (name: string): Promise<unknown> =>
  JSON.parse(await readFixture(name))

/** Fixed so every rendered comparison is reproducible. */
export const FIXED_DATE = new Date('2026-01-15T09:30:00.000Z')
