import { useContext } from 'react'
import { Button } from '@safe-global/views/components/ui/button'
import ModuleGuardCard from '@safe-global/views/components/settings/ModuleGuardCard'
import CheckWallet from '@/components/common/CheckWallet'
import EthHashInfo from '@/components/common/EthHashInfo'
import GuardSetterNote from '@/components/settings/GuardSetterNote'
import { TxModalContext } from '@/components/tx-flow'
import { RemoveModuleGuardFlow } from '@/components/tx-flow/flows/RemoveModuleGuardFlow'
import { useGuardSetterAccess } from '@/features/policy-guard/public/hooks/useGuardSetterAccess'
import { useModuleGuard } from '@/features/policy-guard/public/hooks/useModuleGuard'
import { SET_MODULE_GUARD_SELECTOR } from '@/features/policy-guard/public/services/guardExit'
import useSafeInfo from '@/hooks/useSafeInfo'
import DeleteIcon from '@/public/images/common/delete.svg'

const ModuleGuard = () => {
  const { safe } = useSafeInfo()
  const { setTxFlow } = useContext(TxModalContext)
  const { isSupported, transactionGuard, moduleGuard, isLoading, error, refetch } = useModuleGuard()
  const setModuleGuardAccess = useGuardSetterAccess(SET_MODULE_GUARD_SELECTOR, transactionGuard)

  if (!isSupported) {
    return null
  }

  return (
    <ModuleGuardCard
      isLoading={isLoading}
      hasError={!!error}
      onRetry={refetch}
      note={<GuardSetterNote {...setModuleGuardAccess} />}
    >
      {moduleGuard && (
        <>
          <EthHashInfo shortAddress={false} address={moduleGuard} showCopyButton hasExplorer chainId={safe.chainId} />
          <CheckWallet>
            {(isOk) => (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setTxFlow(<RemoveModuleGuardFlow address={moduleGuard} />)}
                disabled={!isOk || setModuleGuardAccess.status !== 'allowed'}
                title="Remove module guard"
              >
                <DeleteIcon className="size-4 text-destructive" />
              </Button>
            )}
          </CheckWallet>
        </>
      )}
    </ModuleGuardCard>
  )
}

export default ModuleGuard
