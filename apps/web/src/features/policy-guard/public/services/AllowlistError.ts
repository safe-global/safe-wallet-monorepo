import { UserFacingError } from '@/services/exceptions/UserFacingError'

export class AllowlistError extends UserFacingError {
  constructor(message: string) {
    super(message)
    this.name = 'AllowlistError'
  }
}

export class AllowlistTooLargeError extends AllowlistError {}
