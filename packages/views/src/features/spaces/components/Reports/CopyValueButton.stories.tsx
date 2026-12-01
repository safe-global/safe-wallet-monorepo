import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { CopyValueButton } from './CopyValueButton'

const meta = {
  title: 'Features/Spaces/Reports/CopyValueButton',
  component: CopyValueButton,
  parameters: { layout: 'padded' },
  args: { value: '6546725.00', label: 'Copy total value', onCopy: fn() },
} satisfies Meta<typeof CopyValueButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Right after a click the icon turns into a check. */
export const Copied: Story = { args: { copiedValue: '6546725.00' } }
