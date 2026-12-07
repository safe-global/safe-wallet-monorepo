import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Meta, StoryObj } from '@storybook/react'
import { linkTo } from '@storybook/addon-links'
import { mswLoader } from 'msw-storybook-addon'
import { getAddress } from 'ethers'
import { http, HttpResponse } from 'msw'
import { ArrowRight, ArrowUpRight, ChevronUp, EllipsisVertical, X } from 'lucide-react'
import type { GetSpaceResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card } from '@safe-global/views/components/ui/card'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@safe-global/views/components/ui/alert-dialog'
import { Link } from '@safe-global/views/components/ui/link'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import { SpaceSummary } from '@safe-global/views/features/spaces/components/SpaceCard'
import InitialsAvatar from '@/components/common/InitialsAvatar'
import WelcomeContentCard from '@/components/common/WelcomeContentCard'
import AccountsNavigation from '@/features/myAccounts/public/components/AccountsNavigation'
import MyAccountsV2 from '@/features/myAccounts/public/components/MyAccountsV2'
import { SAFE_PRO_HEADLINE } from '@/features/safe-pro-announcement/utils/safeProHeadline'
import bannerCss from '@/features/safe-pro-announcement/components/SafeProWorkspacesBanner/styles.module.css'
import { useDarkMode } from '@/hooks/useDarkMode'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import ProWordmark from '@/public/images/safe-pro/pro-wordmark.svg'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import { createMockStory } from '@/stories/mocks/createMockStory'
import DialogActions from '@/components/common/DialogActions'
import ClaimTrialModal from '../Plans/ClaimTrialModal'
import { TRIAL_LINKS, billingHandlers } from '../Plans/plans.storyData'
import css from './styles.module.css'

// Prototype: the Safe Pro tab shows one message at a time. Copy not approved yet.

type Workspace = { name: string; safes: number; members: number; plan?: string }

const MIXED: Workspace[] = [
  { name: 'Acme Treasury', safes: 4, members: 6 },
  { name: 'Ops multisig', safes: 12, members: 9, plan: 'Business' },
  { name: 'Grants', safes: 2, members: 3 },
  { name: 'Design team', safes: 1, members: 4, plan: 'Free access' },
]

const ALL_PRO: Workspace[] = MIXED.map((workspace) => ({ ...workspace, plan: workspace.plan ?? 'Starter' }))

type Invite = { space: GetSpaceResponse; inviter: string }

const space = (uuid: string, name: string, safeCount: number, memberCount: number): GetSpaceResponse => ({
  uuid,
  name,
  members: [],
  memberCount,
  safeCount,
  experimentalFeatures: [],
  setupStatus: 'applied',
})

const INVITE: Invite = {
  space: space('00000000-0000-4000-8000-000000000099', 'Safe Testing Treasury', 4, 3),
  inviter: getAddress('0x74c5e1a4d0f5b1c1b9e9a6e8a4f7c5d2b3a219ff'),
}
const THREE_INVITES: Invite[] = [
  INVITE,
  {
    space: space('00000000-0000-4000-8000-000000000098', 'Northwind Ops', 7, 5),
    inviter: 'maria@northwind.example',
  },
  {
    space: space('00000000-0000-4000-8000-000000000097', 'Harbor Labs', 2, 4),
    inviter: getAddress('0x9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f1e0d'),
  },
]

// Prototype: every upsell opens the Workspaces sign-in in a new tab.
const SIGN_IN_URL = '/?path=/story/prototypes-workspaces-sign-in-from-an-upsell--with-safe-pro-context'

// The pitch lives on the sign-in, so once signed in the card shows the setup steps, in the setup's own order.
const SETUP_STEPS = ['Name your Workspace', 'Pick a plan', 'Add your Safe accounts', 'Invite your team']

const TryForFree = ({ className }: { className?: string }) => (
  <Button
    className={cn('shrink-0', className)}
    render={<a href={SIGN_IN_URL} target="_blank" rel="noopener noreferrer" />}
  >
    Try for free
    <ArrowUpRight data-icon="inline-end" className="text-green-400" />
  </Button>
)

