import type { Meta, StoryObj } from '@storybook/react'
import QueueNoteView from '.'

const meta = {
  title: 'Features/TxNotes/QueueNote',
  component: QueueNoteView,
  parameters: { layout: 'centered' },
  args: {
    variant: 'workspace',
    text: 'Paying the contractors early this month, they asked before the holidays.',
    author: 'Bob',
    createdAt: Date.UTC(2026, 10, 30, 9, 40),
    plansHref: '#plans',
    nonce: 42,
    href: '#tx',
  },
} satisfies Meta<typeof QueueNoteView>

export default meta
type Story = StoryObj<typeof meta>

/** Hover or focus the icon for the tooltip */
export const WorkspaceNote: Story = {}

export const WithPublicNote: Story = { args: { publicNote: 'Monthly payroll for the design contractors.' } }

export const PublicNoteOnly: Story = {
  args: {
    variant: 'public',
    text: 'Monthly payroll for the design contractors.',
    author: undefined,
    createdAt: undefined,
  },
}

export const HiddenWithPublicNote: Story = {
  args: { variant: 'hidden', publicNote: 'Monthly payroll for the design contractors.' },
}

export const TextBesideIcon: Story = {
  args: { showText: true, publicNote: 'Monthly payroll for the design contractors.' },
}
