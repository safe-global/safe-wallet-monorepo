import { getCounterfactualBalance } from '../services/getCounterfactualBalance'
import { useWeb3 } from '@/hooks/wallets/web3ReadOnly'
import type { ExtendedSafeInfo } from '@safe-global/store/slices/SafeInfo/types'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { useCurrentChain } from '@/hooks/useChains'
import type { Balances } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import { getNativeTokenDisplay } from '@safe-global/utils/utils/chains'

export function useCounterfactualBalances(safe: ExtendedSafeInfo, { skip = false } = {}) {
  const web3 = useWeb3()
  const chain = useCurrentChain()
  const safeAddress = safe.address.value
  const isCounterfactual = !safe.deployed
  const showNativeInBalances = chain ? getNativeTokenDisplay(chain).showNativeInBalances : true

  return useAsync<Balances | undefined>(() => {
    if (skip || !chain || !isCounterfactual || !safeAddress) {
      return
    }

    if (!showNativeInBalances) {
      return Promise.resolve(<Balances>{ fiatTotal: '0', items: [] })
    }

    return getCounterfactualBalance(safeAddress, web3, chain)
  }, [skip, chain, safeAddress, web3, isCounterfactual, showNativeInBalances])
}
