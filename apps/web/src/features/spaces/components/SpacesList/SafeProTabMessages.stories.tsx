import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Meta, StoryObj } from '@storybook/react'
import { linkTo } from '@storybook/addon-links'
import { mswLoader } from 'msw-storybook-addon'
import { getAddress } from 'ethers'
import { http, HttpResponse } from 'msw'
import { ArrowRight, ArrowUpRight, ChevronUp, EllipsisVertical, UserRound } from 'lucide-react'
import type { GetSpaceResponse } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card } from '@safe-global/views/components/ui/card'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import { SpaceSummary } from '@safe-global/views/features/spaces/components/SpaceCard'
import InitialsAvatar from '@/components/common/InitialsAvatar'
import WelcomeContentCard from '@/components/common/WelcomeContentCard'
import { useDarkMode } from '@/hooks/useDarkMode'
import AccountsNavigation from '@/features/myAccounts/public/components/AccountsNavigation'
import MyAccountsV2 from '@/features/myAccounts/public/components/MyAccountsV2'
import bannerCss from './proBanner.module.css'
import ProWordmark from '@/public/images/safe-pro/pro-wordmark.svg'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import { createMockStory } from '@/stories/mocks/createMockStory'
import ClaimTrialModal from '../Plans/ClaimTrialModal'
import { TRIAL_LINKS, billingHandlers } from '../Plans/plans.storyData'
import css from './styles.module.css'

// Prototype: the Safe Pro tab shows one message at a time. Copy not approved yet.

// plan: on Pro. trialDaysLeft: a free trial running. trialEnded: the trial is over and the Workspace is blocked.
type Workspace = {
  name: string
  safes: number
  members: number
  plan?: string
  trialDaysLeft?: number
  trialEnded?: boolean
}

const MIXED: Workspace[] = [
  { name: 'Acme Treasury', safes: 4, members: 6 },
  { name: 'Ops multisig', safes: 12, members: 9, plan: 'Business' },
  { name: 'Grants', safes: 2, members: 3, trialDaysLeft: 12 },
  { name: 'Payments', safes: 3, members: 2, trialEnded: true },
  { name: 'Design team', safes: 1, members: 4, trialDaysLeft: 3 },
]

const ALL_PRO: Workspace[] = MIXED.map(({ name, safes, members, plan }) => ({
  name,
  safes,
  members,
  plan: plan ?? 'Starter',
}))

const ProPill = ({ children }: { children: ReactNode }) => <Badge variant="outline">{children}</Badge>

// Laid out like the pending queue table, with the plan on the right.
const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_auto_2rem] items-center gap-3'

const PlanBadge = ({ workspace }: { workspace: Workspace }) => {
  if (workspace.plan) return <ProPill>{workspace.plan}</ProPill>
  if (workspace.trialDaysLeft) return <ProPill>Free trial · {workspace.trialDaysLeft} days left</ProPill>
  return null
}

const PlanAction = ({ workspace, onStartTrial }: { workspace: Workspace; onStartTrial: () => void }) => {
  if (workspace.plan || workspace.trialDaysLeft) return null
  return (
    <Button
      size="2xs"
      variant="outline"
      onClick={(event) => {
        event.stopPropagation()
        onStartTrial()
      }}
    >
      {workspace.trialEnded ? 'Choose plan' : 'Start free trial'}
    </Button>
  )
}

const hasPlanPill = (workspace: Workspace) => Boolean(workspace.plan || workspace.trialDaysLeft)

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

const TryForFree = ({ className }: { className?: string }) => (
  <Button
    className={cn('shrink-0', className)}
    render={<a href={SIGN_IN_URL} target="_blank" rel="noopener noreferrer" />}
  >
    Try for free
    <ArrowUpRight data-icon="inline-end" className="text-green-400" />
  </Button>
)

