import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { logError } from '@/services/exceptions'
import type { RootState } from '@/store'
import { gatewayApi } from '@/store/api/gateway'
import type { SetterPolicyRequest } from '../services/readSetterPolicy'
import { readWithChainProvider } from './readWithChainProvider'

// Loaded on first read: its RPC error helpers pull contract ABIs that a public hook must not
const loadReadSetterPolicy = () =>
  import('../services/readSetterPolicy').then(
    ({ readSetterPolicy }) => readSetterPolicy,
    (error) => {
      logError(ErrorCodes._666, error)
      throw error
    },
  )

// txHistoryTag and customRpc are part of the key so a new transaction or RPC starts a fresh read
export type SetterPolicyArgs = SetterPolicyRequest & { chainId: string; txHistoryTag: string; customRpc?: string }

export const setterPolicyApi = gatewayApi.injectEndpoints({
  endpoints: (builder) => ({
    getSetterPolicy: builder.query<string, SetterPolicyArgs>({
      queryFn: ({ chainId, customRpc, guardAddress, safeAddress, setterSelector }, { getState }) =>
        readWithChainProvider(getState() as RootState, chainId, customRpc, async (provider) => {
          const readSetterPolicy = await loadReadSetterPolicy()
          return readSetterPolicy(provider, { guardAddress, safeAddress, setterSelector })
        }),
    }),
  }),
})

export const { useGetSetterPolicyQuery } = setterPolicyApi
