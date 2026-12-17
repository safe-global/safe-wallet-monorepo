import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import { type ReactElement } from 'react'
import * as zodiacRoles from 'zodiac-roles-deployments'
import { fireEvent, render, waitFor, mockWeb3Provider } from '@/tests/test-utils'
import { SafeShieldProvider } from '@/features/safe-shield/public/components/SafeShieldProvider'

import { type ConnectedWallet } from '@/hooks/wallets/useOnboard'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import * as wallet from '@/hooks/wallets/useWallet'
import * as onboardHooks from '@/hooks/wallets/useOnboard'
import * as txSender from '@/services/tx/tx-sender/dispatch'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { type OnboardAPI } from '@web3-onboard/core'
import { AbiCoder, encodeBytes32String } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import ExecuteThroughRoleForm from '../index'
import * as hooksModule from '../hooks'
import { chainBuilder } from '@/tests/builders/chains'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { TxModalContext } from '@/components/tx-flow'
import { SuccessScreenFlow } from '@/components/tx-flow/flows/SuccessScreenFlow'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { getStoreInstance } from '@/store'
import { useGetWorkspaceNoteProposal } from '@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'
import { workspaceNoteProposalBuilder } from '@/tests/builders/workspaceNote'

jest.mock('@/features/tx-notes/public/hooks/useWorkspaceNoteDraft', () => ({
  ...jest.requireActual('@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'),
  useGetWorkspaceNoteProposal: jest.fn(() => () => undefined),
}))

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
const mockUseSafeScope = useSafeScope as jest.MockedFunction<typeof useSafeScope>

const renderWithSafeShield = (ui: ReactElement) => {
  return render(<SafeShieldProvider>{ui}</SafeShieldProvider>)
}

// Mock fetch
Object.defineProperty(window, 'fetch', {
  writable: true,
  value: jest.fn(() =>
    Promise.resolve({
      ok: false,
      json: () => Promise.resolve({}),
    }),
  ),
})

// We assume that CheckWallet always returns true
jest.mock('@/components/common/CheckWallet', () => ({
  __esModule: true,
  default({ children }: { children: (ok: boolean) => ReactElement }) {
    return children(true)
  },
}))

const mockChain = chainBuilder()
  .with({ features: [FEATURES.ZODIAC_ROLES, FEATURES.EIP1559] })
  .with({ chainId: '1' })
  .with({ shortName: 'eth' })
  .with({ chainName: 'Ethereum' })
  .with({ transactionService: 'https://tx.service.mock' })
  .build()

// mock useCurrentChain
jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  ...jest.requireActual('@/hooks/useChains'),
  useCurrentChain: jest.fn(() => mockChain),
  useHasFeature: jest.fn(),
}))

jest.mock('@/hooks/useChainId', () => ({
  __esModule: true,
  default: jest.fn().mockReturnValue('1'),
  useChainId: jest.fn().mockReturnValue('1'),
}))

// mock getModuleTransactionId
jest.mock('@/services/transactions', () => ({
  getModuleTransactionId: jest.fn(() => 'i1234567890'),
}))

// Mock useIsPinnedSafe to return true (Safe is trusted)
jest.mock('@/hooks/useIsPinnedSafe', () => ({
  __esModule: true,
  default: jest.fn(() => true),
}))

// Mock useGasPrice
jest.mock('@/hooks/useGasPrice', () => ({
  __esModule: true,
  default() {
    return [
      {
        maxFeePerGas: undefined,
        maxPriorityFeePerGas: undefined,
      },
      undefined,
      false,
    ]
  },
}))

