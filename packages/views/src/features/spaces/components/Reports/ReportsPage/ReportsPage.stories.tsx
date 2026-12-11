import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { expect, fn, screen, userEvent, within } from 'storybook/test'

import type { BreakdownView } from '@safe-global/views/features/spaces/components/Reports/types'
import {
  ReportsPage,
  type ReportsPageProps,
} from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage'
import {
  DAY_ONE_CHART,
  DAY_ONE_ROWS,
  EDGE_CASE_ROWS,
  MIXED_CURRENCY_CHART,
  MIXED_CURRENCY_ROWS,
  NO_SAFE_ACCOUNTS_NOW_ROWS,
  NOVEMBER,
  REPORT_CHART,
  REMOVED_AND_PARTIAL_ROWS,
  REPORT_ROWS,
  STATEMENT,
  UNAVAILABLE_ROWS,
} from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage.storyData'

/** Keeps the open row, breakdown view and open Safe accounts in story state, so the table can be clicked through. */
const InteractiveReportsPage = (props: ReportsPageProps) => {
  const [openRowId, setOpenRowId] = useState(props.openRowId)
  const [breakdownView, setBreakdownView] = useState<BreakdownView>(props.breakdownView)
  const [openSafeLineIds, setOpenSafeLineIds] = useState(props.openSafeLineIds)

  return (
    <ReportsPage
      {...props}
      openRowId={openRowId}
      breakdownView={breakdownView}
      openSafeLineIds={openSafeLineIds}
      onToggleRow={(id) => setOpenRowId((current) => (current === id ? undefined : id))}
      onSelectPoint={setOpenRowId}
      onBreakdownViewChange={setBreakdownView}
      onToggleSafeLine={(id) =>
        setOpenSafeLineIds((current) =>
          current.includes(id) ? current.filter((open) => open !== id) : [...current, id],
        )
      }
    />
  )
}

const meta = {
  title: 'Features/Spaces/Reports/ReportsPage',
  component: ReportsPage,
  parameters: { layout: 'fullscreen' },
  render: (args) => <InteractiveReportsPage {...args} />,
  decorators: [
    (Story) => (
      <div className="min-h-screen bg-background px-4 py-6 md:pr-8 md:pl-15">
        <Story />
      </div>
    ),
  ],
  args: {
    status: 'ready',
    currency: 'USD',
    canChangeCurrency: true,
    canChoosePlan: true,
    canAddAccounts: true,
    total: '$18,558,546.50',
    totalCopyValue: '18558546.50',
    chart: REPORT_CHART,
    rows: REPORT_ROWS,
    hasLockedMonthEnds: false,
    breakdownView: 'safeAccount',
    openSafeLineIds: [],
    onChangeCurrency: fn(),
    onCopy: fn(),
    onToggleRow: fn(),
    onSelectPoint: fn(),
    onBreakdownViewChange: fn(),
    onToggleSafeLine: fn(),
    onExport: fn(),
    onCloseStatement: fn(),
    onDownload: fn(),
    onChoosePlan: fn(),
    onAddAccounts: fn(),
    onRetryUnread: fn(),
    onReload: fn(),
  },
} satisfies Meta<typeof ReportsPage>

export default meta
type Story = StoryObj<typeof meta>

/** Admin on an active plan: Now and the last 6 month ends. */
export const Default: Story = {}

/** Members see the currency without the Change link. */
export const Member: Story = { args: { canChangeCurrency: false, canChoosePlan: false, canAddAccounts: false } }

/** The first day of Reports: only Now, no month ends yet. */
export const DayOne: Story = { args: { rows: DAY_ONE_ROWS, chart: DAY_ONE_CHART } }

/** The currency changed from USD to EUR in November. Older month ends stay in USD and do not compare. */
export const MixedCurrencies: Story = {
  args: {
    currency: 'EUR',
    total: '€18,558,546.50',
    rows: MIXED_CURRENCY_ROWS,
    chart: MIXED_CURRENCY_CHART,
    hasLockedMonthEnds: true,
  },
}

