import { act, renderHook } from '@/tests/test-utils'

import { useReportCurrency } from './useReportCurrency'

describe('useReportCurrency', () => {
  it('starts on US dollars and offers the 16 supported currencies', () => {
    const { result } = renderHook(() => useReportCurrency())

    expect(result.current.currency).toBe('USD')
    expect(result.current.currencies).toHaveLength(16)
  })

  it('switches to the chosen currency', () => {
    const { result } = renderHook(() => useReportCurrency())

    act(() => result.current.onCurrencyChange('EUR'))

    expect(result.current.selected.code).toBe('EUR')
  })

  it('falls back to US dollars when the code is not supported', () => {
    const { result } = renderHook(() => useReportCurrency())

    act(() => result.current.onCurrencyChange('LINK'))

    expect(result.current.selected.code).toBe('USD')
  })
})