const ProEmptyCard = () => {
  const isDarkMode = useDarkMode()

  return (
    <Card
      size="none"
      // eslint-disable-next-line no-restricted-syntax -- Figma's 32px corner has no Card `radius` option
      className="w-full rounded-4xl p-1 text-center"
    >
      <div className="relative flex flex-col items-center gap-8 overflow-hidden rounded-t-[calc(2rem-4px)] bg-muted p-8 text-left before:absolute before:top-[72%] before:-left-16 before:size-96 before:-translate-y-1/2 before:rounded-full before:bg-[var(--color-static-text-brand)] before:opacity-45 before:blur-3xl md:flex-row md:items-end md:gap-16">
        <div className="relative flex shrink-0 flex-col gap-4 md:self-center">
          {SETUP_STEPS.map((step, index) => (
            <div key={step} className="flex flex-row items-center gap-2">
              <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-background-light-hover)] text-sm font-medium text-badge-dot-success">
                {index + 1}
              </div>
              <Typography variant="paragraph-large" className="font-medium whitespace-nowrap text-foreground">
                {step}
              </Typography>
            </div>
          ))}
        </div>

        <img
          src={isDarkMode ? '/images/spaces/workspaces_empty_dark.webp' : '/images/spaces/workspaces_empty.png'}
          alt="Workspace dashboard showing accounts grouped by Workspace"
          className="relative -my-8 h-auto w-full min-w-0 md:-mr-8 md:w-[60%]"
        />
      </div>

      <div className="flex flex-col items-center gap-6 p-8">
        <div className="flex flex-col items-center gap-2">
          <Typography variant="h3">
            {highlightSafePro('Set up your Workspace to start your Safe Pro trial.')}
          </Typography>
          <Typography color="muted">14 days of Business free. No card.</Typography>
        </div>
        <div className="flex flex-col items-center gap-4">
          <Button size="lg" onClick={() => linkTo('Prototypes/Workspace setup after an upsell', 'Clickable')()}>
            Set up Workspace
            <ArrowRight data-icon="inline-end" className="text-green-400" />
          </Button>
          <Link variant="muted" className="text-sm underline" href="#">
            What are Workspaces?
          </Link>
        </div>
      </div>
    </Card>
  )
}

/** The My accounts Safe Pro banner, with the upsell button every other prompt uses. */
const MyAccountsProBanner = () => (
  <Card size="none" radius="xl" className={cn('mb-4 w-full', bannerCss.banner)} data-testid="proto-pro-banner">
    <div className="flex items-center gap-3">
      <span className={cn('flex shrink-0 items-center rounded-md', bannerCss.proChip)}>
        <ProWordmark className="h-3 w-8 overflow-visible" />
      </span>
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <Typography variant="paragraph-large-bold">{SAFE_PRO_HEADLINE}</Typography>
          <Typography variant="paragraph-small" color="muted">
            Your Safe accounts remain free in My accounts.
          </Typography>
        </div>
        <TryForFree className={bannerCss.learnMore} />
      </div>
    </div>
  </Card>
)

const InviteSummary = ({ space }: { space: GetSpaceResponse }) => (
  <div className="flex flex-row items-center gap-3 rounded-lg bg-muted p-4">
    <InitialsAvatar name={space.name} size="medium" rounded />
    <SpaceSummary name={space.name} numberOfAccounts={space.safeCount} numberOfMembers={space.memberCount} isCompact />
  </div>
)

type Answer = 'accepted' | 'declined'

/** Who sent the invite: the full address or email, with no avatar. */
const Inviter = ({ invitedByName }: { invitedByName: string }) => (
  <span className="flex flex-row flex-wrap items-center gap-1">
    <Typography variant="paragraph-small">by</Typography>
    <Typography variant="paragraph-small-bold" className="break-all text-foreground">
      {invitedByName}
    </Typography>
  </span>
)

