import type { MockedFunction } from 'vitest'
import { fakerChecksummedAddress, render, within } from '@/tests/test-utils'
import ProposersList from '.'
import { faker } from '@faker-js/faker'
import useProposers from '@/hooks/useProposers'
import { useChain, useHasFeature } from '@/hooks/useChains'
import { chainBuilder } from '@/tests/builders/chains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { useNestedSafeOwners } from '@/hooks/useNestedSafeOwners'
import { mockRole } from '@/tests/mocks/roles'
import { FEATURES } from '@safe-global/utils/utils/chains'
import * as walletUtils from '@/utils/wallets'

const NOT_CONNECTED = 'Please connect your wallet'
const NOT_OWNER = 'Your connected wallet is not a signer of this Safe account'

vi.mock('@/hooks/wallets/useWallet')
vi.mock('@/hooks/useIsSafeOwner')
vi.mock('@/hooks/useIsWrongChain')
vi.mock('@/hooks/useProposers')
vi.mock('@/hooks/useIsNestedSafeOwner')
vi.mock('@/hooks/coreSDK/safeCoreSDK')

vi.mock('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary', async () => ({
  ...(await vi.importActual('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary')),
  default: vi.fn(),
}))

vi.mock('@/hooks/useChains', () => ({
  default: vi.fn(() => ({ configs: [] })),
  useHasFeature: vi.fn(() => true),
  useCurrentChain: vi.fn(),
  useChain: vi.fn(),
}))

const mockUsePlanGate = vi.fn()
vi.mock('@/features/spaces/public/hooks/usePlanGate', () => ({
  usePlanGate: (...args: unknown[]) => mockUsePlanGate(...args),
}))

vi.mock('@/hooks/useNestedSafeOwners')
const mockUseNestedSafeOwners = useNestedSafeOwners as MockedFunction<typeof useNestedSafeOwners>

const mockSafeAddress = faker.finance.ethereumAddress()
const mockOwnerAddress = faker.finance.ethereumAddress()

vi.mock('@/hooks/useSafeInfo', () => ({
  default: vi.fn(() => ({
    safeAddress: mockSafeAddress,
    safe: {
      address: { value: mockSafeAddress },
      chainId: '1',
      owners: [{ value: mockOwnerAddress }],
      threshold: 1,
      deployed: true,
    },
    safeLoaded: true,
  })),
}))