/** The My accounts Safe Pro banner, with the upsell button every other prompt uses. */
const MyAccountsProBanner = () => (
  <Card size="none" radius="xl" className={cn('mb-4 w-full', bannerCss.banner)} data-testid="proto-pro-banner">
    <div className="flex items-center gap-3">
      <span className={cn('flex shrink-0 items-center rounded-md', bannerCss.proChip)}>
        <ProWordmark className="h-3 w-8 overflow-visible" />
      </span>
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <Typography variant="paragraph-large-bold">Safe Pro: 14 days of Business free. No card.</Typography>
          <Typography variant="paragraph-small" color="muted">
            Your Safe accounts remain free in My accounts.
          </Typography>
        </div>
        <TryForFree className={bannerCss.learnMore} />
      </div>
    </div>
  </Card>
)

type Answer = 'accepted' | 'declined'

const openSetup = () => linkTo('Prototypes/Workspace setup after an upsell', 'Clickable')()

// No Workspace yet but invited: the invite comes first, setting up your own is the quiet way out.
const InviteRow = ({
  invite,
  showDivider,
  counter,
  onAnswer,
}: {
  invite: Invite
  showDivider: boolean
  counter?: string
  onAnswer: (uuid: string, answer: Answer) => void
}) => (
  <>
    <div className="flex flex-col gap-1.5 py-4">
      <div className="flex items-start gap-3">
        <Typography variant="paragraph-small" color="muted" className="flex flex-1 items-center gap-1.5 break-all">
          <UserRound className="size-3.5 shrink-0" />
          Invited by {invite.inviter}
        </Typography>
        {counter && (
          <Typography variant="paragraph-small" color="muted" className="shrink-0">
            {counter}
          </Typography>
        )}
      </div>
      <div className="flex items-center gap-3">
        <InitialsAvatar name={invite.space.name} size="medium" rounded />
        <div className="min-w-0 flex-1">
          <SpaceSummary
            name={invite.space.name}
            numberOfAccounts={invite.space.safeCount}
            numberOfMembers={invite.space.memberCount}
            isCompact
          />
        </div>
        <Button variant="secondary" size="sm" onClick={() => onAnswer(invite.space.uuid, 'declined')}>
          Decline
        </Button>
        <Button size="sm" onClick={() => onAnswer(invite.space.uuid, 'accepted')}>
          Accept
        </Button>
      </div>
    </div>
    {showDivider && <Separator className="my-2" />}
  </>
)

const invitedTitle = (count: number) =>
  count > 1 ? `You're invited to ${count} Workspaces` : "You're invited to a Workspace"

const InviteHero = ({ title }: { title: ReactNode }) => {
  const isDarkMode = useDarkMode()
  return (
    <div className="relative flex flex-col overflow-hidden bg-muted before:absolute before:top-[72%] before:-left-16 before:size-96 before:-translate-y-1/2 before:rounded-full before:bg-[var(--color-static-text-brand)] before:opacity-45 before:blur-3xl md:flex-row md:items-end">
      <div className="relative flex flex-col gap-2 p-6 md:w-[56%] md:self-center">
        {title}
        <Typography color="muted">Join to work on Safe accounts with your team.</Typography>
      </div>
      <img
        src={isDarkMode ? '/images/spaces/workspaces_empty_dark.webp' : '/images/spaces/workspaces_empty.png'}
        alt="Workspace dashboard showing accounts grouped by Workspace"
        className="relative ml-auto h-auto w-full min-w-0 object-cover object-left-top md:h-44 md:w-[44%]"
      />
    </div>
  )
}

// The cards peeking out underneath say there are more invites waiting; they are answered one at a time.
const StackLayers = ({ count }: { count: number }) => (
  <>
    {count > 1 && (
      <div
        aria-hidden
        className="absolute inset-x-10 -bottom-5 h-10 rounded-3xl border border-border bg-card shadow-sm"
      />
    )}
    {count > 0 && (
      <div
        aria-hidden
        className="absolute inset-x-5 -bottom-2.5 h-10 rounded-3xl border border-border bg-card shadow-sm"
      />
    )}
  </>
)

