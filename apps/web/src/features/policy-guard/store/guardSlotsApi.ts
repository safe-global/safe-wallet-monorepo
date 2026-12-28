import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import type { RootState } from '@/store'
import { gatewayApi } from '@/store/api/gateway'
import type { GuardSlots } from '../services/readGuardSlots'
import { loadReader } from './loadReader'
import { readWithChainProvider } from './readWithChainProvider'

// txHistoryTag and customRpc are part of the key so a new transaction or RPC starts a fresh read
export type GuardSlotsArgs = { chainId: string; safeAddress: string; txHistoryTag: string; customRpc?: string }

export const guardSlotsApi = gatewayApi.injectEndpoints({
  endpoints: (builder) => ({
    getGuardSlots: builder.query<GuardSlots, GuardSlotsArgs>({
      queryFn: ({ chainId, safeAddress, customRpc }, { getState }) =>
        readWithChainProvider(getState() as RootState, chainId, customRpc, async (provider) => {
          const { readGuardSlots } = await loadReader(() => import('../services/readGuardSlots'), ErrorCodes._654)
          return readGuardSlots(provider, safeAddress)
        }),
    }),
  }),
})

export const { useGetGuardSlotsQuery } = guardSlotsApi
