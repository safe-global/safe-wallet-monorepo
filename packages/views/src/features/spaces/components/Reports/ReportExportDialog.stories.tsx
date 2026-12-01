import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { ACME_REPORT_VIEW } from './mocks/fixtures'
import { ReportExportDialog } from './ReportExportDialog'

const meta = {
  title: 'Features/Spaces/Reports/ReportExportDialog',
  component: ReportExportDialog,
  args: {
    open: true,
    preview: ACME_REPORT_VIEW.exportPreview,
    onClose: fn(),
    onDownload: fn(),
    onCopy: fn(),
  },
} satisfies Meta<typeof ReportExportDialog>

export default meta
type Story = StoryObj<typeof meta>

/** What the CSV holds, grouped by Safe account. */
export const Default: Story = {}

/** No Safe account could be read: no total, but the CSV still lists every Safe account. */
export const NothingRead: Story = {
  args: {
    preview: {
      ...ACME_REPORT_VIEW.exportPreview,
      total: '—',
      totalCopyValue: undefined,
      groups: ACME_REPORT_VIEW.exportPreview.groups.map((group) => ({
        ...group,
        subtotal: '—',
        isUnavailable: true,
        lines: [],
      })),
    },
  },
}
