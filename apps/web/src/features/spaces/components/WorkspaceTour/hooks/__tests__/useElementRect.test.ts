import { faker } from '@faker-js/faker'
import { act, renderHook } from '@/tests/test-utils'
import { useElementRect } from '../useElementRect'

const BANNER_HEIGHT = 120

const renderBannerAboveTarget = () => {
  const banner = document.createElement('div')
  const target = document.createElement('div')
  const page = document.createElement('main')
  page.append(banner, target)
  document.body.append(page)
  const width = faker.number.int({ min: 100, max: 800 })
  target.getBoundingClientRect = () => {
    const top = banner.isConnected ? BANNER_HEIGHT : 0
    return DOMRect.fromRect({ x: 0, y: top, width, height: 40 })
  }
  return { banner, target }
}

describe('useElementRect', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('follows the element when content above it is removed', async () => {
    const { banner, target } = renderBannerAboveTarget()
    const { result } = renderHook(() => useElementRect(target))

    await act(async () => {
      banner.remove()
    })

    expect(result.current?.top).toBe(0)
  })

  it('keeps the same rect object when a mutation does not move the element', async () => {
    const { target } = renderBannerAboveTarget()
    const { result } = renderHook(() => useElementRect(target))
    const initial = result.current

    await act(async () => {
      document.body.appendChild(document.createElement('span'))
    })

    expect(result.current).toBe(initial)
  })
})
