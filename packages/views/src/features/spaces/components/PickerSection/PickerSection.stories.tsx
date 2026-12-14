import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@safe-global/views/components/ui/button'
import PickerSection from '.'

const meta = {
  title: 'Features/Spaces/PickerSection',
  component: PickerSection,
  args: {
    title: 'In this Workspace',
    count: 2,
    children: <div className="rounded-xl border border-border p-4 text-sm">Accounts table</div>,
  },
} satisfies Meta<typeof PickerSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithActionAndDescription: Story = {
  args: {
    title: 'Add from My accounts',
    count: 4,
    action: (
      <Button type="button" variant="ghost" size="sm">
        Manage list
      </Button>
    ),
    description: 'Only Safe accounts you confirmed appear here, to protect you from impersonation.',
  },
}
