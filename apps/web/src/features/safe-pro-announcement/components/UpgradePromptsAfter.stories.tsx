import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import TxModalDialog from '@safe-global/views/components/common/TxModalDialog'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import AssetsIcon from '@safe-global/views/assets/images/sidebar/assets.svg'
import TxLayoutBase from '@/components/tx-flow/common/TxLayoutBase'
import type { Meta, StoryObj } from '@storybook/react'
import {
  ArrowUpRight,
  ChevronDown,
  CircleCheck,
  Download,
  Info,
  ListFilter,
  LayoutGrid,
  Loader2,
  LockKeyhole,
  Plus,
} from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Avatar, AvatarFallback } from '@safe-global/views/components/ui/avatar'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { InputGroup, InputGroupInput } from '@safe-global/views/components/ui/input-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import { Switch } from '@safe-global/views/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import GasPayerSelector, { ProUpsell } from '@safe-global/views/features/fee-payment/components/GasPayerSelector'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@safe-global/views/components/ui/hover-card'
import type { FeePayerView } from '@safe-global/views/features/fee-payment/types'
import { withMockProvider } from '@/storybook/decorators'
import { getDeterministicColor } from '@/utils/colors'
import TokenIcon from '@/components/common/TokenIcon'
import AddIcon from '@/public/images/common/add.svg'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import ProWordmark from '@/public/images/safe-pro/pro-wordmark.svg'
import { SAFE_PRO_HEADLINE } from '../utils/safeProHeadline'
import bannerCss from './SafeProWorkspacesBanner/styles.module.css'
import SafeProBanner from './SafeProBanner'

// Prototype: the upgrade prompts. Every button opens the Workspaces sign-in in a new tab, so a transaction in progress is never interrupted.
const SIGN_IN_URL = '/?path=/story/prototypes-workspaces-sign-in-from-an-upsell--with-safe-pro-context'

/** Dedicated space button: dark, green arrow, opens in a new tab. */
const TryForFree = ({ className, size }: { className?: string; size?: 'action' }) => (
  <Button
    size={size}
    className={cn('shrink-0', className)}
    render={<a href={SIGN_IN_URL} target="_blank" rel="noopener noreferrer" />}
  >
    Try for free
    <ArrowUpRight data-icon="inline-end" className="text-green-400" />
  </Button>
)

// In the transaction flow Pro is only tagged; hovering the tag explains it, with no button inside the flow itself.
const ProPill = () => (
  <span className="inline-flex h-5 shrink-0 items-center rounded-[5px] bg-neutral-300 pl-1.5 text-[#1F2937] transition-colors group-hover/pro:bg-[color-mix(in_srgb,var(--color-static-text-brand)_50%,white)] group-data-[popup-open]/pro:bg-[color-mix(in_srgb,var(--color-static-text-brand)_50%,white)] [&_rect]:fill-transparent">
    <LockKeyhole className="size-3 text-muted-foreground" />
    <ProChip className="-ml-0.5 !h-5 !w-[30px]" />
  </span>
)

const FEES_TITLE = 'Get sponsored transactions every month'

const ProTag = ({
  title,
  className,
  render,
  children = <ProPill />,
}: {
  title: string
  className?: string
  render?: ReactElement
  children?: ReactNode
}) => (
  <HoverCard>
    <HoverCardTrigger
      delay={100}
      render={
        render ?? (
          <span className={cn('group/pro inline-flex shrink-0 cursor-default', className)} aria-label="Safe Pro" />
        )
      }
    >
      {children}
    </HoverCardTrigger>
    <HoverCardContent side="bottom" align="center" className="flex w-72 flex-col gap-3 rounded-2xl p-4">
      <div className="flex flex-col gap-1">
        <Typography variant="paragraph-small-bold">{title}</Typography>
        <Typography variant="paragraph-small" color="muted">
          Start a 14-day Safe Pro trial. No card needed.
        </Typography>
      </div>
      <TryForFree className="w-full" />
    </HoverCardContent>
  </HoverCard>
)

const Frame = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-2">
    <Typography variant="paragraph-small" color="muted">
      {label}
    </Typography>
    {children}
  </div>
)

const ETH = {
  address: '0x0000000000000000000000000000000000000000',
  symbol: 'ETH',
  logoUri: 'mock-assets/safe-transaction-assets.safe.global/chains/1/currency_logo.webp',
}
const signerFee = { amount: '0.0004', currency: 'ETH', fiatAmount: '$1.46' }

