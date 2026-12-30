import type { ReactNode } from 'react'
import { allowlistError } from '@/tests/allowlistError'
import { faker } from '@faker-js/faker'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { GUARD_NOT_SUPPORTED_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createInvalidateRootTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import { createTx } from '@/services/tx/tx-sender/create'
import { useBuildCancelAllowlistTransaction } from '../useBuildCancelAllowlistTransaction'
import { mockConfigurationRoot } from '../../mocks/configurationRoot'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/services/tx/tx-sender/create', () => ({ createTx: jest.fn() }))

const setSafeTx = jest.fn()
const setSafeTxError = jest.fn()
const setNonce = jest.fn()
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError, setNonce } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

const settleBuild = () => act(async () => {})

describe('useBuildCancelAllowlistTransaction', () => {
  const chainId = '11155111'
  const guardAddress = getPolicyGuardAddress(chainId) ?? ''
  const scope = { chainId, safeAddress: faker.finance.ethereumAddress(), sdk: {} }
  const builtTx = { data: { to: guardAddress } }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSafeScope as jest.Mock).mockReturnValue(scope)
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    ;(createTx as jest.Mock).mockResolvedValue(builtTx)
  })

  it('should set one invalidateRoot call of the root to the guard', async () => {
    const root = mockConfigurationRoot()

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, root), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createTx).toHaveBeenCalledWith(createInvalidateRootTx(guardAddress, root), undefined, scope)
  })

  it('should build at the nonce of the queued apply and pin it, when a nonce is given', async () => {
    const root = mockConfigurationRoot()

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, root, 57), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createTx).toHaveBeenCalledWith(createInvalidateRootTx(guardAddress, root), 57, scope)
    expect(setNonce).toHaveBeenCalledWith(57)
  })

  it('should leave the nonce to the flow, when no nonce is given', async () => {
    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, mockConfigurationRoot()), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(setNonce).not.toHaveBeenCalled()
  })

  it('should wait for the Safe SDK before building', async () => {
    ;(useSafeScope as jest.Mock).mockReturnValue({ ...scope, sdk: undefined })

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, mockConfigurationRoot()), { wrapper })
    await settleBuild()

    expect(createTx).not.toHaveBeenCalled()
  })

  it('should report a failed build as the transaction error', async () => {
    const error = new Error('Could not encode')
    ;(createTx as jest.Mock).mockRejectedValue(error)

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, mockConfigurationRoot()), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(error))
    expect(setSafeTx).not.toHaveBeenCalledWith(builtTx)
  })

  it('should report a root that is no bytes32 as the transaction error', async () => {
    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, '0x1234'), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(expect.any(Error)))
    expect(createTx).not.toHaveBeenCalled()
  })

  it('should, when the guard address is not one of our guards on the chain, set the not-supported error and build nothing', async () => {
    renderHook(() => useBuildCancelAllowlistTransaction(fakerChecksummedAddress(), mockConfigurationRoot()), {
      wrapper,
    })
    await settleBuild()

    expect(setSafeTxError).toHaveBeenLastCalledWith(allowlistError(GUARD_NOT_SUPPORTED_ERROR))
    expect(createTx).not.toHaveBeenCalled()
  })

  it('should, when the allowlist flag is off, build nothing and set no transaction', async () => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(false)

    renderHook(() => useBuildCancelAllowlistTransaction(guardAddress, mockConfigurationRoot()), { wrapper })
    await settleBuild()

    expect(createTx).not.toHaveBeenCalled()
    expect(setSafeTx).not.toHaveBeenCalledWith(expect.anything())
  })

  it('should, when re-rendered with the same root, build the transaction once', async () => {
    const root = mockConfigurationRoot()
    const { rerender } = renderHook(({ root }) => useBuildCancelAllowlistTransaction(guardAddress, root), {
      wrapper,
      initialProps: { root },
    })
    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))

    rerender({ root })

    expect(createTx).toHaveBeenCalledTimes(1)
  })
})
