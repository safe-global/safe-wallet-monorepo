import type { WalletKitTypes } from '@reown/walletkit'
import { Alert, AlertDescription } from '@safe-global/views/components/ui/alert'
import AlertIcon from '@/public/images/notifications/alert.svg'
import type { ReactElement } from 'react'
import { getPeerName } from '../../services/utils'
import css from './styles.module.css'

type Notice = { variant: 'warning' | 'destructive'; message: string }

const ICON_FILL: Record<Notice['variant'], string> = {
  warning: '[&_path]:fill-[var(--color-warning-main)]',
  destructive: '[&_path]:fill-[var(--color-error-main)]',
}

const getNotice = (proposal: WalletKitTypes.SessionProposal): Notice | null => {
  const { isScam, validation } = proposal.verifyContext.verified
  const appName = getPeerName(proposal.params.proposer)

  if (isScam) {
    return {
      variant: 'destructive',
      message: `We prevent connecting to ${appName || 'this dApp'} as they are a known scam.`,
    }
  }
  if (validation === 'VALID') {
    return null
  }
  if (validation === 'INVALID') {
    return {
      variant: 'destructive',
      message: `${appName || 'This dApp'} has a domain that does not match the sender of this request. Approving it may result in a loss of funds.`,
    }
  }
  return {
    variant: 'warning',
    message: `We could not verify the domain of ${appName || 'this dApp'}. Only connect if you trust it.`,
  }
}

const ProposalVerification = ({ proposal }: { proposal: WalletKitTypes.SessionProposal }): ReactElement | null => {
  const notice = getNotice(proposal)

  if (!notice) {
    return null
  }

  return (
    <Alert variant={notice.variant} className={css.alert}>
      <AlertIcon className={`size-6 ${ICON_FILL[notice.variant]}`} />
      <AlertDescription>{notice.message}</AlertDescription>
    </Alert>
  )
}

export default ProposalVerification
