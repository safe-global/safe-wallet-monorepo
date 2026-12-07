import { SupportSessionPanel } from '@safe-global/views/features/support-chat/SupportSessionPanel'
import NextLink from 'next/link'
import SupportChatDrawer from './SupportChatDrawer'
import { useSupportSession } from '../public/hooks/useSupportSession'

export type AuthenticatedSupportChatProps = {
  gatewayUrl: string
  chatUrl: string
  identityPending?: boolean
  identityError?: boolean
  retryIdentity?: () => void
  identityKey?: string
  open: boolean
  onClose: () => void
}

export default function AuthenticatedSupportChat({
  gatewayUrl,
  chatUrl,
  identityKey,
  identityPending,
  identityError,
  retryIdentity,
  open,
  onClose,
}: AuthenticatedSupportChatProps) {
  const { session, error, retry } = useSupportSession(gatewayUrl, open, identityKey)
  if (!open) return null
  if (!identityKey || !session) {
    return (
      <SupportSessionPanel
        signInLink={
          !identityKey && !identityPending && !identityError ? <NextLink href="/welcome/spaces" /> : undefined
        }
        error={identityError ? 'Unable to load your signed-in identity.' : error}
        onRetry={identityError ? (retryIdentity ?? retry) : retry}
        onClose={onClose}
      />
    )
  }
  return (
    <SupportChatDrawer
      key={`${identityKey}:${session.email}:${session.appId}`}
      open={open}
      onClose={onClose}
      onRetry={retry}
      config={{ appId: session.appId, chatUrl, aliasDomain: '', allowedParents: [] }}
      user={{
        email: session.email,
        name: '',
        jwt: session.jwt,
      }}
    />
  )
}
