import { cgwClient as api } from '../cgwClient'
export const addTagTypes = ['contracts'] as const
const injectedRtkApi = api
  .enhanceEndpoints({
    addTagTypes,
  })
  .injectEndpoints({
    endpoints: (build) => ({
      contractsGetContractV1: build.query<ContractsGetContractV1ApiResponse, ContractsGetContractV1ApiArg>({
        query: (queryArg) => ({
          url: `/v1/chains/${encodeURIComponent(String(queryArg.chainId))}/contracts/${encodeURIComponent(String(queryArg.contractAddress))}`,
        }),
        providesTags: ['contracts'],
      }),
    }),
    overrideExisting: false,
  })
export { injectedRtkApi as cgwApi }
export type ContractsGetContractV1ApiResponse = /** status 200 Contract information retrieved successfully */ Contract
export type ContractsGetContractV1ApiArg = {
  /** Chain ID where the contract is deployed */
  chainId: string
  /** Contract address (0x prefixed hex string) */
  contractAddress: string
}
export type Contract = {
  address: string
  name: string
  displayName: string
  logoUri: string
  contractAbi?: object | null
  trustedForDelegateCall: boolean
}
export const { useContractsGetContractV1Query, useLazyContractsGetContractV1Query } = injectedRtkApi
