import { Dialog, DialogContent } from '@safe-global/views/components/ui/dialog'
import { IDLE_MIX, OPPORTUNITIES, TREASURY_TOTAL } from '../../opportunities'
import { idleByAsset, summariseTreasury } from '../../shelf'
import { initialPositions } from '../../components/DefiV1Page'
import { FLOW_DIALOG, MoveFundsFlow } from '../../components/MoveFundsDialog'
import { SetUpInvestmentFlow } from '../../components/SetUpInvestmentStepper'
import type { BuiltIn } from '../catalogue'

const IDLE_BALANCES = idleByAsset(summariseTreasury(TREASURY_TOTAL, initialPositions({ scope: 'safe' })).idle, IDLE_MIX)
const INVEST_OPTIONS = OPPORTUNITIES.filter((item) => item.access === 'all')

/** Deposit, Swap or Bridge on its own, without the tabs that switch between them. */
export const QuickActionDialog = ({
  action,
  onClose,
  onViewTreasury,
}: {
  action: BuiltIn | null
  onClose: () => void
  onViewTreasury: () => void
}) => (
  <Dialog open={action !== null} onOpenChange={(next) => !next && onClose()}>
    <DialogContent size="sm" className={FLOW_DIALOG} data-testid="quick-action-dialog">
      {action === 'treasury' ? (
        <SetUpInvestmentFlow
          opportunity={null}
          options={INVEST_OPTIONS}
          nested={false}
          onClose={onClose}
          onCreate={() => undefined}
          onView={onViewTreasury}
        />
      ) : (
        action && <MoveFundsFlow mode={action} balances={IDLE_BALANCES} onClose={onClose} />
      )}
    </DialogContent>
  </Dialog>
)