describe('ExecuteThroughRoleForm', () => {
  let executeSpy: jest.SpyInstance

  const mockConnectedWalletAddress = (address: string) => {
    // Onboard
    jest.spyOn(onboardHooks, 'default').mockReturnValue({
      setChain: jest.fn(),
      state: {
        get: () => ({
          wallets: [
            {
              label: 'MetaMask',
              accounts: [{ address }],
              connected: true,
              chains: [{ id: '1' }],
            },
          ],
        }),
      },
    } as unknown as OnboardAPI)

    // Wallet
    jest.spyOn(wallet, 'default').mockReturnValue({
      chainId: '1',
      label: 'MetaMask',
      address,
    } as unknown as ConnectedWallet)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useHasFeature as jest.Mock).mockImplementation((feature) => mockChain.features.includes(feature))
    // Safe info
    jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
      safe: SAFE_INFO,
      safeAddress: SAFE_INFO.address.value,
      safeError: undefined,
      safeLoading: false,
      safeLoaded: true,
    }))

    // Mock signing and dispatching the module transaction
    executeSpy = jest
      .spyOn(txSender, 'dispatchModuleTxExecution')
      .mockReturnValue(Promise.resolve('0xabababababababababababababababababababababababababababababababab')) // tx hash

    // Mock return value of useWeb3ReadOnly
    // It's only used for eth_estimateGas requests
    mockWeb3Provider([])

    jest.spyOn(hooksModule, 'pollModuleTransactionId').mockReturnValue(Promise.resolve('i1234567890'))
  })

  it('disables the submit button when the call is not allowed and shows the permission check status', async () => {
    mockConnectedWalletAddress(MEMBER_ADDRESS)

    const safeTx = createMockSafeTransaction({
      to: ZERO_ADDRESS,
      data: '0xd0e30db0', // deposit()
      value: AbiCoder.defaultAbiCoder().encode(['uint256'], [123]),
      operation: OperationType.Call,
    })

    const { findByTestId, getByText } = renderWithSafeShield(
      <ExecuteThroughRoleForm
        safeTx={safeTx}
        role={{ ...TEST_ROLE_OK, status: zodiacRoles.Status.TargetAddressNotAllowed }}
        options={SLOT_OPTIONS}
        onChange={jest.fn()}
        slotId="executeThroughRole"
      />,
    )
    expect(await findByTestId('combo-submit-executeThroughRole')).toBeDisabled()

    expect(
      getByText(
        textContentMatcher('You are a member of the eth_wrapping role but it does not allow this transaction.'),
      ),
    ).toBeInTheDocument()

    expect(getByText('Role is not allowed to call target address')).toBeInTheDocument()
  })

  it('executes the tx when the submit button is clicked', async () => {
    mockConnectedWalletAddress(MEMBER_ADDRESS)

    const safeTx = createMockSafeTransaction({
      to: WETH_ADDRESS,
      data: '0xd0e30db0', // deposit()
      value: AbiCoder.defaultAbiCoder().encode(['uint256'], [123]),
      operation: OperationType.Call,
    })

    const onSubmitSuccess = jest.fn()

    const { findByTestId } = renderWithSafeShield(
      <ExecuteThroughRoleForm
        safeTx={safeTx}
        role={TEST_ROLE_OK}
        onSubmitSuccess={onSubmitSuccess}
        options={SLOT_OPTIONS}
        onChange={jest.fn()}
        slotId="executeThroughRole"
      />,
    )

    fireEvent.click(await findByTestId('combo-submit-executeThroughRole'))

    await waitFor(() => {
      expect(executeSpy).toHaveBeenCalledWith(
        // call to the Roles mod's execTransactionWithRole function
        expect.objectContaining({
          to: ROLES_MOD_ADDRESS,
          data: '0xc6fe8747000000000000000000000000fff9976782d46cc05630d1f6ebab18b2324d6b14000000000000000000000000000000000000000000000000000000000000007b00000000000000000000000000000000000000000000000000000000000000c000000000000000000000000000000000000000000000000000000000000000006574685f7772617070696e67000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000004d0e30db000000000000000000000000000000000000000000000000000000000',
          value: '0',
        }),
        undefined,
        expect.anything(), // chainId
        expect.anything(), // safeAddress
      )
    })

    // calls provided onSubmitSuccess callback
    await waitFor(() => {
      expect(onSubmitSuccess).toHaveBeenCalled()
    })
  })

  it('hands the selected Safe to the success screen', async () => {
    mockConnectedWalletAddress(MEMBER_ADDRESS)
    mockUseSafeScope.mockReturnValue({
      chainId: '11155111',
      safeAddress: '0x0000000000000000000000000000000000000001',
      scopeKey: '11155111:0x0000000000000000000000000000000000000001',
      safeLoaded: true,
      safeLoading: false,
    })

    const safeTx = createMockSafeTransaction({
      to: WETH_ADDRESS,
      data: '0xd0e30db0', // deposit()
      value: AbiCoder.defaultAbiCoder().encode(['uint256'], [123]),
      operation: OperationType.Call,
    })

    const setTxFlow = jest.fn()

    const { findByTestId } = renderWithSafeShield(
      <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
        <ExecuteThroughRoleForm
          safeTx={safeTx}
          role={TEST_ROLE_OK}
          options={SLOT_OPTIONS}
          onChange={jest.fn()}
          slotId="executeThroughRole"
        />
      </TxModalContext.Provider>,
    )

    fireEvent.click(await findByTestId('combo-submit-executeThroughRole'))

    await waitFor(() => expect(setTxFlow).toHaveBeenCalled())
    const [element] = setTxFlow.mock.calls[0]
    expect(element.type).toBe(SuccessScreenFlow)
    expect(element.props).toEqual({
      txHash: '0xabababababababababababababababababababababababababababababababab',
      scope: { chainId: '11155111', safeAddress: '0x0000000000000000000000000000000000000001' },
    })
  })
  describe.each([
    ['warns that a written Workspace note is not saved', true],
    ['does not warn when no Workspace note is written', false],
  ])('when executing through a role, it %s', (_name, hasNote) => {
    it('shows the warning only for a written note', async () => {
      mockConnectedWalletAddress(MEMBER_ADDRESS)
      jest
        .mocked(useGetWorkspaceNoteProposal)
        .mockReturnValue(() => (hasNote ? workspaceNoteProposalBuilder().build() : undefined))
      const safeTx = createMockSafeTransaction({
        to: WETH_ADDRESS,
        data: '0xd0e30db0', // deposit()
        value: AbiCoder.defaultAbiCoder().encode(['uint256'], [123]),
        operation: OperationType.Call,
      })
      const onSubmitSuccess = jest.fn()

      const { findByTestId } = renderWithSafeShield(
        <ExecuteThroughRoleForm
          safeTx={safeTx}
          role={TEST_ROLE_OK}
          onSubmitSuccess={onSubmitSuccess}
          options={SLOT_OPTIONS}
          onChange={jest.fn()}
          slotId="executeThroughRole"
        />,
      )
      fireEvent.click(await findByTestId('combo-submit-executeThroughRole'))
      await waitFor(() => expect(onSubmitSuccess).toHaveBeenCalled())

      const warnings = getStoreInstance()
        .getState()
        .notifications.filter(({ groupKey }) => groupKey === 'workspace-note-not-saved-role')
      expect(warnings).toEqual(
        hasNote
          ? [
              expect.objectContaining({
                variant: 'warning',
                message: 'The transaction note was not saved: a transaction executed through a role is not proposed.',
              }),
            ]
          : [],
      )
    })
  })
})

