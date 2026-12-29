import type { Meta, StoryObj } from '@storybook/react'
import MyAccountsSection from '.'

const meta = {
  title: 'Features/Spaces/MyAccountsSection',
  component: MyAccountsSection,
  args: {
    count: 4,
    onManageList: () => {},
    children: <div className="rounded-xl border border-border p-4 text-sm">Accounts table</div>,
  },
} satisfies Meta<typeof MyAccountsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
