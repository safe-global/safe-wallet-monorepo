import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { allowlistError } from '@/tests/allowlistError'
import { OperationType } from '@safe-global/types-kit'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { GUARD_NOT_SUPPORTED_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createApplyConfigurationTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import { createTx } from '@/services/tx/tx-sender/create'
import { useBuildApplyAllowlistTransaction } from '../useBuildApplyAllowlistTransaction'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/services/tx/tx-sender/create', () => ({ createTx: jest.fn() }))

const makeConfiguration = (): PolicyConfiguration => ({
  target: faker.finance.ethereumAddress(),
  selector: '0xa9059cbb',
  operation: OperationType.Call,
  policy: faker.finance.ethereumAddress(),
  data: '0x',
})

const setSafeTx = jest.fn()
const setSafeTxError = jest.fn()
const setNonce = jest.fn()
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError, setNonce } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

describe('useBuildApplyAllowlistTransaction', () => {
  const chainId = '11155111'
  const guardAddress = getPolicyGuardAddress(chainId)!
  const scope = { chainId, safeAddress: faker.finance.ethereumAddress(), sdk: {} }
  const builtTx = { data: { to: guardAddress } }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSafeScope as jest.Mock).mockReturnValue(scope)
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    ;(createTx as jest.Mock).mockResolvedValue(builtTx)
  })

  it('sets one applyConfiguration call to the guard with the stored configurations', async () => {
    const configurations = [makeConfiguration(), makeConfiguration()]
    renderHook(() => useBuildApplyAllowlistTransaction(guardAddress, configurations), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createTx).toHaveBeenCalledWith(createApplyConfigurationTx(guardAddress, configurations), undefined, scope)
  })

  it('should, when the nonce of a queued cancel is given, build at that nonce and pin the flow to it', async () => {
    const configurations = [makeConfiguration()]
    const cancelNonce = faker.number.int({ min: 1, max: 500 })

    renderHook(() => useBuildApplyAllowlistTransaction(guardAddress, configurations, cancelNonce), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createTx).toHaveBeenCalledWith(createApplyConfigurationTx(guardAddress, configurations), cancelNonce, scope)
    expect(setNonce).toHaveBeenCalledWith(cancelNonce)
  })

  it('should, when no nonce is given, leave the nonce to the flow', async () => {
    renderHook(() => useBuildApplyAllowlistTransaction(guardAddress, [makeConfiguration()]), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(setNonce).not.toHaveBeenCalled()
  })

  it('should, when a cancel is queued after the apply was built, build the apply again at the nonce of the cancel', async () => {
    const configurations = [makeConfiguration()]
    const cancelNonce = faker.number.int({ min: 1, max: 500 })
    const { rerender } = renderHook(
      ({ nonce }: { nonce?: number }) => useBuildApplyAllowlistTransaction(guardAddress, configurations, nonce),
      { wrapper, initialProps: {} },
    )
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))

    rerender({ nonce: cancelNonce })

    await waitFor(() => expect(createTx).toHaveBeenCalledTimes(2))
    expect(createTx).toHaveBeenLastCalledWith(
      createApplyConfigurationTx(guardAddress, configurations),
      cancelNonce,
      scope,
    )
    expect(setNonce).toHaveBeenCalledWith(cancelNonce)
  })

  it('waits for the Safe SDK before building', () => {
    ;(useSafeScope as jest.Mock).mockReturnValue({ ...scope, sdk: undefined })
    renderHook(() => useBuildApplyAllowlistTransaction(guardAddress, [makeConfiguration()]), { wrapper })

    expect(createTx).not.toHaveBeenCalled()
  })

  it('reports a failed build as the transaction error', async () => {
    const error = new Error('Could not encode')
    ;(createTx as jest.Mock).mockRejectedValue(error)
    renderHook(() => useBuildApplyAllowlistTransaction(guardAddress, [makeConfiguration()]), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(error))
    expect(setSafeTx).not.toHaveBeenCalledWith(builtTx)
  })

  it('should, when the guard address is not one of our guards on the chain, set the not-supported error and build nothing', () => {
    renderHook(() => useBuildApplyAllowlistTransaction(fakerChecksummedAddress(), [makeConfiguration()]), { wrapper })

    expect(setSafeTxError).toHaveBeenLastCalledWith(allowlistError(GUARD_NOT_SUPPORTED_ERROR))
    expect(createTx).not.toHaveBeenCalled()
  })

  it('should, when re-rendered with an equal copy of the configurations, build the transaction once', async () => {
    const configurations = [makeConfiguration()]
    const { rerender } = renderHook(
      ({ configurations }) => useBuildApplyAllowlistTransaction(guardAddress, configurations),
      { wrapper, initialProps: { configurations } },
    )
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))

    rerender({ configurations: structuredClone(configurations) })

    expect(createTx).toHaveBeenCalledTimes(1)
  })

  it('should, when the configurations change, build the transaction again', async () => {
    const { rerender } = renderHook(
      ({ configurations }) => useBuildApplyAllowlistTransaction(guardAddress, configurations),
      { wrapper, initialProps: { configurations: [makeConfiguration()] } },
    )
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))

    rerender({ configurations: [makeConfiguration()] })

    await waitFor(() => expect(createTx).toHaveBeenCalledTimes(2))
  })

  it('should, when the allowlist flag is off, build nothing and set no transaction', () => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(false)

    renderHook(() => useBuildApplyAllowlistTransaction(guardAddress, [makeConfiguration()]), { wrapper })

    expect(createTx).not.toHaveBeenCalled()
    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
  })

  it('should, when an earlier build finishes after a newer one, keep the newer transaction', async () => {
    const earlierTx = { data: { to: guardAddress, nonce: 1 } }
    const newerTx = { data: { to: guardAddress, nonce: 2 } }
    let finishEarlier: (tx: typeof earlierTx) => void = () => {}
    let finishNewer: (tx: typeof newerTx) => void = () => {}
    ;(createTx as jest.Mock)
      .mockReturnValueOnce(new Promise((resolve) => (finishEarlier = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (finishNewer = resolve)))
    const { rerender } = renderHook(
      ({ configurations }) => useBuildApplyAllowlistTransaction(guardAddress, configurations),
      { wrapper, initialProps: { configurations: [makeConfiguration()] } },
    )

    rerender({ configurations: [makeConfiguration()] })
    await act(async () => finishNewer(newerTx))
    await act(async () => finishEarlier(earlierTx))

    expect(setSafeTx).toHaveBeenLastCalledWith(newerTx)
    expect(setSafeTx).not.toHaveBeenCalledWith(earlierTx)
  })
})
