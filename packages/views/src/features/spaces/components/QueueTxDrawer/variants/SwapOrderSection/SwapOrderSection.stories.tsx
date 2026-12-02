import type { Meta, StoryObj } from '@storybook/react'
import SwapOrderSection from './SwapOrderSection'
import { EXPANDED_SECTIONS, renderStoryParty, TYPE_SECTIONS } from '../../storyData'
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

export const Expired: Story = { args: { expired: true } }
