import type { ReactNode } from 'react'
import { Dialog, DialogContent } from '@safe-global/views/components/ui/dialog'
import { cn } from '@safe-global/views/utils/cn'

/**
 * One height for every step, a taller one while the opportunity list shows. The taller one grows upwards
 * (its bottom stays where the short one's is), so the footer buttons never move.
 */
const HEIGHTS =
  'h-[min(38rem,88vh)] has-[[data-testid=opportunity-picker]]:h-[min(44rem,88vh)] has-[[data-testid=opportunity-picker]]:translate-y-[calc(min(19rem,44vh)-min(44rem,88vh))]'

/** Holds the deposit flow, so Deposit only ever deposits. */
export const DepositDialog = ({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
}) => (
  <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
    <DialogContent
      size="sm"
      className={cn(
        'flex flex-col transition-[height,translate,opacity] ease-out motion-reduce:transition-none',
        HEIGHTS,
      )}
      data-testid="deposit-dialog"
    >
      {children}
    </DialogContent>
  </Dialog>
)
