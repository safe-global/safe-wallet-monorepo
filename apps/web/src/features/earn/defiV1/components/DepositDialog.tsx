import type { ReactNode } from 'react'
import { Dialog, DialogContent } from '@safe-global/views/components/ui/dialog'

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
    <DialogContent size="sm" className="flex h-[min(41rem,88vh)] flex-col" data-testid="deposit-dialog">
      {children}
    </DialogContent>
  </Dialog>
)
