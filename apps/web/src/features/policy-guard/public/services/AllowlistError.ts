/** Its message is shown to the user as it is, so a failed read must stay a plain `Error`. */
export class AllowlistError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AllowlistError'
  }
}
