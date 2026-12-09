import { useMemo } from 'react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { SpaceAssetsToolbarProps } from '@safe-global/views/features/spaces/components/SpaceAssets/SpaceAssetsToolbar'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import useChains from '@/hooks/useChains'
import { useAppDispatch, useAppSelector } from '@/store'
import { selectHideDust, selectTokenList, setHideDust, setTokenList, TOKEN_LISTS } from '@/store/settingsSlice'
import { DUST_THRESHOLD } from '@/config/constants'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import { trackEvent } from '@/services/analytics'
import { ASSETS_EVENTS } from '@/services/analytics/events/assets'
import { isTrustedTokenList } from '@/utils/tokenList'
import { NO_ASSETS_FILTERS, type AssetsFilters, type AssetsSafe } from './utils'

const toggle = <T>(values: T[], value: T, isSame: (a: T, b: T) => boolean = Object.is): T[] =>
  values.some((current) => isSame(current, value))
    ? values.filter((current) => !isSame(current, value))
    : [...values, value]

/** The toolbar's options: every Safe with its network count, and every network with its Safe count */
export const useAssetsToolbar = (
  safes: AssetsSafe[],
  filters: AssetsFilters,
  onChange: (filters: AssetsFilters) => void,
): Omit<SpaceAssetsToolbarProps, 'search'> => {
  const getName = useSafeNameResolver()
  const { configs } = useChains()
  const tokenList = useAppSelector(selectTokenList)
  const hideDust = useAppSelector(selectHideDust)
  const dispatch = useAppDispatch()

  return useMemo(() => {
    const safeOptions = safes.map(({ address, chainIds }) => ({
      safeAddress: address,
      name: getName(address, chainIds[0]),
      count: chainIds.length,
      checked: filters.safes.some((safe) => sameAddress(safe, address)),
    }))

    const chainIds = [...new Set(safes.flatMap((safe) => safe.chainIds))]
    const networkOptions = chainIds.map((chainId) => {
      const chain = configs.find((config) => config.chainId === chainId)
      return {
        chainId,
        name: chain?.chainName ?? chainId,
        logoUri: chain?.chainLogoUri,
        count: safes.filter((safe) => safe.chainIds.includes(chainId)).length,
        checked: filters.chainIds.includes(chainId),
      }
    })

    const canHideSpam = chainIds.some((chainId) => {
      const chain = configs.find((config) => config.chainId === chainId)
      return !!chain && isTrustedTokenList(chain, TOKEN_LISTS.TRUSTED)
    })

    return {
      tokens: {
        hideDust,
        onToggleHideDust: (checked: boolean) => dispatch(setHideDust(checked)),
        hideDustHint: 'Hide tokens with a value less than $' + DUST_THRESHOLD,
        allTokens: canHideSpam
          ? {
              showAll: tokenList === TOKEN_LISTS.ALL,
              onToggleShowAll: (showAll: boolean) => {
                dispatch(setTokenList(showAll ? TOKEN_LISTS.ALL : TOKEN_LISTS.TRUSTED))
                trackEvent(showAll ? ASSETS_EVENTS.SHOW_ALL_TOKENS : ASSETS_EVENTS.SHOW_DEFAULT_TOKENS)
              },
              learnMoreHref: HelpCenterArticle.SPAM_TOKENS,
            }
          : undefined,
      },
      safe: {
        options: safeOptions,
        note: 'Sorted as in your Safe accounts',
        onToggle: (address: string) =>
          onChange({ ...filters, safes: toggle(filters.safes, address, (a, b) => sameAddress(a, b)) }),
      },
      network: {
        options: networkOptions,
        onToggle: (chainId: string) => onChange({ ...filters, chainIds: toggle(filters.chainIds, chainId) }),
      },
      chips: {
        safes: filters.safes.map((address) => ({
          safeAddress: address,
          name: safeOptions.find((option) => sameAddress(option.safeAddress, address))?.name || shortenAddress(address),
        })),
        networkNames: networkOptions.filter(({ checked }) => checked).map(({ name }) => name),
      },
      onRemove: (filter) => onChange({ ...filters, [filter]: [] }),
      onClear: () => onChange(NO_ASSETS_FILTERS),
    }
  }, [safes, filters, onChange, getName, configs, tokenList, hideDust, dispatch])
}
