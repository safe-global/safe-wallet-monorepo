import type { ComponentProps, ReactElement, ReactNode } from 'react'
import CustomLink from '@safe-global/views/components/common/CustomLink'
import InlineRetryError from '@safe-global/views/components/common/InlineRetryError'
import { Typography } from '@safe-global/views/components/ui/typography'

export type GuardSetterStatus = 'allowed' | 'refused' | 'checking' | 'failed'

type GuardSetterNoteProps = {
  status: GuardSetterStatus
  onRetry: () => void
  /** The Policies page of the Workspace, when the Workspace is known. */
  policiesHref?: ComponentProps<typeof CustomLink>['href']
}

const NoteText = ({ children }: { children: ReactNode }): ReactElement => (
  <Typography variant="paragraph-small" color="muted" className="mt-2 block">
    {children}
  </Typography>
)

/** Why a guard of the Safe can't be removed now. */
const GuardSetterNote = ({ status, onRetry, policiesHref }: GuardSetterNoteProps): ReactElement | null => {
  switch (status) {
    case 'allowed':
      return null

    case 'checking':
      return <NoteText>Checking whether the guard can be removed…</NoteText>

    case 'failed':
      return (
        <div className="mt-2">
          <InlineRetryError message="Failed to check whether the guard can be removed" onRetry={onRetry} />
        </div>
      )

    case 'refused':
      return (
        <NoteText>
          The policy guard refuses this removal while its rules are in force. First remove the recipient allowlist on
          the {policiesHref ? <CustomLink href={policiesHref}>Policies page</CustomLink> : 'Policies page'} of the
          Workspace.
        </NoteText>
      )
  }
}

export default GuardSetterNote
