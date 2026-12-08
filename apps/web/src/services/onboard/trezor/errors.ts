import { makeError } from 'ethers'

const TREZOR_REJECTION_CODE = 'Failure_ActionCancelled'

export function mapTrezorError(error: { message: string; code?: string }) {
  const isRejection = error.code === TREZOR_REJECTION_CODE

  if (!isRejection) {
    return makeError(error.message ?? 'unknown', 'UNKNOWN_ERROR', {
      info: error,
    })
  }

  return makeError('user rejected action', 'ACTION_REJECTED', {
    action: 'unknown',
    reason: 'rejected',
    info: error,
  })
}
