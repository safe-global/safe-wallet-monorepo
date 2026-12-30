import { UserFacingError, UserInputError } from '@/services/exceptions/UserFacingError'

export class AllowlistError extends UserFacingError {
  constructor(message: string) {
    super(message)
    this.name = 'AllowlistError'
  }
}

export class AllowlistInputError extends UserInputError {
  constructor(message: string) {
    super(message)
    this.name = 'AllowlistInputError'
  }
}

export class AllowlistTooLargeError extends AllowlistInputError {}
