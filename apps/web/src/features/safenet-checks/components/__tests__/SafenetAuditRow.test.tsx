import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import { useChain } from '@/hooks/useChains'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { AttestationVerificationStatus, CheckStatus } from '@safe-global/utils/features/safenet-checks'
import { useSafenetCheck } from '@safe-global/utils/features/safenet-checks/hooks'
import {
  buildBenignSnapshot,
  buildCheckView,
  buildSnapshot,
  attestedEvent,
  sentinelRevealedEvent,
} from '@safe-global/utils/features/safenet-checks/builders'
import { formatAuditDateTime } from '@/components/common/AuditLog'
import { SafenetAuditRow } from '../SafenetAuditRow'
import { SAFENET_EXPLORER_LINK_LABEL } from '../SafenetLinks'

vi.mock('@safe-global/utils/features/safenet-checks/hooks', async () => ({
  ...(await vi.importActual('@safe-global/utils/features/safenet-checks/hooks')),
  useSafenetCheck: vi.fn(),
}))
vi.mock('@/hooks/useChains', () => ({
  useChain: vi.fn(),
}))

const mockUseSafenetCheck = useSafenetCheck as MockedFunction<typeof useSafenetCheck>
const mockUseChain = useChain as MockedFunction<typeof useChain>

const HASH = `0x${'ab'.repeat(32)}`

const view = buildCheckView

