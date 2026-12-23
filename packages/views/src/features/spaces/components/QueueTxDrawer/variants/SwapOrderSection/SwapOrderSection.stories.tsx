import type { Meta, StoryObj } from '@storybook/react'
import SwapOrderSection from './SwapOrderSection'
import { EXPANDED_SECTIONS, renderStoryParty, SWAP_ACTIONS, TYPE_SECTIONS } from '../../storyData'
import { TypeSectionKind, type TypeSectionProps } from '../types'

const { kind: _kind, ...swap } = TYPE_SECTIONS[TypeSectionKind.SWAP_ORDER] as Extract<
  TypeSectionProps,
  { kind: TypeSectionKind.SWAP_ORDER }
>

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/SwapOrderSection',
  component: SwapOrderSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: { ...swap, sections: EXPANDED_SECTIONS, renderParty: renderStoryParty },
} satisfies Meta<typeof SwapOrderSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const PartlyFilled: Story = {
  args: {
    status: { label: 'Partially filled' },
    rows: swap.rows.flatMap((row) =>
      row.label === 'Filled'
        ? [
            { label: 'Filled', value: { kind: 'text', text: '0.5 WETH → 1,520 USDC' } },
            { label: 'Surplus', value: { kind: 'text', text: '20 USDC' } },
          ]
        : [row],
    ),
  },
}

export const Expired: Story = { args: { status: { label: 'Expired', tone: 'warning' } } }

/** An order that needed an allowance: the approval, then the order call */
export const WithActions: Story = { args: { actions: { state: 'ready', items: SWAP_ACTIONS } } }
