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

/** The Workspace total in `currency`; failed when the Safes or their balances cannot be read, never a wrong 0. */
const useTotalIn = (currency: string): { preview?: string; isPreviewFailed: boolean } => {
  const { allSafes, isLoading: isSafesLoading, isError: isSafesError } = useSpaceSafes()
  const safeItems = useMemo(() => flattenSafeItems(allSafes), [allSafes])
  // The lower-case code the dashboard uses, so the preview reads its cached balances
  const { total, isLoading, isError } = useWorkspaceTotal(safeItems, currency.toLowerCase())
  if (isSafesError || isError) {
    return { isPreviewFailed: true }
  }
  if (isSafesLoading || isLoading) {
    return { isPreviewFailed: false }
  }
  return { preview: formatCurrencyExact(total, currency), isPreviewFailed: false }
}

/** Everything the currency section shows once the Workspace currency (e.g. "EUR") is known. */
export const useCurrencySettings = (spaceId: string, current: string): CurrencySectionProps => {
  const isAdmin = useIsAdmin(spaceId)
  const { data: codes } = useBalancesGetSupportedFiatCodesV1Query()
  const change = useCurrencyChange(spaceId, current)
  const { preview, isPreviewFailed } = useTotalIn(change.selected)
  const currencies = useMemo(() => toCurrencyOptions(codes ?? [current]), [codes, current])

  return {
    isLoading: false,
    canEdit: isAdmin,
    currencies,
    selected: change.selected,
    currentLabel: currencyLabel(current),
    preview,
    isPreviewFailed,
    isChanged: change.isChanged,
    confirmation: change.isConfirming
      ? {
          currentLabel: currencyLabel(current),
          next: change.selected,
          nextLabel: currencyLabel(change.selected),
          saveError: change.saveError,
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