const feesView = (view: Pick<FeePayerView, 'payer' | 'sponsored' | 'sponsorKind'>): FeePayerView => ({
  ...view,
  gasToken: { tokens: [ETH], selected: ETH.address, locked: true },
  executionFee: {},
  gasFee: signerFee,
  totalOutgoing: { primary: [{ amount: '0.5466', currency: 'ETH' }], fiatTotal: '$1,995.09' },
  footer: { kind: 'none' },
})

const FeesCard = ({ view, footer }: { view: FeePayerView; footer: ReactNode }) => (
  <div className="w-[600px] [&_.lucide-lock]:hidden">
    <GasPayerSelector
      view={view}
      onChoiceChange={() => {}}
      currency="usd"
      renderTokenIcon={({ logoUri, symbol }) => <TokenIcon logoUri={logoUri} tokenSymbol={symbol} size={24} />}
      footer={footer}
    />
  </div>
)

const TxFlowFees = () => (
  <Frame label="Fees card in the transaction flow">
    <FeesCard
      view={feesView({
        payer: { kind: 'choice', value: 'WALLET', options: ['PAY_FROM_SAFE', 'WALLET'] },
        sponsored: false,
        sponsorKind: 'plan',
      })}
      footer={<ProUpsell upgradeButton={<ProTag title={FEES_TITLE} />} />}
    />
  </Frame>
)

const PRO_CHECKS = ['Known recipient', 'Transaction simulation', 'Safenet check']

const SafeShieldPanel = () => (
  <div className="flex w-[320px] flex-col gap-2">
    <div className="flex flex-col gap-1 rounded-2xl bg-card p-1">
      <div className="rounded-xl bg-success-subtle px-3 py-2.5">
        <Typography variant="paragraph-small-bold" className="uppercase text-success-strong">
          1 of 4 checks passed
        </Typography>
      </div>
      <div className="flex items-center justify-between px-3 py-2.5">
        <Typography variant="paragraph-small" color="muted" className="inline-flex items-center gap-2">
          <CircleCheck className="size-4 text-success-strong" />
          No threat detected
        </Typography>
        <ChevronDown className="size-4 text-muted-foreground" />
      </div>
      <div className="flex flex-col gap-1 rounded-xl bg-muted p-1">
        <div className="flex min-h-11 items-center p-1.5">
          <ProTag title="Catch risky transactions with extra checks" />
        </div>
        {PRO_CHECKS.map((check) => (
          <div key={check} className="flex items-center gap-2 rounded-lg bg-card/60 px-3 py-2.5">
            <Typography variant="paragraph-small" color="muted">
              {check}
            </Typography>
            {check === 'Safenet check' && <Info className="size-4 text-muted-foreground" />}
          </div>
        ))}
      </div>
    </div>
  </div>
)

const SafeShieldProChecks = () => (
  <Frame label="Safe Shield, Pro checks for a free Safe">
    <SafeShieldPanel />
  </Frame>
)

const TxNoteField = () => (
  <div className="flex w-full flex-col gap-2">
    <Typography variant="paragraph-small-bold" className="flex items-center gap-2 tracking-[0.1px]">
      Transaction note
      <ProTag title="Add notes so your team knows what each transaction is for" />
    </Typography>
    <InputGroup inputSize="hero">
      <InputGroupInput
        disabled
        aria-label="Transaction note"
        placeholder="Tell your signers why this transaction exists"
      />
    </InputGroup>
    <Typography variant="paragraph-small" color="muted">
      Notes are now private and part of Safe Pro, for Safe accounts in a Workspace.
    </Typography>
  </div>
)

const ConfirmScreen = () => (
  <div className="flex items-start gap-6 rounded-2xl bg-muted p-6">
    <Card className="w-[648px]">
      <CardContent>
        <div className="flex flex-col gap-1">
          <Typography variant="h4">Confirm transaction</Typography>
          <Typography variant="paragraph-small" color="muted">
            Send 0.5462 ETH to 0x8a3f…92c1
          </Typography>
        </div>
      </CardContent>
      <CardContent>
        <TxNoteField />
      </CardContent>
      <CardContent className="[&_.lucide-lock]:hidden">
        <GasPayerSelector
          view={feesView({
            payer: { kind: 'choice', value: 'WALLET', options: ['PAY_FROM_SAFE', 'WALLET'] },
            sponsored: false,
            sponsorKind: 'plan',
          })}
          onChoiceChange={() => {}}
          currency="usd"
          renderTokenIcon={({ logoUri, symbol }) => <TokenIcon logoUri={logoUri} tokenSymbol={symbol} size={24} />}
          footer={<ProUpsell upgradeButton={<ProTag title={FEES_TITLE} />} />}
        />
      </CardContent>
      <CardContent className="flex justify-end">
        <Button>Sign</Button>
      </CardContent>
    </Card>
    <SafeShieldPanel />
  </div>
)

