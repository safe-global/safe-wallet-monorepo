import { toast } from 'sonner'

import { act, renderHook } from '@/tests/test-utils'

import { SAMPLE_CURRENCY_HISTORY, SAMPLE_MIXED_CURRENCY_HISTORY } from '../sampleData'
import { useWorkspaceCurrency, type CurrencySettingsScenario } from './useWorkspaceCurrency'

jest.mock('sonner', () => ({ toast: jest.fn() }))

const render = (overrides: Partial<CurrencySettingsScenario> = {}) =>
  renderHook(() =>
    useWorkspaceCurrency({
      isAdmin: true,
      history: SAMPLE_CURRENCY_HISTORY,
      load: 'ready',
      saveOutcome: 'saved',
      ...overrides,
    }),
  )

describe('useWorkspaceCurrency', () => {
  it('offers the 16 supported currencies as "code · name"', () => {
    const { result } = render()

    expect(result.current.currencies).toHaveLength(16)
    expect(result.current.currencies[1]).toEqual({ value: 'EUR', label: 'EUR · Euro' })
    expect(result.current.isChanged).toBe(false)
  })

  it('previews the total in the picked currency', () => {
    const { result } = render()

    act(() => result.current.onSelect('EUR'))

    expect(result.current.previewLabel).toBe('Total balance in EUR')
    expect(result.current.preview).toMatch(/^€/)
    expect(result.current.isChanged).toBe(true)
  })

  it('lists the three effects before the change is made', () => {
    const { result } = render({ pendingCode: 'EUR' })

    act(() => result.current.onSave())

    expect(result.current.confirmation).toMatchObject({
      title: 'Change currency to EUR?',
      transition: 'USD · US dollar → EUR · Euro',
      safeAccounts: 'All 8 Safe accounts show balances in EUR, for every member.',
      reports: 'Reports use EUR for Now and for future month ends.',
      pastMonthEnds: '6 past month ends stay in USD.',
    })
  })

  it('saves the change, adds it to the history and confirms it', () => {
    const { result } = render({ pendingCode: 'EUR', isConfirming: true })

    act(() => result.current.onConfirm())

    expect(result.current.confirmation).toBeUndefined()
    expect(result.current.history.map((entry) => entry.code)).toEqual(['EUR', 'USD'])
    expect(toast).toHaveBeenCalledWith('Workspace currency is now EUR')
  })

  it('keeps the dialog open with an error when saving fails', () => {
    const { result } = render({ pendingCode: 'EUR', isConfirming: true, saveOutcome: 'failed' })

    act(() => result.current.onConfirm())

    expect(result.current.confirmation?.error).toContain('could not be changed')
    expect(result.current.history).toEqual([])
  })

  it('counts the month ends each past currency locks', () => {
    const { result } = render({ history: SAMPLE_MIXED_CURRENCY_HISTORY })

    expect(result.current.history).toEqual([
      expect.objectContaining({ code: 'EUR', period: 'Since 15 October 2026', isCurrent: true }),
      expect.objectContaining({ code: 'USD', period: 'Until 15 October 2026', lockedMonthEnds: '4 month ends locked' }),
    ])
  })
})
