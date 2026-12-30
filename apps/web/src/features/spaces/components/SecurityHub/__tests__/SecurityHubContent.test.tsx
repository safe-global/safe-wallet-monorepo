import type { Mock } from 'vitest'
import { render } from '@testing-library/react'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import SecurityHubContent from '../SecurityHubContent'
import type { SelectedSafe, SpaceSafeEntry } from '@safe-global/views/features/spaces/components/SecurityHub/types'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

vi.mock('@/features/security/public/hooks/useSecurityServices', () => ({
  useSecurityServices: () => ({
    scanKey: (address: string, chainId: string) => `${chainId}:${address}`,
    getSafeGrade: (results: { grade: string }) => results.grade,
  }),
}))

const reconciledSafes = { isLoadingSpacesSafes: false, isLoadingOverviews: false, safes: [] as SpaceSafeEntry[] }
vi.mock('../hooks/useReconciledSpaceSafes', () => ({
  default: () => ({ ...reconciledSafes, deployedEntries: [], balanceMap: {}, overviewMap: {} }),
}))
const scanState = { allScanResults: {} as Record<string, { grade: string }> }
vi.mock('../hooks/useScanResultsState', () => ({
  default: () => ({
    allScanResults: scanState.allScanResults,
    scanTimestamps: {},
    lastScannedAt: null,
    handleScanComplete: vi.fn(),
  }),
}))
vi.mock('../hooks/useAutoScanOrchestrator', () => ({
  default: () => ({ scanningKeys: [], isRunning: false, scanIncomplete: false, startScan: vi.fn() }),
}))
const drawerState = { selectedSafe: null as SelectedSafe | null }
const mockOpenReport = vi.fn()
vi.mock('../hooks/useReportDrawer', () => ({
  default: () => ({
    selectedSafe: drawerState.selectedSafe,
    selectedEntry: undefined,
    scanContext: null,
    openReport: mockOpenReport,
    closeReport: vi.fn(),
  }),
}))

vi.mock('../components/WorkspaceHealthCard/WorkspaceHealthCard', () => ({ default: () => null }))
let viewReport: (address: string, chainId: string) => void
vi.mock('../components/SecuritySafesTable/SecuritySafesTable', () => ({
  default: (props: { onViewReport: (address: string, chainId: string) => void }) => {
    viewReport = props.onViewReport
    return null
  },
}))
vi.mock('../components/SecurityReportDrawer/SecurityReportDrawer', () => ({ default: () => null }))
vi.mock('../components/SecurityEmptyState/SecurityEmptyState', () => ({ default: () => null }))

const safeEntry = (chainId: string): SpaceSafeEntry => ({
  address: `0x${chainId}`,
  chainId,
  isMultichain: false,
  chainEntries: [{ chainId, isDeployed: true }],
})

describe('SecurityHubContent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reconciledSafes.isLoadingSpacesSafes = false
    reconciledSafes.safes = []
    drawerState.selectedSafe = null
    scanState.allScanResults = {}
  })

  it('tracks the view with the number of accounts', () => {
    reconciledSafes.safes = [safeEntry('1'), safeEntry('11155111')]

    render(<SecurityHubContent />)

    expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.SECURITY_HUB_VIEWED, { 'Account Count': 2 })
  })

  it('does not track the view until the accounts have loaded', () => {
    reconciledSafes.isLoadingSpacesSafes = true

    const { rerender } = render(<SecurityHubContent />)
    expect(trackEvent).not.toHaveBeenCalled()

    reconciledSafes.isLoadingSpacesSafes = false
    reconciledSafes.safes = [safeEntry('1')]
    rerender(<SecurityHubContent />)

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.SECURITY_HUB_VIEWED, { 'Account Count': 1 })
  })

  it('tracks the view once per mount', () => {
    reconciledSafes.safes = [safeEntry('1')]

    const { rerender } = render(<SecurityHubContent />)
    rerender(<SecurityHubContent />)
    rerender(<SecurityHubContent />)

    expect(trackEvent).toHaveBeenCalledTimes(1)
  })

  it('tracks an empty workspace as a view with no accounts', () => {
    render(<SecurityHubContent />)

    expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.SECURITY_HUB_VIEWED, { 'Account Count': 0 })
  })

  describe('report drawer', () => {
    const SAFE = { address: '0xabc', chainId: '1' }

    beforeEach(() => {
      reconciledSafes.safes = [safeEntry('1')]
    })

    it('tracks opening a report with its chain, address and grade', () => {
      scanState.allScanResults = { '1:0xabc': { grade: 'at_risk' } }
      render(<SecurityHubContent />)
      ;(trackEvent as Mock).mockClear()

      viewReport(SAFE.address, SAFE.chainId)

      expect(trackEvent).toHaveBeenCalledWith(SPACE_EVENTS.SECURITY_REPORT_OPENED, {
        'Chain ID': '1',
        'Safe Address': '0xabc',
        Result: 'at_risk',
      })
      expect(mockOpenReport).toHaveBeenCalledWith('0xabc', '1')
    })

    it('does not track when the open report is toggled closed', () => {
      drawerState.selectedSafe = SAFE
      render(<SecurityHubContent />)
      ;(trackEvent as Mock).mockClear()

      viewReport(SAFE.address, SAFE.chainId)

      expect(trackEvent).not.toHaveBeenCalled()
      expect(mockOpenReport).toHaveBeenCalledWith('0xabc', '1')
    })

    it('tracks switching from one open report to another', () => {
      drawerState.selectedSafe = { address: '0xother', chainId: '1' }
      render(<SecurityHubContent />)
      ;(trackEvent as Mock).mockClear()

      viewReport(SAFE.address, SAFE.chainId)

      expect(trackEvent).toHaveBeenCalledWith(
        SPACE_EVENTS.SECURITY_REPORT_OPENED,
        expect.objectContaining({ 'Safe Address': '0xabc' }),
      )
    })

    it('tracks an unscanned safe with no grade', () => {
      render(<SecurityHubContent />)
      ;(trackEvent as Mock).mockClear()

      viewReport(SAFE.address, SAFE.chainId)

      expect(trackEvent).toHaveBeenCalledWith(
        SPACE_EVENTS.SECURITY_REPORT_OPENED,
        expect.objectContaining({ Result: undefined }),
      )
    })
  })
})
