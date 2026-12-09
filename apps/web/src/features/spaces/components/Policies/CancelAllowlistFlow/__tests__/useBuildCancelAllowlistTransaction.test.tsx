import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { GUARD_NOT_SUPPORTED_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createInvalidateRootTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import { createMultiSendCallOnlyTx, createTx } from '@/services/tx/tx-sender/create'
import { useBuildCancelAllowlistTransaction } from '../useBuildCancelAllowlistTransaction'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/services/tx/tx-sender/create', () => ({ createTx: jest.fn(), createMultiSendCallOnlyTx: jest.fn() }))

const makeRoot = (): string => faker.string.hexadecimal({ length: 64, casing: 'lower' })

const setSafeTx = jest.fn()
const setSafeTxError = jest.fn()
const setNonce = jest.fn()
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError, setNonce } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

describe('useBuildCancelAllowlistTransaction', () => {
  const chainId = '11155111'
  const guardAddress = getPolicyGuardAddress(chainId)!
  const scope = { chainId, safeAddress: faker.finance.ethereumAddress(), sdk: {} }
  const builtTx = { data: { to: guardAddress } }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSafeScope as jest.Mock).mockReturnValue(scope)
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    ;(createTx as jest.Mock).mockResolvedValue(builtTx)
    ;(createMultiSendCallOnlyTx as jest.Mock).mockResolvedValue(builtTx)
  })

  it('should set one invalidateRoot call to the guard, when the cancel has one root', async () => {
    const root = makeRoot()

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [root]), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createTx).toHaveBeenCalledWith(createInvalidateRootTx(guardAddress, root), undefined, scope)
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it('should set one batch that invalidates the roots in the order given, when the cancel has two roots', async () => {
    const removalRoot = makeRoot()
    const cleanupRoot = makeRoot()

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [removalRoot, cleanupRoot]), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(
      [createInvalidateRootTx(guardAddress, removalRoot), createInvalidateRootTx(guardAddress, cleanupRoot)],
      scope,
    )
    expect(createTx).not.toHaveBeenCalled()
  })

  it('should build at the nonce of the queued apply and pin it, when a nonce is given', async () => {
    const root = makeRoot()

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [root], 57), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createTx).toHaveBeenCalledWith(createInvalidateRootTx(guardAddress, root), 57, scope)
    expect(setNonce).toHaveBeenCalledWith(57)
  })

  it('should pin the nonce of a batch too, when a nonce is given', async () => {
    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [makeRoot(), makeRoot()], 12), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(setNonce).toHaveBeenCalledWith(12)
  })

  it('should leave the nonce to the flow, when no nonce is given', async () => {
    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [makeRoot()]), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(setNonce).not.toHaveBeenCalled()
  })

  it('should wait for the Safe SDK before building', () => {
    ;(useSafeScope as jest.Mock).mockReturnValue({ ...scope, sdk: undefined })

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [makeRoot()]), { wrapper })

    expect(createTx).not.toHaveBeenCalled()
  })

  it('should report a failed build as the transaction error', async () => {
    const error = new Error('Could not encode')
    ;(createTx as jest.Mock).mockRejectedValue(error)

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [makeRoot()]), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(error))
    expect(setSafeTx).not.toHaveBeenCalledWith(builtTx)
  })

  it('should, when the guard address is not one of our guards on the chain, set the not-supported error and build nothing', () => {
    renderHook(() => useBuildCancelAllowlistTransaction(fakerChecksummedAddress(), [makeRoot()]), { wrapper })

    expect(setSafeTxError).toHaveBeenLastCalledWith(new Error(GUARD_NOT_SUPPORTED_ERROR))
    expect(createTx).not.toHaveBeenCalled()
  })

  it('should, when the allowlist flag is off, build nothing and set no transaction', () => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(false)

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, [makeRoot()]), { wrapper })

    expect(createTx).not.toHaveBeenCalled()
    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
  })

  it('should, when re-rendered with an equal copy of the roots, build the transaction once', async () => {
    const roots = [makeRoot()]
    const { rerender } = renderHook(({ roots }) => useBuildCancelAllowlistTransaction(guardAddress, roots), {
      wrapper,
      initialProps: { roots },
    })
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))

    rerender({ roots: [...roots] })

    expect(createTx).toHaveBeenCalledTimes(1)
  })
})
