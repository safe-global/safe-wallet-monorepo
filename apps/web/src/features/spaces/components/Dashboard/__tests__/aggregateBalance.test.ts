import type { PortfolioSummary } from '@safe-global/store/gateway/AUTO_GENERATED/portfolios'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { portfolioSummaryBuilder } from '@/tests/builders/portfolioSummary'
import { aggregateBalance } from '../aggregateBalance'

const SAFE = fakerChecksummedAddress()

const summary = (chainId: string, fiatTotal: string): PortfolioSummary =>
  portfolioSummaryBuilder().with({ chainId, address: SAFE, fiatTotal }).build()

const makeSummaries = (items: PortfolioSummary[]) => ({
  getSummary: (chainId: string) => items.find((item) => item.chainId === chainId),
})

const TESTNETS = new Set(['11155111'])
const safes = [
  { chainId: '1', address: SAFE },
  { chainId: '137', address: SAFE },
  { chainId: '11155111', address: SAFE },
]

describe('aggregateBalance', () => {
  it('sums the summaries and leaves testnets out', () => {
    const summaries = makeSummaries([summary('1', '120'), summary('137', '50'), summary('11155111', '7')])

    expect(aggregateBalance(safes, summaries, TESTNETS)).toBe(170)
  })

  it('counts nothing for a Safe without a summary', () => {
    expect(aggregateBalance(safes, makeSummaries([summary('1', '120')]), TESTNETS)).toBe(120)
  })
})
