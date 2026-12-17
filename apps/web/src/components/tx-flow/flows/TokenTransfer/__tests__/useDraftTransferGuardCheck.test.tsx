import type { PropsWithChildren } from 'react'
import type Safe from '@safe-global/protocol-kit'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
import type { TokenTransferParams } from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { act, advanceClock, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { balanceBuilder } from '@/tests/builders/balances'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeScopeContextFor } from '@/tests/mocks/safeScope'
import * as chainHooks from '@/hooks/useChains'
import * as txSender from '@/services/tx/tx-sender/create'
import { createTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { useSafeShieldForDraftTx } from '@/features/safe-shield/public/hooks/useSafeShield'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { useDraftTransferGuardCheck } from '../useDraftTransferGuardCheck'

jest.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  ...jest.requireActual('@/features/safe-shield/public/hooks/useSafeShield'),
  useSafeShieldForDraftTx: jest.fn(),
}))

const CHAIN_ID = '11155111'
const POLYGON_AND_SEPOLIA_GUARD = '0x4d1fB05cc9bcd31cCA651B2833b4E71229c31d1f'

const balance = balanceBuilder().build()
const tokens = [balance]
const createMultiSendCallOnlyTxSpy = jest.spyOn(txSender, 'createMultiSendCallOnlyTx')

const guardedScope = (
  sdk?: Safe,
  { chainId = CHAIN_ID, guard = getPolicyGuardAddress(CHAIN_ID) ?? '' } = {},
): SafeScopeContextValue => {
  const context = safeScopeContextFor({ chainId, safeAddress: fakerChecksummedAddress() })
  const safe = extendedSafeInfoBuilder()
    .with({ chainId, guard: { value: guard } })
    .build()
  return { ...context, scope: context.scope && { ...context.scope, safe, sdk } }
}

const transferRow = (overrides: Partial<TokenTransferParams> = {}): TokenTransferParams => ({
  recipient: fakerChecksummedAddress(),
  tokenAddress: balance.tokenInfo.address,
  amount: '1',
  ...overrides,
})

const inScope = (scope: SafeScopeContextValue) => {
  const ScopeWrapper = ({ children }: PropsWithChildren) => (
    <SafeScopeContext.Provider value={scope}>{children}</SafeScopeContext.Provider>
  )
  return ScopeWrapper
}

const renderDraftInScope = (scope: SafeScopeContextValue, recipients: TokenTransferParams[] = [transferRow()]) =>
  renderHook(() => useDraftTransferGuardCheck(recipients, tokens), { wrapper: inScope(scope) })

describe('useDraftTransferGuardCheck', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest
      .spyOn(chainHooks, 'useHasFeature')
      .mockImplementation((feature) => feature === FEATURES.POLICY_RECIPIENT_ALLOWLIST)
    createMultiSendCallOnlyTxSpy.mockResolvedValue(safeTxBuilder().build())
  })

  it('should, when the scoped Safe is behind the policy guard, build the draft with the scope', async () => {
    const scope = guardedScope({} as Safe)

    renderDraftInScope(scope)

    await waitFor(() =>
      expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
        [expect.objectContaining({ to: balance.tokenInfo.address })],
        scope.scope,
      ),
    )
  })

  it('should, when a row has an invalid address or no positive amount, build the draft from the valid rows only', async () => {
    const validRow = transferRow()
    const rows = [validRow, transferRow({ amount: '0' }), transferRow({ recipient: 'not-an-address' })]

    renderDraftInScope(guardedScope({} as Safe), rows)

    await waitFor(() =>
      expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
        [
          createTokenTransferParams(
            validRow.recipient,
            validRow.amount,
            balance.tokenInfo.decimals,
            balance.tokenInfo.address,
          ),
        ],
        expect.anything(),
      ),
    )
  })

  it('should, when the rows change twice within half a second, build one draft from the last rows', async () => {
    const lastRow = transferRow()
    const { rerender } = renderHook(({ recipients }) => useDraftTransferGuardCheck(recipients, tokens), {
      initialProps: { recipients: [] as TokenTransferParams[] },
      wrapper: inScope(guardedScope({} as Safe)),
    })

    rerender({ recipients: [transferRow()] })
    rerender({ recipients: [lastRow] })
    await advanceClock(500)

    expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledTimes(1)
    expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
      [
        createTokenTransferParams(
          lastRow.recipient,
          lastRow.amount,
          balance.tokenInfo.decimals,
          balance.tokenInfo.address,
        ),
      ],
      expect.anything(),
    )
  })

  it('should, when the draft is built, hand it to Safe Shield', async () => {
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)

    renderDraftInScope(guardedScope({} as Safe))

    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx))
  })

  it('should, when the rows change, stop handing the earlier draft to Safe Shield before the new one is built', async () => {
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    const { rerender } = renderHook(({ recipients }) => useDraftTransferGuardCheck(recipients, tokens), {
      initialProps: { recipients: [transferRow()] },
      wrapper: inScope(guardedScope({} as Safe)),
    })
    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx))

    rerender({ recipients: [transferRow()] })

    expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(undefined)
  })

  it('should, when the rows are re-created with the same values, keep handing the draft to Safe Shield', async () => {
    const row = transferRow()
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    const { rerender } = renderHook(({ recipients }) => useDraftTransferGuardCheck(recipients, tokens), {
      initialProps: { recipients: [row] },
      wrapper: inScope(guardedScope({} as Safe)),
    })
    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx))

    rerender({ recipients: [{ ...row }] })

    expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx)
  })

  it('should, when the scoped Safe has a policy guard of other chains only, not build the draft', async () => {
    renderDraftInScope(guardedScope({} as Safe, { chainId: '1', guard: POLYGON_AND_SEPOLIA_GUARD }))

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
  })

  it('should, while the scoped Safe SDK loads, not build the draft', async () => {
    renderDraftInScope(guardedScope())

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
  })
})
