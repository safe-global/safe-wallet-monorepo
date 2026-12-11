import type { ReactElement } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@safe-global/views/components/ui/alert-dialog'

type DiscardTxDialogProps = {
  open: boolean
  onDismiss: () => void
  onDiscard: () => void
}

const DiscardTxDialog = ({ open, onDismiss, onDiscard }: DiscardTxDialogProps): ReactElement => (
  <AlertDialog
    open={open}
    onOpenChange={(nextOpen) => {
      if (!nextOpen) onDismiss()
    }}
  >
    {/* The tx dialog is z-index 1300 below 900px, which would paint over AlertDialogContent's
        own z-50 — this is exactly the nested-overlay case that token exists for. */}
    <AlertDialogContent size="sm" className="z-[var(--z-nested-overlay)]">
      <AlertDialogHeader>
        <AlertDialogTitle>Discard this transaction?</AlertDialogTitle>
        <AlertDialogDescription>Closing this window will discard your current progress.</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel>Keep editing</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={onDiscard}>
          Discard
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
)

export default DiscardTxDialog
