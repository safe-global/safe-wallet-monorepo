import type { ReactNode } from 'react'
import { allowlistError } from '@/tests/allowlistError'
import { id } from 'ethers'
import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { renderHook, waitFor } from '@/tests/test-utils'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import {
  ALLOWLIST_UNAVAILABLE_ERROR,
  GUARD_READ_ERROR,
  TOO_MANY_RECIPIENTS_ERROR,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { buildAllowlistRemovalConfigurations } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  createInvalidateRootTx,
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useHeldRequests } from '../../hooks/useHeldRequests'
import * as useChainsModule from '@/hooks/useChains'
import { createMultiSendCallOnlyTx } from '@/services/tx/tx-sender/create'
import { useBuildRemoveAllowlistTransaction } from '../useBuildRemoveAllowlistTransaction'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/services/tx/tx-sender/create', () => ({ createMultiSendCallOnlyTx: jest.fn() }))
jest.mock('../../hooks/useHeldRequests', () => ({ useHeldRequests: jest.fn() }))

const CHAIN_ID = '11155111'
const SAFE = faker.finance.ethereumAddress()
const GUARD = faker.finance.ethereumAddress()
const rules = [
  { tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] },
  { tokenAddress: ZERO_ADDRESS, recipients: [faker.finance.ethereumAddress()] },
]
const scope = { chainId: CHAIN_ID, safeAddress: SAFE, sdk: {} }
const builtTx = { data: { to: GUARD } }

const setSafeTx = jest.fn()
const setSafeTxError = jest.fn()
const wrapper = ({ children }: { children: ReactNode }) => (
  <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError } as unknown as SafeTxContextParams}>
    {children}
  </SafeTxContext.Provider>
)

describe('useBuildRemoveAllowlistTransaction', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSafeScope as jest.Mock).mockReturnValue(scope)
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    ;(createMultiSendCallOnlyTx as jest.Mock).mockResolvedValue(builtTx)
    jest.mocked(useHeldRequests).mockReturnValue({ roots: [] })
  })

  it('should request one root, that of the rules which delete the allowlist and let the guard come off, and return it for CGW, when the Safe SDK is ready', async () => {
    const removal = buildAllowlistRemovalConfigurations({ chainId: CHAIN_ID, safeAddress: SAFE, rules })
    const root = getConfigurationRoot(removal)
    const { result } = renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    await waitFor(() => expect(result.current).toEqual({ configurations: removal, root }))
    expect(setSafeTx).toHaveBeenCalledWith(builtTx)
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith([createRequestConfigurationTx(GUARD, root)], scope)
  })

  it('should, when the guard still holds the root of an earlier removal, withdraw it before requesting it again', async () => {
    const root = getConfigurationRoot(
      buildAllowlistRemovalConfigurations({ chainId: CHAIN_ID, safeAddress: SAFE, rules }),
    )
    jest.mocked(useHeldRequests).mockReturnValue({ roots: [root] })
    renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(useHeldRequests).toHaveBeenLastCalledWith(CHAIN_ID, SAFE, GUARD)
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(
      [createInvalidateRootTx(GUARD, root), createRequestConfigurationTx(GUARD, root)],
      scope,
    )
  })

  it('should, when the guard holds another root, leave it alone', async () => {
    const removal = buildAllowlistRemovalConfigurations({ chainId: CHAIN_ID, safeAddress: SAFE, rules })
    jest.mocked(useHeldRequests).mockReturnValue({ roots: [id(faker.string.uuid())] })
    renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(builtTx))
    expect(createMultiSendCallOnlyTx).toHaveBeenCalledWith(
      [createRequestConfigurationTx(GUARD, getConfigurationRoot(removal))],
      scope,
    )
  })

  it('should not build, when the Safe SDK is not ready', () => {
    ;(useSafeScope as jest.Mock).mockReturnValue({ ...scope, sdk: undefined })
    const { result } = renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should set the read error and return nothing, when the requests that the guard holds cannot be read', () => {
    jest.mocked(useHeldRequests).mockReturnValue({ error: new Error('CGW down') })
    const { result } = renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(expect.objectContaining({ name: 'Error', message: GUARD_READ_ERROR }))
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should not build, while the requests that the guard holds are loading', () => {
    jest.mocked(useHeldRequests).mockReturnValue({})
    const { result } = renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    expect(setSafeTxError).not.toHaveBeenCalledWith(expect.anything())
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should set the error and return nothing, when the chain has no policy deployments', () => {
    ;(useSafeScope as jest.Mock).mockReturnValue({ ...scope, chainId: '999999' })
    const { result } = renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    expect(setSafeTxError).toHaveBeenCalledWith(allowlistError(ALLOWLIST_UNAVAILABLE_ERROR))
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should set the error and return nothing, when a token has more recipients than one rule can revoke', () => {
    const recipients = Array.from({ length: 1024 }, () => faker.finance.ethereumAddress())
    const { result } = renderHook(
      () => useBuildRemoveAllowlistTransaction(GUARD, [{ tokenAddress: faker.finance.ethereumAddress(), recipients }]),
      { wrapper },
    )

    expect(setSafeTxError).toHaveBeenCalledWith(allowlistError(TOO_MANY_RECIPIENTS_ERROR))
    expect(createMultiSendCallOnlyTx).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('should report the failure and return nothing, when the transaction cannot be built', async () => {
    const error = new Error('Could not encode')
    ;(createMultiSendCallOnlyTx as jest.Mock).mockRejectedValue(error)
    const { result } = renderHook(() => useBuildRemoveAllowlistTransaction(GUARD, rules), { wrapper })

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalledWith(error))
    expect(result.current).toBeUndefined()
  })
})
