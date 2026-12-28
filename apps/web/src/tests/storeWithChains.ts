import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { apiSliceWithChainsConfig, chainsAdapter, chainsInitialState } from '@safe-global/store/gateway'
import { CONFIG_SERVICE_KEY } from '@/config/constants'
import { makeStore } from '@/store'

/** A store whose chain configs are already loaded. */
export const makeStoreWithChains = async (chains: Chain[]) => {
  const store = makeStore()
  await store.dispatch(
    apiSliceWithChainsConfig.util.upsertQueryData(
      'getChainsConfigV2',
      CONFIG_SERVICE_KEY,
      chainsAdapter.setAll(chainsInitialState, chains),
    ),
  )
  return store
}
