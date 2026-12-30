import type { Mock } from 'vitest'
import { render, screen } from '@/tests/test-utils'
import * as useChains from '@/hooks/useChains'
import { ThreatAnalysis } from '../ThreatAnalysis'
import type { ThreatAnalysisResults, ThreatAnalysisResult } from '@safe-global/utils/features/safe-shield/types'
import { Severity, ThreatStatus, CommonSharedStatus } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { hypernativeAuthStatusBuilder } from '@/tests/builders/hypernativeAuthStatus'

// Mock AnalysisGroupCard — forward expandedGroups to a data attribute for assertions
vi.mock('../../AnalysisGroupCard/AnalysisGroupCard', () => ({
  AnalysisGroupCard: vi.fn(
    ({ children, delay, highlightedSeverity, analyticsEvent, requestId, expandedGroups, 'data-testid': testId }) => (
      <div
        data-testid={testId}
        data-delay={delay}
        data-severity={highlightedSeverity}
        data-analytics={analyticsEvent}
        data-request-id={requestId}
        data-expanded-groups={expandedGroups ? JSON.stringify(expandedGroups) : undefined}
      >
        AnalysisGroupCard
        {children}
      </div>
    ),
  ),
}))

// Mock AnalysisGroupCardDisabled
vi.mock('@safe-global/views/features/safe-shield/components/ThreatAnalysis/AnalysisGroupCardDisabled', () => ({
  AnalysisGroupCardDisabled: vi.fn(({ children, 'data-testid': testId }) => (
    <div data-testid={testId}>AnalysisGroupCardDisabled: {children}</div>
  )),
}))

// Mock analytics
vi.mock('@/services/analytics/events/safe-shield', () => ({
  SAFE_SHIELD_EVENTS: {
    THREAT_ANALYZED: { action: 'Threat analyzed', category: 'safe-shield' },
  },
}))
vi.mock('@/services/analytics', async () => ({
  ...(
    (await vi.importActual('@safe-global/test/mocks/analytics')) as { createAnalyticsMock: () => object }
  ).createAnalyticsMock(),
}))

// Forward expandedGroups + overflowRow to data attributes / children for assertions
vi.mock('@/features/hypernative/public/components/HnAnalysisGroupCard', () => ({
  default: vi.fn(
    ({
      children,
      delay,
      highlightedSeverity,
      analyticsEvent,
      requestId,
      expandedGroups,
      overflowRow,
      'data-testid': testId,
    }) => (
      <div
        data-testid={testId}
        data-delay={delay}
        data-severity={highlightedSeverity}
        data-analytics={analyticsEvent}
        data-request-id={requestId}
        data-expanded-groups={expandedGroups ? JSON.stringify(expandedGroups) : undefined}
      >
        HnAnalysisGroupCard
        {overflowRow}
        {children}
      </div>
    ),
  ),
}))

// Mock useSafeShieldAssessmentUrl
vi.mock('@/features/hypernative/public/hooks/useSafeShieldAssessmentUrl', () => ({
  useSafeShieldAssessmentUrl: vi.fn(() => 'https://hn.example/report'),
}))

// Mock HnViewMoreOnHypernativeRow so we can assert its presence and props
vi.mock('@/features/hypernative/public/components/HnViewMoreOnHypernativeRow', () => ({
  HnViewMoreOnHypernativeRow: vi.fn(({ overflowCount, assessmentUrl }) => (
    <div data-testid="overflow-row" data-overflow-count={overflowCount} data-assessment-url={assessmentUrl ?? ''}>
      +{overflowCount}
    </div>
  )),
}))

