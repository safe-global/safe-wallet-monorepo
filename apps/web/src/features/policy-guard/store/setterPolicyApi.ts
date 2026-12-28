import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import type { RootState } from '@/store'
import { gatewayApi } from '@/store/api/gateway'
import type { SetterPolicyRequest } from '../services/readSetterPolicy'
import { loadReader } from './loadReader'
import { readWithChainProvider } from './readWithChainProvider'

// txHistoryTag and customRpc are part of the key so a new transaction or RPC starts a fresh read
export type SetterPolicyArgs = SetterPolicyRequest & { chainId: string; txHistoryTag: string; customRpc?: string }

export const setterPolicyApi = gatewayApi.injectEndpoints({
  endpoints: (builder) => ({
    getSetterPolicy: builder.query<string, SetterPolicyArgs>({
      queryFn: ({ chainId, customRpc, guardAddress, safeAddress, setterSelector }, { getState }) =>
        readWithChainProvider(getState() as RootState, chainId, customRpc, async (provider) => {
          const { readSetterPolicy } = await loadReader(() => import('../services/readSetterPolicy'), ErrorCodes._666)
          return readSetterPolicy(provider, { guardAddress, safeAddress, setterSelector })
        }),
    }),
  }),
})

export const { useGetSetterPolicyQuery } = setterPolicyApi
