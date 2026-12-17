import type { ChangeEvent, FocusEventHandler, ReactElement } from 'react'
import Link, { type LinkProps } from 'next/link'
import { TriangleAlert } from 'lucide-react'
import ProTag from '@safe-global/views/components/common/ProTag'
import ProChip from '@safe-global/views/assets/images/safe-pro/pro-chip.svg'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Field } from '@safe-global/views/components/ui/field'
import { InputGroup, InputGroupInput, InputGroupTextarea } from '@safe-global/views/components/ui/input-group'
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
  /** Where the PRO tag's "Try for free" goes; without it a Pro-locked field shows the PRO chip, with no offer */
  upgradeHref?: string
  onUpgradeClick?: () => void
  membersHref: LinkProps['href']
  workspaceName: string
  planName: string
  outsideSigners: number
}

type LockedProps = Pick<WorkspaceNoteFieldProps, 'workspaceName' | 'planName' | 'upgradeHref' | 'onUpgradeClick'>

type UpgradeProps = Pick<WorkspaceNoteFieldProps, 'upgradeHref' | 'onUpgradeClick'>

const ProMarker = ({ upgradeHref, onUpgradeClick }: UpgradeProps): ReactElement =>
  upgradeHref ? (
    <ProTag href={upgradeHref} onUpgradeClick={onUpgradeClick} />
  ) : (
    <ProChip role="img" aria-label="Safe Pro" className="h-5 w-[30px] shrink-0" />
  )

const Title = ({ upgrade }: { upgrade?: UpgradeProps }): ReactElement => (
  <TxSectionTitle>
    Transaction note
    {upgrade && <ProMarker {...upgrade} />}
  </TxSectionTitle>
)

type LockedCopy = {
  testId: string
  /** What the disabled field says, where the note would go */
  line: string
  help: (props: LockedProps) => string
  pro: boolean
}

const LOCKED: Record<Exclude<WorkspaceNoteFieldAccess, 'ready'>, LockedCopy> = {
  // The Safe page asks a signed-out user to sign in to the Workspace of its URL
  signedOut: {
    testId: 'tx-note-signed-out',
    line: 'Sign in to add a transaction note',
    help: ({ workspaceName }) => `Only members of ${workspaceName} can write and read its notes.`,
    pro: false,
  },
  lockedPlan: {
    testId: 'tx-note-locked',
    line: 'Tell your signers why this transaction exists',
    help: ({ workspaceName, planName }) =>
      `Notes are now private and part of Safe Pro. ${workspaceName} is on ${planName}.`,
    pro: true,
  },
  noWorkspace: {
    testId: 'tx-note-locked',
    line: 'Tell your signers why this transaction exists',
    help: () => 'Notes are now private and part of Safe Pro, for Safe accounts in a Workspace.',
    pro: true,
  },
}

/** The field when the proposer cannot write a note: disabled, one line, with the PRO tag when Safe Pro unlocks it */
const LockedField = ({ copy, ...props }: { copy: LockedCopy } & LockedProps): ReactElement => (
  <div className="flex flex-col gap-2">
    <Title upgrade={copy.pro ? props : undefined} />
    <InputGroup data-testid={copy.testId} inputSize="hero">
      <InputGroupInput disabled aria-label="Transaction note" aria-describedby="tx-note-help" placeholder={copy.line} />
    </InputGroup>
    <Typography id="tx-note-help" data-testid="tx-note-alert" variant="paragraph-small" color="muted">
      {copy.help(props)}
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
  upgradeHref,
  onUpgradeClick,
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
        upgradeHref={upgradeHref}
        onUpgradeClick={onUpgradeClick}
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
            aria-label="Transaction note"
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
