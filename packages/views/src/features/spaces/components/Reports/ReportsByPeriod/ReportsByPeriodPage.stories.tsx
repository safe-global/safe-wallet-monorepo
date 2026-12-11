import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'

import { ReportsByPeriodDemo } from '@safe-global/views/features/spaces/components/Reports/ReportsByPeriod/ReportsByPeriodPage.storyDemo'
import {
  DAY_ONE_CHART,
  DAY_ONE_ROWS,
  EDGE_CASE_ROWS,
  MIXED_CURRENCY_CHART,
  MIXED_CURRENCY_ROWS,
  NOVEMBER,
  REPORT_CHART,
  REPORT_ROWS,
} from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage.storyData'

/**
 * Prototype. Reports as one table in the frame of the Transactions page. Group by picks what a line is: a month, a
 * Safe account, an asset or a network. Lines other than months are of one period, chosen in the toolbar. The search
 * and the filters work on the story's sample lines in every grouping; the total and the chart do not follow them.
 */
const meta = {
  title: 'Features/Spaces/Reports/Prototype/ReportsByPeriodPage',
  component: ReportsByPeriodDemo,
  parameters: { layout: 'fullscreen' },
  tags: ['skip-visual-test'],
  decorators: [
    (Story) => (
      <div className="min-h-screen bg-background px-4 py-6 md:pr-8 md:pl-15">
        <Story />
      </div>
    ),
  ],
  args: {
    currency: 'USD',
    canChangeCurrency: true,
    total: '$18,558,546.50',
    totalCopyValue: '18558546.50',
    chart: REPORT_CHART,
    rows: REPORT_ROWS,
    selectedRowId: 'now',
    groupBy: 'month',
    openSafeLineIds: [],
    query: '',
    safeAddresses: [],
    chainIds: [],
    hasLockedMonthEnds: false,
    onChangeCurrency: fn(),
    onCopy: fn(),
    onExport: fn(),
  },
} satisfies Meta<typeof ReportsByPeriodDemo>

export default meta
type Story = StoryObj<typeof meta>

/** Grouped by month when the page opens. A month's row or its point on the chart shows that month by Safe account. */
export const Default: Story = {}

/** The lines of one period. The Period menu changes it. */
export const GroupedBySafeAccount: Story = { args: { groupBy: 'safeAccount' } }

export const GroupedByAsset: Story = { args: { groupBy: 'asset' } }

/** The grouping the reports already return and the page does not show yet. */
export const GroupedByNetwork: Story = { args: { groupBy: 'network' } }

/** A month end, as after a click on its row. Export CSV exports it. */
export const MonthEndOpened: Story = {
  args: { groupBy: 'safeAccount', selectedRowId: NOVEMBER, openSafeLineIds: [`${NOVEMBER}|0x7443`] },
}

/** Filtered to Base: a Safe account on several networks shows its line on Base. */
export const FilteredByNetwork: Story = { args: { groupBy: 'safeAccount', chainIds: ['8453'] } }

/** The same filter on the months: each month end counts only what sat on Base. */
export const MonthsFilteredByNetwork: Story = { args: { chainIds: ['8453'] } }

export const Searching: Story = { args: { groupBy: 'safeAccount', query: 'tre' } }

export const NoMatches: Story = { args: { groupBy: 'safeAccount', query: 'savings' } }

/** The first day of Reports: Now is the only period, so the page opens by Safe account. */
export const DayOne: Story = { args: { groupBy: 'safeAccount', rows: DAY_ONE_ROWS, chart: DAY_ONE_CHART } }

export const MixedCurrencies: Story = {
  args: {
    currency: 'EUR',
    total: '€18,558,546.50',
    rows: MIXED_CURRENCY_ROWS,
    chart: MIXED_CURRENCY_CHART,
    hasLockedMonthEnds: true,
  },
}

export const LongNamesAndLargeBalances: Story = {
  args: { groupBy: 'safeAccount', rows: EDGE_CASE_ROWS, selectedRowId: NOVEMBER },
}

/** Stays preparing. */
export const ExportInProgress: Story = { args: { groupBy: 'safeAccount', isExporting: true } }
