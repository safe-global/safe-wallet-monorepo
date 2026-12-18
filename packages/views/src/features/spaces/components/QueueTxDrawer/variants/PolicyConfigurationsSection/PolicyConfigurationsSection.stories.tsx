import type { Meta, StoryObj } from '@storybook/react'
import PolicyConfigurationsSection from './PolicyConfigurationsSection'
import { DEFAULT_SECTIONS } from '../../storyData'

const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer/PolicyConfigurationsSection',
  component: PolicyConfigurationsSection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-[560px]">
        <Story />
      </div>
    ),
  ],
  args: {
    sections: DEFAULT_SECTIONS,
    children: <p className="text-sm">Rule 1 of 1 · USDC to Treasury</p>,
  },
} satisfies Meta<typeof PolicyConfigurationsSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** At the drawer's default width, a row that would not wrap and an address longer than the section both stay inside it. */
export const LongAddresses: Story = {
  decorators: [
    (Story) => (
      <div className="w-[432px]">
        <Story />
      </div>
    ),
  ],
  args: {
    children: (
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2 font-bold md:flex-nowrap">
          Call <code className="whitespace-nowrap">requestConfiguration</code> on
          <span className="w-full">SafePolicyGuard</span>
        </div>
        <div className="flex gap-2">
          <span className="w-24 shrink-0 text-muted-foreground">Applies to</span>
          <span className="overflow-hidden whitespace-nowrap">0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238</span>
        </div>
      </div>
    ),
  },
}
