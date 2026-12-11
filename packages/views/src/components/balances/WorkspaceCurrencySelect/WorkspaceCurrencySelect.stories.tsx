import type { Meta, StoryObj } from '@storybook/react'

import { WorkspaceCurrencySelect } from './WorkspaceCurrencySelect'

const meta: Meta<typeof WorkspaceCurrencySelect> = {
  title: 'Components/Balances/WorkspaceCurrencySelect',
  component: WorkspaceCurrencySelect,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  args: { currency: 'EUR' },
}

export default meta
type Story = StoryObj<typeof meta>

/** Inside a Workspace: the select is read only, and its tooltip says that an admin changes the currency. */
export const ReadOnly: Story = {}
