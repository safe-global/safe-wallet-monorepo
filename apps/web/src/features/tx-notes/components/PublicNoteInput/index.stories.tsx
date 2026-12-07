import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { withMockProvider } from '@/storybook/decorators'
import PublicNoteInput from './index'

const meta = {
  title: 'Features/TxNotes/PublicNoteInput',
  component: PublicNoteInput,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
  },
  decorators: [withMockProvider({ shadcn: true, withPaper: true })],
} satisfies Meta<typeof PublicNoteInput>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    onChange: fn(),
  },
}
