import { useMemo } from 'react'
import { useBalancesGetSupportedFiatCodesV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/balances'
import type { CurrencySectionProps } from '@safe-global/views/features/spaces/components/SpaceSettings/CurrencySection/CurrencySection'
import { formatCurrencyExact } from '@safe-global/utils/utils/formatNumber'
import { flattenSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import { useIsAdmin } from '../../../../public/hooks/useSpaceMembers'
import { useSpaceSafes } from '../../../../public/hooks/useSpaceSafes'
import { useWorkspaceTotal } from '../../../Dashboard/useWorkspaceTotal'
import { currencyLabel, toCurrencyOptions } from './currencyOptions'
import { useCurrencyChange } from './useCurrencyChange'

const useTotalIn = (currency: string): string | undefined => {
  const { allSafes, isLoading: isSafesLoading } = useSpaceSafes()
  const safeItems = useMemo(() => flattenSafeItems(allSafes), [allSafes])
  // The lower-case code the dashboard uses, so the preview reads its cached balances
  const { total, isLoading } = useWorkspaceTotal(safeItems, currency.toLowerCase())
  return isSafesLoading || isLoading ? undefined : formatCurrencyExact(total, currency)
}

/**
 * Everything the currency section shows once the Workspace currency is known.
 *
 * Args:
 *   spaceId: The Workspace.
 *   current: Its saved currency, as the API returns it (e.g. "EUR").
 *
 * Returns:
 *   The props of the currency section: the options, the pending choice with the total in it,
 *   the confirmation dialog and the handlers.
 */
export const useCurrencySettings = (spaceId: string, current: string): CurrencySectionProps => {
  const isAdmin = useIsAdmin(spaceId)
  const { data: codes } = useBalancesGetSupportedFiatCodesV1Query()
  const change = useCurrencyChange(spaceId, current)
  const preview = useTotalIn(change.selected)
  const currencies = useMemo(() => toCurrencyOptions(codes ?? [current]), [codes, current])

  return {
    isLoading: false,
    canEdit: isAdmin,
    currencies,
    selected: change.selected,
    currentLabel: currencyLabel(current),
    preview,
    isChanged: change.isChanged,
    confirmation: change.isConfirming
      ? {
          currentLabel: currencyLabel(current),
          next: change.selected,
          nextLabel: currencyLabel(change.selected),
          saveFailed: change.saveFailed,
          isSaving: change.isSaving,
        }
      : undefined,
    onSelect: change.select,
    onCancel: change.cancel,
    onSave: change.openConfirmation,
    onCloseConfirmation: change.closeConfirmation,
    onConfirm: change.confirm,
  }
}
