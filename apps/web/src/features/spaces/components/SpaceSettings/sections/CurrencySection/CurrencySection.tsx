import type { ReactElement } from 'react'
import { useSpaceSettingsGetV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import {
  CurrencySection as CurrencySectionView,
  CurrencySectionLoadFailed,
  type CurrencySectionProps,
} from '@safe-global/views/features/spaces/components/SpaceSettings/CurrencySection/CurrencySection'
import { useAppSelector } from '@/store'
import { isAuthenticated } from '@/store/authSlice'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { useIsAdmin } from '../../../../public/hooks/useSpaceMembers'
import { useCurrencySettings } from './useCurrencySettings'

const noop = () => undefined

const loadingProps = (canEdit: boolean): CurrencySectionProps => ({
  isLoading: true,
  canEdit,
  currencies: [],
  selected: '',
  currentLabel: '',
  isChanged: false,
  onSelect: noop,
  onCancel: noop,
  onSave: noop,
  onCloseConfirmation: noop,
  onConfirm: noop,
})

const LoadedCurrencySection = ({ spaceId, current }: { spaceId: string; current: string }): ReactElement => (
  <CurrencySectionView {...useCurrencySettings(spaceId, current)} />
)

const CurrencySection = (): ReactElement => {
  const spaceId = useCurrentSpaceId()
  const isSignedIn = useAppSelector(isAuthenticated)
  const isAdmin = useIsAdmin()
  const { currentData: settings, isError } = useSpaceSettingsGetV1Query(
    { spaceId: spaceId ?? '' },
    { skip: !isSignedIn || !spaceId },
  )

  if (isError) {
    return <CurrencySectionLoadFailed />
  }
  if (!spaceId || !settings) {
    return <CurrencySectionView {...loadingProps(isAdmin)} />
  }
  return <LoadedCurrencySection spaceId={spaceId} current={settings.currency} />
}

export default CurrencySection
