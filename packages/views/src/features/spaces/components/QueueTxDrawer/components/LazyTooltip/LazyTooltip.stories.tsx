import type { Meta, StoryObj } from '@storybook/react'
import { expect, screen, userEvent, within } from 'storybook/test'
import LazyTooltip from './LazyTooltip'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/LazyTooltip',
  component: LazyTooltip,
  parameters: { layout: 'padded' },
  args: {
    render: <span tabIndex={0} role="group" aria-label="Alice" className="rounded-sm text-sm" />,
    children: 'Hover or focus me',
    content: <span className="font-mono">0x295CF4F5cA849D5AeE2bc9588759C669B4a13006</span>,
  },
} satisfies Meta<typeof LazyTooltip>

export default meta
type Story = StoryObj<typeof meta>

/** Plain until hovered or focused: the first hover only sets the tooltip up, moving on opens it */
export const Default: Story = {}

/** Focus arms and opens it at once, keeping the focus on the trigger */
export const Focused: Story = {
  tags: ['skip-visual-test'],
  play: async ({ canvasElement }) => {
    await userEvent.tab()
    await expect(within(canvasElement).getByRole('group', { name: 'Alice' })).toHaveFocus()
    await expect(await screen.findByText('0x295CF4F5cA849D5AeE2bc9588759C669B4a13006')).toBeVisible()
  },
}
