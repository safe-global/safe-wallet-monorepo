import { useEffect, useRef } from 'react'
import { trackEvent } from '@/services/analytics'
import type { AnalyticsEvent } from './types'

/** Sends the event once, when `ready` first becomes true, with the params of that render. */
export const useTrackOnce = (event: AnalyticsEvent, params?: Record<string, unknown>, ready = true) => {
  const hasTracked = useRef(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, with the values of that moment
  useEffect(() => {
    if (!ready || hasTracked.current) {
      return
    }
    hasTracked.current = true
    trackEvent(event, params)
  }, [ready])
}
