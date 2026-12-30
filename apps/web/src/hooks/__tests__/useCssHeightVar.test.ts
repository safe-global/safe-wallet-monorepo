import type { Mock } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useCssHeightVar } from '../useCssHeightVar'

const CSS_VAR = '--topbar-height'

const makeNode = (height: number): HTMLDivElement => {
  const node = document.createElement('div')
  Object.defineProperty(node, 'offsetHeight', { configurable: true, value: height })
  return node
}

const readVar = () => document.documentElement.style.getPropertyValue(CSS_VAR)

describe('useCssHeightVar', () => {
  let observeMock: Mock
  let disconnectMock: Mock
  let resizeCallback: ResizeObserverCallback
  const originalResizeObserver = globalThis.ResizeObserver

  beforeEach(() => {
    observeMock = vi.fn()
    disconnectMock = vi.fn()
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = vi.fn(function (
      cb: ResizeObserverCallback,
    ) {
      resizeCallback = cb
      return { observe: observeMock, unobserve: vi.fn(), disconnect: disconnectMock }
    })
  })

  afterEach(() => {
    document.documentElement.style.removeProperty(CSS_VAR)
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = originalResizeObserver
    vi.clearAllMocks()
  })

  it('publishes the node height to the CSS variable and observes it', () => {
    const { result } = renderHook(() => useCssHeightVar(CSS_VAR))
    const node = makeNode(88)

    result.current(node)

    expect(readVar()).toBe('88px')
    expect(observeMock).toHaveBeenCalledWith(node)
  })

  it('updates the variable when the observed element resizes', () => {
    const { result } = renderHook(() => useCssHeightVar(CSS_VAR))
    const node = makeNode(88)
    result.current(node)

    Object.defineProperty(node, 'offsetHeight', { configurable: true, value: 148 })
    resizeCallback([], {} as ResizeObserver)

    expect(readVar()).toBe('148px')
  })

  it('removes the variable and disconnects when the node detaches', () => {
    const { result } = renderHook(() => useCssHeightVar(CSS_VAR))
    result.current(makeNode(88))

    result.current(null)

    expect(disconnectMock).toHaveBeenCalledTimes(1)
    expect(readVar()).toBe('')
  })

  it('rebinds to a new node, disconnecting the previous observer', () => {
    const { result } = renderHook(() => useCssHeightVar(CSS_VAR))
    result.current(makeNode(88))

    result.current(makeNode(120))

    expect(disconnectMock).toHaveBeenCalledTimes(1)
    expect(readVar()).toBe('120px')
  })

  it('keeps the static default when ResizeObserver is unavailable', () => {
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = undefined
    const { result } = renderHook(() => useCssHeightVar(CSS_VAR))

    result.current(makeNode(88))

    expect(readVar()).toBe('')
    expect(observeMock).not.toHaveBeenCalled()
  })

  it('publishes to whichever variable it is given', () => {
    const { result } = renderHook(() => useCssHeightVar('--page-header-height'))

    result.current(makeNode(84))

    expect(document.documentElement.style.getPropertyValue('--page-header-height')).toBe('84px')
    document.documentElement.style.removeProperty('--page-header-height')
  })
})
