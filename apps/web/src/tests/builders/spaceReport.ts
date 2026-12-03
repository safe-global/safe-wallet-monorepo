import { faker } from '@faker-js/faker'
import type { SpaceReport, SpaceReportAsset, SpaceReportSafe } from '@safe-global/store/gateway/spaceReports'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { Builder, type IBuilder } from '@/tests/Builder'

const hexAddress = (): `0x${string}` => checksumAddress(faker.finance.ethereumAddress()) as `0x${string}`

export const spaceReportAssetBuilder = (): IBuilder<SpaceReportAsset> =>
  Builder.new<SpaceReportAsset>().with({
    kind: 'token',
    protocol: null,
    positionType: null,
    tokenAddress: hexAddress(),
    symbol: faker.finance.currencyCode(),
    name: faker.finance.currencyName(),
    decimals: 18,
    logoUri: faker.image.url(),
    balance: faker.string.numeric({ length: 20, allowLeadingZeros: false }),
    price: faker.finance.amount(),
    value: faker.finance.amount(),
  })

export const spaceReportSafeBuilder = (): IBuilder<SpaceReportSafe> =>
  Builder.new<SpaceReportSafe>().with({
    chainId: faker.string.numeric({ length: { min: 1, max: 6 }, allowLeadingZeros: false }),
    address: hexAddress(),
    name: faker.company.name(),
    status: 'ok',
    fetchedAt: faker.date.recent().toISOString(),
    total: faker.finance.amount(),
    assets: [spaceReportAssetBuilder().build()],
  })

export const unavailableSpaceReportSafeBuilder = (): IBuilder<SpaceReportSafe> =>
  spaceReportSafeBuilder().with({ status: 'unavailable', fetchedAt: null, total: null, assets: [] })

export const spaceReportBuilder = (): IBuilder<SpaceReport> =>
  Builder.new<SpaceReport>().with({
    currency: 'USD',
    generatedAt: faker.date.recent().toISOString(),
    total: faker.finance.amount(),
    safes: [spaceReportSafeBuilder().build()],
  })
