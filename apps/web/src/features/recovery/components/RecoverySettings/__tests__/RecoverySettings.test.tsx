import { fireEvent, render, screen, within, fakerChecksummedAddress } from '@/tests/test-utils'
import { mockChainId, mockSafeInfo } from '@/tests/mocks/hooks'
import * as useChainsHooks from '@/hooks/useChains'
import type { RecoveryStateItem } from '../../../public/types'
import { DAY_IN_SECONDS } from '@/components/tx-flow/flows/UpsertRecovery/useRecoveryPeriods'
import recoveryStore from '../../RecoveryContext'
import { useModuleGuard } from '@/features/policy-guard/public/hooks/useModuleGuard'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import RecoverySettings from '..'

jest.mock('@/features/policy-guard/public/hooks/useModuleGuard')
jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/wallets/useWallet')
jest.mock('@/hooks/useIsSafeOwner')
jest.mock('@/hooks/useIsWrongChain')
jest.mock('@/hooks/useProposers')
jest.mock('@/hooks/useIsNestedSafeOwner')
jest.mock('@/hooks/coreSDK/safeCoreSDK')
jest.mock('@/hooks/useSafeInfo')

jest.mock('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary', () => ({
  ...jest.requireActual('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary'),
  __esModule: true,
  default: jest.fn(),
}))

const delayModifierBuilder = ({
  recoverers,
  delay,
  expiry,
}: {
  recoverers: string[]
  delay: number
  expiry: number
}): RecoveryStateItem => ({
  address: fakerChecksummedAddress(),
  recoverers,
  delay: BigInt(delay),
  expiry: BigInt(expiry),
  txNonce: 0n,
  queueNonce: 0n,
  queue: [],
})

const setRecovery = (delayModifiers: RecoveryStateItem[]) => {
  recoveryStore.setStore({ state: [delayModifiers, undefined, false], pending: {} })
}

const SEPOLIA = '11155111'
const POLICY_GUARD = getPolicyGuardAddress(SEPOLIA)

const readModuleGuard = (read: Partial<ReturnType<typeof useModuleGuard>>) =>
  jest.mocked(useModuleGuard).mockReturnValue({ isSupported: true, isLoading: false, refetch: jest.fn(), ...read })

const setUpRecovery = () =>
  setRecovery([delayModifierBuilder({ recoverers: [fakerChecksummedAddress()], delay: DAY_IN_SECONDS, expiry: 0 })])

describe('RecoverySettings', () => {
  beforeEach(() => {
    jest.spyOn(useChainsHooks, 'useHasFeature').mockReturnValue(true)
    jest.clearAllMocks()
    mockSafeInfo({ deployed: true })
    mockChainId(SEPOLIA)
    readModuleGuard({ moduleGuard: undefined })
  })

  it.each([
    ['no module guard', undefined],
    ['a module guard that is no policy guard', fakerChecksummedAddress()],
  ])('says that the Recoverer can recover the Safe when it has %s', (_, moduleGuard) => {
    setUpRecovery()
    readModuleGuard({ moduleGuard })

    render(<RecoverySettings />)

    expect(screen.getByText(/will be able to recover your Safe account/)).toBeInTheDocument()
  })

  it('says that the allowlist blocks recovery when the policy guard is the module guard', () => {
    setUpRecovery()
    readModuleGuard({ moduleGuard: POLICY_GUARD })

    render(<RecoverySettings />)

    expect(screen.getByText(/The allowlist of this Safe account blocks account recovery/)).toBeInTheDocument()
    expect(screen.queryByText(/will be able to recover your Safe account/)).not.toBeInTheDocument()
  })

  it('says nothing about the Recoverer while the module guard is being read', () => {
    setUpRecovery()
    readModuleGuard({ isLoading: true })

    render(<RecoverySettings />)

    expect(screen.getByTestId('recovery-description-loading')).toBeInTheDocument()
    expect(screen.queryByText(/will be able to recover your Safe account/)).not.toBeInTheDocument()
  })

  it('shows an error and reads again on retry when the module guard read fails', () => {
    const refetch = jest.fn()
    setUpRecovery()
    readModuleGuard({ error: new Error('The RPC did not answer'), refetch })

    render(<RecoverySettings />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(refetch).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/will be able to recover your Safe account/)).not.toBeInTheDocument()
  })

  it('says that the Recoverer can recover the Safe on a chain without the policy guard, even when the read fails', () => {
    mockChainId('999999')
    setUpRecovery()
    readModuleGuard({ error: new Error('The RPC did not answer') })

    render(<RecoverySettings />)

    expect(screen.getByText(/will be able to recover your Safe account/)).toBeInTheDocument()
  })

  it('offers to set up recovery when the Safe has no Delay modifier', () => {
    setRecovery([])

    render(<RecoverySettings />)

    expect(screen.getByTestId('setup-recovery-btn')).toHaveTextContent('Set up recovery')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('lists each recoverer with its review window and proposal expiry', () => {
    const [longRecoverer, shortRecoverer] = [fakerChecksummedAddress(), fakerChecksummedAddress()]
    setRecovery([
      delayModifierBuilder({ recoverers: [longRecoverer], delay: 56 * DAY_IN_SECONDS, expiry: 0 }),
      delayModifierBuilder({ recoverers: [shortRecoverer], delay: 5 * 60, expiry: 60 * 60 }),
    ])

    render(<RecoverySettings />)

    const [, longRow, shortRow] = screen.getAllByRole('row')
    expect(longRow).toHaveTextContent(longRecoverer.slice(-4))
    expect(within(longRow).getByText('56 days')).toBeInTheDocument()
    expect(within(longRow).getByText('never')).toBeInTheDocument()
    expect(shortRow).toHaveTextContent(shortRecoverer.slice(-4))
    expect(within(shortRow).getByText('5 minutes')).toBeInTheDocument()
    expect(within(shortRow).getByText('1 hour')).toBeInTheDocument()
    expect(screen.queryByTestId('setup-recovery-btn')).not.toBeInTheDocument()
  })
})
