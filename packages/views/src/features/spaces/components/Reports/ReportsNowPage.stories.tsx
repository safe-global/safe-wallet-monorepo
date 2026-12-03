import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { ACME_REPORT_VIEW } from './mocks/fixtures'
import { ReportsNowPage } from './ReportsNowPage'

const meta = {
  title: 'Features/Spaces/Reports/ReportsNowPage',
  component: ReportsNowPage,
  parameters: { layout: 'fullscreen' },
  args: { status: 'ready', report: ACME_REPORT_VIEW, onRetry: fn(), onCopy: fn(), onDownload: fn() },
  decorators: [
    (Story) => (
      <div className="min-h-screen bg-background p-8 md:px-14">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ReportsNowPage>

export default meta
type Story = StoryObj<typeof meta>

/** Payroll on Polygon could not be read: the total leaves it out. */
export const SomeSafesUnavailable: Story = {}

export const AllRead: Story = {
  args: {
    report: {
      ...ACME_REPORT_VIEW,
      unreadNotice: undefined,
      bySafeAccount: ACME_REPORT_VIEW.bySafeAccount.filter((line) => !line.isUnavailable),
    },
  },
}

/** Skeletons stay on screen: the report never arrives in this story. */
export const Loading: Story = { args: { status: 'loading', report: undefined } }

export const Error: Story = { args: { status: 'error', report: undefined } }

export const NoSafeAccounts: Story = { args: { status: 'empty', report: undefined } }
