import type { JsonRpcProvider } from 'ethers'
import { apiSliceWithChainsConfig, chainsAdapter } from '@safe-global/store/gateway'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { CONFIG_SERVICE_KEY } from '@/config/constants'
import type { AppDispatch } from '@/store'
import { getReadOnlyProvider } from '@/hooks/wallets/getReadOnlyProvider'

// Waits for a chain list request that is still running, and starts a failed one again
const loadChain = async (dispatch: AppDispatch, chainId: string) => {
  const { data: chains } = await dispatch(
    apiSliceWithChainsConfig.endpoints.getChainsConfigV2.initiate(CONFIG_SERVICE_KEY, { subscribe: false }),
  )
  return chains ? chainsAdapter.getSelectors().selectById(chains, chainId) : undefined
}

export const readWithChainProvider = async <T>(
  dispatch: AppDispatch,
  chainId: string,
  customRpc: string | undefined,
  read: (provider: JsonRpcProvider) => Promise<T>,
): Promise<{ data: T } | { error: Error }> => {
  const chain = await loadChain(dispatch, chainId)
  if (!chain) {
    return { error: new Error('Chain config not found') }
  }

  try {
    const provider = await getReadOnlyProvider(chain, customRpc)
    if (!provider) {
      return { error: new Error('No RPC is configured for this chain') }
    }
    return { data: await read(provider) }
  } catch (error) {
    return { error: asError(error) }
  }
}
