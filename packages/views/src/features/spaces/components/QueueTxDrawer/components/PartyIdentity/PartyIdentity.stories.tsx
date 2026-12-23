import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import Identicon from '@safe-global/views/components/common/Identicon'
import PartyIdentity from './PartyIdentity'
import { SAFE_ADDRESS } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/PartyIdentity',
  component: PartyIdentity,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: {
    address: SAFE_ADDRESS,
    name: 'Treasury',
    avatar: <Identicon address={SAFE_ADDRESS} size={20} />,
    copied: false,
    onCopy: fn(),
    explorer: { href: `https://etherscan.io/address/${SAFE_ADDRESS}`, label: 'Etherscan' },
  },
} satisfies Meta<typeof PartyIdentity>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Unnamed: Story = { args: { name: undefined, onAddToAddressBook: fn() } }

export const ThisSafe: Story = { args: { tag: 'This Safe' } }
