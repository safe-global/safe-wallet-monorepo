import { cgwClient } from '../cgwClient'

// Hand-written until CGW ships GET /v1/spaces/{spaceId}/reports/now to staging; then swap to the generated client
export type SpaceReportAssetKind = 'token' | 'position'

export type SpaceReportStatus = 'ok' | 'unavailable'

export type SpaceReportAsset = {
  kind: SpaceReportAssetKind
  protocol: string | null
  positionType: string | null
  tokenAddress: `0x${string}` | null
  symbol: string
  name: string
  decimals: number
  logoUri: string | null
  balance: string
  price: string | null
  value: string | null
}

export type SpaceReportSafe = {
  chainId: string
  address: `0x${string}`
  name: string | null
  status: SpaceReportStatus
  fetchedAt: string | null
  total: string | null
  assets: SpaceReportAsset[]
}

export type SpaceReport = {
  currency: string
  generatedAt: string
  // Null when the Workspace has Safes but none could be valued
  total: string | null
  safes: SpaceReportSafe[]
}

export type SpacesReportsGetNowV1ApiArg = { spaceId: string }

export const spaceReportsRtkApi = cgwClient.injectEndpoints({
  endpoints: (build) => ({
    spacesReportsGetNowV1: build.query<SpaceReport, SpacesReportsGetNowV1ApiArg>({
      query: ({ spaceId }) => ({ url: `/v1/spaces/${spaceId}/reports/now` }),
    }),
  }),
  overrideExisting: true,
})

export const { useSpacesReportsGetNowV1Query, useLazySpacesReportsGetNowV1Query } = spaceReportsRtkApi
