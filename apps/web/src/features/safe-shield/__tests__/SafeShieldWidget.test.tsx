import { render, screen } from '@/tests/test-utils'
import { ThreatAnalysisBuilder } from '@safe-global/utils/features/safe-shield/builders/threat-analysis.builder'
import SafeShieldWidget from '../components/SafeShieldWidget'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import type {
  ContractAnalysisResults,
  DeadlockAnalysisResults,
  RecipientAnalysisResults,
  ThreatAnalysisResults,
} from '@safe-global/utils/features/safe-shield/types'
import { useSafeShield } from '../public/hooks/useSafeShield'
import { useHypernativeOAuth } from '@/features/hypernative/public/hooks/useHypernativeOAuth'
import { useIsHypernativeEligible } from '@/features/hypernative/public/hooks/useIsHypernativeEligible'
import type { HypernativeAuthStatus } from '@/features/hypernative/public/hooks/useHypernativeOAuth'
import type { HypernativeEligibility } from '@/features/hypernative/public/hooks/useIsHypernativeEligible'
import { hypernativeAuthStatusBuilder } from '@/tests/builders/hypernativeAuthStatus'
import { useCheckSimulation } from '../hooks/useCheckSimulation'

jest.mock('../public/hooks/useSafeShield')
jest.mock('@/features/hypernative/public/hooks/useHypernativeOAuth', () => ({
  ...jest.requireActual('@/features/hypernative/public/hooks/useHypernativeOAuth'),
  useHypernativeOAuth: jest.fn(),
}))
jest.mock('@/features/hypernative/public/hooks/useIsHypernativeEligible', () => ({
  ...jest.requireActual('@/features/hypernative/public/hooks/useIsHypernativeEligible'),
  useIsHypernativeEligible: jest.fn(),
}))
jest.mock('../hooks/useCheckSimulation')
jest.mock('@/features/hypernative/public/components/HnInfoCard', () => ({
  __esModule: true,
  default: ({
    hypernativeAuth,
    showActiveStatus = true,
  }: {
    hypernativeAuth?: HypernativeAuthStatus
    showActiveStatus?: boolean
  }) => (hypernativeAuth && showActiveStatus ? <span>Hypernative Guardian is active</span> : null),
}))
jest.mock('@/features/hypernative/public/components/HnCustomChecksCard', () => ({
  __esModule: true,
  default: () => null,
}))
jest.mock('@/features/safenet-checks/public/components/SafenetChecksSection', () => ({
  __esModule: true,
  default: () => null,
}))

const mockUseSafeShield = useSafeShield as jest.MockedFunction<typeof useSafeShield>
const mockUseHypernativeOAuth = useHypernativeOAuth as jest.MockedFunction<typeof useHypernativeOAuth>
const mockUseIsHypernativeEligible = useIsHypernativeEligible as jest.MockedFunction<typeof useIsHypernativeEligible>
const mockUseCheckSimulation = useCheckSimulation as jest.MockedFunction<typeof useCheckSimulation>

const emptyRecipient: AsyncResult<RecipientAnalysisResults> = [{}, undefined, false]
const emptyContract: AsyncResult<ContractAnalysisResults> = [{}, undefined, false]
const emptyThreat: AsyncResult<ThreatAnalysisResults> = [undefined, undefined, false]
const emptyDeadlock: AsyncResult<DeadlockAnalysisResults> = [undefined, undefined, false]

const makeEligibility = (overrides: Partial<HypernativeEligibility> = {}): HypernativeEligibility => ({
  isHypernativeEligible: false,
  isHypernativeGuard: false,
  isAllowlistedSafe: false,
  loading: false,
  ...overrides,
})

const safeShieldResult = (
  overrides: Partial<ReturnType<typeof useSafeShield>> = {},
): ReturnType<typeof useSafeShield> => ({
  recipient: emptyRecipient,
  contract: emptyContract,
  threat: emptyThreat,
  deadlock: emptyDeadlock,
  safeTx: undefined,
  needsRiskConfirmation: false,
  isRiskConfirmed: false,
  setIsRiskConfirmed: jest.fn(),
  setRecipientAddresses: jest.fn(),
  setPoisoningAddresses: jest.fn(),
  setSafeTx: jest.fn(),
  setAnalysisOnlyTx: jest.fn(),
  setDraftTx: jest.fn(),
  isBlockedByPolicyGuard: false,
  policyRefusal: [undefined, undefined, false],
  safeAnalysis: null,
  addToTrustedList: jest.fn(),
  hasProFeatures: true,
  isSafePro: true,
  isOffchainMessage: false,
  ...overrides,
})

describe('SafeShieldWidget', () => {
  beforeEach(() => {
    mockUseSafeShield.mockReturnValue(safeShieldResult())
    mockUseHypernativeOAuth.mockReturnValue(hypernativeAuthStatusBuilder().build())
    mockUseIsHypernativeEligible.mockReturnValue(makeEligibility())
    mockUseCheckSimulation.mockReturnValue({ hasSimulationError: false, isSimulationSuccess: false })
  })

  it('shows neither the guardian status nor the Hypernative login when the Safe is not eligible', () => {
    render(<SafeShieldWidget />)

    expect(screen.queryByText('Hypernative Guardian is active')).not.toBeInTheDocument()
    expect(screen.queryByTestId('hypernative-login-line')).not.toBeInTheDocument()
  })

  it('shows the guardian status and the Hypernative login when the Safe has the guard', () => {
    mockUseIsHypernativeEligible.mockReturnValue(
      makeEligibility({ isHypernativeEligible: true, isHypernativeGuard: true }),
    )

    render(<SafeShieldWidget />)

    expect(screen.getByText('Hypernative Guardian is active')).toBeInTheDocument()
    expect(screen.getByTestId('hypernative-login-line')).toBeInTheDocument()
  })

  it('shows the Hypernative login without the guardian status when the Safe is allowlisted only', () => {
    mockUseIsHypernativeEligible.mockReturnValue(
      makeEligibility({ isHypernativeEligible: true, isAllowlistedSafe: true }),
    )

    render(<SafeShieldWidget />)

    expect(screen.queryByText('Hypernative Guardian is active')).not.toBeInTheDocument()
    expect(screen.getByTestId('hypernative-login-line')).toBeInTheDocument()
  })

  it('shows neither the guardian status nor the Hypernative login while eligibility is loading', () => {
    mockUseIsHypernativeEligible.mockReturnValue(
      makeEligibility({ isHypernativeEligible: true, isHypernativeGuard: true, loading: true }),
    )

    render(<SafeShieldWidget />)

    expect(screen.queryByText('Hypernative Guardian is active')).not.toBeInTheDocument()
    expect(screen.queryByTestId('hypernative-login-line')).not.toBeInTheDocument()
  })

  it('should, when the policy guard blocks the transaction, hide the threat analysis', () => {
    mockUseSafeShield.mockReturnValue(
      safeShieldResult({ threat: ThreatAnalysisBuilder.noThreat(), isBlockedByPolicyGuard: true }),
    )

    render(<SafeShieldWidget />)

    expect(screen.queryByTestId('threat-analysis-group-card')).not.toBeInTheDocument()
  })
})
