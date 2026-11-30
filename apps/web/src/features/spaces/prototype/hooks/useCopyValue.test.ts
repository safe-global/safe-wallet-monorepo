import { act, renderHook, waitFor } from '@/tests/test-utils'

import { useCopyValue } from './useCopyValue'

describe('useCopyValue', () => {
  it('writes the value to the clipboard and reports it as copied', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { result } = renderHook(() => useCopyValue())

    act(() => result.current.onCopy('18558546.50'))

    await waitFor(() => expect(result.current.copiedValue).toBe('18558546.50'))
    expect(writeText).toHaveBeenCalledWith('18558546.50')
  })
})
