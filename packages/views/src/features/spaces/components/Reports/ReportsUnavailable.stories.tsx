import type { Meta, StoryObj } from '@storybook/react'
import { ReportsUnavailable } from './ReportsUnavailable'

const meta = {
  title: 'Features/Spaces/Reports/ReportsUnavailable',
  component: ReportsUnavailable,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ReportsUnavailable>

export default meta
type Story = StoryObj<typeof meta>

/** The Workspace has no Safe accounts yet. */
export const NoSafeAccounts: Story = {}
