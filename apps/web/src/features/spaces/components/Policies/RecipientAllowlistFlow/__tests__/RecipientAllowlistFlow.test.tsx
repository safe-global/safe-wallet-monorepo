import type * as ContextModule from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { Mock, MockedFunction } from 'vitest'
import { Children } from 'react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, fakerChecksummedAddress, render, screen, waitFor } from '@/tests/test-utils'
import { OperationType } from '@safe-global/types-kit'
import type { SafeScope } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { TxFlow, type SubmitCallback } from '@/components/tx-flow/TxFlow'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { TxFlowType } from '@/services/analytics/types'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import ReviewRecipientAllowlist from '../ReviewStep'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import { mockActiveAllowlist } from '../../../../public/utils/allowlistPolicies'
import RecipientAllowlistFlow from '..'

vi.mock('@/components/tx-flow/TxFlow', () => ({
  TxFlow: vi.fn(({ children }: { children: React.ReactNode }) => <div data-testid="tx-flow">{children}</div>),
}))
vi.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', async () => {
  const { SafeScopeContext } = await vi.importActual<typeof ContextModule>(
    '@safe-global/views/components/tx-flow/safe-scope/context',
  )
  return {
    SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: unknown }) => (
      <SafeScopeContext.Provider value={{ scope: mockScope, setScope: vi.fn(), clearScope: vi.fn() }}>
        <div data-testid="safe-scope" data-initial={initial === undefined ? 'none' : 'set'}>
          {children}
        </div>
      </SafeScopeContext.Provider>
    ),
  }
})
vi.mock('../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: vi.fn() }))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))
vi.mock('../CreateStep', () => ({
  default: ({ onEditAllowlist }: { onEditAllowlist: (policy: ActiveAllowlistPolicy) => void }) => {
    mockEditAllowlist = onEditAllowlist
    return <div data-testid="create-step" />
  },
}))
vi.mock('../EditFlow', () => ({
  EditRecipientAllowlistInScope: (props: { policy: ActiveAllowlistPolicy; onSubmit?: SubmitCallback }) => {
    mockEditFlow(props)
    return <div data-testid="edit-flow" data-policy={props.policy.id} />
  },
}))

let mockEditAllowlist: (policy: ActiveAllowlistPolicy) => void
const mockEditFlow = vi.fn()

const CHAIN_ID = '11155111'
const SAFE = fakerChecksummedAddress()
const SPACE_ID = faker.string.numeric(4)
const mockScope: SafeScope = {
  chainId: CHAIN_ID,
  safeAddress: SAFE,
  scopeKey: `${CHAIN_ID}:${SAFE}`,
  safeLoaded: true,
  safeLoading: false,
}

const mockTxFlow = TxFlow as MockedFunction<typeof TxFlow>
const posted: Array<{ params: Record<string, unknown>; body: unknown }> = []

describe('RecipientAllowlistFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    posted.length = 0
    server.use(
      http.post(
        `${GATEWAY_URL}/v1/spaces/:spaceId/chains/:chainId/safes/:safeAddress/policies/requests`,
        async ({ request, params }) => {
          posted.push({ params, body: await request.json() })
          return HttpResponse.json({ root: faker.string.hexadecimal({ length: 64 }) }, { status: 201 })
        },
      ),
    )
    ;(useCurrentSpaceId as Mock).mockReturnValue(SPACE_ID)
  })

  it('starts on the Create step with no Safe picked', () => {
    render(<RecipientAllowlistFlow />)

    expect(screen.getByTestId('safe-scope')).toHaveAttribute('data-initial', 'none')
    expect(screen.getByTestId('create-step')).toBeInTheDocument()
  })

  it('reports its steps under its own flow type', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({ eventCategory: TxFlowType.SETUP_SPACE_RECIPIENT_ALLOWLIST })
  })

  it('stores its configuration requests once signed, and is not batchable', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0]).toMatchObject({ onSubmit: expect.any(Function), isBatchable: false })
  })

  it('stores the requests, once signed, for the Safe picked in its scope', async () => {
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const request: PolicyConfigurationRequest = {
      configurations: [
        {
          target: fakerChecksummedAddress(),
          selector: faker.string.hexadecimal({ length: 8, casing: 'lower' }),
          operation: OperationType.Call,
          policy: fakerChecksummedAddress(),
          data: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
        },
      ],
      root: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
    }
    render(<RecipientAllowlistFlow />)
    const { onSubmit, initialData } = mockTxFlow.mock.calls[0][0]

    act(() =>
      onSubmit?.({
        txId: `multisig_${SAFE}_${safeTxHash}`,
        isExecuted: false,
        data: { ...initialData!, configurationRequests: [request] },
      }),
    )

    await waitFor(() =>
      expect(posted).toEqual([
        {
          params: { spaceId: SPACE_ID, chainId: CHAIN_ID, safeAddress: SAFE },
          body: { configurations: request.configurations, safeTxHash },
        },
      ]),
    )
  })

  it.each([false, true])(
    'tracks the signed setup once, with the chain of the Safe picked, executed: %s',
    (isExecuted) => {
      render(<RecipientAllowlistFlow />)
      const { onSubmit, initialData } = mockTxFlow.mock.calls[0][0]

      act(() => onSubmit?.({ txId: 'tx', isExecuted, data: initialData }))

      expect(trackEvent).toHaveBeenCalledTimes(1)
      expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.RECIPIENT_ALLOWLIST_TX_SIGNED, {
        [MixpanelEventParams.CHAIN_ID]: CHAIN_ID,
        [MixpanelEventParams.IS_EXECUTED]: isExecuted,
      })
    },
  )

  it('reviews through the allowlist review step', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0].ReviewTransactionComponent).toBe(ReviewRecipientAllowlist)
  })

  it('should, before the review, pass TxFlow the Create step alone', () => {
    render(<RecipientAllowlistFlow />)

    expect(Children.toArray(mockTxFlow.mock.calls[0][0].children)).toHaveLength(1)
  })

  it('should, when it starts, seed the flow with one empty token card and no rules', () => {
    render(<RecipientAllowlistFlow />)

    expect(mockTxFlow.mock.calls[0][0].initialData).toEqual({
      entries: [{ id: expect.any(String), recipients: [] }],
      rules: [],
    })
  })

  it('should, when the Safe picked has a live allowlist, turn into the edit of that allowlist in the same Safe scope', () => {
    const live = mockActiveAllowlist()
    render(<RecipientAllowlistFlow />)

    act(() => mockEditAllowlist(live))

    expect(screen.getByTestId('edit-flow')).toHaveAttribute('data-policy', live.id)
    expect(screen.queryByTestId('create-step')).not.toBeInTheDocument()
    expect(screen.getByTestId('safe-scope')).toContainElement(screen.getByTestId('edit-flow'))
  })

  it('should, once the setup is signed, tell the caller which transaction was submitted', () => {
    const txId = `multisig_${SAFE}_${faker.string.hexadecimal({ length: 64, casing: 'lower' })}`
    const onSubmit = vi.fn()
    render(<RecipientAllowlistFlow onSubmit={onSubmit} />)
    const { initialData } = mockTxFlow.mock.calls[0][0]

    act(() => mockTxFlow.mock.calls[0][0].onSubmit?.({ txId, isExecuted: true, data: initialData }))

    expect(onSubmit).toHaveBeenCalledWith({ txId, isExecuted: true })
  })

  it('should, when the setup turned into the edit of a live allowlist, tell the caller which transaction the edit submitted', () => {
    const txId = `multisig_${SAFE}_${faker.string.hexadecimal({ length: 64, casing: 'lower' })}`
    const onSubmit = vi.fn()
    render(<RecipientAllowlistFlow onSubmit={onSubmit} />)
    act(() => mockEditAllowlist(mockActiveAllowlist()))

    mockEditFlow.mock.lastCall?.[0].onSubmit?.({ txId, isExecuted: false })

    expect(onSubmit).toHaveBeenCalledWith({ txId, isExecuted: false })
  })

  it('names the policy in the subtitle', () => {
    render(<RecipientAllowlistFlow />)
    render(<>{mockTxFlow.mock.calls[0][0].subtitle}</>)

    expect(screen.getByText('Allowlist')).toBeInTheDocument()
  })
})
