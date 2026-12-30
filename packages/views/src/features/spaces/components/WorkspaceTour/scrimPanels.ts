import type { CSSProperties } from 'react'
import type { SpotlightRect } from '@safe-global/views/features/spaces/components/WorkspaceTour/types'

export type ScrimPanel = Pick<CSSProperties, 'top' | 'right' | 'bottom' | 'left' | 'width' | 'height' | 'maskImage'>

// Each corner panel has a quarter circle cut out, so the scrim follows the hole's rounded corners.
const toCornerPanels = (hole: SpotlightRect): ScrimPanel[] => {
  // CSS shrinks a border radius that is larger than half the shorter side, e.g. on a pill.
  const radius = Math.min(hole.radius, hole.width / 2, hole.height / 2)
  if (radius <= 0) return []

  const right = hole.left + hole.width - radius
  const bottom = hole.top + hole.height - radius
  const corner = (top: number, left: number, arcCentre: string): ScrimPanel => ({
    top,
    left,
    width: radius,
    height: radius,
    maskImage: `radial-gradient(circle at ${arcCentre}, transparent ${radius - 1}px, black ${radius}px)`,
  })

  return [
    corner(hole.top, hole.left, '100% 100%'),
    corner(hole.top, right, '0 100%'),
    corner(bottom, hole.left, '100% 0'),
    corner(bottom, right, '0 0'),
  ]
}

export const toScrimPanels = (hole: SpotlightRect | null, uncoveredLeft: number): ScrimPanel[] => {
  if (!hole) {
    return [{ top: 0, right: 0, bottom: 0, left: uncoveredLeft }]
  }

  const holeRight = hole.left + hole.width
  const holeBottom = hole.top + hole.height
  return [
    { top: 0, right: 0, left: uncoveredLeft, height: hole.top },
    { top: holeBottom, right: 0, bottom: 0, left: uncoveredLeft },
    { top: hole.top, left: uncoveredLeft, width: Math.max(hole.left - uncoveredLeft, 0), height: hole.height },
    { top: hole.top, right: 0, left: holeRight, height: hole.height },
    ...toCornerPanels(hole),
  ]
}
