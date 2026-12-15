import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import TransactionDataSection from './TransactionDataSection'
import { baseModel, EXPANDED_SECTIONS, renderStoryParty } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/TransactionDataSection',
  component: TransactionDataSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: { technical: baseModel.technical, sections: EXPANDED_SECTIONS, renderParty: renderStoryParty },
} satisfies Meta<typeof TransactionDataSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = { args: { technical: { state: 'loading' } } }

export const Failed: Story = { args: { technical: { state: 'error', onRetry: fn() } } }
