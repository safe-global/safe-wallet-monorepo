import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import {
  useSpaceTransactionsGetNotesV1Query,
  type WorkspaceNoteDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import useChainId from '@/hooks/useChainId'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'
import { useCurrentSpaceId } from '@/features/spaces/public/hooks/useCurrentSpaceId'

export type WorkspaceNoteRef = {
  spaceId: string
  chainId: string
  safeTxHash: string
}

/** The Workspace note of a multisig transaction, from the URL's Workspace; undefined when absent or unreadable */
export const useWorkspaceNote = (
  txDetails: TransactionDetails | undefined,
): { note: WorkspaceNoteDto | undefined; noteRef: WorkspaceNoteRef | undefined } => {
  const isEnabled = useHasFeature(FEATURES.WORKSPACE_NOTES) === true
  const isSignedIn = useAppSelector(isAuthenticated)
  const spaceId = useCurrentSpaceId()
  const chainId = useChainId()
  const safeTxHash = isMultisigDetailedExecutionInfo(txDetails?.detailedExecutionInfo)
    ? txDetails.detailedExecutionInfo.safeTxHash
    : undefined

  const noteRef = useMemo(
    () => (isEnabled && isSignedIn && spaceId && chainId && safeTxHash ? { spaceId, chainId, safeTxHash } : undefined),
    [isEnabled, isSignedIn, spaceId, chainId, safeTxHash],
  )

  const { currentData } = useSpaceTransactionsGetNotesV1Query(
    noteRef ? { spaceId: noteRef.spaceId, chainId: noteRef.chainId, safeTxHashes: noteRef.safeTxHash } : skipToken,
  )

  const note = noteRef
    ? currentData?.notes.find((candidate) => candidate.safeTxHash.toLowerCase() === noteRef.safeTxHash.toLowerCase())
    : undefined

  return { note, noteRef }
}
