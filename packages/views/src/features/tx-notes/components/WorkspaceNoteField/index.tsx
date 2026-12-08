import type { ChangeEvent, FocusEventHandler, ReactElement } from 'react'
import Link, { type LinkProps } from 'next/link'
import { ArrowRight, LockKeyhole, TriangleAlert } from 'lucide-react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Field } from '@safe-global/views/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupTextarea,
} from '@safe-global/views/components/ui/input-group'
import { cn } from '@safe-global/views/utils/cn'
import TxSectionTitle from '@safe-global/views/components/tx-flow/common/TxSectionTitle'

export type WorkspaceNoteFieldAccess = 'ready' | 'signedOut' | 'lockedPlan' | 'noWorkspace'

export type WorkspaceNoteFieldProps = {
  access: WorkspaceNoteFieldAccess
  value: string
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void
  onFocus: FocusEventHandler<HTMLTextAreaElement>
  onBlur: FocusEventHandler<HTMLTextAreaElement>
  name: string
  maxLength: number
  deleteWindowMinutes: number
  plansHref: LinkProps['href']
  exploreHref: LinkProps['href']
  membersHref: LinkProps['href']
  workspaceName: string
  planName: string
  outsideSigners: number
}

type LockedProps = Pick<WorkspaceNoteFieldProps, 'workspaceName' | 'planName' | 'plansHref' | 'exploreHref'>

const Title = ({ locked = false }: { locked?: boolean }): ReactElement => (
  <TxSectionTitle>
    Workspace note
    {locked && (
      <Badge variant="subtle" size="status" shape="status">
        <LockKeyhole aria-hidden />
        Pro
      </Badge>
    )}
  </TxSectionTitle>
)

type LockedCopy = {
  testId: string
  /** What the disabled field says, where the note would go */
  line: string
  help: (props: LockedProps) => string
  oldNotes?: boolean
  action?: (props: LockedProps) => ReactElement
  pro: boolean
}

const OLD_NOTES = 'Public notes already written stay readable.'

const LOCKED: Record<Exclude<WorkspaceNoteFieldAccess, 'ready'>, LockedCopy> = {
  // The Safe page asks a signed-out user to sign in to the Workspace of its URL
  signedOut: {
    testId: 'tx-note-signed-out',
    line: 'Sign in to add a Workspace note',
    help: ({ workspaceName }) => `Only members of ${workspaceName} can write and read its notes.`,
    pro: false,
  },
  lockedPlan: {
    testId: 'tx-note-locked',
    line: 'Tell your signers why this transaction exists',
    help: ({ workspaceName, planName }) =>
      `Notes are now private and part of Safe Pro. ${workspaceName} is on ${planName}.`,
    oldNotes: true,
    action: ({ plansHref }) => (
      <Button size="sm" render={<Link href={plansHref} />}>
        Upgrade to Pro
        <ArrowRight aria-hidden />
      </Button>
    ),
    pro: true,
  },
  noWorkspace: {
    testId: 'tx-note-locked',
    line: 'Tell your signers why this transaction exists',
    help: () => 'Notes are now private and part of Safe Pro, for Safes in a Workspace.',
    oldNotes: true,
    action: ({ exploreHref }) => (
      <Button size="sm" render={<Link href={exploreHref} />}>
        Explore Safe Pro
        <ArrowRight aria-hidden />
      </Button>
    ),
    pro: true,
  },
}

/** The field when the proposer cannot write a note: disabled, one line, at most one action */
const LockedField = ({ copy, ...props }: { copy: LockedCopy } & LockedProps): ReactElement => (
  <div className="flex flex-col gap-2">
    <Title locked={copy.pro} />
    <InputGroup data-testid={copy.testId} inputSize="hero">
      <InputGroupInput disabled aria-label="Workspace note" aria-describedby="tx-note-help" placeholder={copy.line} />
      {copy.action && <InputGroupAddon align="inline-end">{copy.action(props)}</InputGroupAddon>}
    </InputGroup>
    <Typography id="tx-note-help" data-testid="tx-note-alert" variant="paragraph-small" color="muted">
      {copy.help(props)}
      {copy.oldNotes && <span className="block">{OLD_NOTES}</span>}
    </Typography>
  </div>
)

const WorkspaceNoteField = ({
  access,
  value,
  onChange,
  onFocus,
  onBlur,
  name,
  maxLength,
  deleteWindowMinutes,
  plansHref,
  exploreHref,
  membersHref,
  workspaceName,
  planName,
  outsideSigners,
}: WorkspaceNoteFieldProps): ReactElement => {
  if (access !== 'ready') {
    return (
      <LockedField
        copy={LOCKED[access]}
        workspaceName={workspaceName}
        planName={planName}
        plansHref={plansHref}
        exploreHref={exploreHref}
      />
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Title />

      <Field>
        <InputGroup data-testid="tx-note-textfield" inputSize="heroWrap">
          <InputGroupTextarea
            name={name}
            id="tx-note-input"
            aria-label="Workspace note"
            aria-describedby="tx-note-help"
            placeholder="Optional. For example an invoice number, or who approved this."
            rows={1}
            className="min-h-0"
            value={value}
            maxLength={maxLength}
            onChange={onChange}
            onFocus={onFocus}
            onBlur={onBlur}
          />
        </InputGroup>
      </Field>

      <div className="flex items-start justify-between gap-4">
        <Typography id="tx-note-help" data-testid="tx-note-alert" variant="paragraph-small" color="muted">
          Only members of {workspaceName} can read this. You can delete it for {deleteWindowMinutes} minutes, but not
          edit it.
        </Typography>
        <Typography
          variant="paragraph-small"
          color="muted"
          className={cn('shrink-0 tabular-nums', value.length >= maxLength && 'text-warning-strong')}
        >
          {value.length}/{maxLength}
        </Typography>
      </div>

      {outsideSigners > 0 && value.length > 0 && (
        <Typography
          data-testid="tx-note-outside-signers"
          variant="paragraph-small"
          className="flex items-start gap-2 text-warning-strong"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            {outsideSigners} {outsideSigners === 1 ? 'signer is' : 'signers are'} not in this Workspace and will not see
            this note.{' '}
            <Link href={membersHref} className="font-medium underline underline-offset-2">
              Invite
            </Link>
          </span>
        </Typography>
      )}
    </div>
  )
}

export default WorkspaceNoteField
