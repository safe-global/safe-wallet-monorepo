import type { Meta, StoryObj } from '@storybook/react'
import { Fuel } from 'lucide-react'
import { MeterCount, UsageCard } from '@safe-global/views/features/spaces/components/Plans/UsageCard'

const meta = {
  title: 'Features/Spaces/Plans/UsageCard',
  component: UsageCard,
  args: {
    icon: <Fuel className="size-5" strokeWidth={1.5} />,
    label: 'Sponsored transactions available',
    children: null,
  },
} satisfies Meta<typeof UsageCard>

export default meta
type Story = StoryObj<typeof meta>

export const Meter: Story = {
  args: { children: <MeterCount meter={{ used: 4, quota: 10 }} left={6} /> },
}

export const Exhausted: Story = {
  args: { isExhausted: true, children: <MeterCount meter={{ used: 10, quota: 10 }} left={0} /> },
}

export const TrialNotice: Story = {
  args: {
    tooltip: 'Sponsored transactions start with your paid plan. Pay the gas with your connected wallet instead.',
    children: <span>Starts with your paid plan</span>,
  },
}