export const Mobile: Story = {
  args: { openRowId: NOVEMBER },
  globals: { viewport: { value: 'mobile', isRotated: false } },
}

export const BySafeAccount: Story = { args: { openRowId: NOVEMBER } }

/** A Safe account on more than one network expands to one line per network. */
export const NetworkBreakdownOpen: Story = {
  args: { openRowId: NOVEMBER, openSafeLineIds: [`${NOVEMBER}|0x7443`, `${NOVEMBER}|0x9f1c`] },
}

export const ByAsset: Story = { args: { openRowId: NOVEMBER, breakdownView: 'asset' } }

/** A long name truncates in its column; a Safe account without a name shows its short address; large balances stay whole. */
export const LongNamesAndLargeBalances: Story = {
  args: { rows: EDGE_CASE_ROWS, openRowId: NOVEMBER, openSafeLineIds: [`${NOVEMBER}|0xa11c`] },
}

/** An asset without a logo shows its first letter. A long symbol and its quantity change truncate. */
export const AssetsWithoutLogos: Story = {
  args: { rows: EDGE_CASE_ROWS, openRowId: NOVEMBER, breakdownView: 'asset' },
}

/** Enter on a Safe account opens its card: the whole address, Copy and Open Safe. */
export const SafeAccountCard: Story = {
  args: { openRowId: NOVEMBER },
  play: async ({ canvasElement }) => {
    within(canvasElement)
      .getByRole('link', { name: /Payroll/ })
      .focus()
    await userEvent.keyboard('{Enter}')
    await expect(await screen.findByRole('link', { name: 'Open Safe' })).toBeInTheDocument()
  },
}

/** Copy in the card says Copied for a moment, so the picture is not stable. */
export const SafeAddressCopied: Story = {
  args: { openRowId: NOVEMBER },
  tags: ['skip-visual-test'],
  play: async ({ canvasElement }) => {
    within(canvasElement)
      .getByRole('link', { name: /Payroll/ })
      .focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.click(await screen.findByRole('button', { name: 'Copy' }))
    await expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  },
}

/** Skeletons in the loaded page's footprint. Stays loading. */
export const Loading: Story = { args: { status: 'loading' } }

/** Every Safe account was removed, so the open Now row has nothing to list. */
export const EmptyBreakdown: Story = { args: { rows: NO_SAFE_ACCOUNTS_NOW_ROWS, openRowId: 'now' } }

/** A month end's breakdown while it loads. Stays loading. */
export const RowLoading: Story = { args: { openRowId: NOVEMBER, loadingRowId: NOVEMBER } }

export const FailedToLoad: Story = { args: { status: 'failed' } }

/** One Safe account could not be read: the total is incomplete and Now has no change. */
export const SafeAccountUnavailable: Story = {
  args: { rows: UNAVAILABLE_ROWS, unread: { count: 1, total: 4 }, openRowId: 'now' },
}

/** A Safe account that left the Workspace, and one whose balance misses a network it could not read. */
export const SafeAccountRemovedAndPartial: Story = { args: { rows: REMOVED_AND_PARTIAL_ROWS, openRowId: NOVEMBER } }

/** Stays preparing. */
export const ExportInProgress: Story = { args: { exportingRowId: NOVEMBER } }

export const ExportFailed: Story = { args: { exportError: 'failed' } }

export const ExportLimitReached: Story = { args: { exportError: 'rateLimited' } }

export const LockedWorkspace: Story = { args: { status: 'locked' } }

export const LockedWorkspaceMember: Story = { args: { status: 'locked', canChoosePlan: false } }

export const NoSafeAccounts: Story = { args: { status: 'empty' } }

export const NoSafeAccountsMember: Story = { args: { status: 'empty', canAddAccounts: false } }

export const BalanceStatement: Story = { args: { statement: STATEMENT } }