describe('ProposersList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRole('owner')
    mockUseNestedSafeOwners.mockReturnValue([])
    ;(useChain as MockedFunction<typeof useChain>).mockReturnValue(
      chainBuilder().with({ chainId: '1', features: [] }).build(),
    )
    mockUsePlanGate.mockReturnValue({ mustUpgradeToSafePro: false, isLoading: false, upgradeHref: '/spaces/plans' })
    ;(useHasFeature as MockedFunction<typeof useHasFeature>).mockReturnValue(true)
    ;(useSafeInfo as MockedFunction<typeof useSafeInfo>).mockReturnValue({
      safeAddress: mockSafeAddress,
      safe: extendedSafeInfoBuilder()
        .with({ address: { value: mockSafeAddress } })
        .with({ deployed: true })
        .with({ owners: [{ value: mockOwnerAddress }] })
        .build(),
      safeLoaded: true,
    } as unknown as ReturnType<typeof useSafeInfo>)
    ;(useProposers as MockedFunction<typeof useProposers>).mockReturnValue({
      data: { results: [] },
    } as unknown as ReturnType<typeof useProposers>)
  })

  it.each(['owner', 'nestedOwner', 'proposerAndOwner'] as const)(
    'should enable the Add proposer button for %s',
    (role) => {
      mockRole(role)

      const { getByTestId } = render(<ProposersList />)

      expect(getByTestId('add-proposer-btn')).toBeEnabled()
    },
  )

  it.each([
    ['proposer', NOT_OWNER],
    ['nonOwner', NOT_OWNER],
    ['disconnected', NOT_CONNECTED],
  ] as const)('should disable the Add proposer button for %s with the reason "%s"', (role, reason) => {
    mockRole(role)

    const { getByTestId, getByLabelText } = render(<ProposersList />)

    expect(getByTestId('add-proposer-btn')).toBeDisabled()
    expect(getByLabelText(reason)).toBeInTheDocument()
  })

  it('marks the Add proposer button with the Pro tag only when the plan gate asks for it', () => {
    const { getByTestId, queryByTestId, rerender } = render(<ProposersList />)
    expect(queryByTestId('pro-tag')).not.toBeInTheDocument()

    mockUsePlanGate.mockReturnValue({
      mustUpgradeToSafePro: false,
      isLoading: false,
      showProTag: true,
      upgradeHref: '/spaces/plans',
    })
    rerender(<ProposersList />)

    expect(getByTestId('add-proposer-btn')).toContainElement(getByTestId('pro-tag'))
  })

  it('should disable the Add proposer button when Safe is undeployed', () => {
    ;(useSafeInfo as MockedFunction<typeof useSafeInfo>).mockReturnValue({
      safeAddress: mockSafeAddress,
      safe: extendedSafeInfoBuilder()
        .with({ address: { value: mockSafeAddress } })
        .with({ deployed: false })
        .with({ owners: [{ value: mockOwnerAddress }] })
        .build(),
      safeLoaded: true,
    } as unknown as ReturnType<typeof useSafeInfo>)

    const { getByTestId } = render(<ProposersList />)

    const button = getByTestId('add-proposer-btn')
    expect(button).toBeDisabled()
  })

  it('replaces the Add proposer button with the Safe Pro lock while the plan gate blocks it', () => {
    mockUsePlanGate.mockReturnValue({ mustUpgradeToSafePro: true, isLoading: false, upgradeHref: '/spaces/plans' })

    const { getByRole, getByTestId, queryByTestId } = render(<ProposersList />)

    expect(mockUsePlanGate).toHaveBeenCalledWith(FEATURES.PROPOSER_GATING)
    expect(queryByTestId('add-proposer-btn')).not.toBeInTheDocument()
    expect(getByTestId('safe-pro-lock')).toHaveTextContent('Existing ones stay active.')
    expect(getByRole('link', { name: 'Explore Safe Pro' })).toHaveAttribute('href', '/spaces/plans')
  })

  it('renders neither the button nor the lock while the plan gate is loading', () => {
    mockUsePlanGate.mockReturnValue({ mustUpgradeToSafePro: false, isLoading: true, upgradeHref: '/spaces/plans' })

    const { queryByTestId } = render(<ProposersList />)

    expect(queryByTestId('add-proposer-btn')).not.toBeInTheDocument()
    expect(queryByTestId('safe-pro-lock')).not.toBeInTheDocument()
  })

  describe('with existing proposers', () => {
    beforeEach(() => {
      vi.spyOn(walletUtils, 'isSmartContract').mockResolvedValue(false)
      ;(useProposers as MockedFunction<typeof useProposers>).mockReturnValue({
        data: {
          results: [
            { delegate: faker.finance.ethereumAddress(), delegator: mockOwnerAddress, label: 'Proposer', safe: null },
            { delegate: faker.finance.ethereumAddress(), delegator: mockOwnerAddress, label: 'Proposer', safe: null },
          ],
        },
      } as unknown as ReturnType<typeof useProposers>)
    })

    it('shows the edit and delete actions of every proposer while the feature is on', async () => {
      const { findAllByTestId, getAllByTestId } = render(<ProposersList />)

      expect(await findAllByTestId('edit-proposer-btn')).toHaveLength(2)
      expect(getAllByTestId('delete-proposer-btn')).toHaveLength(2)
    })

    it('shows the address book names of each proposer and of its creator', async () => {
      const delegate = fakerChecksummedAddress()
      const creator = fakerChecksummedAddress()
      ;(useProposers as MockedFunction<typeof useProposers>).mockReturnValue({
        data: { results: [{ delegate, delegator: creator, label: 'Proposer', safe: null }] },
      } as unknown as ReturnType<typeof useProposers>)

      const { findAllByRole } = render(<ProposersList />, {
        initialReduxState: { addressBook: { '1': { [delegate]: 'AD Proposer1', [creator]: 'Creator' } } },
      })

      const [, firstProposer] = await findAllByRole('row')
      const [proposerCell, creatorCell] = within(firstProposer).getAllByRole('cell')
      expect(proposerCell).toHaveTextContent('AD Proposer1')
      expect(creatorCell).toHaveTextContent('Creator')
    })

    it('keeps listing the proposers but hides adding, editing and deleting while the feature is off', async () => {
      ;(useHasFeature as MockedFunction<typeof useHasFeature>).mockImplementation(
        (feature) => feature !== FEATURES.PROPOSERS,
      )

      const { getByTestId, findAllByRole, queryByTestId } = render(<ProposersList />)

      expect(await findAllByRole('row')).toHaveLength(3)
      expect(getByTestId('proposer-section')).toBeInTheDocument()
      expect(queryByTestId('add-proposer-btn')).not.toBeInTheDocument()
      expect(queryByTestId('edit-proposer-btn')).not.toBeInTheDocument()
      expect(queryByTestId('delete-proposer-btn')).not.toBeInTheDocument()
    })
  })
})
