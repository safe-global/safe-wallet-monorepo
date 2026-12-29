import type { Meta, StoryObj } from '@storybook/react'
import QueuedChangeNote from './QueuedChangeNote'

const meta = {
  title: 'Features/Spaces/Policies/AllowlistDrawer/QueuedChangeNote',
  component: QueuedChangeNote,
  parameters: { layout: 'padded' },
  args: { href: '/transactions/tx', isExpired: false },
} satisfies Meta<typeof QueuedChangeNote>

export default meta

type Story = StoryObj<typeof meta>

export const Executable: Story = {}

export const Expired: Story = { args: { isExpired: true } }
