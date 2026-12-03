import { toast } from 'sonner'

import { act, renderHook, waitFor } from '@/tests/test-utils'

import { useCopyValue } from './useCopyValue'

jest.mock('sonner', () => ({ toast: jest.fn() }))

describe('useCopyValue', () => {
  it('writes the plain number to the clipboard and confirms it in a toast', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { result } = renderHook(() => useCopyValue())

    act(() => result.current.onCopy('18558546.50'))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('18558546.50'))
    expect(toast).toHaveBeenCalledWith('Copied 18558546.50')
  })
})
