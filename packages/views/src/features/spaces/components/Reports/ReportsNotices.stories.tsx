import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { ReportsNotices } from './ReportsNotices'

const meta = {
  title: 'Features/Spaces/Reports/ReportsNotices',
  component: ReportsNotices,
  parameters: { layout: 'padded' },
  args: { unreadNotice: '1 of 4 Safe accounts could not be read', onRetry: fn() },
} satisfies Meta<typeof ReportsNotices>

export default meta
type Story = StoryObj<typeof meta>

export const SomeSafesUnavailable: Story = {}

export const Retrying: Story = { args: { isRetrying: true }, tags: ['skip-visual-test'] }