const stackMargin = (count: number) => (count > 1 ? 'mb-9' : count === 1 ? 'mb-6' : 'mb-4')
const counterFor = (invites: Invite[]) => (invites.length > 1 ? `1 of ${invites.length}` : undefined)

const InviteCard = ({ invites, onAnswer }: { invites: Invite[]; onAnswer: (uuid: string, answer: Answer) => void }) => {
  const behind = Math.min(invites.length - 1, 2)
  return (
    <div className="flex flex-col gap-4">
      <div className={cn('relative', stackMargin(behind))}>
        <StackLayers count={behind} />
        <WelcomeContentCard
          className="relative flex flex-col gap-2 overflow-hidden p-0"
          data-testid="proto-invite-card"
        >
          <InviteHero title={<Typography variant="h3">{invitedTitle(invites.length)}</Typography>} />
          <div className="px-6">
            <InviteRow
              key={invites[0].space.uuid}
              invite={invites[0]}
              showDivider={false}
              counter={counterFor(invites)}
              onAnswer={onAnswer}
            />
          </div>
        </WelcomeContentCard>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-6 py-4">
        <Typography variant="paragraph-small" color="muted">
          Want your own? Set up a Workspace with 14 days of Business free.
        </Typography>
        <Button variant="ghost" size="sm" onClick={openSetup}>
          Set up Workspace
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  )
}

// With Workspaces: the same invite row above the list. Several invites stack and are answered one at a time.
const InviteStack = ({
  invites,
  onAnswer,
}: {
  invites: Invite[]
  onAnswer: (uuid: string, answer: Answer) => void
}) => {
  const behind = Math.min(invites.length - 1, 2)
  return (
    <div className={cn('relative w-full', stackMargin(behind))} data-testid="proto-collapsed-invite">
      <StackLayers count={behind} />
      <WelcomeContentCard className="relative px-6 py-0">
        <InviteRow
          key={invites[0].space.uuid}
          invite={invites[0]}
          showDivider={false}
          counter={counterFor(invites)}
          onAnswer={onAnswer}
        />
      </WelcomeContentCard>
    </div>
  )
}

