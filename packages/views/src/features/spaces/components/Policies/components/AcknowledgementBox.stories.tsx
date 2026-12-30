import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import BlockedModulesWarning from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/BlockedModulesWarning'
import { BLOCKED_RECOVERY_ACKNOWLEDGEMENT } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import AcknowledgementBox, { type AcknowledgementBoxProps } from './AcknowledgementBox'

const StatefulBox = ({ isAcknowledged: initial, ...props }: AcknowledgementBoxProps) => {
  const [isAcknowledged, setIsAcknowledged] = useState(initial)
  return <AcknowledgementBox {...props} isAcknowledged={isAcknowledged} onAcknowledgedChange={setIsAcknowledged} />
}

const meta = {
  title: 'Features/Spaces/Policies/AcknowledgementBox',
  component: AcknowledgementBox,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-xl rounded-xl bg-card p-6">
        <Story />
      </div>
    ),
  ],
  tags: ['autodocs'],
  args: {
    acknowledgement: {
      summary: <BlockedModulesWarning hasRecovery spendingLimitSymbols={[]} otherModules={null} />,
      label: BLOCKED_RECOVERY_ACKNOWLEDGEMENT,
    },
    isAcknowledged: false,
    onAcknowledgedChange: () => {},
  },
  render: (args) => <StatefulBox {...args} />,
} satisfies Meta<typeof AcknowledgementBox>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}

export const Acknowledged: Story = { args: { isAcknowledged: true } }
