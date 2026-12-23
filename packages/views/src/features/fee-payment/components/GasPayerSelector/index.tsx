import type { ReactElement, ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Alert, AlertDescription, AlertSeverityIcon } from '@safe-global/views/components/ui/alert'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import InfoIcon from '@safe-global/views/assets/images/notifications/info.svg'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import ProChip from '@safe-global/views/assets/images/safe-pro/pro-chip.svg'
import ProTag from '@safe-global/views/components/common/ProTag'
import { GAS_FEE_TOOLTIP } from '@safe-global/views/features/fee-payment/components/shared/tooltips'
import type {
  FeePayerControl,
  FeePayerView,
  GasFeeDetails,
  GasPayerChoice,
  GasTokenLockReason,
  GasTokenOption,
  NetworkFee,
} from '@safe-global/views/features/fee-payment/types'
import { GasTokenSelector, type TokenIconRenderer } from './GasTokenSelector'
import { TotalOutgoingSection } from './TotalOutgoingSection'
import { ExpandableGasFeeRow } from './GasFeeDetails'
import css from './styles.module.css'

const PAYER_LABEL: Record<GasPayerChoice, string> = {
  PAY_FROM_SAFE: 'Safe account',
  WALLET: 'Signer wallet',
  SPONSORED: 'Pro plan',
}

type SponsorKind = FeePayerView['sponsorKind']

// Pro users pay for their plan, so it is named; the network's free transactions are just "Sponsored".
const payerLabel = (choice: GasPayerChoice, sponsorKind: SponsorKind): string =>
  choice === 'SPONSORED' && sponsorKind === 'free' ? 'Sponsored' : PAYER_LABEL[choice]

const SET_AT_SIGNING_TOOLTIP = "Set at signing and can't be changed."

// Only the Safe account needs explaining: the signatures locked it.
const LOCKED_PAYER_TOOLTIP: Partial<Record<GasPayerChoice, string>> = {
  PAY_FROM_SAFE: SET_AT_SIGNING_TOOLTIP,
}

const gasTokenLockTooltip = (
  reason: GasTokenLockReason | undefined,
  sponsorKind: SponsorKind,
  token?: GasTokenOption,
): string | undefined => {
  if (reason === 'SET_AT_SIGNING') {
    return SET_AT_SIGNING_TOOLTIP
  }
  if (reason === 'SPONSORED') {
    return sponsorKind === 'free' ? 'Covered by a sponsored transaction.' : 'Covered by your Pro plan.'
  }
  if (reason === 'ONLY_TOKEN') {
    return `${token?.symbol} is the only token in this Safe account that can pay fees.`
  }
  if (reason === 'GAS_TOKENS_UNAVAILABLE') {
    return `The other tokens that can pay fees couldn't be loaded. This Safe account pays them in ${token?.symbol}.`
  }
  return undefined
}

const PAYER_TEST_ID: Record<GasPayerChoice, string> = {
  PAY_FROM_SAFE: 'fee-payer-safe',
  WALLET: 'fee-payer-signer',
  SPONSORED: 'fee-payer-sponsored',
}

const PillLabel = ({ children }: { children: ReactNode }): ReactElement => (
  <Typography variant="paragraph-small-bold" className="tracking-[0.1px]">
    {children}
  </Typography>
)

