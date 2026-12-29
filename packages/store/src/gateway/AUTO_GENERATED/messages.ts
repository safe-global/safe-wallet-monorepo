import { cgwClient as api } from '../cgwClient'
export const addTagTypes = ['messages'] as const
const injectedRtkApi = api
  .enhanceEndpoints({
    addTagTypes,
  })
  .injectEndpoints({
    endpoints: (build) => ({
      messagesGetMessageByHashV1: build.query<MessagesGetMessageByHashV1ApiResponse, MessagesGetMessageByHashV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/chains/${encodeURIComponent(String(queryArg.chainId))}/messages/${encodeURIComponent(String(queryArg.messageHash))}`,
        }),
        providesTags: ['messages'],
      }),
      messagesGetMessagesBySafeV1: build.query<
        MessagesGetMessagesBySafeV1ApiResponse,
        MessagesGetMessagesBySafeV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/chains/${encodeURIComponent(String(queryArg.chainId))}/safes/${encodeURIComponent(String(queryArg.safeAddress))}/messages`,
          params: {
            cursor: queryArg.cursor,
          },
        }),
        providesTags: ['messages'],
      }),
      messagesCreateMessageV1: build.mutation<MessagesCreateMessageV1ApiResponse, MessagesCreateMessageV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/chains/${encodeURIComponent(String(queryArg.chainId))}/safes/${encodeURIComponent(String(queryArg.safeAddress))}/messages`,
          method: 'POST',
          body: queryArg.createMessageDto,
        }),
        invalidatesTags: ['messages'],
      }),
      messagesUpdateMessageSignatureV1: build.mutation<
        MessagesUpdateMessageSignatureV1ApiResponse,
        MessagesUpdateMessageSignatureV1ApiArg
      >({
        query: (queryArg) => ({
          url: `/v1/chains/${encodeURIComponent(String(queryArg.chainId))}/messages/${encodeURIComponent(String(queryArg.messageHash))}/signatures`,
          method: 'POST',
          body: queryArg.updateMessageSignatureDto,
        }),
        invalidatesTags: ['messages'],
      }),
    }),
    overrideExisting: false,
  })
export { injectedRtkApi as cgwApi }
export type MessagesGetMessageByHashV1ApiResponse = /** status 200 Message retrieved successfully */ Message
export type MessagesGetMessageByHashV1ApiArg = {
  /** Chain ID where the message was created */
  chainId: string
  /** Message hash (0x prefixed hex string) */
  messageHash: string
}
export type MessagesGetMessagesBySafeV1ApiResponse =
  /** status 200 Paginated list of messages for the Safe */ MessagePage
export type MessagesGetMessagesBySafeV1ApiArg = {
  /** Chain ID where the Safe is deployed */
  chainId: string
  /** Safe contract address (0x prefixed hex string) */
  safeAddress: string
  /** Pagination cursor for retrieving the next set of results */
  cursor?: string
}
export type MessagesCreateMessageV1ApiResponse = unknown
export type MessagesCreateMessageV1ApiArg = {
  /** Chain ID where the Safe is deployed */
  chainId: string
  /** Safe contract address (0x prefixed hex string) */
  safeAddress: string
  /** Message data including content and signature */
  createMessageDto: CreateMessageDto
}
export type MessagesUpdateMessageSignatureV1ApiResponse = unknown
export type MessagesUpdateMessageSignatureV1ApiArg = {
  /** Chain ID where the message was created */
  chainId: string
  /** Message hash (0x prefixed hex string) */
  messageHash: string
  /** Signature data to add to the message */
  updateMessageSignatureDto: UpdateMessageSignatureDto
}
export type TypedDataDomain = {
  chainId?: number
  name?: string
  salt?: string
  verifyingContract?: string
  version?: string
  safe?: string
}
export type TypedDataParameter = {
  name: string
  type: string
}
export type TypedData = {
  domain: TypedDataDomain
  primaryType: string
  types: {
    [key: string]: TypedDataParameter[]
  }
  message: {
    [key: string]: any
  }
}
export type AddressInfo = {
  value: string
  name?: string | null
  logoUri?: string | null
}
export type MessageConfirmation = {
  owner: AddressInfo
  signature: string
}
export type SafeAppInfo = {
  id: number
  name: string
  url: string
  logoUri?: string | null
}
export type Message = {
  messageHash: string
  status: 'NEEDS_CONFIRMATION' | 'CONFIRMED'
  logoUri: string | null
  name: string | null
  message: string | TypedData
  creationTimestamp: number
  modifiedTimestamp: number
  confirmationsSubmitted: number
  confirmationsRequired: number
  proposedBy: AddressInfo | null
  confirmations: MessageConfirmation[]
  preparedSignature: string | null
  origin: string | null
  safeAppInfo: SafeAppInfo | null
  safeAppId: number | null
}
export type MessageItem = {
  messageHash: string
  status: 'NEEDS_CONFIRMATION' | 'CONFIRMED'
  logoUri: string | null
  name: string | null
  message: string | TypedData
  creationTimestamp: number
  modifiedTimestamp: number
  confirmationsSubmitted: number
  confirmationsRequired: number
  proposedBy: AddressInfo | null
  confirmations: MessageConfirmation[]
  preparedSignature: string | null
  origin: string | null
  safeAppInfo: SafeAppInfo | null
  safeAppId: number | null
  type: 'MESSAGE'
}
export type DateLabel = {
  type: 'DATE_LABEL'
  timestamp: number
}
export type MessagePage = {
  count?: number | null
  next?: string | null
  previous?: string | null
  results: (MessageItem | DateLabel)[]
}
export type DeclaredAttributionDto = {
  /** Where the user started the request. Known values: NATIVE_TRANSFER, NATIVE_BATCH, SAFE_APP, WALLET_CONNECT, WIDGET, DIRECT, MCP, CLI. Truncated to 64 characters. */
  channel?: string | null
  /** App name. Truncated to 256 characters. */
  appName?: string | null
  /** App origin and path. Truncated to 2048 characters. */
  appUrl?: string | null
  /** ID of a listed Safe App. */
  appId?: number | null
}
export type CreateMessageDto = {
  message: string | TypedData
  safeAppId?: number | null
  signature: string
  origin?: string | null
  /** Where the request came from, as reported by the client. */
  declared?: DeclaredAttributionDto | null
}
export type UpdateMessageSignatureDto = {
  signature: string
}
export const {
  useMessagesGetMessageByHashV1Query,
  useLazyMessagesGetMessageByHashV1Query,
  useMessagesGetMessagesBySafeV1Query,
  useLazyMessagesGetMessagesBySafeV1Query,
  useMessagesCreateMessageV1Mutation,
  useMessagesUpdateMessageSignatureV1Mutation,
} = injectedRtkApi