const WorkspaceRow = ({
  workspace,
  showDivider,
  isNew,
  onStartTrial,
}: {
  workspace: Workspace
  showDivider: boolean
  isNew: boolean
  onStartTrial: () => void
}) => (
  <>
    <div
      role="button"
      tabIndex={0}
      onClick={() => !hasPlanPill(workspace) && onStartTrial()}
      onKeyDown={(event) => event.key === 'Enter' && !hasPlanPill(workspace) && onStartTrial()}
      className={cn(
        ROW_GRID,
        'cursor-pointer rounded-md p-3 transition-colors duration-700 hover:bg-muted',
        isNew && 'bg-success-subtle',
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <InitialsAvatar name={workspace.name} size="medium" rounded />
        <div className="min-w-0 flex-1">
          <SpaceSummary
            name={workspace.name}
            numberOfAccounts={workspace.safes}
            numberOfMembers={workspace.members}
            isCompact
          />
        </div>
      </div>
      <div className="flex justify-end">
        <PlanBadge workspace={workspace} />
        <PlanAction workspace={workspace} onStartTrial={onStartTrial} />
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Workspace options"
        onClick={(event) => event.stopPropagation()}
      >
        <EllipsisVertical className="text-muted-foreground" />
      </Button>
    </div>
    {showDivider && <Separator className="my-2" />}
  </>
)

type CaseId = 'none' | 'invite' | 'threeInvites' | 'mixed' | 'allPro' | 'mixedInvite' | 'mixedInvites'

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
  {
    id: 'mixedInvites',
    label: 'Workspaces without Pro, 3 invites',
    story: 'Without Pro Three Invites',
    workspaces: MIXED,
    invites: THREE_INVITES,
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

const useInviteAnswers = (caseId: CaseId, invites: Invite[]) => {
  const [state, setStateValue] = useState<InviteState>(inviteStatus.get(caseId) ?? { seen: false, answers: {} })
  const pending = invites.filter((invite) => !state.answers[invite.space.uuid])
  const [justJoined, setJustJoined] = useState<string | null>(null)

  const setState = (next: InviteState) => {
    inviteStatus.set(caseId, next)
    setStateValue(next)
  }

  const answer = (uuid: string, value: Answer) => {
    const next = { seen: true, answers: { ...state.answers, [uuid]: value } }
    setState(next)
    if (value === 'accepted') setJustJoined(invites.find((invite) => invite.space.uuid === uuid)?.space.name ?? null)
  }

  // The Workspace just joined lights up in the list for a moment.
  useEffect(() => {
    if (!justJoined) return
    const timer = setTimeout(() => setJustJoined(null), 2500)
    return () => clearTimeout(timer)
  }, [justJoined])

  const joined: Workspace[] = invites
    .filter((invite) => state.answers[invite.space.uuid] === 'accepted')
    .map(({ space: joinedSpace }) => ({
      name: joinedSpace.name,
      safes: joinedSpace.safeCount,
      members: joinedSpace.memberCount,
    }))

  return { pending, joined, justJoined, answer }
}

const SafeProTab = ({ caseId }: { caseId: CaseId }) => {
  const { workspaces, invites = [] } = caseOf(caseId)
  const [isClaimOpen, setIsClaimOpen] = useState(false)
  const { pending, joined, justJoined, answer } = useInviteAnswers(caseId, invites)
  const list: Workspace[] = [...joined, ...workspaces]
  const goesToSetup = list.length === 0 && pending.length === 0

  // No Workspace and no invite: straight into the Workspace setup.
  useEffect(() => {
    if (goesToSetup) openSetup()
  }, [goesToSetup])

  return (
    <PrototypeFrame caseId={caseId} tab="Safe Pro">
      <div className={css.container}>
        <div className={css.mySpaces}>
          <div className={css.spacesHeader}>
            <AccountsNavigation />
          </div>

          {list.length > 0 && pending.length > 0 && <InviteStack invites={pending} onAnswer={answer} />}

          {list.length === 0 ? (
            pending.length > 0 && <InviteCard invites={pending} onAnswer={answer} />
          ) : (
            <WelcomeContentCard className="flex flex-col gap-4">
              <div className="rounded-lg border border-border bg-card p-2">
                <div className={cn(ROW_GRID, 'px-3 pt-1 pb-3 text-xs text-muted-foreground')}>
                  <span>Workspace</span>
                  <span className="text-right">Plan</span>
                  <span className="sr-only">Options</span>
                </div>
                <Separator className="mb-2" />
                {list.map((workspace, index) => (
                  <WorkspaceRow
                    key={workspace.name}
                    workspace={workspace}
                    showDivider={index < list.length - 1}
                    isNew={workspace.name === justJoined}
                    onStartTrial={() => setIsClaimOpen(true)}
                  />
                ))}
              </div>
            </WelcomeContentCard>
          )}
        </div>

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
export const WithoutProThreeInvites = pageStory('Safe Pro', 'mixedInvites')
export const AllWithPro = pageStory('Safe Pro', 'allPro')
export const MyAccountsNoWorkspace = pageStory('My accounts', 'none')
export const MyAccountsInvited = pageStory('My accounts', 'invite')
export const MyAccountsThreeInvites = pageStory('My accounts', 'threeInvites')
export const MyAccountsSomeWithoutPro = pageStory('My accounts', 'mixed')
export const MyAccountsWithoutProInvited = pageStory('My accounts', 'mixedInvite')
export const MyAccountsWithoutProThreeInvites = pageStory('My accounts', 'mixedInvites')
export const MyAccountsAllWithPro = pageStory('My accounts', 'allPro')
