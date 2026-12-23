import type { AllowlistScheduledChange } from '@safe-global/views/features/spaces/components/Policies/types'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import type { RecipientAllowlistFormValues } from '../RecipientAllowlistFlow/types'
import { getAllRecipients } from '../RecipientAllowlistFlow/utils/allowlistForm'

export const ALLOWLIST_CHANGE_TYPE: Record<AllowlistScheduledChange['operation'], 'setup' | 'edit' | 'removal'> = {
  create: 'setup',
  update: 'edit',
  remove: 'removal',
}

export const allowlistSizeParams = (values: RecipientAllowlistFormValues) => ({
  [MixpanelEventParams.TOKEN_COUNT]: values.entries.length,
  [MixpanelEventParams.RECIPIENT_COUNT]: getAllRecipients(values).length,
})
