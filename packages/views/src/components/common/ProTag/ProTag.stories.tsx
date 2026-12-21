import type { Meta, StoryObj } from '@storybook/react'
import { expect, userEvent, within } from 'storybook/test'
import ProTag from './index'

const meta = {
  title: 'Components/Common/ProTag',
  component: ProTag,
  parameters: {
    layout: 'centered',
  },
  args: {
    title: 'Add notes so your team knows what each transaction is for',
    href: '/welcome/spaces',
  },
} satisfies Meta<typeof ProTag>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const OpenOnHover: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByLabelText('Safe Pro'))
    await expect(await within(document.body).findByRole('link', { name: 'Try for free' })).toBeVisible()
  },
}

export const AfterALabel: Story = {
  render: (args) => (
    <span className="flex items-center gap-2 text-sm font-semibold">
      Transaction note
      <ProTag {...args} />
    </span>
  ),
}
