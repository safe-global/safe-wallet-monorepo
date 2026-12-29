import type { PropsWithChildren } from 'react'
import type Safe from '@safe-global/protocol-kit'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
import {
  TokenTransferType,
  type TokenTransferParams,
} from '@safe-global/views/components/tx-flow/flows/TokenTransfer/types'
import { act, advanceClock, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { balanceBuilder } from '@/tests/builders/balances'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeScopeContextFor } from '@/tests/mocks/safeScope'
import * as chainHooks from '@/hooks/useChains'
import * as txSender from '@/services/tx/tx-sender/create'
import { createTokenTransferParams } from '@/services/tx/tokenTransferParams'
import { useSafeShieldForDraftTx } from '@/features/safe-shield/public/hooks/useSafeShield'
import * as moduleGuardHook from '@/features/policy-guard/public/hooks/useModuleGuard'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { useDraftTransferGuardCheck } from '../useDraftTransferGuardCheck'

jest.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  ...jest.requireActual('@/features/safe-shield/public/hooks/useSafeShield'),
  useSafeShieldForDraftTx: jest.fn(),
}))

const CHAIN_ID = '11155111'
const POLICY_GUARD = getPolicyGuardAddress(CHAIN_ID) ?? ''
const CHAIN_WITHOUT_POLICY_GUARD = '84532'

const balance = balanceBuilder().build()
const tokens = [balance]
const createMultiSendCallOnlyTxSpy = jest.spyOn(txSender, 'createMultiSendCallOnlyTx')

