export type ReportBreakdownLine = {
  id: string
  name: string
  detail?: string
  network: string
  quantity?: string
  value: string
  note?: string
  isUnavailable?: boolean
}

export type ReportExportLine = {
  id: string
  asset: string
  protocol?: string
  network: string
  quantity: string
  price: string
  value: string
}

export type ReportExportGroup = {
  id: string
  name: string
  address: string
  subtotal: string
  note?: string
  isUnavailable: boolean
  lines: ReportExportLine[]
}

export type ReportExportPreview = {
  workspaceName: string
  asOf: string
  total: string
  totalCopyValue?: string
  fileName: string
  groups: ReportExportGroup[]
}

export type ReportsNowView = {
  total: string
  totalCopyValue?: string
  asOf: string
  unreadNotice?: string
  bySafeAccount: ReportBreakdownLine[]
  byAsset: ReportBreakdownLine[]
  exportPreview: ReportExportPreview
}

export type ReportsNowStatus = 'loading' | 'error' | 'empty' | 'ready'