const CloseButton = ({ onClose }: { onClose: () => void }) => (
  <Button variant="ghost" size="icon-sm" className="absolute top-6 right-6" aria-label="Close" onClick={onClose}>
    <X />
  </Button>
)

// Built like the other Workspace dialogs (Leave Workspace): alert dialog, title, description, DialogActions footer.
const SingleInvite = ({ invite, onAnswer }: { invite: Invite; onAnswer: (answer: Answer) => void }) => (
  <>
    <AlertDialogHeader className="gap-2 pr-10">
      <Typography variant="h3" as={AlertDialogTitle}>
        Accept invite
      </Typography>
      <AlertDialogDescription render={<div />} className="flex min-h-6 flex-row flex-wrap items-center gap-x-1">
        <span>You were invited to join</span>
        <span className="font-semibold text-foreground">{invite.space.name}</span>
        <Inviter invitedByName={invite.inviter} />
      </AlertDialogDescription>
    </AlertDialogHeader>

    <InviteSummary space={invite.space} />

    <DialogActions
      onCancel={() => onAnswer('declined')}
      cancelLabel="Decline"
      confirmLabel="Accept"
      onConfirm={() => onAnswer('accepted')}
    />
  </>
)

/** Several invites: one window, one row per Workspace, each answered on its own. */
const SeveralInvites = ({
  invites,
  onAnswer,
}: {
  invites: Invite[]
  onAnswer: (uuid: string, answer: Answer) => void
}) => (
  <>
    <AlertDialogHeader className="gap-2 pr-10">
      <Typography variant="h3" as={AlertDialogTitle}>
        Accept invites
      </Typography>
      <AlertDialogDescription>You were invited to join {invites.length} Workspaces.</AlertDialogDescription>
    </AlertDialogHeader>

    <div className="flex flex-col gap-2">
      {invites.map((invite) => (
        <div key={invite.space.uuid} className="flex flex-row items-center gap-3 rounded-lg bg-muted p-4">
          <InitialsAvatar name={invite.space.name} size="medium" rounded />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <SpaceSummary
              name={invite.space.name}
              numberOfAccounts={invite.space.safeCount}
              numberOfMembers={invite.space.memberCount}
              isCompact
            />
            <Inviter invitedByName={invite.inviter} />
          </div>
          <div className="flex shrink-0 flex-row gap-2">
            <Button variant="outline" size="sm" onClick={() => onAnswer(invite.space.uuid, 'declined')}>
              Decline
            </Button>
            <Button size="sm" onClick={() => onAnswer(invite.space.uuid, 'accepted')}>
              Accept
            </Button>
          </div>
        </div>
      ))}
    </div>
  </>
)

const InviteModal = ({
  invites,
  open,
  onClose,
  onAnswer,
}: {
  invites: Invite[]
  open: boolean
  onClose: () => void
  onAnswer: (uuid: string, answer: Answer) => void
}) => (
  <AlertDialog open={open && invites.length > 0} onOpenChange={(isOpen) => !isOpen && onClose()}>
    <AlertDialogContent
      data-testid="proto-invite-modal"
      className={cn(invites.length > 1 && 'data-[size=default]:sm:max-w-[760px]')}
    >
      <CloseButton onClose={onClose} />
      {invites.length === 1 ? (
        <SingleInvite invite={invites[0]} onAnswer={(answer) => onAnswer(invites[0].space.uuid, answer)} />
      ) : (
        <SeveralInvites invites={invites} onAnswer={onAnswer} />
      )}
    </AlertDialogContent>
  </AlertDialog>
)

