import type { Meta, StoryObj } from '@storybook/react'
import { ACME_REPORT_VIEW } from './mocks/fixtures'
import { ReportBreakdown } from './ReportBreakdown'

const meta = {
  title: 'Features/Spaces/Reports/ReportBreakdown',
  component: ReportBreakdown,
  parameters: { layout: 'padded' },
  args: { bySafeAccount: ACME_REPORT_VIEW.bySafeAccount, byAsset: ACME_REPORT_VIEW.byAsset },
  decorators: [
    (Story) => (
      <div className="rounded-xl bg-card p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ReportBreakdown>

export default meta
type Story = StoryObj<typeof meta>

/** One row per Safe account; Payroll could not be read. Switch to "By asset" for the asset view. */
export const Default: Story = {}

/** A Safe account on two networks, one of which could not be read. */
export const PartlyRead: Story = {
  args: {
    bySafeAccount: [
      {
        ...ACME_REPORT_VIEW.bySafeAccount[1],
        network: 'Ethereum, Polygon',
        note: 'Could not read Polygon',
      },
    ],
  },
}
