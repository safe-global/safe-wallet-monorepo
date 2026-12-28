import EthHashInfo from '@/components/common/EthHashInfo'
import useSafeInfo from '@/hooks/useSafeInfo'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'

import css from './styles.module.css'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { SafeFeature } from '@safe-global/protocol-kit'
import { hasSafeFeature } from '@/utils/safe-versions'
import DeleteIcon from '@/public/images/common/delete.svg'
import CheckWallet from '@/components/common/CheckWallet'
import { useContext } from 'react'
import { TxModalContext } from '@/components/tx-flow'
import { RemoveGuardFlow } from '@/components/tx-flow/flows/RemoveGuardFlow'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import SettingsCard from '@safe-global/views/components/settings/SettingsCard'
import GuardSetterNote from '@/components/settings/GuardSetterNote'
import { useGuardSetterAccess } from '@/features/policy-guard/public/hooks/useGuardSetterAccess'
import { SET_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'

const NoTransactionGuard = () => {
  return <Typography className="mt-4 text-muted-foreground">No transaction guard set</Typography>
}

const GuardDisplay = ({ guardAddress, chainId }: { guardAddress: string; chainId: string }) => {
  const { setTxFlow } = useContext(TxModalContext)
  const setGuardAccess = useGuardSetterAccess(SET_GUARD_SELECTOR, guardAddress)

  return (
    <>
      <div className={css.guardDisplay}>
        <EthHashInfo shortAddress={false} address={guardAddress} showCopyButton hasExplorer chainId={chainId} />
        <CheckWallet>
          {(isOk) => (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setTxFlow(<RemoveGuardFlow address={guardAddress} />)}
              disabled={!isOk || setGuardAccess.status !== 'allowed'}
              title="Remove transaction guard"
            >
              <DeleteIcon className="size-4 text-destructive" />
            </Button>
          )}
        </CheckWallet>
      </div>
      <GuardSetterNote {...setGuardAccess} />
    </>
  )
}

const TransactionGuards = () => {
  const { safe, safeLoaded } = useSafeInfo()

  const isVersionWithGuards = safeLoaded && hasSafeFeature(SafeFeature.SAFE_TX_GUARDS, safe.version)

  if (!isVersionWithGuards) {
    return null
  }

  return (
    <SettingsCard title="Transaction guards">
      <div>
        <Typography>
          Transaction guards impose additional constraints that are checked prior to executing a Safe transaction.
          Transaction guards are potentially risky, so make sure to only use transaction guards from trusted sources.
          Learn more about transaction guards{' '}
          <ExternalLink className="font-bold hover:text-muted-foreground" href={HelpCenterArticle.TRANSACTION_GUARD}>
            here
          </ExternalLink>
          .
        </Typography>
        {safe.guard ? <GuardDisplay guardAddress={safe.guard.value} chainId={safe.chainId} /> : <NoTransactionGuard />}
      </div>
    </SettingsCard>
  )
}

export default TransactionGuards
