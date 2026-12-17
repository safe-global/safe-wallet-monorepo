import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import type { SerializedError } from '@reduxjs/toolkit'
import type {
  AddressBookItem,
  CreateSpaceSafesDto,
  DeleteSpaceSafesDto,
  SpaceSafeDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { isElevationRequiredError } from '@/features/oidc-auth/public/utils/elevation'
import { getRtkQueryErrorMessage } from '@/utils/rtkQuery'
import { logError } from '@/services/exceptions'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'

type MutationError = FetchBaseQueryError | SerializedError
type MutationResult = { error?: MutationError }

export type SaveWorkspaceSafesArgs = {
  safesToAdd: SpaceSafeDto[]
  safesToRemove: SpaceSafeDto[]
  addressBookItems?: AddressBookItem[]
  addSafes: (dto: CreateSpaceSafesDto) => Promise<MutationResult>
  removeSafes: (dto: DeleteSpaceSafesDto) => Promise<MutationResult>
}

export type SaveWorkspaceSafesResult =
  { status: 'saved' } | { status: 'elevation-required' } | { status: 'failed'; message: string; error: MutationError }

const REMOVE_FAILED_MESSAGE = 'Something went wrong removing one or more Safe accounts.'
const ADD_FAILED_MESSAGE = 'Something went wrong adding one or more Safe accounts.'
export const VERIFICATION_CANCELLED_MESSAGE = 'Identity verification was not completed, so no Safe accounts were added.'

/** Lists the full addresses, so the user can add each lost Safe again by address. */
export const getRestoreFailedMessage = (safes: SpaceSafeDto[]): string => {
  const addresses = Array.from(new Set(safes.map((safe) => safe.address)))
  const list = addresses.join(', ')
  return `These Safe accounts were removed and could not be added back: ${list}. Add them again by address.`
}

const getAddErrorMessage = (error: MutationError): string => {
  if (isElevationRequiredError(error)) {
    return VERIFICATION_CANCELLED_MESSAGE
  }
  const message = getRtkQueryErrorMessage(error) || ADD_FAILED_MESSAGE
  return message.replace(/:\s*Key\s*\(.*$/, '')
}

const restoreRemovedSafes = async (args: SaveWorkspaceSafesArgs): Promise<boolean> => {
  const { error } = await args.addSafes({ safes: args.safesToRemove })
  if (!error) {
    return true
  }
  logError(ErrorCodes._664, error)
  return false
}

const applyRemovals = async (args: SaveWorkspaceSafesArgs): Promise<SaveWorkspaceSafesResult | undefined> => {
  const { error } = await args.removeSafes({ safes: args.safesToRemove })
  if (isElevationRequiredError(error)) {
    return { status: 'elevation-required' }
  }
  if (error) {
    return { status: 'failed', error, message: getRtkQueryErrorMessage(error) || REMOVE_FAILED_MESSAGE }
  }
  return undefined
}

const applyAdditions = async (args: SaveWorkspaceSafesArgs): Promise<SaveWorkspaceSafesResult> => {
  const hasRemovals = args.safesToRemove.length > 0
  const { error } = await args.addSafes({ safes: args.safesToAdd, addressBookItems: args.addressBookItems })
  if (!error) {
    return { status: 'saved' }
  }
  if (!hasRemovals && isElevationRequiredError(error)) {
    return { status: 'elevation-required' }
  }

  const message = getAddErrorMessage(error)
  if (!hasRemovals) {
    return { status: 'failed', error, message }
  }

  const isRestored = await restoreRemovedSafes(args)
  return {
    status: 'failed',
    error,
    message: isRestored ? message : `${message} ${getRestoreFailedMessage(args.safesToRemove)}`,
  }
}

/** Removes first, so a swap at the plan limit never asks for one Safe too many. A failed add restores them. */
export const saveWorkspaceSafes = async (args: SaveWorkspaceSafesArgs): Promise<SaveWorkspaceSafesResult> => {
  if (args.safesToRemove.length > 0) {
    const removeFailure = await applyRemovals(args)
    if (removeFailure) {
      return removeFailure
    }
  }

  if (args.safesToAdd.length === 0) {
    return { status: 'saved' }
  }

  return applyAdditions(args)
}
