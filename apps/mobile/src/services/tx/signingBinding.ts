import { isAddress, isHexString } from 'ethers'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { isMultisigDetailedExecutionInfo } from '@/src/utils/transaction-guards'
import type { DraftTx } from '@/src/store/draftTxSlice'
import type { SafeInfo } from '@/src/types/address'

const SAFE_TX_HASH_BYTES = 32

export class ReviewedTxMismatchError extends Error {
  constructor(reason: string) {
    super(`${reason} Nothing was submitted. Review the transaction again before signing.`)
    this.name = 'ReviewedTxMismatchError'
  }
}

interface SigningTarget {
  safeTxHash: string
  safeAddress?: string
  chainId?: string
}

const isSafeTxHash = (value: string): boolean => isHexString(value, SAFE_TX_HASH_BYTES)

const isSameSafeTxHash = (first: string, second: string): boolean => first.toLowerCase() === second.toLowerCase()

/** Reads a CGW multisig id (`multisig_<safeAddress>_<safeTxHash>`) or a bare safeTxHash */
export const parseSafeTxId = (txId: string): { safeTxHash: string; safeAddress?: string } | undefined => {
  if (isSafeTxHash(txId)) {
    return { safeTxHash: txId }
  }

  const [prefix, safeAddress, safeTxHash, ...rest] = txId.split('_')
  if (prefix !== 'multisig' || rest.length > 0 || !isAddress(safeAddress) || !isSafeTxHash(safeTxHash)) {
    return undefined
  }
  return { safeTxHash, safeAddress }
}

const resolveSigningTarget = (txId: string, draft: DraftTx | undefined): SigningTarget => {
  if (draft) {
    return { safeTxHash: draft.safeTxHash, safeAddress: draft.safeAddress, chainId: draft.chainId }
  }

  const parsed = parseSafeTxId(txId)
  if (!parsed) {
    throw new Error('Cannot sign: the transaction ID does not identify a Safe transaction.')
  }
  return parsed
}

const assertTargetIsActiveSafe = (target: SigningTarget, activeSafe: SafeInfo): void => {
  if (target.chainId !== undefined && target.chainId !== activeSafe.chainId) {
    throw new ReviewedTxMismatchError('This transaction was created on a different network than the active one.')
  }
  if (target.safeAddress !== undefined && !sameAddress(target.safeAddress, activeSafe.address)) {
    throw new ReviewedTxMismatchError('This transaction belongs to a different Safe account than the active one.')
  }
}

const isShownOnReviewScreen = (
  reviewedTxDetails: TransactionDetails | undefined,
  safeTxHash: string,
  activeSafe: SafeInfo,
): boolean => {
  const executionInfo = reviewedTxDetails?.detailedExecutionInfo
  return (
    isMultisigDetailedExecutionInfo(executionInfo) &&
    isSameSafeTxHash(executionInfo.safeTxHash, safeTxHash) &&
    sameAddress(reviewedTxDetails?.safeAddress, activeSafe.address)
  )
}

export const assertSafeTxHashMatchesReview = (expectedSafeTxHash: string, actualSafeTxHash: string): void => {
  if (!isSameSafeTxHash(expectedSafeTxHash, actualSafeTxHash)) {
    throw new ReviewedTxMismatchError('The transaction to sign is not the one you reviewed.')
  }
}

/** The safeTxHash a signature for `txId` must commit to; throws unless txId, review screen and active Safe agree */
export const getReviewedSafeTxHash = ({
  txId,
  draft,
  reviewedTxDetails,
  activeSafe,
}: {
  txId: string
  draft: DraftTx | undefined
  reviewedTxDetails: TransactionDetails | undefined
  activeSafe: SafeInfo
}): string => {
  const target = resolveSigningTarget(txId, draft)
  assertTargetIsActiveSafe(target, activeSafe)

  if (!isShownOnReviewScreen(reviewedTxDetails, target.safeTxHash, activeSafe)) {
    throw new ReviewedTxMismatchError('The transaction on screen is not the one being signed.')
  }

  return target.safeTxHash
}