const FullConfirmScreen = () => {
  // No top bar in Storybook, so the window starts at the top instead of under an empty strip
  useEffect(() => {
    document.documentElement.style.setProperty('--topbar-height', '0px')
    return () => {
      document.documentElement.style.removeProperty('--topbar-height')
    }
  }, [])

  return (
    <TxModalDialog open fullWidth>
      <div className="min-[900px]:[&_.flex-wrap.justify-center]:pr-[344px]">
        <TxLayoutBase
          title="New transaction"
          subtitle="Send tokens"
          icon={AssetsIcon}
          step={1}
          stepCount={2}
          progress={100}
          hideSafeShield
          hideNonce
        >
          <TxCard>
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3">
                <Typography variant="paragraph-small" color="muted">
                  Send
                </Typography>
                <Typography variant="paragraph-small-bold">0.5462 ETH to 0x8a3f…92c1</Typography>
              </div>
              <TxNoteField />
              <div className="[&_.lucide-lock]:hidden">
                <GasPayerSelector
                  view={feesView({
                    payer: { kind: 'choice', value: 'WALLET', options: ['PAY_FROM_SAFE', 'WALLET'] },
                    sponsored: false,
                    sponsorKind: 'plan',
                  })}
                  onChoiceChange={() => {}}
                  currency="usd"
                  renderTokenIcon={({ logoUri, symbol }) => (
                    <TokenIcon logoUri={logoUri} tokenSymbol={symbol} size={24} />
                  )}
                  footer={<ProUpsell upgradeButton={<ProTag title={FEES_TITLE} />} />}
                />
              </div>
            </div>
            <TxCardActions>
              <Button>Sign</Button>
            </TxCardActions>
          </TxCard>
          <div className="absolute top-[-87px] left-[calc(100%+24px)] hidden min-[900px]:block" data-prototype-shield>
            <SafeShieldPanel />
          </div>
        </TxLayoutBase>
      </div>
    </TxModalDialog>
  )
}

const TxNoteLocked = () => (
  <Frame label="Transaction note in the transaction flow, Safe not in a Workspace">
    <div className="w-[600px]">
      <TxNoteField />
    </div>
  </Frame>
)

const LockedAddButton = ({ label, title }: { label: string; title: string }) => (
  <ProTag title={title} render={<Button variant="outline" size="lg" className="group/pro w-fit pr-[9px]" />}>
    <AddIcon className="size-4" />
    {label}
    <span className="ml-1.5 flex">
      <ProPill />
    </span>
  </ProTag>
)

const PROPOSERS_INTRO = (
  <Typography>
    Proposers can suggest transactions but cannot approve or execute them. Signers should review and approve
    transactions first. <span className="font-bold">Learn more</span>
  </Typography>
)

// Live copy from Settings > Spending limits
const SPENDING_LIMITS_INTRO = (
  <Typography>
    You can set rules for specific beneficiaries to access funds from this Safe account without having to collect all
    signatures.
  </Typography>
)

const SettingsSection = ({
  title,
  intro,
  locked,
  children,
}: {
  title: string
  intro: ReactNode
  locked?: boolean
  children: ReactNode
}) => (
  <div className="flex flex-col gap-4">
    <Typography variant="paragraph-bold">{title}</Typography>
    {intro}
    <div className="flex flex-col gap-2">
      <div>{children}</div>
      {locked && (
        <Typography variant="paragraph-small" color="muted">
          Existing ones stay active.
        </Typography>
      )}
    </div>
  </div>
)

const SettingsLock = () => (
  <Frame label="Settings, proposers and spending limits">
    <div className="flex flex-col gap-10 pb-40">
      <SettingsSection title="Proposers" intro={PROPOSERS_INTRO} locked>
        <LockedAddButton label="Add proposer" title="Delegate transaction prep without sharing signing power" />
      </SettingsSection>
      <SettingsSection title="Spending limits" intro={SPENDING_LIMITS_INTRO} locked>
        <LockedAddButton label="Add spending limit" title="Cover day-to-day spending without waiting on every signer" />
      </SettingsSection>
    </div>
  </Frame>
)