const listNames = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/** Same size and spot as the My accounts Safe Pro banner, so switching tabs doesn't move the page. */
const CollapsedInvite = ({ invites, onOpen }: { invites: Invite[]; onOpen: () => void }) => {
  const isSeveral = invites.length > 1
  const [first] = invites
  return (
    <Card
      size="none"
      radius="xl"
      className="mb-4 w-full border border-border px-5 py-3 shadow-lg"
      data-testid="proto-collapsed-invite"
    >
      <div className="flex items-center gap-3">
        <div className="flex shrink-0 -space-x-2">
          {invites.slice(0, 3).map((invite) => (
            <span key={invite.space.uuid} className="rounded-full ring-2 ring-card">
              <InitialsAvatar name={invite.space.name} size="medium" rounded />
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <Typography variant="paragraph-large-bold">
              You were invited to join {isSeveral ? `${invites.length} Workspaces` : first.space.name}
            </Typography>
            <Typography variant="paragraph-small" color="muted" className="truncate">
              {isSeveral
                ? listNames(invites.map((invite) => invite.space.name))
                : `${first.space.safeCount} Accounts · ${first.space.memberCount} Members`}
            </Typography>
          </div>
          <Button variant="outline" className="shrink-0" onClick={onOpen}>
            {isSeveral ? 'View invites' : 'View invite'}
          </Button>
        </div>
      </div>
    </Card>
  )
}

const WorkspaceRow = ({
  workspace,
  showDivider,
  onStartTrial,
}: {
  workspace: Workspace
  showDivider: boolean
  onStartTrial: () => void
}) => (
  <>
    <div
      role="button"
      tabIndex={0}
      onClick={() => !workspace.plan && onStartTrial()}
      onKeyDown={(event) => event.key === 'Enter' && !workspace.plan && onStartTrial()}
      className="-mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted"
    >
      <InitialsAvatar name={workspace.name} size="medium" rounded />
      <div className="min-w-0 flex-1">
        <SpaceSummary
          name={workspace.name}
          numberOfAccounts={workspace.safes}
          numberOfMembers={workspace.members}
          isCompact
        />
      </div>
      {workspace.plan ? (
        <Badge variant="subtle" size="status" shape="status">
          <span className="block h-4 w-6">
            <ProChip className="size-full" />
          </span>
          · {workspace.plan}
        </Badge>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={(event) => {
            event.stopPropagation()
            onStartTrial()
          }}
        >
          Start free trial
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Workspace options"
        onClick={(event) => event.stopPropagation()}
      >
        <EllipsisVertical className="text-muted-foreground" />
      </Button>
    </div>
    {showDivider && <Separator />}
  </>
)

type CaseId = 'none' | 'invite' | 'threeInvites' | 'mixed' | 'allPro' | 'mixedInvite'

// `story` is the Storybook name of the Safe Pro export; the My accounts export adds "My Accounts" in front.
const CASES: { id: CaseId; label: string; story: string; workspaces: Workspace[]; invites?: Invite[] }[] = [
  { id: 'none', label: 'No Workspace, no invite', story: 'No Workspace', workspaces: [] },
  { id: 'invite', label: 'No Workspace, invited', story: 'Invited', workspaces: [], invites: [INVITE] },
  {
    id: 'threeInvites',
    label: 'No Workspace, 3 invites',
    story: 'Three Invites',
    workspaces: [],
    invites: THREE_INVITES,
  },
  { id: 'mixed', label: 'Workspaces, some without Pro', story: 'Some Without Pro', workspaces: MIXED },
  {
    id: 'mixedInvite',
    label: 'Workspaces without Pro, invited',
    story: 'Without Pro Invited',
    workspaces: MIXED,
    invites: [INVITE],
  },
  { id: 'allPro', label: 'Every Workspace has Pro', story: 'All With Pro', workspaces: ALL_PRO },
]

const TITLE = 'Prototypes/Safe Pro tab, one message at a time'
const caseOf = (id: CaseId) => CASES.find((c) => c.id === id) ?? CASES[0]
const storyName = (tab: 'Safe Pro' | 'My accounts', id: CaseId) =>
  tab === 'Safe Pro' ? caseOf(id).story : `My Accounts ${caseOf(id).story}`

const CasePanel = ({ caseId, tab }: { caseId: CaseId; tab: 'Safe Pro' | 'My accounts' }) => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-64 flex-col gap-1 rounded-xl border border-border bg-card p-2 shadow-lg">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="flex items-center justify-between rounded-md px-2 py-1 text-left text-sm hover:bg-muted"
      >
        <span>
          <span className="text-muted-foreground">Case: </span>
          <span className="font-semibold">{caseOf(caseId).label}</span>
        </span>
        <ChevronUp className={cn('size-4 shrink-0 transition-transform', !isOpen && 'rotate-180')} />
      </button>
      {isOpen &&
        CASES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              inviteStatus.delete(c.id)
              linkTo(TITLE, storyName(tab, c.id))()
            }}
            className={cn(
              'rounded-md px-2 py-1 text-left text-sm hover:bg-muted',
              c.id === caseId && 'bg-muted font-semibold',
            )}
          >
            {c.label}
          </button>
        ))}
    </div>
  )
}

