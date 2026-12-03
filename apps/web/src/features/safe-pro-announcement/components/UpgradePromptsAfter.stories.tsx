import type { ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { linkTo } from '@storybook/addon-links'
import { ArrowRight, Info, Lock } from 'lucide-react'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { Alert, AlertDescription, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Button } from '@safe-global/views/components/ui/button'
import { Card } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import GasPayerSelector, { ProUpsell } from '@safe-global/views/features/fee-payment/components/GasPayerSelector'
import type { FeePayerView } from '@safe-global/views/features/fee-payment/types'
import { withMockProvider } from '@/storybook/decorators'
import TokenIcon from '@/components/common/TokenIcon'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import ProWordmark from '@/public/images/safe-pro/pro-wordmark.svg'
import { SAFE_PRO_HEADLINE } from '../utils/safeProHeadline'
import bannerCss from './SafeProWorkspacesBanner/styles.module.css'

// Prototype: the upgrade prompts already in the app, with their new labels. Every button goes to the Workspaces sign-in.
const goToSignIn = linkTo('Pages/Onboarding/SpacesList', 'Signed out')

/** Small hint button: outline, extra small, PRO tag, no arrow. */
const UpgradeToPro = () => (
  <Button variant="outline" size="xs" className="shrink-0" onClick={goToSignIn}>
    Upgrade to
    <span className="block h-4 w-6" aria-label="Safe Pro">
      <ProChip className="size-full" />
    </span>
  </Button>
)

/** Dedicated space button: dark, green arrow. */
const TryForFree = ({ className }: { className?: string }) => (
  <Button className={cn('shrink-0', className)} onClick={goToSignIn}>
    Try for free
    <ArrowRight data-icon="inline-end" className="text-green-400" />
  </Button>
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
  <div className="w-[600px]">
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
      footer={<ProUpsell upgradeButton={<UpgradeToPro />} />}
    />
  </Frame>
)

const SponsoredCounter = () => (
  <Frame label="Fees card with free daily sponsored transactions">
    <FeesCard
      view={feesView({
        payer: { kind: 'choice', value: 'SPONSORED', options: ['SPONSORED', 'WALLET'] },
        sponsored: true,
        sponsorKind: 'free',
      })}
      footer={
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <Typography variant="paragraph-small" className="inline-flex items-center gap-1">
            <span>
              <span className="font-semibold">1</span> sponsored transaction left today
            </span>
            <Info className="size-4 text-muted-foreground" />
          </Typography>
          <UpgradeToPro />
        </div>
      }
    />
  </Frame>
)

// Exception: Safe Shield keeps its PRO tag on the left, so its button just says "Upgrade".
const SafeShieldProChecks = () => (
  <Frame label="Safe Shield, Pro checks for a free Safe">
    <div className="w-[360px] rounded-md bg-muted">
      <div className="flex min-h-11 items-center justify-between rounded-t-md bg-muted p-2">
        <span className="block h-5 w-8" aria-label="Safe Pro">
          <ProChip className="size-full" />
        </span>
        <Button variant="outline" size="xs" onClick={goToSignIn}>
          Upgrade
        </Button>
      </div>
    </div>
  </Frame>
)

const SettingsLock = () => (
  <Frame label="Settings, proposers (spending limits uses the same notice)">
    <Alert variant="subtle">
      <Lock />
      <AlertTitle>
        <Typography variant="paragraph-bold">{highlightSafePro('Adding proposers requires Safe Pro')}</Typography>
      </AlertTitle>
      <AlertDescription>
        <Typography>Existing ones stay active.</Typography>
        <Button size="action" onClick={goToSignIn}>
          Try for free
          <ArrowRight data-icon="inline-end" className="text-green-400" />
        </Button>
      </AlertDescription>
    </Alert>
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
              Your Safe accounts remain free in My accounts.
            </Typography>
          </div>
          <TryForFree className={bannerCss.learnMore} />
        </div>
      </div>
    </Card>
  </Frame>
)

const AllPrompts = () => (
  <div className="flex max-w-[760px] flex-col gap-8">
    <TxFlowFees />
    <SponsoredCounter />
    <SafeShieldProChecks />
    <SettingsLock />
    <MyAccountsBanner />
  </div>
)

const meta = {
  title: 'Prototypes/Upgrade prompts, after',
  component: AllPrompts,
  parameters: { layout: 'padded' },
  decorators: [withMockProvider()],
  tags: ['skip-visual-test'],
} satisfies Meta<typeof AllPrompts>

export default meta
type Story = StoryObj<typeof meta>

export const All: Story = {}
export const TransactionFlowFees: Story = { render: () => <TxFlowFees /> }
export const SponsoredTransactionsCounter: Story = { render: () => <SponsoredCounter /> }
export const SafeShield: Story = { render: () => <SafeShieldProChecks /> }
export const SettingsProposers: Story = { render: () => <SettingsLock /> }
export const MyAccounts: Story = { render: () => <MyAccountsBanner /> }
