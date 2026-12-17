import type { Meta, StoryObj } from '@storybook/react'
import { Copy } from 'lucide-react'
import { fn, screen, userEvent } from 'storybook/test'
import { Button } from '@safe-global/views/components/ui/button'
import TransactionDataSection from './TransactionDataSection'
import { EXPANDED_SECTIONS, OWNER_A, readyTechnical, renderStoryParty, USDC } from '../../storyData'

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
  args: { technical: readyTechnical, sections: EXPANDED_SECTIONS, renderParty: renderStoryParty },
} satisfies Meta<typeof TransactionDataSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = { args: { technical: { state: 'loading' } } }

export const Failed: Story = { args: { technical: { state: 'error', onRetry: fn() } } }

const longJson = JSON.stringify(
  {
    to: USDC,
    value: '100000000000000',
    data: '0x',
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: '0x0000000000000000000000000000000000000000',
    refundReceiver: '0x0000000000000000000000000000000000000000',
    nonce: 34,
    signatures: [
      {
        signer: OWNER_A,
        signature:
          '0x8442f2d3e9ff70bc632a4ed624897ac3c1d5e2f6a7b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f1f',
      },
    ],
    safeTxHash: '0xbdfd2ccd8665c7ec10a0aa62b94e4e6335c7a1b2c3d4e5f60718293a4b5c6d7e',
  },
  null,
  2,
)

const renderCopy = () => (
  <Button variant="ghost" size="icon-xs" aria-label="Copy to clipboard">
    <Copy />
  </Button>
)

/** The JSON view wraps long values and has a copy control; the app passes its own copy button */
export const Json: Story = {
  args: {
    technical: { ...readyTechnical, json: longJson },
    renderCopy,
  },
  play: async () => {
    await userEvent.click(await screen.findByRole('tab', { name: 'JSON' }))
  },
}

/** Each hash shows in full with a copy control for the full value */
export const Hashes: Story = {
  args: { renderCopy },
  play: async () => {
    await userEvent.click(await screen.findByRole('tab', { name: 'Hashes' }))
  },
}
