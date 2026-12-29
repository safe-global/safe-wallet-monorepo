import type { Meta, StoryObj } from '@storybook/react'
import { ALLOWLIST_STATUS, formatAllowlistStatus } from '../allowlistStatus'
import AllowlistStatusTags from './AllowlistStatusTags'

const meta = {
  title: 'Features/Spaces/Policies/components/AllowlistStatusTags',
  component: AllowlistStatusTags,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  args: {
    badge: {
      state: 'edit-apply-pending',
      change: 'edit',
      label: formatAllowlistStatus('edit-apply-pending', { signed: 1, required: 2 }),
      variant: ALLOWLIST_STATUS['edit-apply-pending'].variant,
    },
  },
} satisfies Meta<typeof AllowlistStatusTags>

export default meta
type Story = StoryObj<typeof meta>

export const ApplyPending: Story = {}

/** An allowlist in no change shows its status alone. */
export const Active: Story = {
  args: { badge: { state: 'active', label: 'Active', variant: ALLOWLIST_STATUS.active.variant } },
}

export const Expired: Story = {
  args: {
    badge: {
      state: 'removal-expired',
      change: 'removal',
      label: formatAllowlistStatus('removal-expired'),
      variant: ALLOWLIST_STATUS['removal-expired'].variant,
    },
  },
}

export const GuardRemoval: Story = {
  args: {
    badge: {
      state: 'guard-removal-ready-to-execute',
      change: 'guard-removal',
      label: formatAllowlistStatus('guard-removal-ready-to-execute'),
      variant: ALLOWLIST_STATUS['guard-removal-ready-to-execute'].variant,
    },
  },
}

/** The cancel queued for an edit, on the row beside the row of that edit. */
export const CancelPending: Story = {
  args: {
    badge: {
      state: 'cancel-pending',
      change: 'cancel-edit',
      label: formatAllowlistStatus('cancel-pending', { signed: 1, required: 2 }),
      variant: ALLOWLIST_STATUS['cancel-pending'].variant,
    },
  },
}

/** The widest pair, which still stays on one line. */
export const Widest: Story = {
  args: {
    badge: {
      state: 'cancel-ready-to-execute',
      change: 'cancel-removal',
      label: formatAllowlistStatus('cancel-ready-to-execute'),
      variant: ALLOWLIST_STATUS['cancel-ready-to-execute'].variant,
    },
  },
}