const PayerChoice = ({
  value,
  options,
  sponsorKind,
  onChange,
}: {
  value: GasPayerChoice
  options: GasPayerChoice[]
  sponsorKind: SponsorKind
  onChange: (choice: GasPayerChoice) => void
}): ReactElement => (
  <DropdownMenu>
    <DropdownMenuTrigger
      data-testid="fee-payer-selector"
      nativeButton={false}
      render={
        <div
          role="button"
          tabIndex={0}
          className={cn(css.paymentSourceSelector, css.payerPill)}
          // Inline: `.paymentSourceSelector` fixes a width that the pill must not inherit.
          style={{ width: 'auto' }}
        />
      }
    >
      <PillLabel>{payerLabel(value, sponsorKind)}</PillLabel>
      <ChevronDown className={css.selectorCaret} />
    </DropdownMenuTrigger>

    <DropdownMenuContent align="start">
      {options.map((option) => (
        <DropdownMenuItem
          key={option}
          onClick={() => onChange(option)}
          className={css.selectorMenuItem}
          data-testid={PAYER_TEST_ID[option]}
        >
          <Typography variant="paragraph-small-bold">{payerLabel(option, sponsorKind)}</Typography>
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
)

const LOCKED_PILL_CLASS = cn(css.paymentSourceSelector, css.gasTokenSelectorLocked, css.payerPill)

const LockedPill = ({ children, tooltip }: { children: ReactNode; tooltip?: string }): ReactElement => {
  if (!tooltip) {
    return (
      <div className={LOCKED_PILL_CLASS} style={{ width: 'auto' }} data-testid="fee-payer-locked">
        {children}
      </div>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={<div className={LOCKED_PILL_CLASS} style={{ width: 'auto' }} data-testid="fee-payer-locked" />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{tooltip}</TooltipContent>
    </Tooltip>
  )
}

const PayerControl = ({
  control,
  sponsorKind,
  onChange,
}: {
  control: FeePayerControl
  sponsorKind: SponsorKind
  onChange: (choice: GasPayerChoice) => void
}): ReactElement =>
  control.kind === 'choice' ? (
    <PayerChoice value={control.value} options={control.options} sponsorKind={sponsorKind} onChange={onChange} />
  ) : (
    <LockedPill tooltip={LOCKED_PAYER_TOOLTIP[control.value]}>
      <PillLabel>{payerLabel(control.value, sponsorKind)}</PillLabel>
    </LockedPill>
  )

const LabelledControl = ({ label, children }: { label: string; children: ReactNode }): ReactElement => (
  <div className={css.paymentRowGroup}>
    <Typography variant="paragraph-small" color="muted">
      {label}
    </Typography>
    {children}
  </div>
)

const FeeLabel = ({ label, tooltip }: { label: string; tooltip?: string }): ReactElement => (
  <Typography variant="paragraph-small" className={css.feeLabel}>
    {label}
    {tooltip && (
      <Tooltip>
        {/* Keeps a tap on the icon from toggling a clickable row it sits in. */}
        <TooltipTrigger render={<span className={css.tooltipIcon} onClick={(e) => e.stopPropagation()} />}>
          <InfoIcon className="size-4 text-[var(--color-border-main)]" />
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
    )}
  </Typography>
)

const ProBadge = (): ReactElement => (
  <span className="block h-5 w-8 shrink-0" role="img" aria-label="Safe Pro">
    <ProChip className="size-full" />
  </span>
)

const FeeValue = ({
  fee,
  sponsored,
  sponsorKind = 'plan',
}: {
  fee: NetworkFee
  sponsored?: boolean
  sponsorKind?: SponsorKind
}): ReactElement => {
  if (fee.loading) {
    return <Skeleton className="h-4 min-w-[7em]" />
  }
  if (fee.error) {
    return (
      <Typography variant="paragraph-small" className="text-[var(--color-warning-main)]">
        Cannot estimate
      </Typography>
    )
  }
  if (fee.note) {
    return (
      <Typography variant="paragraph-small" color="muted">
        {fee.note}
      </Typography>
    )
  }
  if (sponsored) {
    return (
      <span className={css.feeAmount}>
        <Typography variant="paragraph-small" color="muted" className="line-through">
          {fee.amount} {fee.currency}
        </Typography>
        {sponsorKind === 'plan' && <ProBadge />}
      </span>
    )
  }
  return (
    <span className={css.feeValue}>
      <Typography variant="paragraph-small">
        {fee.amount} {fee.currency}
      </Typography>
      {fee.fiatAmount && (
        <Typography variant="paragraph-mini" color="muted">
          {fee.fiatAmount}
        </Typography>
      )}
    </span>
  )
}

const FeeRow = ({ children, testId }: { children: ReactNode; testId: string }): ReactElement => (
  <div className={css.feeRow} data-testid={testId}>
    {children}
  </div>
)

/** The free plan's strip; the app passes where "Try for free" goes and its tracking. */
export const ProUpsell = ({
  upgradeHref,
  onUpgradeClick,
}: {
  upgradeHref: string
  onUpgradeClick?: () => void
}): ReactElement => (
  <div className={css.upsell} data-testid="fee-payer-upsell">
    <Typography variant="paragraph-small">Don&apos;t pay gas fees. Get sponsored transactions with Pro.</Typography>
    <ProTag title="Get sponsored transactions every month" href={upgradeHref} onUpgradeClick={onUpgradeClick} />
  </div>
)

export type GasPayerSelectorProps = {
  view: FeePayerView
  onChoiceChange: (choice: GasPayerChoice) => void
  onGasTokenChange?: (address: string) => void
  /** Fiat currency of the token balances in the token menu. */
  currency: string
  renderTokenIcon: TokenIconRenderer
  /** The strip under the fee rows (Pro upsell or sponsored counter); none when null. */
  footer: ReactNode
  /** Opened from the Gas fee row: an editor ('edit') or read-only details ('view'); a static row without it. */
  gasFeeDetails?: GasFeeDetails
}

const GasPayerSelector = ({
  view,
  onChoiceChange,
  onGasTokenChange,
  currency,
  renderTokenIcon,
  footer,
  gasFeeDetails,
}: GasPayerSelectorProps): ReactElement => {
  const { payer, gasToken, executionFee, gasFee, sponsored, sponsorKind, totalOutgoing, safeHasEnoughGas } = view
  const singleToken = gasToken.tokens.length <= 1
  const displayedToken = gasToken.tokens.find((t) => sameAddress(t.address, gasToken.selected))

  return (
    <div className={css.container} data-testid="gas-payer-selector">
      <div className={css.header}>
        <Typography variant="paragraph-small-bold">Fees</Typography>
      </div>

      <div className={css.card}>
        <div className={cn(css.paymentRow, css.payerRow)}>
          <LabelledControl label="Pay fees from:">
            <PayerControl control={payer} sponsorKind={sponsorKind} onChange={onChoiceChange} />
          </LabelledControl>
          <LabelledControl label="Fees token:">
            <GasTokenSelector
              availableGasTokens={gasToken.tokens}
              selectedGasToken={gasToken.selected}
              onGasTokenChange={onGasTokenChange}
              locked={gasToken.locked || singleToken}
              forcedDisplay={displayedToken ?? gasToken.tokens[0]}
              lockedTooltip={gasTokenLockTooltip(
                gasToken.lockedReason,
                sponsorKind,
                displayedToken ?? gasToken.tokens[0],
              )}
              currency={currency}
              renderTokenIcon={renderTokenIcon}
            />
          </LabelledControl>
        </div>

        <Separator />

        <div className={css.rows}>
          <FeeRow testId="execution-fee-row">
            <FeeLabel label="Execution fee" />
            {executionFee.amount ? (
              <FeeValue fee={executionFee} />
            ) : (
              <Typography variant="paragraph-small" color="muted">
                Free
              </Typography>
            )}
          </FeeRow>

          {gasFeeDetails ? (
            <ExpandableGasFeeRow
              label={<FeeLabel label="Gas fee" tooltip={GAS_FEE_TOOLTIP} />}
              value={<FeeValue fee={gasFee} sponsored={sponsored} sponsorKind={sponsorKind} />}
              details={gasFeeDetails}
            />
          ) : (
            <FeeRow testId="gas-fee-row">
              <FeeLabel label="Gas fee" tooltip={GAS_FEE_TOOLTIP} />
              <FeeValue fee={gasFee} sponsored={sponsored} sponsorKind={sponsorKind} />
            </FeeRow>
          )}

          {totalOutgoing && (
            <div className={css.totalOutgoingWrap}>
              <TotalOutgoingSection totalOutgoing={totalOutgoing} />
            </div>
          )}
        </div>

        {footer && <div className={css.footer}>{footer}</div>}
      </div>

      {/* Not blocking: a top-up or another signer may cover it before execution. */}
      {safeHasEnoughGas === false && !gasFee.loading && (
        <Alert variant="warning" outlined={false} className="mt-2">
          <AlertSeverityIcon variant="warning" />
          <AlertDescription>
            Insufficient {gasFee.currency} balance to cover the gas fee. Top up before execution, otherwise the
            transaction will fail.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

export default GasPayerSelector