const SLOT_OPTIONS = [{ id: 'executeThroughRole', label: 'Execute through role' }]
const ROLES_MOD_ADDRESS = '0x1234567890000000000000000000000000000000'
const MEMBER_ADDRESS = '0x1111111110000000000000000000000000000000'
const ROLE_KEY = encodeBytes32String('eth_wrapping')

const SAFE_INFO = extendedSafeInfoBuilder().build()
SAFE_INFO.modules = [{ value: ROLES_MOD_ADDRESS }]
SAFE_INFO.chainId = '1'

const WETH_ADDRESS = '0xfff9976782d46cc05630d1f6ebab18b2324d6b14'

const TEST_ROLE_OK: hooksModule.Role = {
  modAddress: ROLES_MOD_ADDRESS,
  roleKey: ROLE_KEY as `0x${string}`,
  multiSend: '0x9641d764fc13c8b624c04430c7356c1c7c8102e2',
  status: zodiacRoles.Status.Ok,
}

/**
 * Getting the deepest element that contain string / match regex even when it split between multiple elements
 *
 * @example
 * For:
 * <div>
 *   <span>Hello</span><span> World</span>
 * </div>
 *
 * screen.getByText('Hello World') // ❌ Fail
 * screen.getByText(textContentMatcher('Hello World')) // ✅ pass
 */
function textContentMatcher(textMatch: string | RegExp) {
  const hasText =
    typeof textMatch === 'string'
      ? (node: Element) => node.textContent === textMatch
      : (node: Element) => textMatch.test(node.textContent || '')

  const matcher = (_content: string, node: Element | null) => {
    if (!node || !hasText(node)) {
      return false
    }

    return Array.from(node?.children || []).every((child) => !hasText(child))
  }

  matcher.toString = () => `textContentMatcher(${textMatch})`

  return matcher
}
