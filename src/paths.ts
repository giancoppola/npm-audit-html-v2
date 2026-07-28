import { fileURLToPath } from 'node:url'

/**
 * Paths that are relative to the package root.
 *
 * This module compiles to `dist/paths.js`, so `..` from here is the package
 * root. That is the whole reason it lives at the root of `src/` — do not move
 * it into a subdirectory or inline it into `src/render/`, both of which would
 * silently need a different number of `..` segments.
 */

export const packageRoot = new URL('../', import.meta.url)

export const defaultTemplatePath = fileURLToPath(
  new URL('templates/template.hbs', packageRoot)
)

export const readPackageVersion = async (): Promise<string> => {
  const { readFile } = await import('node:fs/promises')
  const raw = await readFile(new URL('package.json', packageRoot), 'utf8')
  const pkg = JSON.parse(raw) as { version?: string }
  return pkg.version ?? '0.0.0'
}
