import { useSpaceSettingsGetV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { useHasFeature } from '@/hooks/useChains'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { useAppSelector } from '@/store'
import { isAuthenticated, selectIsStoreHydrated } from '@/store/authSlice'
import { selectCurrency } from '@/store/settingsSlice'

export type WorkspaceCurrency = { applies: false } | { applies: true; currency: string | undefined }

/**
 * Whether the Workspace currency applies on this page; the one place that lower-cases it.
 *
 * Returns:
 *   `applies: false` outside a Workspace, with the flag off or when its settings cannot be read;
 *   otherwise `applies: true` with the lower-case currency, undefined while it loads.
 */
export const useWorkspaceCurrency = (): WorkspaceCurrency => {
  const isEnabled = useHasFeature(FEATURES.WORKSPACE_REPORTS)
  const spaceId = useUrlSpaceId()
  const isHydrated = useAppSelector(selectIsStoreHydrated)
  const isSignedIn = useAppSelector(isAuthenticated)
  const { currentData: settings, isError } = useSpaceSettingsGetV1Query(
    { spaceId: spaceId ?? '' },
    { skip: !spaceId || isEnabled !== true || !isSignedIn },
  )

  if (!spaceId || isEnabled === false) return { applies: false }
  // The flag or the session is not known yet, so neither currency is safe to fetch in
  if (isEnabled === undefined || !isHydrated) return { applies: true, currency: undefined }
  // A failed refetch keeps the loaded currency; only a first load that fails falls back
  if (!isSignedIn || (isError && !settings)) return { applies: false }
  return { applies: true, currency: settings?.currency.toLowerCase() }
}

/**
 * The fiat currency to show values in: the Workspace's inside a Workspace, the user's elsewhere.
 *
 * Returns:
 *   The lower-case currency code, or undefined while it loads, so callers fetch nothing yet.
 */
const useCurrency = (): string | undefined => {
  const userCurrency = useAppSelector(selectCurrency)
  const workspace = useWorkspaceCurrency()
  return workspace.applies ? workspace.currency : userCurrency
}

export default useCurrency
