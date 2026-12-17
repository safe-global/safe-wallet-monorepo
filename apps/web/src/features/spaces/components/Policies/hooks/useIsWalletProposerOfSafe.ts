import useProposers, { hasDelegate } from '@/hooks/useProposers'
import useWallet from '@/hooks/wallets/useWallet'

/** Undefined until the proposers of the Safe have loaded. */
export const useIsWalletProposerOfSafe = (
  safe: { chainId: string; address: string },
  { skip = false }: { skip?: boolean } = {},
): boolean | undefined => {
  const wallet = useWallet()
  const { currentData } = useProposers(safe, { skip: skip || !wallet })

  return currentData ? hasDelegate(currentData, wallet?.address) : undefined
}
