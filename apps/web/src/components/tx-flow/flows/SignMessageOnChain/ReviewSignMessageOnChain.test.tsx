import { SafeAppAccessPolicyTypes } from '@safe-global/store/gateway/types'
import type { TransactionPreview } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { Methods } from '@safe-global/safe-apps-sdk'
import * as useSafeInfo from '@/hooks/useSafeInfo'
import { render, screen } from '@/tests/test-utils'
import * as execThroughRoleHooks from '@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks'
import ReviewSignMessageOnChain from '@/components/tx-flow/flows/SignMessageOnChain/ReviewSignMessageOnChain'
import { act, waitFor } from '@testing-library/react'
import { faker } from '@faker-js/faker'
import type { SignMessageLibContractImplementationType } from '@safe-global/protocol-kit'
import { getSignMessageLibContract } from '@safe-global/protocol-kit'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { createSafeTx } from '@/tests/builders/safeTx'
import * as useTxPreviewHooks from '@/components/tx/confirmation-views/useTxPreview'
import { SlotProvider } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { SafeShieldProvider } from '@/features/safe-shield/public/components/SafeShieldProvider'

jest.mock('@safe-global/protocol-kit', () => ({
  ...jest.requireActual('@safe-global/protocol-kit'),
  getSignMessageLibContract: jest.fn(),
}))

const SIGN_MESSAGE_LIB = faker.finance.ethereumAddress()
const signMessageLib = {
  getAddress: () => SIGN_MESSAGE_LIB,
  encode: () => faker.string.hexadecimal({ length: 64 }),
} as unknown as SignMessageLibContractImplementationType

jest.spyOn(execThroughRoleHooks, 'useRoles').mockReturnValue([])
describe('ReviewSignMessageOnChain', () => {
  afterEach(() => act(() => setSafeSDK(undefined)))

  test('can handle messages with EIP712Domain type in the JSON-RPC payload', async () => {
    jest.spyOn(useTxPreviewHooks, 'default').mockReturnValue([
      {
        txInfo: {},
        txData: { to: { value: '0xE20CcFf2c38Ef3b64109361D7b7691ff2c7D5f67' } },
      } as TransactionPreview,
      undefined,
      false,
    ])
    const safeAddress = faker.finance.ethereumAddress()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safeAddress,
      safe: extendedSafeInfoBuilder()
        .with({ address: { value: safeAddress } })
        .build(),
      safeLoaded: true,
      safeLoading: false,
    })

    await act(async () => {
      render(
        <SafeTxContext.Provider
          value={
            {
              safeTx: createSafeTx(),
            } as SafeTxContextParams
          }
        >
          <SafeShieldProvider>
            <SlotProvider>
              <ReviewSignMessageOnChain
                app={{
                  id: 73,
                  url: 'https://app.com',
                  name: 'App',
                  iconUrl: 'https://app.com/icon.png',
                  description: 'App description',
                  chainIds: ['1'],
                  tags: [],
                  features: [],
                  socialProfiles: [],
                  developerWebsite: '',
                  accessControl: {
                    type: SafeAppAccessPolicyTypes.NoRestrictions,
                  },
                  featured: false,
                }}
                requestId="73"
                message={{
                  types: {
                    Vote: [
                      {
                        name: 'from',
                        type: 'address',
                      },
                      {
                        name: 'space',
                        type: 'string',
                      },
                      {
                        name: 'timestamp',
                        type: 'uint64',
                      },
                      {
                        name: 'proposal',
                        type: 'bytes32',
                      },
                      {
                        name: 'choice',
                        type: 'uint32',
                      },
                    ],
                    EIP712Domain: [
                      { name: 'name', type: 'string' },
                      { name: 'version', type: 'string' },
                    ],
                  },
                  domain: {
                    name: 'snapshot',
                    version: '0.1.4',
                  },
                  message: {
                    from: '0x292bacf82268e143f5195af6928693699e31f911',
                    space: 'fabien.eth',
                    timestamp: '1663592967',
                    proposal: '0xbe992f0a433d2dbe2e0cee579e5e1bdb625cdcb3a14357ea990c6cdc3e129991',
                    choice: '1',
                  },
                }}
                method={Methods.signTypedMessage}
                onSubmit={() => {}}
              />
            </SlotProvider>
          </SafeShieldProvider>
        </SafeTxContext.Provider>,
      )
    })

    expect(screen.getByText('Interact with SignMessageLib')).toBeInTheDocument()
  })

  test('builds the on-chain signature once the Safe SDK is ready when the review opens before it', async () => {
    jest.mocked(getSignMessageLibContract).mockResolvedValue(signMessageLib)
    jest.spyOn(useTxPreviewHooks, 'default').mockReturnValue([undefined, undefined, false])
    const safe = extendedSafeInfoBuilder().build()
    jest.spyOn(useSafeInfo, 'default').mockReturnValue({
      safeAddress: safe.address.value,
      safe,
      safeLoaded: true,
      safeLoading: false,
    })
    const signature = safeTxBuilder().build()
    const sdk = Object.assign(safeSDKCreating(signature), { getSafeProvider: jest.fn() })
    const context = safeTxContextBuilder().build()

    render(
      <SafeTxContext.Provider value={context}>
        <SafeShieldProvider>
          <SlotProvider>
            <ReviewSignMessageOnChain
              requestId={faker.string.uuid()}
              message={faker.lorem.sentence()}
              method={Methods.signMessage}
              onSubmit={jest.fn()}
            />
          </SlotProvider>
        </SafeShieldProvider>
      </SafeTxContext.Provider>,
    )
    act(() => setSafeSDK(sdk))

    await waitFor(() => expect(context.setSafeTx).toHaveBeenCalledWith(signature))
    expect(context.setSafeTxError).not.toHaveBeenCalled()
  })
})
