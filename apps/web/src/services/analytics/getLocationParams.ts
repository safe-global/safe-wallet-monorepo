import { MixpanelEventParams, TrackingLocation } from './mixpanel-events'

/** The Mixpanel params that tell a Workspace surface from a Safe one; only the former carries `workspace_id`. */
export const getLocationParams = (location: TrackingLocation, spaceId: string | null): Record<string, unknown> => ({
  [MixpanelEventParams.LOCATION]: location,
  ...(location === TrackingLocation.WORKSPACE && { workspace_id: spaceId }),
})
