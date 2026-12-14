import type { Meta, StoryObj } from '@storybook/react'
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
