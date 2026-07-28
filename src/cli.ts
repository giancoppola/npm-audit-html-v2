#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { styleText } from 'node:util'

import { Command, Option } from 'commander'
import open from 'open'

import { CliError } from './errors.js'
import { defaultTemplatePath, readPackageVersion } from './paths.js'
import { generateReport, writeReport, type Theme } from './report.js'

interface CliOptions {
  output: string
  input?: string
  open: boolean
  theme: Theme
  template?: string
  fatalExitCode: boolean
}

// Node 20's styleText does no TTY detection of its own — it will happily write
// escape codes into a redirected file.
const useColor = process.stderr.isTTY === true && !process.env.NO_COLOR

const red = (value: string): string =>
  useColor ? styleText('red', value) : value

const dim = (value: string): string =>
  useColor ? styleText('dim', value) : value

/** OSC-8 hyperlink, replacing the `terminal-link` dependency. */
const link = (label: string, url: string): string =>
  useColor
    ? `\u001B]8;;${url}\u0007${label}\u001B]8;;\u0007`
    : `${label} (${url})`

const readInput = async (input?: string): Promise<string> => {
  if (input !== undefined) {
    try {
      return await readFile(input, 'utf8')
    } catch (cause) {
      throw new CliError(
        `Could not read ${input}: ${(cause as NodeJS.ErrnoException).code ?? 'unknown error'}`
      )
    }
  }

  if (process.stdin.isTTY) {
    throw new CliError(
      'No input.',
      'Pipe a report in with `npm audit --json | npm-audit-html`, or pass one with --input.'
    )
  }

  return text(process.stdin)
}

const parseAuditJson = (raw: string): unknown => {
  if (raw.trim() === '') {
    throw new CliError(
      'No input.',
      'Pipe a report in with `npm audit --json | npm-audit-html`, or pass one with --input.'
    )
  }

  try {
    return JSON.parse(raw)
  } catch (cause) {
    throw new CliError(
      `Input is not valid JSON: ${(cause as Error).message}`,
      'Did you run `npm audit --json`?'
    )
  }
}

const run = async (options: CliOptions): Promise<void> => {
  const raw = await readInput(options.input)
  const data = parseAuditJson(raw)

  const { html, viewModel } = await generateReport({
    data,
    templatePath: options.template ?? defaultTemplatePath,
    theme: options.theme
  })

  await writeReport(html, options.output)
  console.log(`Vulnerability snapshot saved at ${options.output}`)

  if (options.open) {
    console.log('Opening report in default browser...')
    await open(resolve(options.output))
  }

  if (viewModel.totals.vulnerabilities > 0 && options.fatalExitCode) {
    process.exitCode = 1
  }
}

const program = new Command()

program
  .name('npm-audit-html-v2')
  .description('Generate an HTML report from `npm audit --json` output')
  .version(readPackageVersion())
  .option('-o, --output <file>', 'output file', 'npm-audit.html')
  .option(
    '-i, --input <file>',
    'read the audit report from a file instead of stdin'
  )
  .option('--open', 'open the report in your default browser', false)
  .addOption(
    new Option('-c, --theme <theme>', 'report theme')
      .choices(['light', 'dark', 'auto'])
      .default('light')
  )
  .option('-t, --template <file>', 'custom Handlebars template')
  .option(
    '-f, --fatal-exit-code',
    'exit 1 if any vulnerabilities were found',
    false
  )
  .action(async () => {
    await run(program.opts<CliOptions>())
  })

try {
  await program.parseAsync(process.argv)
} catch (error) {
  if (error instanceof CliError) {
    console.error(red(error.message))
    if (error.hint) console.error(dim(error.hint))
    process.exit(1)
  }

  console.error(red('An unexpected error occurred. This is a bug:'))
  console.error(error)
  console.error(
    dim(
      link(
        'Please report it',
        'https://github.com/giancoppola/npm-audit-html-v2/issues'
      )
    )
  )
  process.exit(1)
}
