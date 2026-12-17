import type { ReactElement, ReactNode } from 'react'
import { Check, Share2 } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import Identicon from '@safe-global/views/components/common/Identicon'
import { DrawerActions } from '@safe-global/views/components/common/Drawer/components/DrawerActions'
import { DrawerFooter } from '@safe-global/views/components/common/Drawer/components/DrawerFooter'
import {
  DrawerSignatures,
  type DrawerSignatureRow,
} from '@safe-global/views/components/common/Drawer/components/DrawerSignatures'
import SignatureGauge from '@safe-global/views/features/spaces/components/SpaceQueue/SignatureGauge'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type { QueueTxNotify, QueueTxParty, QueueTxSignatures } from '../../types'

const SignerIdentity = ({ signer }: { signer: QueueTxParty }): ReactElement => (
  <span className="flex min-w-0 items-center gap-2" title={signer.address}>
    <span className="flex shrink-0">
      <Identicon address={signer.address} size={24} />
    </span>
    <span className="min-w-0">
      {signer.name && <span className="block truncate text-sm">{signer.name}</span>}
      <span className="block truncate font-mono text-xs text-muted-foreground">{shortenAddress(signer.address)}</span>
    </span>
  </span>
)

const NotifyButton = ({ notify, signer }: { notify: QueueTxNotify; signer: QueueTxParty }): ReactElement => {
  const label = `Notify ${signer.name ?? shortenAddress(signer.address)}`
  if ('href' in notify) {
    return (
      <Button variant="outline" size="xs" aria-label={label} render={<a href={notify.href} />}>
        Notify
      </Button>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} className="flex" />}>
        <Button variant="outline" size="xs" aria-label={label} disabled>
          Notify
        </Button>
      </TooltipTrigger>
      <TooltipContent>{notify.reason}</TooltipContent>
    </Tooltip>
  )
}

const toRows = (signatures: QueueTxSignatures): DrawerSignatureRow[] =>
  signatures.rows.map((row) =>
    row.status === 'created'
      ? { id: row.id, status: 'created', signer: row.name, time: row.time }
      : {
          id: row.id,
          status: row.status,
          signer: <SignerIdentity signer={row.signer} />,
          time: row.time,
          you: row.you,
          action: row.status === 'needed' && row.notify && <NotifyButton notify={row.notify} signer={row.signer} />,
        },
  )

const ShareLinkButton = ({ linkCopied, onCopyLink }: { linkCopied: boolean; onCopyLink: () => void }): ReactElement => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button
          variant="ghost-muted"
          size="icon-sm"
          aria-label={linkCopied ? 'Transaction link copied' : 'Share transaction link'}
          onClick={onCopyLink}
        />
      }
    >
      {linkCopied ? <Check /> : <Share2 />}
    </TooltipTrigger>
    <TooltipContent>{linkCopied ? 'Link copied' : 'Copy link to share'}</TooltipContent>
  </Tooltip>
)

const FooterActions = ({ primary, menu }: { primary?: ReactNode; menu?: ReactNode }): ReactElement | null => {
  if (!primary && !menu) {
    return null
  }
  return (
    <DrawerActions
      // The app's action buttons sit inside their own wrappers, so the cell stretches the button itself
      primary={<div className="min-w-0 [&_button]:w-full">{primary ?? menu}</div>}
      secondary={primary ? menu : undefined}
    />
  )
}

export type QueueTxDrawerFooterProps = {
  signatures: QueueTxSignatures
  hint?: string
  /** The main action, such as Sign or Execute; absent when there is nothing for the user to do */
  primary?: ReactNode
  /** More actions */
  menu?: ReactNode
  linkCopied: boolean
  onCopyLink: () => void
}

/** Who has signed, then what the user can do next */
const QueueTxDrawerFooter = ({
  signatures,
  hint,
  primary,
  menu,
  linkCopied,
  onCopyLink,
}: QueueTxDrawerFooterProps): ReactElement => (
  <DrawerFooter
    summary={
      <DrawerSignatures
        defaultOpen
        rows={signatures.loading ? [] : toRows(signatures)}
        status={
          <span className="flex items-center gap-1.5 text-xs font-medium tabular-nums">
            <SignatureGauge count={signatures.count} threshold={signatures.threshold} tone={signatures.tone} />
            {signatures.count}/{signatures.threshold}
          </span>
        }
        meta={signatures.meta}
        note={
          signatures.loading ? (
            <Skeleton aria-label="Loading signatures" className="mt-3 h-10 w-full" />
          ) : (
            signatures.note
          )
        }
        actions={<ShareLinkButton linkCopied={linkCopied} onCopyLink={onCopyLink} />}
      />
    }
    hint={hint}
  >
    <FooterActions primary={primary} menu={menu} />
  </DrawerFooter>
)

export default QueueTxDrawerFooter
