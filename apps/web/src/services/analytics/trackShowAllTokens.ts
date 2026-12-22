import { trackEvent } from '@/services/analytics'
import { ASSETS_EVENTS, ASSETS_LABELS } from './events/assets'
import { getLocationParams } from './getLocationParams'
import { MixpanelEventParams, type TrackingLocation } from './mixpanel-events'

export const trackShowAllTokens = (showAll: boolean, location: TrackingLocation, spaceId: string | null): void => {
  // The GA actions have always named the state left, not the one chosen
  const event = showAll ? ASSETS_EVENTS.SHOW_DEFAULT_TOKENS : ASSETS_EVENTS.SHOW_ALL_TOKENS

  trackEvent(
    { ...event, label: ASSETS_LABELS[location] },
    { ...getLocationParams(location, spaceId), [MixpanelEventParams.SHOW_ALL_TOKENS]: showAll },
  )
}
