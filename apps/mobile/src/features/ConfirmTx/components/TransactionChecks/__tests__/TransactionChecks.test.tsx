import type React from 'react'
import { render, userEvent } from '@/src/tests/test-utils'
import { TransactionChecks } from '../TransactionChecks'
import { useTransactionSecurity } from '../hooks/useTransactionSecurity'
import { useRouter } from 'expo-router'
import { useHasFeature } from '@/src/hooks/useHasFeature'
import { isTxSimulationEnabled } from '@safe-global/utils/components/tx/security/tenderly/utils'
import { selectActiveChain } from '@/src/store/chains'

type SecurityHookReturn = ReturnType<typeof useTransactionSecurity>

interface MockSafeListItemProps {
  onPress: () => void
  leftNode: React.ReactNode
  label: string
  rightNode: React.ReactNode
  bottomContent?: React.ReactNode
}

interface MockTransactionChecksLeftNodeProps {
  security: SecurityHookReturn
}

interface MockTransactionChecksBottomContentProps {
  security: SecurityHookReturn
}

// Mock the dependencies
vi.mock('../hooks/useTransactionSecurity')
vi.mock('expo-router')
vi.mock('@/src/hooks/useHasFeature')
vi.mock('@safe-global/utils/components/tx/security/tenderly/utils')
vi.mock('@/src/store/hooks', () => ({
  useAppSelector: vi.fn(),
  useAppDispatch: vi.fn(),
}))
vi.mock('@/src/components/SafeListItem', async () => {
  const React = await import('react')
  const { Pressable, View, Text } = await import('react-native')
  return {
    SafeListItem: ({ onPress, leftNode, label, rightNode, bottomContent }: MockSafeListItemProps) =>
      React.createElement(
        Pressable,
        { testID: 'safe-list-item', onPress },
        React.createElement(View, { testID: 'left-node' }, leftNode),
        React.createElement(Text, { testID: 'label' }, label),
        React.createElement(View, { testID: 'right-node' }, rightNode),
        bottomContent && React.createElement(View, { testID: 'bottom-content' }, bottomContent),
      ),
  }
})
vi.mock('../components/TransactionChecksLeftNode', async () => {
  const React = await import('react')
  const { View } = await import('react-native')
  return {
    TransactionChecksLeftNode: ({ security }: MockTransactionChecksLeftNodeProps) =>
      React.createElement(View, {
        testID: 'transaction-checks-left-node',
        accessibilityLabel: security.isScanning ? 'scanning' : 'idle',
      }),
  }
})
vi.mock('../components/TransactionChecksBottomContent', async () => {
  const React = await import('react')
  const { View } = await import('react-native')
  return {
    TransactionChecksBottomContent: ({ security }: MockTransactionChecksBottomContentProps) =>
      security.hasIssues || security.hasContractManagement || security.error
        ? React.createElement(View, { testID: 'transaction-checks-bottom-content' })
        : null,
  }
})

const mockUseTransactionSecurity = vi.mocked(useTransactionSecurity)
const mockUseRouter = vi.mocked(useRouter)
const mockUseHasFeature = vi.mocked(useHasFeature)
const mockIsTxSimulationEnabled = vi.mocked(isTxSimulationEnabled)

// Import useAppSelector after mocking
const { useAppSelector, useAppDispatch } = await import('@/src/store/hooks')
const mockUseAppSelector = vi.mocked(useAppSelector)
const mockUseAppDispatch = vi.mocked(useAppDispatch)

