import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import type { RootState } from '@/store'
import { gatewayApi } from '@/store/api/gateway'
import { loadReader } from './loadReader'
import { readWithChainProvider } from './readWithChainProvider'

export type GuardDelayArgs = { chainId: string; guardAddress: string; customRpc?: string }

export const guardDelayApi = gatewayApi.injectEndpoints({
  endpoints: (builder) => ({
    getGuardDelay: builder.query<number, GuardDelayArgs>({
      queryFn: ({ chainId, guardAddress, customRpc }, { getState }) =>
        readWithChainProvider(getState() as RootState, chainId, customRpc, async (provider) => {
          const { readGuardDelay } = await loadReader(() => import('../services/readGuardDelay'), ErrorCodes._658)
          return readGuardDelay(provider, guardAddress)
        }),
      // A guard's delay is immutable
      keepUnusedDataFor: 24 * 60 * 60,
    }),
  }),
})

export const { useGetGuardDelayQuery } = guardDelayApi
