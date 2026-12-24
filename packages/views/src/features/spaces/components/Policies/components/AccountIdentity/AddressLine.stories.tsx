import type { Meta, StoryObj } from '@storybook/react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { Typography } from '@safe-global/views/components/ui/typography'
import CopyAddressButton from '@/components/common/CopyAddressButton'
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

export const Default: Story = {}

export const WithCopyButton: Story = {
  args: {
    copyButton: <CopyAddressButton address={ADDRESS} />,
  },
}

export const WithCopyButtonAndExplorerLink: Story = {
  args: {
    copyButton: <CopyAddressButton address={ADDRESS} />,
    explorerHref: `https://sepolia.etherscan.io/address/${ADDRESS}`,
  },
}