describe('TransactionChecks', () => {
  const mockPush = vi.fn()
  const mockChain = { chainId: '1', chainName: 'Ethereum' }

  beforeEach(() => {
    vi.clearAllMocks()
    const mockRouter = {
      push: mockPush,
    }
    mockUseRouter.mockReturnValue(mockRouter as never)
    mockUseAppDispatch.mockReturnValue(vi.fn() as never)
    mockUseAppSelector.mockImplementation((selector: unknown) => {
      if (selector === selectActiveChain) {
        return mockChain
      }
      return undefined
    })
    // Default: enable both features
    mockUseHasFeature.mockReturnValue(true)
    mockIsTxSimulationEnabled.mockReturnValue(true)
  })

  const createSecurityState = (overrides: Partial<SecurityHookReturn> = {}): SecurityHookReturn => ({
    enabled: true,
    isScanning: false,
    hasError: false,
    payload: undefined,
    error: undefined,
    isHighRisk: false,
    isMediumRisk: false,
    hasWarnings: false,
    hasIssues: false,
    hasContractManagement: false,
    ...overrides,
  })

  it('should render with correct label when not scanning', () => {
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('label')).toHaveTextContent('Transaction checks')
  })

  it('should render with scanning label when scanning', () => {
    const security = createSecurityState({ isScanning: true })
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('label')).toHaveTextContent('Checking transaction...')
  })

  it('should render left node with security state', () => {
    const security = createSecurityState({ isScanning: true })
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    const leftNode = getByTestId('transaction-checks-left-node')
    expect(leftNode.props.accessibilityLabel).toBe('scanning')
  })

  it('should render bottom content when security has issues', () => {
    const security = createSecurityState({ hasIssues: true })
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('transaction-checks-bottom-content')).toBeTruthy()
  })

  it('should render bottom content when contract management detected', () => {
    const security = createSecurityState({ hasContractManagement: true })
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('transaction-checks-bottom-content')).toBeTruthy()
  })

  it('should render bottom content when security error exists', () => {
    const security = createSecurityState({ error: new Error('Test error') })
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('transaction-checks-bottom-content')).toBeTruthy()
  })

  it('should not render bottom content when no issues', () => {
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    const { queryByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(queryByTestId('transaction-checks-bottom-content')).toBeFalsy()
  })

  it('should navigate to transaction checks page on press', async () => {
    const user = userEvent.setup()
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-123" />)

    await user.press(getByTestId('safe-list-item'))

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/transaction-checks',
      params: { txId: 'test-tx-123' },
    })
  })

  it('should pass txDetails to useTransactionSecurity hook', () => {
    const txDetails = { txId: 'test-tx', txInfo: {} } as Parameters<typeof useTransactionSecurity>[0]
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    render(<TransactionChecks txId="test-tx-id" txDetails={txDetails} />)

    expect(mockUseTransactionSecurity).toHaveBeenCalledWith(txDetails)
  })

  it('should handle undefined txDetails', () => {
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    render(<TransactionChecks txId="test-tx-id" />)

    expect(mockUseTransactionSecurity).toHaveBeenCalledWith(undefined)
  })

  it('should not render bottomContent if security is disabled', () => {
    const security = createSecurityState({ enabled: false, hasIssues: true })
    mockUseTransactionSecurity.mockReturnValue(security)

    const { queryByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    const bottomContent = queryByTestId('transaction-checks-bottom-content')
    expect(bottomContent).toBeNull()
  })

  it('should return null when both tenderly and blockaid are disabled', () => {
    mockIsTxSimulationEnabled.mockReturnValue(false)
    mockUseHasFeature.mockReturnValue(false)
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    const { queryByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(queryByTestId('safe-list-item')).toBeNull()
  })

  it('should render when only blockaid is enabled', () => {
    mockIsTxSimulationEnabled.mockReturnValue(false)
    mockUseHasFeature.mockReturnValue(true)
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('safe-list-item')).toBeTruthy()
  })

  it('should render when only tenderly is enabled', () => {
    mockIsTxSimulationEnabled.mockReturnValue(true)
    mockUseHasFeature.mockReturnValue(false)
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('safe-list-item')).toBeTruthy()
  })

  it('should render when both tenderly and blockaid are enabled', () => {
    mockIsTxSimulationEnabled.mockReturnValue(true)
    mockUseHasFeature.mockReturnValue(true)
    const security = createSecurityState()
    mockUseTransactionSecurity.mockReturnValue(security)

    const { getByTestId } = render(<TransactionChecks txId="test-tx-id" />)

    expect(getByTestId('safe-list-item')).toBeTruthy()
  })
})
