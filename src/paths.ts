import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * Locates the package root by walking up from this file until a package.json
 * turns up.
 *
 * The obvious alternative — a fixed `new URL('../templates/...')` — encodes how
 * deep this module sits in the build output, which is only true for one build.
 * The test build compiles src/ to dist-test/src/, one level deeper than dist/,
 * and a fixed `..` silently resolved the template to a path that does not
 * exist. Searching upward holds for both.
 */
const findPackageRoot = (from: string): URL => {
  let dir = new URL('./', from)

  for (;;) {
    if (existsSync(fileURLToPath(new URL('package.json', dir)))) return dir

    const parent = new URL('../', dir)
    if (parent.href === dir.href) {
      throw new Error(`Could not find a package root above ${from}`)
    }
    dir = parent
  }
}

export const packageRoot = findPackageRoot(import.meta.url)

export const defaultTemplatePath = fileURLToPath(
  new URL('templates/report.hbs', packageRoot)
)

export const readPackageVersion = (): string => {
  const raw = readFileSync(new URL('package.json', packageRoot), 'utf8')
  const pkg = JSON.parse(raw) as { version?: string }
  return pkg.version ?? '0.0.0'
}