/** Prototype controls: the tabs switch stories, the panel switches cases. */
const PrototypeFrame = ({
  caseId,
  tab,
  children,
}: {
  caseId: CaseId
  tab: 'Safe Pro' | 'My accounts'
  children: ReactNode
}) => (
  <div
    onClickCapture={(event) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      const href = link?.getAttribute('href') ?? ''
      const target = href.endsWith('/welcome/accounts')
        ? 'My accounts'
        : href.endsWith('/welcome/spaces')
          ? 'Safe Pro'
          : null
      if (!target) return
      event.preventDefault()
      event.stopPropagation()
      linkTo(TITLE, storyName(target, caseId))()
    }}
  >
    {children}
    <CasePanel caseId={caseId} tab={tab} />
  </div>
)

type InviteState = { seen: boolean; answers: Record<string, Answer> }

// Kept outside React so the answers survive switching tabs; picking a case in the panel resets them.
const inviteStatus = new Map<CaseId, InviteState>()

const SafeProTab = ({ caseId }: { caseId: CaseId }) => {
  const { workspaces, invites = [] } = caseOf(caseId)
  const [isClaimOpen, setIsClaimOpen] = useState(false)
  const [state, setStateValue] = useState<InviteState>(inviteStatus.get(caseId) ?? { seen: false, answers: {} })
  const pending = invites.filter((invite) => !state.answers[invite.space.uuid])
  const [isInviteOpen, setIsInviteOpen] = useState(pending.length > 0 && !state.seen)

  const setState = (next: InviteState) => {
    inviteStatus.set(caseId, next)
    setStateValue(next)
  }

  const closeInvites = () => {
    setState({ ...state, seen: true })
    setIsInviteOpen(false)
  }

  const answer = (uuid: string, value: Answer) => {
    const next = { seen: true, answers: { ...state.answers, [uuid]: value } }
    setState(next)
    if (invites.every((invite) => next.answers[invite.space.uuid])) setIsInviteOpen(false)
  }

  const joined = invites
    .filter((invite) => state.answers[invite.space.uuid] === 'accepted')
    .map(({ space: joinedSpace }) => ({
      name: joinedSpace.name,
      safes: joinedSpace.safeCount,
      members: joinedSpace.memberCount,
    }))
  const list: Workspace[] = [...joined, ...workspaces]

  return (
    <PrototypeFrame caseId={caseId} tab="Safe Pro">
      <div className={css.container}>
        <div className={css.mySpaces}>
          <div className={css.spacesHeader}>
            <AccountsNavigation />
          </div>

          {pending.length > 0 && !isInviteOpen && (
            <CollapsedInvite invites={pending} onOpen={() => setIsInviteOpen(true)} />
          )}

          {list.length === 0 ? (
            <ProEmptyCard />
          ) : (
            <WelcomeContentCard className="flex flex-col gap-4">
              <div className="rounded-lg border border-border bg-card px-4 py-1">
                {list.map((workspace, index) => (
                  <WorkspaceRow
                    key={workspace.name}
                    workspace={workspace}
                    showDivider={index < list.length - 1}
                    onStartTrial={() => setIsClaimOpen(true)}
                  />
                ))}
              </div>
            </WelcomeContentCard>
          )}
        </div>

        <InviteModal invites={pending} open={isInviteOpen} onClose={closeInvites} onAnswer={answer} />
        {isClaimOpen && <ClaimTrialModal spaceId={MOCK_SPACE_ID} onBack={() => setIsClaimOpen(false)} />}
      </div>
    </PrototypeFrame>
  )
}

