import type { Mock } from 'vitest'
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

vi.mock('@safe-global/views/components/tx-flow/safe-scope/context', async () => ({
  ...(await vi.importActual('@safe-global/views/components/tx-flow/safe-scope/context')),
  useSafeScope: vi.fn(),
}))
vi.mock('@/services/tx/tx-sender/create', () => ({ createMultiSendCallOnlyTx: vi.fn() }))

const SAFE = faker.finance.ethereumAddress()
const HANDLER = faker.finance.ethereumAddress()
const scope = { chainId: '11155111', safeAddress: SAFE, sdk: {} }
const builtTx = { data: { to: SAFE } }

const setSafeTx = vi.fn()
const setSafeTxError = vi.fn()
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

describe('useBuildRemoveGuardTransaction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useSafeScope as Mock).mockReturnValue(scope)
    vi.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    ;(createMultiSendCallOnlyTx as Mock).mockResolvedValue(builtTx)
  })

  it('should batch emptying both guard slots and setting the fallback handler back, when the Safe SDK is ready', async () => {
    renderHook(() => useBuildRemoveGuardTransaction(HANDLER), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(createRemoveGuardTxs(SAFE, HANDLER), scope)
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
    ;(useSafeScope as Mock).mockReturnValue({ ...scope, sdk: undefined })
    renderHook(() => useBuildRemoveGuardTransaction(HANDLER), { wrapper })

    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
  })

  it('should report the failure, when the batch cannot be built', async () => {
    const error = new Error('Could not encode')
    ;(createMultiSendCallOnlyTx as Mock).mockRejectedValue(error)
    renderHook(() => useBuildRemoveGuardTransaction(HANDLER), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(error))
  })
})
