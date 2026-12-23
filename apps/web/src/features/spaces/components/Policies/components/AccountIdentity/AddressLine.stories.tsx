import type { Meta, StoryObj } from '@storybook/react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { Typography } from '@safe-global/views/components/ui/typography'
import AddressLine from './AddressLine'

const ADDRESS = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'

const meta = {
  title: 'Features/Spaces/Policies/components/AddressLine',
  component: AddressLine,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  args: {
    address: ADDRESS,
    children: (
      <Typography variant="paragraph-mini" color="muted" className="font-mono">
        {shortenAddress(ADDRESS)}
      </Typography>
    ),
  },
} satisfies Meta<typeof AddressLine>

export default meta
type Story = StoryObj<typeof meta>

/** Hovering the short address shows it in full. */
export const Default: Story = {}

export const WithCopyButton: Story = {
  args: {
    showCopyButton: true,
  },
}

export const WithCopyButtonAndExplorerLink: Story = {
  args: {
    showCopyButton: true,
    explorerHref: `https://sepolia.etherscan.io/address/${ADDRESS}`,
  },
}
