import type { Meta, StoryObj } from '@storybook/react'
import { expect, screen, userEvent } from 'storybook/test'
import BatchSection from './BatchSection'
import { EXPANDED_SECTIONS, renderStoryParty, TYPE_SECTIONS } from '../../storyData'
import { TypeSectionKind, type TypeSectionProps } from '../types'

const { kind: _kind, ...batch } = TYPE_SECTIONS[TypeSectionKind.BATCH] as Extract<
  TypeSectionProps,
  { kind: TypeSectionKind.BATCH }
>

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/BatchSection',
  component: BatchSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: { ...batch, sections: EXPANDED_SECTIONS, renderParty: renderStoryParty },
} satisfies Meta<typeof BatchSection>

export default meta
type Story = StoryObj<typeof meta>

/** Transfers say what they send and to whom; other calls name the method and contract */
export const Default: Story = {}

/** Every action open, the last one with ten arguments */
export const AllExpanded: Story = {
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Expand all' }))
    await expect(await screen.findByText('refundReceiver')).toBeVisible()
  },
}

export const LoadingActions: Story = { args: { actions: { state: 'loading' } } }

export const LoadError: Story = { args: { actions: { state: 'error' } } }

export const Undecoded: Story = { args: { actions: { state: 'ready', items: [] } } }
