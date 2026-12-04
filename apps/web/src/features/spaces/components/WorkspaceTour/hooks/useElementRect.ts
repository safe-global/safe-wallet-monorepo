import { useEffect, useState } from 'react'
import type { SpotlightRect } from '@safe-global/views/features/spaces/components/WorkspaceTour/types'

const toSpotlightRect = (element: Element): SpotlightRect => {
  const { top, left, width, height } = element.getBoundingClientRect()
  const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
  return { top, left, width, height, radius }
}

const isSameRect = (a: SpotlightRect | null, b: SpotlightRect) =>
  a !== null &&
  a.top === b.top &&
  a.left === b.left &&
  a.width === b.width &&
  a.height === b.height &&
  a.radius === b.radius

export const useElementRect = (element: Element | null): SpotlightRect | null => {
  const [rect, setRect] = useState<SpotlightRect | null>(null)

  useEffect(() => {
    if (!element) return

    const measure = () => {
      const next = toSpotlightRect(element)
      setRect((current) => (isSameRect(current, next) ? current : next))
    }
    const resizeObserver = new ResizeObserver(measure)
    // Content added or removed above the element (e.g. a dismissed banner) moves it without resizing it.
    const mutationObserver = new MutationObserver(measure)

    measure()
    resizeObserver.observe(element)
    resizeObserver.observe(document.body)
    mutationObserver.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [element])

  return element ? rect : null
}
