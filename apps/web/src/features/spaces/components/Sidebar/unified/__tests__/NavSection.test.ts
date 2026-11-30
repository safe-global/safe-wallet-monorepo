import { act, renderHook } from '@testing-library/react'
import { useSectionOpen } from '../NavSection'

describe('useSectionOpen', () => {
  it('starts open and shares a closed section between every place that reads it', () => {
    const sidebar = renderHook(() => useSectionOpen('safes'))
    const drawer = renderHook(() => useSectionOpen('safes'))
    const other = renderHook(() => useSectionOpen('defi'))

    expect(sidebar.result.current[0]).toBe(true)

    act(() => sidebar.result.current[1](false))

    expect(drawer.result.current[0]).toBe(false)
    expect(other.result.current[0]).toBe(true)

    act(() => drawer.result.current[1](true))

    expect(sidebar.result.current[0]).toBe(true)
  })

  it('keeps a section closed for a sidebar that mounts later', () => {
    const first = renderHook(() => useSectionOpen('workspace'))
    act(() => first.result.current[1](false))
    first.unmount()

    expect(renderHook(() => useSectionOpen('workspace')).result.current[0]).toBe(false)
  })
})
