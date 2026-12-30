/** Its message is shown to the user as it is, and `SafeTxProvider` does not report it, so a failed read must stay a plain `Error`. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UserFacingError'
  }
}
