/**
 * An error with a message already written for the user.
 *
 * The previous implementation caught everything and printed "Failed to parse
 * NPM Audit JSON!" regardless of what had actually gone wrong — including
 * failures to write the output file. Anything thrown as a CliError is safe to
 * show as-is; anything else is a bug and gets reported with its stack.
 */
export class CliError extends Error {
  constructor(
    message: string,
    readonly hint?: string
  ) {
    super(message)
    this.name = 'CliError'
  }
}
