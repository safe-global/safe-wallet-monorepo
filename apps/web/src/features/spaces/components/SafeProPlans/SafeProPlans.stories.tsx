import type { Meta, StoryObj } from '@storybook/react'
import { userEvent, within } from 'storybook/test'
import { withMockProvider } from '@/storybook/decorators'
import SafeProPlans from './index'

const meta = {
  title: 'Features/SafePro/SafeProPlans',
  component: SafeProPlans,
  decorators: [withMockProvider({ shadcn: true })],
  parameters: { layout: 'padded' },
} satisfies Meta<typeof SafeProPlans>

export default meta
type Story = StoryObj<typeof meta>

export const Collapsed: Story = {}

export const Expanded: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Expand table' }))
  },
}

export const Mobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile' } },
}
