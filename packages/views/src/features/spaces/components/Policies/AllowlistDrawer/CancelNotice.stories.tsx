import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'
import { CANCEL_SAME_NONCE_NOTE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import CancelNotice from './CancelNotice'
import {
  APPLY_BEFORE_CANCEL_NOTE,
  CANCEL_EXECUTED_NOTICE,
  CANCEL_LINK_LABEL,
  CANCEL_OF_EXPIRED_NOTE,
  CANCEL_QUEUED_NOTICE,
} from './messages'

const meta = {
  title: 'Features/Spaces/Policies/AllowlistDrawer/CancelNotice',
  component: CancelNotice,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="w-[400px]">
        <Story />
      </div>
    ),
  ],
  args: { lines: [CANCEL_QUEUED_NOTICE.edit], link: { label: CANCEL_LINK_LABEL, onClick: fn() } },
} satisfies Meta<typeof CancelNotice>

export default meta

type Story = StoryObj<typeof meta>

export const CancelOfEditQueued: Story = {}

export const CancelOfRemovalQueued: Story = { args: { lines: [CANCEL_QUEUED_NOTICE.removal] } }

export const CancelQueuedAtTheNonceOfTheApply: Story = {
  args: { lines: [CANCEL_QUEUED_NOTICE.edit, CANCEL_SAME_NONCE_NOTE] },
}

export const CancelExecuted: Story = { args: { lines: [CANCEL_EXECUTED_NOTICE.edit] } }

export const OnTheCancelAtTheNonceOfTheApply: Story = { args: { lines: [CANCEL_SAME_NONCE_NOTE], link: undefined } }

export const OnTheCancelWhileTheApplyCanExecute: Story = {
  args: { lines: [CANCEL_SAME_NONCE_NOTE, APPLY_BEFORE_CANCEL_NOTE], link: undefined },
}

export const OnTheCancelOfAnExpiredEdit: Story = { args: { lines: [CANCEL_OF_EXPIRED_NOTE.edit], link: undefined } }
