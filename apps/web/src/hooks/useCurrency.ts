import { useSpaceSettingsGetV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { useAppSelector } from '@/store'
import { isAuthenticated, selectIsStoreHydrated } from '@/store/authSlice'
import { selectCurrency } from '@/store/settingsSlice'

export type WorkspaceCurrency = { applies: false } | { applies: true; currency: string | undefined }

type CurrencySources = {
  spaceId: string | null
  isEnabled?: boolean
  isHydrated: boolean
  isSignedIn: boolean
  settings?: { currency: string }
  isError: boolean
}

// The flag or the session is not known yet, so neither currency is safe to fetch in
const isUnknownYet = ({ isEnabled, isHydrated }: CurrencySources): boolean => isEnabled === undefined || !isHydrated

// A failed refetch keeps the loaded currency; only a first load that fails falls back
const hasNoSettings = ({ isSignedIn, isError, settings }: CurrencySources): boolean =>
  !isSignedIn || (isError && !settings)

const toWorkspaceCurrency = (sources: CurrencySources): WorkspaceCurrency => {
  if (!sources.spaceId || sources.isEnabled === false) {
    return { applies: false }
  }
  if (isUnknownYet(sources)) {
    return { applies: true, currency: undefined }
  }
  if (hasNoSettings(sources)) {
    return { applies: false }
  }
  return { applies: true, currency: sources.settings?.currency.toLowerCase() }
}

/** Whether the Workspace currency applies on this page; the one place that lower-cases it. */
export const useWorkspaceCurrency = (): WorkspaceCurrency => {
  const isEnabled = useHasFeature(FEATURES.WORKSPACE_REPORTS)
  const spaceId = useUrlSpaceId()
  const isHydrated = useAppSelector(selectIsStoreHydrated)
  const isSignedIn = useAppSelector(isAuthenticated)
  const { currentData: settings, isError } = useSpaceSettingsGetV1Query(
    { spaceId: spaceId ?? '' },
    { skip: !spaceId || isEnabled !== true || !isSignedIn },
  )

  return toWorkspaceCurrency({ spaceId, isEnabled, isHydrated, isSignedIn, settings, isError })
}

/** The Workspace's currency inside a Workspace, the user's elsewhere; undefined while it loads, so nothing is fetched. */
const useCurrency = (): string | undefined => {
  const userCurrency = useAppSelector(selectCurrency)
  const workspace = useWorkspaceCurrency()
  return workspace.applies ? workspace.currency : userCurrency
}

export default useCurrency
