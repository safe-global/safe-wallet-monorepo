import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { renderHook, waitFor } from '@/tests/test-utils'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { ALLOWLIST_UNAVAILABLE_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { createRemoveGuardTxs } from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { useBuildRemoveGuardTransaction } from '../useBuildRemoveGuardTransaction'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/services/tx/tx-sender/create', () => ({ createMultiSendCallOnlyTx: jest.fn() }))

const SAFE = faker.finance.ethereumAddress()
const HANDLER = faker.finance.ethereumAddress()
const scope = { chainId: '11155111', safeAddress: SAFE, sdk: {} }
const builtTx = { data: { to: SAFE } }

const setSafeTx = jest.fn()
const setSafeTxError = jest.fn()
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

describe('useBuildRemoveGuardTransaction', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSafeScope as jest.Mock).mockReturnValue(scope)
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    ;(createMultiSendCallOnlyTx as jest.Mock).mockResolvedValue(builtTx)
  })

  it('should batch emptying both guard slots and setting the fallback handler back, and apply no root', async () => {
    renderHook(() => useBuildRemoveGuardTransaction(HANDLER), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(
      createRemoveGuardTxs({ safeAddress: SAFE, fallbackHandler: HANDLER }),
      scope,
    )
    expect(jest.mocked(createMultiSendCallOnlyTx).mock.calls[0][0]).toHaveLength(3)
  })

  it('should not build, when the fallback handler to set back is not known yet', () => {
    renderHook(() => useBuildRemoveGuardTransaction(undefined), { wrapper })

    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it('should, when the chain has no default fallback handler for the Safe, set the error and build nothing', () => {
    renderHook(() => useBuildRemoveGuardTransaction(null), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(new Error(ALLOWLIST_UNAVAILABLE_ERROR))
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it('should not build, when the Safe SDK is not ready', () => {
    ;(useSafeScope as jest.Mock).mockReturnValue({ ...scope, sdk: undefined })
    renderHook(() => useBuildRemoveGuardTransaction(HANDLER), { wrapper })

    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it('should report the failure, when the batch cannot be built', async () => {
    const error = new Error('Could not encode')
    ;(createMultiSendCallOnlyTx as jest.Mock).mockRejectedValue(error)
    renderHook(() => useBuildRemoveGuardTransaction(HANDLER), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(error))
  })
})