describe('ThreatAnalysis', () => {
  beforeEach(() => {
    vi.spyOn(useChains, 'useHasFeature').mockReturnValue(true)
  })

  const createThreatResult = (overrides?: Partial<ThreatAnalysisResult>): ThreatAnalysisResult =>
    ({
      severity: Severity.WARN,
      type: ThreatStatus.HYPERNATIVE_GUARD,
      title: 'Threat detected',
      description: 'This is a threat',
      ...overrides,
    }) as ThreatAnalysisResult

  const createThreatResults = (overrides?: Partial<ThreatAnalysisResults>): ThreatAnalysisResults => {
    return {
      THREAT: [createThreatResult()],
      ...overrides,
    }
  }

  describe('when Hypernative authentication is required', () => {
    it('should render disabled card when hypernativeAuth is defined but not authenticated', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]
      const hypernativeAuth = hypernativeAuthStatusBuilder().build()

      render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
      expect(screen.getByText('AnalysisGroupCardDisabled: Threat analysis')).toBeInTheDocument()
      expect(screen.queryByText('AnalysisGroupCard')).not.toBeInTheDocument()
    })

    it('should render disabled card when hypernativeAuth is defined and token is expired', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]
      const hypernativeAuth = hypernativeAuthStatusBuilder()
        .with({ isAuthenticated: true, isTokenExpired: true })
        .build()

      render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
      expect(screen.getByText('AnalysisGroupCardDisabled: Threat analysis')).toBeInTheDocument()
      expect(screen.queryByText('AnalysisGroupCard')).not.toBeInTheDocument()
    })

    it('should render disabled card even when threat results exist', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        createThreatResults({ THREAT: [createThreatResult({ severity: Severity.CRITICAL })] }),
        undefined,
        false,
      ]
      const hypernativeAuth = hypernativeAuthStatusBuilder().build()

      render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

      expect(screen.getByText('AnalysisGroupCardDisabled: Threat analysis')).toBeInTheDocument()
      expect(screen.queryByText('AnalysisGroupCard')).not.toBeInTheDocument()
    })
  })

  describe('when Hypernative authentication is not required', () => {
    it('should return null when threatResults is undefined', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [undefined, undefined, false]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })

    it('should return null when threatResults is empty object', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [{}, undefined, false]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })

    it('should return null when threatResults only contains BALANCE_CHANGE', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        {
          BALANCE_CHANGE: [
            {
              asset: { type: 'NATIVE', symbol: 'ETH' },
              in: [{ value: '1000000000000000000' }],
              out: [],
            },
          ],
        },
        undefined,
        false,
      ]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })

    it('should return null when threatResults only contains CUSTOM_CHECKS', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        {
          CUSTOM_CHECKS: [createThreatResult()],
        },
        undefined,
        false,
      ]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })

    it('should return null when threatResults only contains BALANCE_CHANGE and CUSTOM_CHECKS', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        {
          BALANCE_CHANGE: [
            {
              asset: { type: 'NATIVE', symbol: 'ETH' },
              in: [{ value: '1000000000000000000' }],
              out: [],
            },
          ],
          CUSTOM_CHECKS: [createThreatResult()],
        },
        undefined,
        false,
      ]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })

    it('should render AnalysisGroupCard when THREAT exists and hypernativeAuth is undefined', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]

      render(<ThreatAnalysis threat={threat} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
      expect(screen.getByText('AnalysisGroupCard')).toBeInTheDocument()
      expect(screen.queryByText('AnalysisGroupCardDisabled')).not.toBeInTheDocument()
    })

    it('should render HnAnalysisGroupCard when THREAT exists and hypernativeAuth is authenticated', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]
      const hypernativeAuth = hypernativeAuthStatusBuilder()
        .with({ isAuthenticated: true, isTokenExpired: false })
        .build()

      render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
      expect(screen.getByText('HnAnalysisGroupCard')).toBeInTheDocument()
      expect(screen.queryByText('AnalysisGroupCardDisabled')).not.toBeInTheDocument()
    })

    it('should render AnalysisGroupCard, not HnAnalysisGroupCard, when hypernativeAuth is set but the flag is off', () => {
      vi.spyOn(useChains, 'useHasFeature').mockReturnValue(false)
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]
      const hypernativeAuth = hypernativeAuthStatusBuilder()
        .with({ isAuthenticated: true, isTokenExpired: false })
        .build()

      render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

      expect(screen.getByText('AnalysisGroupCard')).toBeInTheDocument()
      expect(screen.queryByText('HnAnalysisGroupCard')).not.toBeInTheDocument()
    })

    it('should filter out BALANCE_CHANGE and CUSTOM_CHECKS from threatData', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        {
          THREAT: [createThreatResult()],
          BALANCE_CHANGE: [
            {
              asset: { type: 'NATIVE', symbol: 'ETH' },
              in: [{ value: '1000000000000000000' }],
              out: [],
            },
          ],
          CUSTOM_CHECKS: [createThreatResult({ title: 'Custom check' })],
        },
        undefined,
        false,
      ]

      render(<ThreatAnalysis threat={threat} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
      expect(screen.getByText('AnalysisGroupCard')).toBeInTheDocument()
    })
  })

  describe('props forwarding', () => {
    it('should pass delay prop to AnalysisGroupCard', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]
      const delay = 2000

      render(<ThreatAnalysis threat={threat} delay={delay} />)

      const card = screen.getByTestId('threat-analysis-group-card')
      expect(card).toHaveAttribute('data-delay', delay.toString())
    })

    it('should pass highlightedSeverity prop to AnalysisGroupCard', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]
      const highlightedSeverity = Severity.CRITICAL

      render(<ThreatAnalysis threat={threat} highlightedSeverity={highlightedSeverity} />)

      const card = screen.getByTestId('threat-analysis-group-card')
      expect(card).toHaveAttribute('data-severity', highlightedSeverity)
    })

    it('should pass analyticsEvent prop to AnalysisGroupCard', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]

      render(<ThreatAnalysis threat={threat} />)

      const card = screen.getByTestId('threat-analysis-group-card')
      expect(card).toHaveAttribute('data-analytics')
      const analyticsValue = card.getAttribute('data-analytics')
      expect(analyticsValue).toBeTruthy()
    })

    it('should pass requestId prop to AnalysisGroupCard when present', () => {
      const requestId = 'test-request-id-123'
      const threat: AsyncResult<ThreatAnalysisResults> = [
        { ...createThreatResults(), request_id: requestId },
        undefined,
        false,
      ]

      render(<ThreatAnalysis threat={threat} />)

      const card = screen.getByTestId('threat-analysis-group-card')
      expect(card).toHaveAttribute('data-request-id', requestId)
    })

    it('should not pass requestId when it is undefined', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]

      render(<ThreatAnalysis threat={threat} />)

      const card = screen.getByTestId('threat-analysis-group-card')
      const requestId = card.getAttribute('data-request-id')
      expect(requestId).toBeNull()
    })
  })

  describe('threat data structure', () => {
    it('should wrap threat results in address key structure', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [createThreatResults(), undefined, false]

      render(<ThreatAnalysis threat={threat} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
    })

    it('should handle multiple threat results', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        {
          THREAT: [
            createThreatResult({ title: 'First threat', severity: Severity.CRITICAL }),
            createThreatResult({ title: 'Second threat', severity: Severity.WARN }),
          ],
        },
        undefined,
        false,
      ]

      render(<ThreatAnalysis threat={threat} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
    })

    it('should handle threat results with COMMON status group', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        {
          THREAT: [createThreatResult()],
          COMMON: [
            {
              severity: Severity.ERROR,
              type: CommonSharedStatus.FAILED,
              title: 'Analysis failed',
              description: 'Failed to analyze',
            },
          ],
        },
        undefined,
        false,
      ]

      render(<ThreatAnalysis threat={threat} />)

      expect(screen.getByTestId('threat-analysis-group-card')).toBeInTheDocument()
    })
  })

  describe('edge cases', () => {
    it('should handle loading state (threatResults is undefined but threat is loading)', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [undefined, undefined, true]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })

    it('should handle error state', () => {
      const error = new Error('Failed to fetch')
      const threat: AsyncResult<ThreatAnalysisResults> = [undefined, error, false]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })

    it('should prioritize authentication check over threat results existence', () => {
      const threat: AsyncResult<ThreatAnalysisResults> = [
        createThreatResults({ THREAT: [createThreatResult({ severity: Severity.CRITICAL })] }),
        undefined,
        false,
      ]
      const hypernativeAuth = hypernativeAuthStatusBuilder().build()

      render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

      // Should show disabled card even though threat results exist
      expect(screen.getByText('AnalysisGroupCardDisabled: Threat analysis')).toBeInTheDocument()
      expect(screen.queryByText('AnalysisGroupCard')).not.toBeInTheDocument()
    })

    it('should return null when threat results has only request_id', async () => {
      const requestId = 'test-id'
      const threat: AsyncResult<ThreatAnalysisResults> = [
        {
          request_id: requestId,
        },
        undefined,
        false,
      ]

      const { container } = render(<ThreatAnalysis threat={threat} />)

      expect(container.firstChild).toBeNull()
    })
  })

  describe('top-3 cap and overflow row', () => {
    const createThreats = (count: number): ThreatAnalysisResult[] =>
      Array.from({ length: count }, (_, i) => createThreatResult({ title: `Threat ${i + 1}`, severity: Severity.WARN }))

    describe('HN path (hypernativeAuth + Hypernative flag)', () => {
      it('renders HnAnalysisGroupCard with expandedGroups=[THREAT] and overflow row when 5 threats', () => {
        const threat: AsyncResult<ThreatAnalysisResults> = [{ THREAT: createThreats(5) }, undefined, false]
        const hypernativeAuth = hypernativeAuthStatusBuilder().with({ isAuthenticated: true }).build()

        render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

        const card = screen.getByTestId('threat-analysis-group-card')
        expect(card).toBeInTheDocument()
        expect(screen.getByText('HnAnalysisGroupCard')).toBeInTheDocument()

        // expandedGroups should include THREAT
        const expandedGroups = JSON.parse(card.getAttribute('data-expanded-groups') ?? '[]') as string[]
        expect(expandedGroups).toContain('THREAT')

        // overflow row should be present with +2 (5 - 3 = 2)
        const overflowRow = screen.getByTestId('overflow-row')
        expect(overflowRow).toBeInTheDocument()
        expect(overflowRow).toHaveAttribute('data-overflow-count', '2')
        expect(overflowRow).toHaveAttribute('data-assessment-url', 'https://hn.example/report')
      })

      it('renders HnAnalysisGroupCard with expandedGroups=[THREAT] and NO overflow row when 2 threats', () => {
        const threat: AsyncResult<ThreatAnalysisResults> = [{ THREAT: createThreats(2) }, undefined, false]
        const hypernativeAuth = hypernativeAuthStatusBuilder().with({ isAuthenticated: true }).build()

        render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

        expect(screen.getByText('HnAnalysisGroupCard')).toBeInTheDocument()

        const card = screen.getByTestId('threat-analysis-group-card')
        const expandedGroups = JSON.parse(card.getAttribute('data-expanded-groups') ?? '[]') as string[]
        expect(expandedGroups).toContain('THREAT')

        // no overflow row — overflow is 0
        expect(screen.queryByTestId('overflow-row')).not.toBeInTheDocument()
      })

      it('renders HnViewMoreOnHypernativeRow with assessmentUrl=null when URL is null and 5 threats', async () => {
        // Override the mock to return null for this test
        const { useSafeShieldAssessmentUrl } =
          (await import('@/features/hypernative/public/hooks/useSafeShieldAssessmentUrl')) as {
            useSafeShieldAssessmentUrl: Mock
          }
        useSafeShieldAssessmentUrl.mockReturnValueOnce(null)

        const threat: AsyncResult<ThreatAnalysisResults> = [{ THREAT: createThreats(5) }, undefined, false]
        const hypernativeAuth = hypernativeAuthStatusBuilder().with({ isAuthenticated: true }).build()

        render(<ThreatAnalysis threat={threat} hypernativeAuth={hypernativeAuth} />)

        expect(screen.getByText('HnAnalysisGroupCard')).toBeInTheDocument()

        // The overflow row IS created (overflow > 0) — but with assessmentUrl=null
        // HnViewMoreOnHypernativeRow itself returns null when URL is null (tested in Task 7).
        // Here we verify it's rendered with the correct props.
        const overflowRow = screen.getByTestId('overflow-row')
        expect(overflowRow).toHaveAttribute('data-overflow-count', '2')
        expect(overflowRow).toHaveAttribute('data-assessment-url', '')
      })
    })

    describe('Blockaid path (no hypernativeAuth)', () => {
      it('renders AnalysisGroupCard (not Hn variant) with expandedGroups=[THREAT] and NO overflow row when 5 threats', () => {
        const threat: AsyncResult<ThreatAnalysisResults> = [{ THREAT: createThreats(5) }, undefined, false]

        render(<ThreatAnalysis threat={threat} />)

        // Blockaid path → plain AnalysisGroupCard, never Hn variant
        expect(screen.getByText('AnalysisGroupCard')).toBeInTheDocument()
        expect(screen.queryByText('HnAnalysisGroupCard')).not.toBeInTheDocument()

        const card = screen.getByTestId('threat-analysis-group-card')
        const expandedGroups = JSON.parse(card.getAttribute('data-expanded-groups') ?? '[]') as string[]
        expect(expandedGroups).toContain('THREAT')

        // Blockaid path silently truncates — no overflow row
        expect(screen.queryByTestId('overflow-row')).not.toBeInTheDocument()
      })
    })
  })
})
