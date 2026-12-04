import { useContext, useState, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookUser,
  Database,
  Landmark,
  Orbit,
  Repeat2,
  SquareTerminal,
  TrendingUp,
  UserRoundPlus,
  UsersRound,
  WalletCards,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@safe-global/views/components/ui/dropdown-menu'
import { AppRoutes } from '@/config/routes'
import CheckWallet from '@/components/common/CheckWallet'
import QrModal from '@/components/common/QrCodeButton/QrModal'
import { TxModalContext } from '@/components/tx-flow'
import { TokenTransferFlow } from '@/components/tx-flow/flows/TokenTransferFlow'
import { useTxBuilderApp } from '@/hooks/safe-apps/useTxBuilderApp'
import useWallet from '@/hooks/wallets/useWallet'
import ProChip from '@/public/images/safe-pro/pro-chip.svg'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import type { HubTab } from './defi/components/MoveFundsDialog'
import { useSafeHoldings, useWorkspaceHoldings } from './holdings'
import type { ShellPageKey } from './shellPages'
import { useTreasuryOverlays } from './TreasuryOverlays'
import { useSafeRequest, type Shell } from './useShell'

type NewMenuProps = {
  shell: Shell
  /** The button that opens the menu, as a render element. */
  trigger: ReactElement
  children: ReactNode
  align?: 'start' | 'end'
  /** The sidebar's row opens on hover; a button in the page opens on click only. */
  openOnHover?: boolean
}

const ITEM_CLASS = 'min-h-8 cursor-pointer gap-2'

/** Everything you can start or add, in one menu. Opens on click and from the keyboard, and on hover unless turned off. */
export const NewMenu = ({
  shell,
  trigger,
  children,
  align = 'start',
  openOnHover = true,
}: NewMenuProps): ReactElement => {
  const { safe, pickedSafe } = shell
  const router = useRouter()
  const { setTxFlow } = useContext(TxModalContext)
  const txBuilder = useTxBuilderApp()
  const [, setSafeRequest] = useSafeRequest()
  const wallet = useWallet()
  const [isQrOpen, setIsQrOpen] = useState(false)
  // Swap, Bridge and Deposit open the Treasury dialog, from the open Safe or with a Safe to pick in the Workspace.
  const safeHoldings = useSafeHoldings(pickedSafe)
  const workspaceHoldings = useWorkspaceHoldings(safe ? [] : shell.workspace.safes)
  const { openHub, overlays } = useTreasuryOverlays({
    shell,
    holdings: (safe ? safeHoldings : workspaceHoldings).holdings,
    list: [],
  })

  const hubItem = (tab: HubTab, label: string, Icon: typeof Repeat2): ReactElement => (
    <DropdownMenuItem className={ITEM_CLASS} onClick={() => openHub(tab)} data-testid={`unified-new-${tab}`}>
      <Icon aria-hidden />
      {label}
    </DropdownMenuItem>
  )

  const pageItem = (key: ShellPageKey, label: string, Icon: typeof Repeat2): ReactElement => {
    const link = shell.getLink(key)
    const content = (
      <>
        <Icon aria-hidden />
        <span className="flex-1">{label}</span>
        {link.kind === 'preview' && (
          <span className="block h-3.5 w-6 shrink-0" role="img" aria-label="Safe Pro">
            <ProChip className="size-full" />
          </span>
        )}
      </>
    )
    if (link.kind === 'pickSafe') {
      return (
        <DropdownMenuItem
          className={ITEM_CLASS}
          onClick={() => setSafeRequest({ page: key, label })}
          data-testid={`unified-new-${key}`}
        >
          {content}
        </DropdownMenuItem>
      )
    }
    return (
      <DropdownMenuItem className={ITEM_CLASS} render={<Link href={link.href} />} data-testid={`unified-new-${key}`}>
        {content}
      </DropdownMenuItem>
    )
  }

  const sendItem = safe ? (
    <CheckWallet allowSpendingLimit noTooltip>
      {(isOk) => (
        <DropdownMenuItem
          className={ITEM_CLASS}
          disabled={!isOk}
          onClick={() => setTxFlow(<TokenTransferFlow />)}
          data-testid="unified-new-send"
        >
          <ArrowUpRight aria-hidden />
          <span className="flex-1">Send</span>
          {!isOk && (
            <span className="text-xs text-muted-foreground">{wallet ? 'Signers only' : 'Connect a wallet'}</span>
          )}
        </DropdownMenuItem>
      )}
    </CheckWallet>
  ) : (
    <DropdownMenuItem
      className={ITEM_CLASS}
      onClick={() => setSafeRequest({ page: 'overview', label: 'Send', thenSend: true })}
      data-testid="unified-new-send"
    >
      <ArrowUpRight aria-hidden />
      Send
    </DropdownMenuItem>
  )

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger openOnHover={openOnHover} delay={80} render={trigger}>
          {children}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className={cn('w-60', css.refinedMenu)} data-testid="unified-new-menu">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{pickedSafe ? `Transaction from ${pickedSafe.name}` : 'Transactions'}</DropdownMenuLabel>
            {sendItem}
            {safe && (
              // The QR code only needs the Safe's address, so Receive works with no wallet connected.
              <DropdownMenuItem
                className={ITEM_CLASS}
                onClick={() => setIsQrOpen(true)}
                data-testid="unified-new-receive"
              >
                <ArrowDownLeft aria-hidden />
                Receive
              </DropdownMenuItem>
            )}
            {hubItem('swap', 'Swap', Repeat2)}
            {hubItem('bridge', 'Bridge', Orbit)}
            {pageItem('stake', 'Stake', Database)}
            {hubItem('deposit', 'Deposit', TrendingUp)}
            {safe ? (
              <DropdownMenuItem className={ITEM_CLASS} render={<Link href={txBuilder.link} />}>
                <SquareTerminal aria-hidden />
                Transaction builder
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                className={ITEM_CLASS}
                onClick={() => setSafeRequest({ page: 'apps', label: 'Transaction builder' })}
              >
                <SquareTerminal aria-hidden />
                Transaction builder
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Add</DropdownMenuLabel>
            {pickedSafe ? (
              // Inside a Safe, Add keeps to that Safe. New Safes, members and workspaces are workspace jobs.
              <>
                {pageItem('addressBook', 'Contact', BookUser)}
                {pageItem('policies', `Policy for ${pickedSafe.name}`, Landmark)}
                {pageItem('settings', 'Signer', UserRoundPlus)}
              </>
            ) : (
              <>
                <DropdownMenuItem className={ITEM_CLASS} onClick={() => void router.push(AppRoutes.newSafe.create)}>
                  <WalletCards aria-hidden />
                  Safe account
                </DropdownMenuItem>
                {pageItem('addressBook', 'Contact', BookUser)}
                {pageItem('policies', 'Policy', Landmark)}
                {pageItem('members', 'Member', UsersRound)}
              </>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {isQrOpen && <QrModal onClose={() => setIsQrOpen(false)} />}
      {overlays}
    </>
  )
}

export const getNewLabel = ({ isWorkspace, workspace }: Shell): string =>
  !isWorkspace && workspace.safes.length === 1 ? 'New transaction' : 'New'
