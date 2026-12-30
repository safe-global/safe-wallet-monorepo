import type { Meta, StoryObj } from '@storybook/react'
import { createMockStory } from '@/stories/mocks/createMockStory'
import MethodCall from './MethodCall'

const setup = createMockStory({ shadcn: true })

const meta = {
  title: 'Components/Transactions/MethodCall',
  component: MethodCall,
  decorators: [setup.decorator],
  parameters: { layout: 'padded', ...setup.parameters },
  args: {
    method: 'requestConfiguration',
    contractAddress: '0xf72B9e66c1d76B30D1bAc9d06254125467DAD488',
    contractName: 'SafePolicyGuard',
  },
} satisfies Meta<typeof MethodCall>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A narrow card on a wide screen: the contract moves to a second line instead of being cut off. */
export const NarrowCard: Story = {
  decorators: [
    (Story) => (
      <div className="w-[362px] overflow-hidden">
        <Story />
      </div>
    ),
  ],
}
