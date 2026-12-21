import type { ReactElement } from 'react'
import ProTag from '@safe-global/views/components/common/ProTag'
import GasPayerSelectorView, {
  ProUpsell as ProUpsellView,
} from '@safe-global/views/features/fee-payment/components/GasPayerSelector'
import {
  CampaignQuota,
  SponsoredQuota,
  TrialSponsoringNotice,
} from '@safe-global/views/features/fee-payment/components/GasPayerSelector/SponsoredQuota'
import type { TokenIconRenderer } from '@safe-global/views/features/fee-payment/components/GasPayerSelector/GasTokenSelector'
import { AppRoutes } from '@/config/routes'
import TokenIcon from '@/components/common/TokenIcon'
import SponsoredTxsCounter, { formatResetsAt } from '@/components/tx/SponsoredTxsCounter'
import { trackPlanSelectionStarted } from '@/features/spaces/public/services/planSelection'
import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  UpgradeLocation,
} from '@/services/analytics/mixpanel-events'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import type { GasFeeDetails } from '@safe-global/views/features/fee-payment/types'
import type { FeePayerFooter } from '../../public/types'
import type { GasPayerSelection } from '../../public/hooks/useGasPayerSelection'
import useCurrency from '@/hooks/useCurrency'

const UPGRADE_PROMPT = {
  [MixpanelEventParams.FEATURE]: UpgradeFeature.SPONSORED_TX,
  [MixpanelEventParams.LOCATION]: UpgradeLocation.TX_FLOW_GAS,
}

const renderTokenIcon: TokenIconRenderer = ({ logoUri, symbol }) => (
  <TokenIcon logoUri={logoUri} tokenSymbol={symbol} size={24} />
)

const ProUpsell = (): ReactElement => {
  useTrackOnce(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, UPGRADE_PROMPT, true)

  return (
    <ProUpsellView
      upgradeAction={
        <ProTag
          title="Get sponsored transactions every month"
          href={AppRoutes.welcome.spaces}
          onUpgradeClick={() =>
            trackPlanSelectionStarted({
              [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT,
              ...UPGRADE_PROMPT,
            })
          }
        />
      }
    />
  )
}

type CounterFooter = Extract<FeePayerFooter, { kind: 'counter' }>

const SponsoredCounterFooter = ({ footer }: { footer: CounterFooter }): ReactElement => {
  if (footer.isSubscription && footer.left !== null && footer.quota !== null) {
    return <SponsoredQuota left={footer.left} resetsAt={formatResetsAt(footer.resetsAt)} />
  }
  return (
    <SponsoredTxsCounter
      left={footer.left}
      quota={footer.quota}
      resetsAt={footer.resetsAt}
      isSubscription={footer.isSubscription}
      // The confirm screen only tags Pro, so the free daily counter offers no upgrade here
      isPro={footer.isSubscription ? true : null}
    />
  )
}

const FeeCardFooter = ({ footer }: { footer: FeePayerFooter }): ReactElement | null => {
  if (footer.kind === 'none') {
    return null
  }
  if (footer.kind === 'upsell') {
    return <ProUpsell />
  }
  if (footer.kind === 'campaign') {
    return <CampaignQuota left={footer.left} limit={footer.limit} />
  }
  if (footer.kind === 'trial') {
    return <TrialSponsoringNotice />
  }
  return <SponsoredCounterFooter footer={footer} />
}

/** The fee card for a `useGasPayerSelection` result, at signing and at execution (with the gas details from `useGasFeeDetails`). */
const GasPayerSelector = ({
  selection,
  gasFeeDetails,
}: {
  selection: GasPayerSelection
  gasFeeDetails?: GasFeeDetails
}): ReactElement | null => {
  const currency = useCurrency()
  const { view } = selection
  if (!view || !currency) {
    return null
  }

  return (
    <GasPayerSelectorView
      view={view}
      onChoiceChange={selection.setChoice}
      onGasTokenChange={selection.onGasTokenChange}
      currency={currency}
      renderTokenIcon={renderTokenIcon}
      footer={view.footer.kind === 'none' ? null : <FeeCardFooter footer={view.footer} />}
      gasFeeDetails={gasFeeDetails}
    />
  )
}

export default GasPayerSelector