/** Puts the prototype banner right under the tabs of the real My accounts page. */
const useSlotUnderTabs = () => {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const el = document.createElement('div')
    const mount = () => {
      const tabs = document.querySelector('[data-testid="sidebar-safe-container"] .py-6')
      if (!tabs) return false
      tabs.after(el)
      setSlot(el)
      return true
    }
    const timer = mount() ? undefined : setInterval(() => mount() && clearInterval(timer), 100)
    return () => {
      clearInterval(timer)
      el.remove()
    }
  }, [])
  return slot
}

const MyAccountsTab = ({ caseId }: { caseId: CaseId }) => {
  const slot = useSlotUnderTabs()
  return (
    <PrototypeFrame caseId={caseId} tab="My accounts">
      <MyAccountsV2 />
      {slot && createPortal(<MyAccountsProBanner />, slot)}
    </PrototypeFrame>
  )
}

const OWNER = { value: '0x8aEf2f5c3F17261F6F1C4dA058D022BE92776af8' }
const TREASURY = '0x9fC3dc011b461664c835F2527fffb1169b3C213e'
const PAYROLL = '0xB63F3D0a4a7eFd1d0c08A9ef17C5e5d3DbBDE867'

const pageStory = (tab: 'Safe Pro' | 'My accounts', caseId: CaseId): StoryObj<typeof SafeProTab> => {
  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'connected',
    authenticated: true,
    layout: 'fullPage',
    pathname: tab === 'Safe Pro' ? '/welcome/spaces' : '/welcome/accounts',
    features: { safePro: true, oidcAuth: true, safeProAnnouncement: false },
    shadcn: true,
    store: {
      addedSafes: {
        '1': { [TREASURY]: { owners: [OWNER], threshold: 3 }, [PAYROLL]: { owners: [OWNER], threshold: 1 } },
      },
      addressBook: { '1': { [TREASURY]: 'Treasury', [PAYROLL]: 'Payroll' } },
    },
  })
  return {
    args: { caseId },
    render: tab === 'Safe Pro' ? (args) => <SafeProTab {...args} /> : (args) => <MyAccountsTab {...args} />,
    parameters: {
      ...setup.parameters,
      msw: {
        handlers:
          tab === 'Safe Pro'
            ? [
                ...billingHandlers([], TRIAL_LINKS),
                http.get(/\/v1\/spaces\/[^/]+\/safes$/, () => HttpResponse.json({ safes: {} })),
                ...setup.handlers,
              ]
            : [http.get(/\/v1\/spaces\/safes$/, () => HttpResponse.json([])), ...setup.handlers],
      },
    },
    decorators: [setup.decorator],
  }
}

const meta = {
  title: TITLE,
  component: SafeProTab,
  loaders: [mswLoader],
  parameters: { layout: 'fullscreen' },
  tags: ['skip-visual-test'],
} satisfies Meta<typeof SafeProTab>

export default meta

export const NoWorkspace = pageStory('Safe Pro', 'none')
export const Invited = pageStory('Safe Pro', 'invite')
export const ThreeInvites = pageStory('Safe Pro', 'threeInvites')
export const SomeWithoutPro = pageStory('Safe Pro', 'mixed')
export const WithoutProInvited = pageStory('Safe Pro', 'mixedInvite')
export const AllWithPro = pageStory('Safe Pro', 'allPro')
export const MyAccountsNoWorkspace = pageStory('My accounts', 'none')
export const MyAccountsInvited = pageStory('My accounts', 'invite')
export const MyAccountsThreeInvites = pageStory('My accounts', 'threeInvites')
export const MyAccountsSomeWithoutPro = pageStory('My accounts', 'mixed')
export const MyAccountsWithoutProInvited = pageStory('My accounts', 'mixedInvite')
export const MyAccountsAllWithPro = pageStory('My accounts', 'allPro')
