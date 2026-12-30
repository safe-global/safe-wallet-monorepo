import { renderWithUserEvent, waitFor } from '@/tests/test-utils'
import type { ExtendedSafeInfo } from '@safe-global/store/slices/SafeInfo/types'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { mockRole, type TestRole } from '@/tests/mocks/roles'
import { TxModalContext, type TxModalContextType } from '@/components/tx-flow'
import { CancelRecoveryFlow } from '@/components/tx-flow/flows/CancelRecoveryFlow'
import { trackError, Errors } from '@/services/exceptions'
import { RecoveryListItemContext } from '@safe-global/views/features/recovery/components/RecoveryListItem/RecoveryListItemContext'
import CancelRecoveryButton from '.'
import { useClock } from '../../hooks/useClock'
import { dispatchRecoverySkipExpired } from '../../public/services/recovery-sender'
import { NOW, seedRecoveryScenario, type RecoveryScenarioName } from '../../public/utils/test-helpers'
import type { RecoveryQueueItem } from '../../public/types'

vi.mock('../../hooks/useClock')
vi.mock('../../public/services/recovery-sender')
vi.mock('@/services/analytics')
vi.mock('@/services/exceptions', async () => ({
  ...(await vi.importActual('@/services/exceptions')),
  trackError: vi.fn(),
}))
vi.mock('@/hooks/wallets/useWallet')
vi.mock('@/hooks/useIsSafeOwner')
vi.mock('@/hooks/useIsWrongChain')
vi.mock('@/hooks/useProposers')
vi.mock('@/hooks/useIsNestedSafeOwner')
vi.mock('@/hooks/coreSDK/safeCoreSDK')
vi.mock('@/hooks/useSafeInfo')
vi.mock('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary', async () => ({
  ...(await vi.importActual('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary')),
  default: vi.fn(),
}))

const setTxFlow = vi.fn()
const setSubmitError = vi.fn()

const renderButton = (recovery: RecoveryQueueItem) => {
  const txModal: TxModalContextType = { txFlow: undefined, setTxFlow, setFullWidth: vi.fn() }

  return renderWithUserEvent(
    <TxModalContext.Provider value={txModal}>
      <RecoveryListItemContext.Provider value={{ submitError: undefined, setSubmitError }}>
        <CancelRecoveryButton recovery={recovery} />
      </RecoveryListItemContext.Provider>
    </TxModalContext.Provider>,
  )
}

describe('CancelRecoveryButton', () => {
  let safe: ExtendedSafeInfo

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useClock).mockReturnValue(NOW)
    safe = mockSafeInfo({ deployed: true })
  })

  it.each<[TestRole, RecoveryScenarioName, boolean]>([
    ['owner', 'waiting', true],
    ['owner', 'executable', true],
    ['owner', 'notNext', true],
    ['owner', 'expired', true],
    ['owner', 'processing', false],
    ['owner', 'expiredProcessing', false],
    ['nonOwner', 'waiting', false],
    ['nonOwner', 'executable', false],
    ['nonOwner', 'expired', true],
    ['nonOwner', 'expiredProcessing', false],
    ['wrongChain', 'expired', false],
    ['disconnected', 'expired', false],
  ])('as %s, for a %s proposal, is enabled: %s', (role, scenario, isEnabled) => {
    mockRole(role)
    const recovery = seedRecoveryScenario(scenario)

    const { getByRole } = renderButton(recovery)

    expect(getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', !isEnabled)
  })

  it('lets an owner cancel the proposal with a Safe transaction', async () => {
    mockRole('owner')
    const recovery = seedRecoveryScenario('waiting')

    const { getByRole, user } = renderButton(recovery)
    await user.click(getByRole('button', { name: 'Cancel' }))

    expect(setTxFlow).toHaveBeenCalledWith(<CancelRecoveryFlow recovery={recovery} />)
    expect(dispatchRecoverySkipExpired).not.toHaveBeenCalled()
  })

  it('lets a non-owner cancel an expired proposal from the connected wallet', async () => {
    const wallet = mockRole('nonOwner')
    const recovery = seedRecoveryScenario('expired')

    const { getByRole, user } = renderButton(recovery)
    await user.click(getByRole('button', { name: 'Cancel' }))

    expect(dispatchRecoverySkipExpired).toHaveBeenCalledWith({
      provider: wallet?.provider,
      chainId: safe.chainId,
      delayModifierAddress: recovery.address,
      recoveryTxHash: recovery.args.txHash,
      signerAddress: wallet?.address,
    })
    expect(setTxFlow).not.toHaveBeenCalled()
    expect(setSubmitError).not.toHaveBeenCalled()
  })

  it('shows and reports the error when cancelling the expired proposal fails', async () => {
    const error = new Error('User rejected the request')
    vi.mocked(dispatchRecoverySkipExpired).mockRejectedValue(error)
    mockRole('nonOwner')
    const recovery = seedRecoveryScenario('expired')

    const { getByRole, user } = renderButton(recovery)
    await user.click(getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(setSubmitError).toHaveBeenCalledWith(error))
    expect(trackError).toHaveBeenCalledWith(Errors._813, error)
  })
})
