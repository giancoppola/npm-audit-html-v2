import { readFile } from 'node:fs/promises'

import Handlebars from 'handlebars'

import { registerHelpers } from './helpers.js'

/**
 * Compiles and renders a template.
 *
 * Uses an isolated Handlebars environment rather than the global one: the
 * previous implementation registered helpers as a module side effect, so
 * importing the reporter mutated global state.
 */
export const renderTemplate = async (
  templatePath: string,
  data: unknown
): Promise<string> => {
  const handlebars = Handlebars.create()
  registerHelpers(handlebars)

  const source = await readFile(templatePath, 'utf8')
  return handlebars.compile(source)(data)
}
