import type React from 'react'
import { SafeFontIcon } from '@/src/components/SafeFontIcon'
import type { IconName } from '@/src/types/iconTypes'
import type { VerifyVariant } from '../utils/verifyStatus'

type Props = {
  variant: VerifyVariant
  size?: number
  onPress?: () => void
}

const ICONS: Record<VerifyVariant, { name: IconName; color: string }> = {
  verified: { name: 'check-filled', color: '$success' },
  unverified: { name: 'alert-circle-filled', color: '$warning' },
  invalid: { name: 'alert-circle-filled', color: '$error' },
  malicious: { name: 'alert-circle-filled', color: '$error' },
}

export const VerifyStatusIcon: React.FC<Props> = ({ variant, size = 22, onPress }) => {
  const { name, color } = ICONS[variant]
  return <SafeFontIcon name={name} size={size} color={color} onPress={onPress} />
}
