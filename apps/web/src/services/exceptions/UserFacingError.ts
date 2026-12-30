/** Its message is shown to the user as it is, so a failed read must stay a plain `Error`. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UserFacingError'
  }
}

/** The user can fix it by changing the input, so it is no fault and is not reported. */
export class UserInputError extends UserFacingError {
  constructor(message: string) {
    super(message)
    this.name = 'UserInputError'
  }
}
