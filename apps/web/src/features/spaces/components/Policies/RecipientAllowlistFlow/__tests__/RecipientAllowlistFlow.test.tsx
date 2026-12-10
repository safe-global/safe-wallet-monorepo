import { Children } from 'react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, fakerChecksummedAddress, render, screen, waitFor } from '@/tests/test-utils'
import { OperationType } from '@safe-global/types-kit'
import type { SafeScope } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { TxFlow } from '@/components/tx-flow/TxFlow'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { useCurrentSpaceId } from '../../../../public/hooks/useCurrentSpaceId'
import { TxFlowType } from '@/services/analytics/types'
import ReviewRecipientAllowlist from '../ReviewStep'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import { mockActiveAllowlist } from '../../../../public/utils/allowlistPolicies'
import RecipientAllowlistFlow from '..'

jest.mock('@/components/tx-flow/TxFlow', () => ({
  TxFlow: jest.fn(({ children }: { children: React.ReactNode }) => <div data-testid="tx-flow">{children}</div>),
}))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => {
  const { SafeScopeContext } = jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context')
  return {
    SafeScopeProvider: ({ children, initial }: { children: React.ReactNode; initial?: unknown }) => (
      <SafeScopeContext.Provider value={{ scope: mockScope, setScope: jest.fn(), clearScope: jest.fn() }}>
        <div data-testid="safe-scope" data-initial={initial === undefined ? 'none' : 'set'}>
          {children}
        </div>
      </SafeScopeContext.Provider>
    ),
  }
})
jest.mock('../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: jest.fn() }))
jest.mock('../CreateStep', () => ({
  __esModule: true,
  default: ({ onEditAllowlist }: { onEditAllowlist: (policy: ActiveAllowlistPolicy) => void }) => {
    mockEditAllowlist = onEditAllowlist
    return <div data-testid="create-step" />
  },
}))
jest.mock('../EditFlow', () => ({
  EditRecipientAllowlistInScope: ({ policy }: { policy: ActiveAllowlistPolicy }) => (
    <div data-testid="edit-flow" data-policy={policy.id} />
  ),
}))

let mockEditAllowlist: (policy: ActiveAllowlistPolicy) => void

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

const mockTxFlow = TxFlow as jest.MockedFunction<typeof TxFlow>
const posted: Array<{ params: Record<string, unknown>; body: unknown }> = []

describe('RecipientAllowlistFlow', () => {
  beforeEach(() => {
    jest.clearAllMocks()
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
    ;(useCurrentSpaceId as jest.Mock).mockReturnValue(SPACE_ID)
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

  it.each(['signed', 'proposed'])(
    'should store the configurations of a first setup, with its hash, once it is %s',
    async () => {
      const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
      const { configurations, requests } = createAllowlistSetupTxs({
        chainId: CHAIN_ID,
        safeAddress: SAFE,
        guardAddress: getPolicyGuardAddress(CHAIN_ID)!,
        guardState: { status: 'none' },
        configurations: [],
      })
      render(<RecipientAllowlistFlow />)
      const { onSubmit, initialData } = mockTxFlow.mock.calls[0][0]

      act(() =>
        onSubmit?.({
          txId: `multisig_${SAFE}_${safeTxHash}`,
          isExecuted: false,
          data: { ...initialData!, configurationRequests: requests },
        }),
      )

      await waitFor(() =>
        expect(posted).toEqual([
          { params: { spaceId: SPACE_ID, chainId: CHAIN_ID, safeAddress: SAFE }, body: { configurations, safeTxHash } },
        ]),
      )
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

  it('names the policy in the subtitle', () => {
    render(<RecipientAllowlistFlow />)
    render(<>{mockTxFlow.mock.calls[0][0].subtitle}</>)

    expect(screen.getByText('Allowlist')).toBeInTheDocument()
  })
})
