import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { MOCK_SAFES } from '../../../../public/utils/policies'
import ChangeBlockAlert from './ChangeBlockAlert'

const SAFE_TX_HASH = `0x${'4b7e'.repeat(16)}`

// The link to the transaction needs the chain's short name, so the stories need the chains endpoint.
const setup = createMockStory({ layout: 'none' })

const meta = {
  title: 'Features/Spaces/Policies/RecipientAllowlistFlow/ChangeBlockAlert',
  component: ChangeBlockAlert,
  parameters: { ...setup.parameters, layout: 'centered' },
  decorators: [
    (Story) => (
      <div className="w-[560px]">
        <Story />
      </div>
    ),
    setup.decorator,
  ],
  args: { safe: MOCK_SAFES.treasury },
} satisfies Meta<typeof ChangeBlockAlert>

export default meta
type Story = StoryObj<typeof meta>

export const Queued: Story = { args: { block: { reason: 'queued', safeTxHash: SAFE_TX_HASH } } }
export const GuardQueued: Story = { args: { block: { reason: 'guard-queued', safeTxHash: SAFE_TX_HASH } } }
export const Requested: Story = { args: { block: { reason: 'requested' } } }
export const Loading: Story = { args: { block: { reason: 'loading' } } }
export const Failed: Story = { args: { block: { reason: 'failed', retry: fn() } } }
