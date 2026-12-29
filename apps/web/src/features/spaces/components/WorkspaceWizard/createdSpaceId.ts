import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import type { SerializedError } from '@reduxjs/toolkit'

/** The CGW names the Workspace it created when only the checkout that followed failed. */
export const createdSpaceIdOf = (error: FetchBaseQueryError | SerializedError): string | undefined => {
  if (!('data' in error) || typeof error.data !== 'object' || error.data === null) {
    return undefined
  }
  const spaceId = 'spaceId' in error.data ? error.data.spaceId : undefined
  return typeof spaceId === 'string' ? spaceId : undefined
}