// Same rows as the sidebar's Add Safe to Workspace menu
const WORKSPACES = [
  { name: 'Acme Treasury', plan: 'Business' },
  { name: 'Ops multisig', plan: 'Free trial · 12 days left' },
  { name: 'Payments', plan: undefined },
]

const MENU_ITEM = 'cursor-pointer gap-3 min-h-9 px-2 py-2'

type WorkspaceRowProps = { name: string; plan?: string; isAdding: boolean; onPick: () => void }

const WorkspaceRow = ({ name, plan, isAdding, onPick }: WorkspaceRowProps) => {
  const item = (
    <DropdownMenuItem disabled={!plan} closeOnClick={false} onClick={onPick} className={MENU_ITEM}>
      <Avatar className="size-8 shrink-0 overflow-hidden rounded-lg">
        <AvatarFallback
          className="rounded-lg text-xs text-primary-foreground"
          style={{ backgroundColor: getDeterministicColor(name) }}
        >
          {name.charAt(0)}
        </AvatarFallback>
      </Avatar>
      <span className="flex-1">{name}</span>
      {isAdding && <Loader2 className="ml-auto size-4 animate-spin" />}
    </DropdownMenuItem>
  )
  if (plan) return item
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="block w-full" />}>{item}</TooltipTrigger>
      <TooltipContent side="right">Choose a plan for this Workspace to add Safe accounts</TooltipContent>
    </Tooltip>
  )
}

