import { toScrimPanels } from '@safe-global/views/features/spaces/components/WorkspaceTour/scrimPanels'

const SQUARE_HOLE = { top: 100, left: 300, width: 600, height: 80, radius: 0 }
const ROUNDED_HOLE = { ...SQUARE_HOLE, radius: 12 }
const SIDEBAR_RIGHT = 240

const cornersOf = (hole: typeof SQUARE_HOLE) => toScrimPanels(hole, 0).slice(4)

describe('toScrimPanels', () => {
  it('covers everything right of the uncovered column when there is no hole', () => {
    expect(toScrimPanels(null, SIDEBAR_RIGHT)).toEqual([{ top: 0, right: 0, bottom: 0, left: SIDEBAR_RIGHT }])
  })

  it('surrounds a square hole with four panels and leaves the hole itself uncovered', () => {
    const panels = toScrimPanels(SQUARE_HOLE, 0)

    expect(panels).toEqual([
      { top: 0, right: 0, left: 0, height: 100 },
      { top: 180, right: 0, bottom: 0, left: 0 },
      { top: 100, left: 0, width: 300, height: 80 },
      { top: 100, right: 0, left: 900, height: 80 },
    ])
  })

  it('starts every panel after the uncovered sidebar column', () => {
    const panels = toScrimPanels(SQUARE_HOLE, SIDEBAR_RIGHT)

    expect(panels.map(({ left }) => left)).toEqual([SIDEBAR_RIGHT, SIDEBAR_RIGHT, SIDEBAR_RIGHT, 900])
    expect(panels[2].width).toBe(SQUARE_HOLE.left - SIDEBAR_RIGHT)
  })

  it('covers each rounded corner of the hole outside its arc', () => {
    expect(cornersOf(ROUNDED_HOLE)).toEqual([
      {
        top: 100,
        left: 300,
        width: 12,
        height: 12,
        maskImage: 'radial-gradient(circle at 100% 100%, transparent 11px, black 12px)',
      },
      {
        top: 100,
        left: 888,
        width: 12,
        height: 12,
        maskImage: 'radial-gradient(circle at 0 100%, transparent 11px, black 12px)',
      },
      {
        top: 168,
        left: 300,
        width: 12,
        height: 12,
        maskImage: 'radial-gradient(circle at 100% 0, transparent 11px, black 12px)',
      },
      {
        top: 168,
        left: 888,
        width: 12,
        height: 12,
        maskImage: 'radial-gradient(circle at 0 0, transparent 11px, black 12px)',
      },
    ])
  })

  it('limits the corner radius to half the shorter side, as CSS does for a pill', () => {
    const pill = { ...SQUARE_HOLE, height: 40, radius: 9999 }

    expect(cornersOf(pill).map(({ width, height }) => [width, height])).toEqual([
      [20, 20],
      [20, 20],
      [20, 20],
      [20, 20],
    ])
  })
})
