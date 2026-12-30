import type { MockedFunction } from 'vitest'
import { render, screen, fireEvent } from '@/tests/test-utils'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { useSafeShieldForAddressPoisoning } from '@/features/safe-shield/public/hooks/useSafeShield'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { useSpendingLimitSafeAccounts } from '../../hooks/useSpendingLimitSafeAccounts'
import {
  createDefaultFormValues,
  createEmptyLimit,
  type SpendingLimitPolicyFormValues,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/types'
import type { SpendingLimitPolicyFormProps } from '../SpendingLimitPolicyForm'
import CreateSpendingLimitPolicy from '..'

const SAFE_A = '0xAAAAaaaaAAaaaaAAAaAAaaaAaAaaaaaAAAaaAAaA'
const SPENDER = '0x1234567890123456789012345678901234567890'

vi.mock('../../hooks/useSpendingLimitSafeAccounts', () => ({ useSpendingLimitSafeAccounts: vi.fn() }))
vi.mock('@/features/safe-shield/public/hooks/useSafeShield', async () => ({
  ...(await vi.importActual('@/features/safe-shield/public/hooks/useSafeShield')),
  useSafeShieldForAddressPoisoning: vi.fn(),
}))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

// The form has its own suite; here only the wiring between flow context, scope and form is under test.
vi.mock('../SpendingLimitPolicyForm', () => ({
  default: (props: SpendingLimitPolicyFormProps) => (
    <div
      data-testid="form"
      data-scope-key={props.scopeKey ?? ''}
      data-accounts={props.accounts.length}
      data-default-safe={props.defaultValues.safe}
      data-default-spenders={props.defaultValues.spenders.length}
    >
      <button type="button" onClick={() => props.onSafeChange('1', SAFE_A)}>
        pick safe
      </button>
      <button type="button" onClick={() => props.onSpendersChange?.([SPENDER])}>
        type spender
      </button>
      <button type="button" onClick={() => props.onSubmit({ ...props.defaultValues, safe: `1:${SAFE_A}` })}>
        submit
      </button>
      <button
        type="button"
        onClick={() =>
          props.onSubmit({
            safe: `137:${SAFE_A}`,
            spenders: [
              { address: SPENDER, limits: [createEmptyLimit(), createEmptyLimit()] },
              { address: SAFE_A, limits: [createEmptyLimit()] },
            ],
          })
        }
      >
        submit two spenders
      </button>
    </div>
  ),
}))

const mockUseAccounts = useSpendingLimitSafeAccounts as MockedFunction<typeof useSpendingLimitSafeAccounts>
const mockPoisoning = useSafeShieldForAddressPoisoning as MockedFunction<typeof useSafeShieldForAddressPoisoning>

const renderStep = ({ data, scopeKey }: { data?: SpendingLimitPolicyFormValues; scopeKey?: string } = {}) => {
  const onNext = vi.fn()
  const setScope = vi.fn()
  const context: TxFlowContextType<SpendingLimitPolicyFormValues> = { ...initialContext, data, onNext }
  render(
    <SafeScopeContext.Provider
      value={{
        scope: scopeKey
          ? {
              chainId: '1',
              safeAddress: SAFE_A,
              scopeKey: scopeKey as `${string}:${string}`,
              safeLoaded: false,
              safeLoading: true,
            }
          : undefined,
        setScope,
        clearScope: vi.fn(),
      }}
    >
      <TxFlowContext.Provider value={context as TxFlowContextType}>
        <CreateSpendingLimitPolicy isCalloutDismissed={false} onDismissCallout={vi.fn()} />
      </TxFlowContext.Provider>
    </SafeScopeContext.Provider>,
  )
  return { onNext, setScope }
}

describe('CreateSpendingLimitPolicy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseAccounts.mockReturnValue({
      accounts: [],
      isLoading: false,
      isError: false,
      hasWallet: true,
      signersOnly: false,
      refetch: vi.fn(),
    })
  })

  it('moves the SafeScope when the form picks a Safe', () => {
    const { setScope } = renderStep()

    fireEvent.click(screen.getByRole('button', { name: 'pick safe' }))

    expect(setScope).toHaveBeenCalledWith('1', SAFE_A)
  })

  it('hands the flow data and the scope key to the form and continues with the submitted values', () => {
    const data = { ...createDefaultFormValues(), safe: `1:${SAFE_A}` }
    const { onNext } = renderStep({ data, scopeKey: `1:${SAFE_A}` })

    const form = screen.getByTestId('form')
    expect(form).toHaveAttribute('data-scope-key', `1:${SAFE_A}`)
    // Stored data round-trips into defaultValues — this is what keeps step-1 input when Back is pressed.
    expect(form).toHaveAttribute('data-default-safe', `1:${SAFE_A}`)
    expect(form).toHaveAttribute('data-default-spenders', '1')
    fireEvent.click(screen.getByRole('button', { name: 'submit' }))

    expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ safe: `1:${SAFE_A}` }))
  })

  it('falls back to createDefaultFormValues when the flow has no stored data yet', () => {
    renderStep()

    expect(screen.getByTestId('form')).toHaveAttribute('data-default-safe', '')
  })

  it('registers the typed spender addresses for the address-poisoning check', () => {
    renderStep()

    fireEvent.click(screen.getByRole('button', { name: 'type spender' }))

    expect(mockPoisoning).toHaveBeenLastCalledWith([SPENDER])
  })

  it('tracks the set policy with its chain, spender count and limit count on Next', () => {
    const { onNext } = renderStep()

    fireEvent.click(screen.getByRole('button', { name: 'submit two spenders' }))

    expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.SPENDING_LIMIT_SET, {
      [MixpanelEventParams.CHAIN_ID]: '137',
      [MixpanelEventParams.SPENDER_COUNT]: 2,
      [MixpanelEventParams.LIMIT_COUNT]: 3,
    })
    expect(onNext).toHaveBeenCalledTimes(1)
  })
})
