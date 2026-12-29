import type { Meta, StoryObj } from '@storybook/react'
import AllowlistChangeChip from './AllowlistChangeChip'

const meta = {
  title: 'Features/Spaces/Policies/components/AllowlistChangeChip',
  component: AllowlistChangeChip,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  args: { change: 'edit', variant: 'warning' },
} satisfies Meta<typeof AllowlistChangeChip>

export default meta
type Story = StoryObj<typeof meta>

export const Setup: Story = { args: { change: 'setup' } }

export const Edit: Story = {}

export const Removal: Story = { args: { change: 'removal', variant: 'info' } }

export const GuardRemoval: Story = { args: { change: 'guard-removal', variant: 'info' } }

export const CancelEdit: Story = { args: { change: 'cancel-edit' } }

/** The longest change, which the table's first cell makes room for beside the allowlist's name. */
export const CancelRemoval: Story = { args: { change: 'cancel-removal', variant: 'info' } }

export const Expired: Story = { args: { variant: 'secondary' } }
