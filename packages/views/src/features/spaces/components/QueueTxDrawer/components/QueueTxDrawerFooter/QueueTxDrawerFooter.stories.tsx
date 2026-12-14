import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { Button } from '@safe-global/views/components/ui/button'
import QueueTxDrawerFooter from './QueueTxDrawerFooter'
import { baseModel, loadingModel } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/QueueTxDrawerFooter',
  component: QueueTxDrawerFooter,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: {
    signatures: baseModel.signatures,
    primary: <Button>Sign</Button>,
    menu: <Button variant="ghost">More actions</Button>,
    linkCopied: false,
    onCopyLink: fn(),
  },
} satisfies Meta<typeof QueueTxDrawerFooter>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = { args: { signatures: loadingModel.signatures } }

export const NothingToDo: Story = {
  args: {
    primary: undefined,
    menu: <Button variant="outline">More actions</Button>,
    hint: 'This order expired. Reject or delete it to free the nonce.',
  },
}