const guardedScope = (sdk?: Safe, { chainId = CHAIN_ID, guard = POLICY_GUARD } = {}): SafeScopeContextValue => {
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

const transferOf = ({ recipient, amount, tokenAddress }: TokenTransferParams) =>
  createTokenTransferParams(recipient, amount, balance.tokenInfo.decimals, tokenAddress)

const inScope = (scope: SafeScopeContextValue) => {
  const ScopeWrapper = ({ children }: PropsWithChildren) => (
    <SafeScopeContext.Provider value={scope}>{children}</SafeScopeContext.Provider>
  )
  return ScopeWrapper
}

const renderDraftInScope = (scope: SafeScopeContextValue, recipients: TokenTransferParams[] = [transferRow()]) =>
  renderHook(() => useDraftTransferGuardCheck(recipients, tokens, TokenTransferType.multiSig), {
    wrapper: inScope(scope),
  })

const mockModuleGuard = (moduleGuard?: string, error?: Error) =>
  jest
    .spyOn(moduleGuardHook, 'useModuleGuard')
    .mockReturnValue({ isSupported: true, moduleGuard, isLoading: false, error, refetch: jest.fn() })

const renderSpendingLimitDraft = (guard: string, recipients: TokenTransferParams[] = [transferRow()]) =>
  renderHook(() => useDraftTransferGuardCheck(recipients, tokens, TokenTransferType.spendingLimit), {
    wrapper: inScope(guardedScope({} as Safe, { guard })),
  })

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

  it('should, when a row has an invalid address, build the draft from the valid rows only', async () => {
    const validRow = transferRow()

    renderDraftInScope(guardedScope({} as Safe), [validRow, transferRow({ recipient: 'not-an-address' })])

    await waitFor(() =>
      expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith([transferOf(validRow)], expect.anything()),
    )
  })

  it.each(['', '0'])('should, when the amount of a row is "%s", check its recipient with an amount', async (amount) => {
    const row = transferRow({ amount })

    renderDraftInScope(guardedScope({} as Safe), [row])

    await waitFor(() =>
      expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith(
        [transferOf({ ...row, amount: '1' })],
        expect.anything(),
      ),
    )
  })

  it('should, when only the amount changes, keep handing the same draft to Safe Shield', async () => {
    const row = transferRow({ amount: '' })
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    const { rerender } = renderHook(
      ({ recipients }) => useDraftTransferGuardCheck(recipients, tokens, TokenTransferType.multiSig),
      {
        initialProps: { recipients: [row] },
        wrapper: inScope(guardedScope({} as Safe)),
      },
    )
    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD))

    rerender({ recipients: [{ ...row, amount: '25' }] })
    expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD)
    await advanceClock(500)

    expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledTimes(1)
  })

  it('should, when the rows change twice within half a second, build one draft from the last rows', async () => {
    const lastRow = transferRow()
    const { rerender } = renderHook(
      ({ recipients }) => useDraftTransferGuardCheck(recipients, tokens, TokenTransferType.multiSig),
      {
        initialProps: { recipients: [] as TokenTransferParams[] },
        wrapper: inScope(guardedScope({} as Safe)),
      },
    )

    rerender({ recipients: [transferRow()] })
    rerender({ recipients: [lastRow] })
    await advanceClock(500)

    expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledTimes(1)
    expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalledWith([transferOf(lastRow)], expect.anything())
  })

  it('should, when the draft is built, hand it to Safe Shield', async () => {
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)

    renderDraftInScope(guardedScope({} as Safe))

    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD))
  })

  it('should, when the rows change, stop handing the earlier draft to Safe Shield before the new one is built', async () => {
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    const { rerender } = renderHook(
      ({ recipients }) => useDraftTransferGuardCheck(recipients, tokens, TokenTransferType.multiSig),
      {
        initialProps: { recipients: [transferRow()] },
        wrapper: inScope(guardedScope({} as Safe)),
      },
    )
    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD))

    rerender({ recipients: [transferRow()] })

    expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(undefined, POLICY_GUARD)
  })

  it('should, when the rows are re-created with the same values, keep handing the draft to Safe Shield', async () => {
    const row = transferRow()
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    const { rerender } = renderHook(
      ({ recipients }) => useDraftTransferGuardCheck(recipients, tokens, TokenTransferType.multiSig),
      {
        initialProps: { recipients: [row] },
        wrapper: inScope(guardedScope({} as Safe)),
      },
    )
    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD))

    rerender({ recipients: [{ ...row }] })

    expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD)
  })

  it('should, when the scoped Safe has a policy guard of other chains only, not build the draft', async () => {
    renderDraftInScope(guardedScope({} as Safe, { chainId: CHAIN_WITHOUT_POLICY_GUARD }))

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
  })

  it('should, when a spending limit pays and only the module guard is the policy guard, have the module guard check the draft', async () => {
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    mockModuleGuard(POLICY_GUARD)

    renderSpendingLimitDraft(ZERO_ADDRESS)

    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD))
  })

  it('should, when a spending limit pays and only the transaction guard is the policy guard, not build the draft', async () => {
    mockModuleGuard(undefined)

    renderSpendingLimitDraft(POLICY_GUARD)
    await advanceClock(500)

    expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
  })

  it('should, when a spending limit pays and the module guard cannot be read, have the transaction guard check the draft', async () => {
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    mockModuleGuard(undefined, new Error('RPC down'))

    renderSpendingLimitDraft(POLICY_GUARD)

    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD))
  })

  it('should, when a spending limit is selected for several recipients, have the transaction guard check the draft', async () => {
    const draftTx = safeTxBuilder().build()
    createMultiSendCallOnlyTxSpy.mockResolvedValue(draftTx)
    mockModuleGuard(undefined)

    renderSpendingLimitDraft(POLICY_GUARD, [transferRow(), transferRow()])

    await waitFor(() => expect(useSafeShieldForDraftTx).toHaveBeenLastCalledWith(draftTx, POLICY_GUARD))
  })

  it('should, when the Safe itself sends, not read the module guard', async () => {
    const moduleGuardSpy = mockModuleGuard(undefined)

    renderDraftInScope(guardedScope({} as Safe))

    await waitFor(() => expect(createMultiSendCallOnlyTxSpy).toHaveBeenCalled())
    expect(moduleGuardSpy).toHaveBeenLastCalledWith({ skip: true })
  })

  it('should, while the scoped Safe SDK loads, not build the draft', async () => {
    renderDraftInScope(guardedScope())

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    expect(createMultiSendCallOnlyTxSpy).not.toHaveBeenCalled()
  })
})
