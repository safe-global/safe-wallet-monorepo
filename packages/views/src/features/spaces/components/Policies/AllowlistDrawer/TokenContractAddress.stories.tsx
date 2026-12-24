import type { Meta, StoryObj } from '@storybook/react'
import CopyAddressButton from '@/components/common/CopyAddressButton'
import TokenContractAddress from './TokenContractAddress'

const USDC_SEPOLIA = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238'

const meta = {
  title: 'Features/Spaces/Policies/AllowlistDrawer/TokenContractAddress',
  component: TokenContractAddress,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  args: {
    address: USDC_SEPOLIA,
    copyButton: <CopyAddressButton address={USDC_SEPOLIA} />,
    explorerHref: `https://sepolia.etherscan.io/address/${USDC_SEPOLIA}`,
  },
} satisfies Meta<typeof TokenContractAddress>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithoutExplorer: Story = {
  args: {
    explorerHref: undefined,
  },
}
