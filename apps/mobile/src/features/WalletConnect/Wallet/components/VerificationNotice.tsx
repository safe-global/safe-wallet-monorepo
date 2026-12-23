import type React from 'react'
import { Alert, type AlertType } from '@/src/components/Alert'
import type { VerifyVariant } from '../utils/verifyStatus'

type Notice = { type: AlertType; message: string; info: string }

const NOTICES: Record<Exclude<VerifyVariant, 'verified'>, Notice> = {
  unverified: {
    type: 'warning',
    message: 'Unverified domain',
    info: "We couldn't verify the domain of this app. Only continue if you trust the source.",
  },
  invalid: {
    type: 'error',
    message: 'Domain mismatch',
    info: "This request comes from a domain that doesn't match the app. Continuing may result in a loss of funds.",
  },
  malicious: {
    type: 'error',
    message: 'Known scam',
    info: "This domain is flagged as a known scam. Don't interact with it.",
  },
}

export const VerificationNotice: React.FC<{ variant: VerifyVariant }> = ({ variant }) => {
  if (variant === 'verified') {
    return null
  }
  const { type, message, info } = NOTICES[variant]
  return (
    <Alert type={type} message={message} info={info} orientation="left" testID={`wc-verify-notice-${variant}-alert`} />
  )
}
