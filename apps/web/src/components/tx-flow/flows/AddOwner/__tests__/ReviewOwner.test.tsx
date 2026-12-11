import type { ReactNode } from 'react'
import { act, fakerChecksummedAddress, render, waitFor } from '@/tests/test-utils'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKResolving } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { chainBuilder } from '@/tests/builders/chains'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { ReviewOwner } from '../ReviewOwner'

const mockChain = chainBuilder().build()
const mockSafe = extendedSafeInfoBuilder().with({ deployed: true }).build()

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [mockChain], loading: false }),
  useCurrentChain: () => mockChain,
  useHasFeature: () => false,
}))
jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({ safe: mockSafe, safeAddress: mockSafe.address.value, safeLoaded: true, safeLoading: false }),
}))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

describe('ReviewOwner', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  it('builds the signer addition once the Safe SDK is ready when the review opens before it', async () => {
    const addition = safeTxBuilder().build()
    const context = safeTxContextBuilder().build()
    const params = { newOwner: { address: fakerChecksummedAddress(), name: '' }, threshold: 1 }

    render(
      <SafeTxContext.Provider value={context}>
        <ReviewOwner params={params} />
      </SafeTxContext.Provider>,
    )
    act(() => setSafeSDK(safeSDKResolving('createAddOwnerTx', addition)))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(addition))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
