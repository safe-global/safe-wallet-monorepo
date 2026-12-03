import { cgwClient as api } from './cgwClient'
import type { TransactionQueuedItem } from './AUTO_GENERATED/spaces'
import type { ProposeTransactionDto, TransactionDetails } from './AUTO_GENERATED/transactions'

// Hand-written until staging CGW serves the Workspace notes routes: then regenerate and import these from AUTO_GENERATED/spaces

export type WorkspaceNoteDto = {
  chainId: string
  safeTxHash: string
  /** True when the Workspace plan does not include notes: text, author and createdAt are then null */
  hidden: boolean
  text: string | null
  /** Null when the author is no longer an active member */
  author: string | null
  createdAt: string | null
  /** True when the caller wrote the note */
  isMine: boolean
}

export type WorkspaceNotesDto = {
  notes: WorkspaceNoteDto[]
}

export type SpaceTransactionQueuedItem = TransactionQueuedItem & {
  /** The Workspace note on this transaction, which only members of the Space can read. Not the public `transaction.note`. */
  note?: WorkspaceNoteDto | null
}

export type SpaceProposeTransactionDto = ProposeTransactionDto & {
  /** A note readable by Workspace members only, saved on the transaction (on the child transaction of a nested proposal) */
  workspaceNote?: string | null
}

export type SpaceProposedTransaction = TransactionDetails & {
  /** Null when none was sent, or when the transaction was proposed but its note could not be saved */
  workspaceNote: WorkspaceNoteDto | null
}

export type SpaceTransactionsProposeTransactionV1ApiArg = {
  chainId: string
  /** The Safe proposing the transaction */
  safeAddress: string
  spaceId: string
  spaceProposeTransactionDto: SpaceProposeTransactionDto
}

export type SpaceTransactionsGetNotesV1ApiArg = {
  chainId: string
  /** The safeTxHashes, comma-separated, at most 100 */
  safeTxHashes: string
  spaceId: string
}

export type SpaceTransactionsDeleteNoteV1ApiArg = {
  chainId: string
  safeTxHash: string
  spaceId: string
}

export const workspaceNotesApi = api.enhanceEndpoints({ addTagTypes: ['transactions'] }).injectEndpoints({
  endpoints: (build) => ({
    spaceTransactionsProposeTransactionV1: build.mutation<
      SpaceProposedTransaction,
      SpaceTransactionsProposeTransactionV1ApiArg
    >({
      query: (queryArg) => ({
        url: `/v1/spaces/${queryArg.spaceId}/transactions/${queryArg.chainId}/${queryArg.safeAddress}/propose`,
        method: 'POST',
        body: queryArg.spaceProposeTransactionDto,
      }),
      invalidatesTags: ['transactions'],
    }),
    spaceTransactionsGetNotesV1: build.query<WorkspaceNotesDto, SpaceTransactionsGetNotesV1ApiArg>({
      query: (queryArg) => ({
        url: `/v1/spaces/${queryArg.spaceId}/transactions/notes`,
        params: {
          chainId: queryArg.chainId,
          safeTxHashes: queryArg.safeTxHashes,
        },
      }),
      providesTags: ['transactions'],
    }),
    spaceTransactionsDeleteNoteV1: build.mutation<unknown, SpaceTransactionsDeleteNoteV1ApiArg>({
      query: (queryArg) => ({
        url: `/v1/spaces/${queryArg.spaceId}/transactions/notes/${queryArg.chainId}/${queryArg.safeTxHash}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['transactions'],
    }),
  }),
  overrideExisting: false,
})

export const { useSpaceTransactionsGetNotesV1Query, useSpaceTransactionsDeleteNoteV1Mutation } = workspaceNotesApi
