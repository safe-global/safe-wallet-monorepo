import { faker } from '@faker-js/faker'
import type { PortfolioSummary, PortfolioSummarySnapshot } from '@safe-global/store/gateway/AUTO_GENERATED/portfolios'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { Builder, type IBuilder } from '@/tests/Builder'

export const portfolioSnapshotBuilder = (): IBuilder<PortfolioSummarySnapshot> => {
  const fiatTotal = faker.finance.amount()
  return Builder.new<PortfolioSummarySnapshot>().with({
    fiatTotal,
    fiatTotalByChain: { [faker.string.numeric(3)]: fiatTotal },
    fiatTotalByType: { wallet: fiatTotal },
    updatedAt: faker.date.recent().toISOString(),
    expiresAt: faker.date.soon({ days: 1 }).toISOString(),
  })
}

export const portfolioSummaryBuilder = (): IBuilder<PortfolioSummary> =>
  Builder.new<PortfolioSummary>().with({
    chainId: faker.string.numeric({ length: { min: 1, max: 6 } }),
    address: checksumAddress(faker.finance.ethereumAddress()),
    fiatTotal: faker.finance.amount(),
    source: 'zerion',
    snapshot: null,
  })
