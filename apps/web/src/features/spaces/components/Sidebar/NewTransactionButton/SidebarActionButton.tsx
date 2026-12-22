import { useContext, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import useIsCounterfactualSafe from '@/features/counterfactual/public/hooks/useIsCounterfactualSafe'
import ActivateAccountButton from '@/features/counterfactual/public/components/ActivateAccountButton'
import { OVERVIEW_EVENTS } from '@/services/analytics/events/overview'
import { MixpanelEventParams, TrackingLocation } from '@/services/analytics/mixpanel-events'
import { getLocationParams } from '@/services/analytics/getLocationParams'
import Track from '@/components/common/Track'
import CheckWallet from '@/components/common/CheckWallet'
import { TxModalContext } from '@/components/tx-flow'
import { NewTxFlow } from '@/components/tx-flow/flows/NewTxFlow'
import { Button } from '@safe-global/views/components/ui/button'

export const SidebarActionButton = (): ReactElement => {
  const { setTxFlow } = useContext(TxModalContext)
  const isCounterfactualSafe = useIsCounterfactualSafe()

  if (isCounterfactualSafe) {
    return <ActivateAccountButton />
  }

  return (
    <CheckWallet allowSpendingLimit>
      {(isOk) => (
        <Track
          {...OVERVIEW_EVENTS.NEW_TRANSACTION}
          label="sidebar"
          mixpanelParams={{
            [MixpanelEventParams.SIDEBAR_ELEMENT]: 'New Transaction',
            ...getLocationParams(TrackingLocation.SAFE, null),
          }}
        >
          <Button
            data-testid="new-tx-btn"
            onClick={() => setTxFlow(<NewTxFlow />, undefined, false)}
            variant="outline"
            size="lg"
            disabled={!isOk}
            // Collapsed: a 36px square — the default control height, kept square, matching every other
            // item in the icon rail. `size-9!` sets both axes; a `w-9` alone left the size's `h-10`
            // standing, so it sat 36x40. The `!` is what beats that height, the same way
            // SidebarMenuButton's own icon-mode sizing does — a plain `size-9` does not, which is why
            // it is kept over dev's while the rest of dev's collapsed skin (muted fill, no border or
            // shadow) is taken as-is.
            // eslint-disable-next-line no-restricted-syntax -- sidebar action button: sidebar-accent hover + dark border + collapsible icon-mode sizing
            className="w-full font-semibold py-0 hover:bg-sidebar-accent dark:border-border dark:hover:bg-sidebar-accent group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:bg-muted group-data-[collapsible=icon]:border-none group-data-[collapsible=icon]:shadow-none"
          >
            <Plus className="size-4 shrink-0" />
            <span className="group-data-[collapsible=icon]:hidden">New transaction</span>
          </Button>
        </Track>
      )}
    </CheckWallet>
  )
}