describe('SafenetAuditRow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders nothing before the first snapshot (no phantom step per transaction)', () => {
    mockUseSafenetCheck.mockReturnValue(view({ isLoading: true }))

    const { container } = render(<SafenetAuditRow safeTxHash={HASH} chainId="100" />)

    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    ['NO_CHECK', 'proven'],
    ['WINDOW_UNCERTAIN', 'heuristic'],
  ] as const)('renders nothing when the read found no check: %s', (unavailableReason, windowCoverage) => {
    const snapshot = buildSnapshot({
      safeTxHash: HASH as `0x${string}`,
      status: CheckStatus.UNAVAILABLE,
      windowCoverage,
    })
    mockUseSafenetCheck.mockReturnValue(view({ snapshot, unavailableReason }))

    const { container } = render(<SafenetAuditRow safeTxHash={HASH} chainId="100" />)

    expect(container).toBeEmptyDOMElement()
  })

  it("renders a neutral step by Safenet when Safenet's status could not be read", () => {
    mockUseSafenetCheck.mockReturnValue(view({ unavailableReason: 'READ_FAILED' }))

    render(<SafenetAuditRow safeTxHash={HASH} chainId="100" />)

    expect(screen.getByText("Couldn't read Safenet status")).toBeInTheDocument()
    expect(screen.getByText('By Safenet')).toBeInTheDocument()
    expect(screen.queryByTestId('safenet-explorer-link')).not.toBeInTheDocument()
  })

  it('renders a Simulating step by Safenet while the check is in flight', () => {
    const snapshot = buildSnapshot({ safeTxHash: HASH as `0x${string}`, status: CheckStatus.IN_PROGRESS })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.IN_PROGRESS, publicStatus: CheckStatus.IN_PROGRESS }),
    )

    render(<SafenetAuditRow safeTxHash={HASH} chainId="100" />)

    expect(screen.getByText('Simulating')).toBeInTheDocument()
    expect(screen.getByText('By Safenet')).toBeInTheDocument()
    expect(screen.queryByTestId('safenet-explorer-link')).not.toBeInTheDocument()
    expect(screen.queryByText(/2026/)).not.toBeInTheDocument()
  })

  it('links a verified check to the Safenet explorer, not to the attestation transaction', () => {
    const attested = attestedEvent({ safeTxHash: HASH as `0x${string}` })
    const snapshot = buildBenignSnapshot({
      safeTxHash: HASH as `0x${string}`,
      events: [attested],
      // The link must point at the event whose signature produced the verdict.
      attestation: { status: AttestationVerificationStatus.VERIFIED, signatureId: attested.signatureId, message: null },
    })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.BENIGN, publicStatus: CheckStatus.BENIGN }),
    )
    // A configured block explorer must not replace the Safenet explorer link.
    mockUseChain.mockReturnValue({
      blockExplorerUriTemplate: {
        txHash: 'https://gnosisscan.io/tx/{{txHash}}',
        address: 'https://gnosisscan.io/address/{{address}}',
        api: '',
      },
    } as Chain)

    render(<SafenetAuditRow safeTxHash={HASH} chainId="1" />)

    expect(screen.getByText('No issues found')).toBeInTheDocument()
    expect(screen.getByText(/^By/)).toBeInTheDocument()
    const link = screen.getByTestId('safenet-explorer-link')
    expect(link).toHaveTextContent('Safenet')
    expect(link).toHaveAccessibleName(SAFENET_EXPLORER_LINK_LABEL)
    expect(link).toHaveAttribute('href', expect.stringContaining(`/#/safeTx?chainId=1&safeTxHash=${HASH}`))
  })

  it('dates the No-issues step from the attested block', () => {
    // 2026-08-03T09:39:45Z — the block the attestation landed in, not read time.
    const snapshot = buildBenignSnapshot({ safeTxHash: HASH as `0x${string}`, attestedAtMs: 1_785_749_985_000 })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.BENIGN, publicStatus: CheckStatus.BENIGN }),
    )

    render(<SafenetAuditRow safeTxHash={HASH} chainId="1" />)

    expect(screen.getByText(formatAuditDateTime(1_785_749_985_000))).toBeInTheDocument()
  })

  it('renders a Check failed step dated from the deadline block', () => {
    const timedOutAtMs = faker.date.recent().getTime()
    const snapshot = buildSnapshot({ safeTxHash: HASH as `0x${string}`, status: CheckStatus.TIMED_OUT, timedOutAtMs })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.TIMED_OUT, publicStatus: CheckStatus.TIMED_OUT }),
    )

    render(<SafenetAuditRow safeTxHash={HASH} chainId="1" />)

    expect(screen.getByText('Check failed')).toBeInTheDocument()
    expect(screen.getByText(formatAuditDateTime(timedOutAtMs))).toBeInTheDocument()
  })

  it('renders an Under review step by Safenet that links the explorer while a dispute is open', () => {
    const snapshot = buildSnapshot({ safeTxHash: HASH as `0x${string}`, status: CheckStatus.DISPUTED })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.DISPUTED, publicStatus: CheckStatus.DISPUTED }),
    )

    render(<SafenetAuditRow safeTxHash={HASH} chainId="100" />)

    expect(screen.getByText('Under review')).toBeInTheDocument()
    expect(screen.queryByText('Check failed')).not.toBeInTheDocument()
    expect(screen.getByTestId('safenet-explorer-link')).toHaveAttribute(
      'href',
      expect.stringContaining(`/#/safeTx?chainId=100&safeTxHash=${HASH}`),
    )
  })

  it('renders No issues found without a date when the attested header could not be read', () => {
    const snapshot = buildBenignSnapshot({ safeTxHash: HASH as `0x${string}`, attestedAtMs: null })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.BENIGN, publicStatus: CheckStatus.BENIGN }),
    )

    render(<SafenetAuditRow safeTxHash={HASH} chainId="1" />)

    expect(screen.getByText('No issues found')).toBeInTheDocument()
    expect(screen.queryByText(/2026/)).not.toBeInTheDocument()
  })

  it('links a MALICIOUS step to the Safenet explorer', () => {
    const snapshot = buildSnapshot({
      safeTxHash: HASH as `0x${string}`,
      status: CheckStatus.MALICIOUS,
      events: [sentinelRevealedEvent({ sentinel: '0x1', approved: false, reason: 'R-4.6' })],
    })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.MALICIOUS, publicStatus: CheckStatus.MALICIOUS }),
    )

    render(<SafenetAuditRow safeTxHash={HASH} chainId="1" />)

    expect(screen.getByText('Risk detected')).toBeInTheDocument()
    const link = screen.getByTestId('safenet-explorer-link')
    expect(link).toHaveAccessibleName(SAFENET_EXPLORER_LINK_LABEL)
    expect(link).toHaveAttribute('href', expect.stringContaining(`/#/safeTx?chainId=1&safeTxHash=${HASH}`))
  })

  it('names a risk that cites only warning rules "Issues found", like Safe Shield', () => {
    const snapshot = buildSnapshot({
      safeTxHash: HASH as `0x${string}`,
      status: CheckStatus.MALICIOUS,
      events: [
        sentinelRevealedEvent({ sentinel: '0x1', approved: false, reason: 'R-4.2' }),
        sentinelRevealedEvent({ sentinel: '0x2', approved: false, reason: 'R-4.1' }),
      ],
    })
    mockUseSafenetCheck.mockReturnValue(
      view({ snapshot, status: CheckStatus.MALICIOUS, publicStatus: CheckStatus.MALICIOUS }),
    )

    render(<SafenetAuditRow safeTxHash={HASH} chainId="1" />)

    expect(screen.getByText('Issues found')).toBeInTheDocument()
    expect(screen.queryByText('Risk detected')).not.toBeInTheDocument()
  })
})