const AddToWorkspace = ({ defaultOpen, onAdded }: { defaultOpen?: boolean; onAdded: () => void }) => {
  const [open, setOpen] = useState(Boolean(defaultOpen))
  const [adding, setAdding] = useState<string>()

  const pick = (name: string) => {
    setAdding(name)
    setTimeout(() => {
      setOpen(false)
      onAdded()
    }, 1200)
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger render={<Button size="action" className="shrink-0" />}>
        Add Safe to Workspace
        <ChevronDown data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="start" className="min-w-[230px]">
        <div className="mb-1 px-3 py-2 text-xs text-muted-foreground">Workspaces</div>
        {WORKSPACES.map((ws) => (
          <WorkspaceRow key={ws.name} {...ws} isAdding={adding === ws.name} onPick={() => pick(ws.name)} />
        ))}
        <DropdownMenuSeparator className="my-1" />
        <DropdownMenuItem className={MENU_ITEM}>
          <Plus className="size-5 shrink-0 text-muted-foreground" />
          <span>Add new Workspace</span>
        </DropdownMenuItem>
        <DropdownMenuItem className={MENU_ITEM}>
          <LayoutGrid className="size-5 shrink-0 text-muted-foreground" />
          <span>View all</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Live copy from Settings > Proposers and the sidebar's add-to-Workspace success message
const ProposersSection = ({ defaultOpen, startAdded }: { defaultOpen?: boolean; startAdded?: boolean }) => {
  const [added, setAdded] = useState(Boolean(startAdded))

  return (
    <div className="relative flex min-h-[420px] flex-col gap-10">
      {[
        { title: 'Proposers', intro: PROPOSERS_INTRO, label: 'Add proposer' },
        { title: 'Spending limits', intro: SPENDING_LIMITS_INTRO, label: 'Add spending limit' },
      ].map(({ title, intro, label }, i) => (
        <SettingsSection key={title} title={title} intro={intro} locked={!added}>
          {added ? (
            <Button variant="outline" size="lg">
              <AddIcon className="size-4" />
              {label}
            </Button>
          ) : (
            <AddToWorkspace defaultOpen={defaultOpen && i === 0} onAdded={() => setAdded(true)} />
          )}
        </SettingsSection>
      ))}
      {added && (
        <div
          role="status"
          className="absolute right-0 bottom-0 flex flex-row items-center gap-2 border border-border px-4 py-3 rounded-lg bg-card shadow-md"
        >
          <CircleCheck className="size-4 text-badge-dot-success" />
          <Typography variant="paragraph-small">Successfully added Safe to Workspace.</Typography>
        </div>
      )}
      {added && !startAdded && (
        <button type="button" className="w-fit text-xs text-muted-foreground underline" onClick={() => setAdded(false)}>
          Start over
        </button>
      )}
    </div>
  )
}

const SettingsLockSignedIn = ({ defaultOpen, startAdded }: { defaultOpen?: boolean; startAdded?: boolean }) => (
  <Frame label="Proposers and spending limits, signed in with a Workspace">
    <ProposersSection defaultOpen={defaultOpen} startAdded={startAdded} />
  </Frame>
)

const MyAccountsBanner = () => (
  <Frame label="Safe Pro banner on My accounts">
    <Card size="none" radius="xl" className={cn('w-full', bannerCss.banner)}>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <span className={cn('flex shrink-0 items-center rounded-md', bannerCss.proChip)}>
          <ProWordmark className="h-3 w-8 overflow-visible" />
        </span>
        <div className="flex w-full min-w-0 flex-1 flex-col items-start gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <Typography variant="paragraph-large-bold">{SAFE_PRO_HEADLINE}</Typography>
            <Typography variant="paragraph-small" color="muted">
              Your Safe accounts remain available in My accounts.
            </Typography>
          </div>
          <TryForFree className={bannerCss.learnMore} />
        </div>
      </div>
    </Card>
  </Frame>
)

const LiveBanners = () => (
  <Frame label="Safe Pro banner on My accounts, live today">
    <div className="max-w-[440px]">
      <SafeProBanner />
    </div>
  </Frame>
)

const HistoryHeader = () => (
  <div className="flex items-center justify-between gap-6 pb-40">
    <div className="flex gap-8">
      {['Queue', 'History', 'Messages'].map((tab) => (
        <Typography
          key={tab}
          variant="paragraph"
          className={cn('pb-2', tab === 'History' ? 'border-b-2 border-foreground' : 'text-muted-foreground')}
        >
          {tab}
        </Typography>
      ))}
    </div>
    <div className="flex items-center gap-4">
      <label className="flex items-center gap-2 whitespace-nowrap">
        <Switch />
        <Typography variant="paragraph-small">Hide suspicious</Typography>
      </label>
      <Button variant="outline">
        <ListFilter />
        Filter
      </Button>
      <ProTag
        title="Export transactions as CSV to close your books"
        render={<Button variant="outline" className="group/pro pr-[7px]" />}
      >
        <Download />
        Export
        <span className="ml-1.5 flex">
          <ProPill />
        </span>
      </ProTag>
    </div>
  </div>
)

const TxHistoryExport = () => (
  <Frame label="Export in the transaction history">
    <HistoryHeader />
  </Frame>
)

const AllPrompts = () => (
  <div className="flex max-w-[760px] flex-col gap-8">
    <TxFlowFees />
    <TxHistoryExport />
    <SafeShieldProChecks />
    <TxNoteLocked />
    <SettingsLock />
    <MyAccountsBanner />
    <LiveBanners />
  </div>
)

const meta = {
  title: 'Prototypes/Upgrade prompts',
  id: 'prototypes-upgrade-prompts-after',
  component: AllPrompts,
  parameters: { layout: 'padded' },
  decorators: [withMockProvider()],
  tags: ['skip-visual-test'],
} satisfies Meta<typeof AllPrompts>

export default meta
type Story = StoryObj<typeof meta>

export const All: Story = {}
export const ConfirmTransactionScreen: Story = { render: () => <ConfirmScreen /> }
export const ConfirmTransactionFullScreen: Story = {
  render: () => <FullConfirmScreen />,
  parameters: { layout: 'fullscreen' },
}
export const TransactionFlowFees: Story = { render: () => <TxFlowFees /> }
export const TransactionHistoryExport: Story = { render: () => <TxHistoryExport /> }
export const SafeShield: Story = { render: () => <SafeShieldProChecks /> }
export const TransactionNote: Story = { render: () => <TxNoteLocked /> }
export const SettingsProposers: Story = { render: () => <SettingsLock /> }
export const SettingsProposersSignedIn: Story = {
  name: 'Proposers and spending limits, signed in with a Workspace',
  render: () => <SettingsLockSignedIn />,
}
export const SettingsProposersSignedInMenuOpen: Story = {
  name: 'Proposers and spending limits, signed in with a Workspace, menu open',
  render: () => <SettingsLockSignedIn defaultOpen />,
}
export const SettingsProposersSignedInAdded: Story = {
  name: 'Proposers and spending limits, signed in with a Workspace, after adding',
  render: () => <SettingsLockSignedIn startAdded />,
}
export const MyAccounts: Story = { render: () => <MyAccountsBanner /> }
export const SafeProBannersLive: Story = { name: 'Safe Pro banner, live today', render: () => <LiveBanners /> }
