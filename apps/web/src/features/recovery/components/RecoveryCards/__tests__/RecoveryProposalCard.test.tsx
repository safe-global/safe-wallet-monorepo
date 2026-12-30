import type { MockedFunction } from 'vitest'
import { fireEvent, render } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { RECOVERY_EVENTS } from '@/services/analytics/events/recovery'
import { InternalRecoveryProposalCard } from '../RecoveryProposalCard'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

const mockedTrackEvent = trackEvent as MockedFunction<typeof trackEvent>

describe('RecoveryProposalCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('vertical', () => {
    it('should render correctly', () => {
      const mockClose = vi.fn()
      const mockSetTxFlow = vi.fn()

      const { getByTestId, queryByText } = render(
        <InternalRecoveryProposalCard orientation="vertical" onClose={mockClose} setTxFlow={mockSetTxFlow} />,
      )

      expect(getByTestId('recovery-proposal')).toHaveAttribute('data-slot', 'card')
      expect(queryByText(/Recover this account\./)).toBeTruthy()
      expect(queryByText('Your connected wallet can help you regain access by adding a new signer.')).toBeTruthy()
      expect(queryByText('Learn more')).toBeTruthy()

      const recoveryButton = queryByText('Start recovery')
      expect(recoveryButton).toBeTruthy()

      fireEvent.click(recoveryButton!)

      expect(mockClose).toHaveBeenCalled()
      expect(mockSetTxFlow).toHaveBeenCalled()
    })

    it('should track START_RECOVERY event', () => {
      const mockClose = vi.fn()
      const mockSetTxFlow = vi.fn()

      const { getByText } = render(
        <InternalRecoveryProposalCard orientation="vertical" onClose={mockClose} setTxFlow={mockSetTxFlow} />,
      )

      const button = getByText('Start recovery')
      fireEvent.click(button)

      expect(mockedTrackEvent).toHaveBeenCalledWith(RECOVERY_EVENTS.START_RECOVERY, undefined)
    })
  })
  describe('horizontal', () => {
    it('should render correctly', () => {
      const mockSetTxFlow = vi.fn()

      const { queryByText } = render(
        <InternalRecoveryProposalCard orientation="horizontal" setTxFlow={mockSetTxFlow} />,
      )

      expect(queryByText(/Recover this account\./)).toBeTruthy()
      expect(queryByText('Your connected wallet can help you regain access by adding a new signer.')).toBeTruthy()

      const recoveryButton = queryByText('Start recovery')
      expect(recoveryButton).toBeTruthy()

      fireEvent.click(recoveryButton!)

      expect(mockSetTxFlow).toHaveBeenCalled()
    })

    it('should track START_RECOVERY event', () => {
      const mockSetTxFlow = vi.fn()

      const { getByText } = render(<InternalRecoveryProposalCard orientation="horizontal" setTxFlow={mockSetTxFlow} />)

      const button = getByText('Start recovery')
      fireEvent.click(button)

      expect(mockedTrackEvent).toHaveBeenCalledWith(RECOVERY_EVENTS.START_RECOVERY, undefined)
    })
  })
})
