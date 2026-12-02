import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import Identicon from '@safe-global/views/components/common/Identicon'
import PartyInline from './PartyInline'
import { SAFE_ADDRESS } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/PartyInline',
  component: PartyInline,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="flex max-w-[360px] justify-end">
        <Story />
      </div>
    ),
  ],
  args: {
    address: SAFE_ADDRESS,
    name: 'Alice',
    avatar: <Identicon address={SAFE_ADDRESS} size={20} />,
    copied: false,
    onCopy: fn(),
  },
} satisfies Meta<typeof PartyInline>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A delegate who proposed it: tagged, since they can't sign */
export const Proposer: Story = { args: { name: 'Delegate', tag: 'Proposer' } }

export const Unnamed: Story = { args: { name: undefined } }
