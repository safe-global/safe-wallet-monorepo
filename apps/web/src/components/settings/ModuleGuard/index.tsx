import { useContext } from 'react'
import { Button } from '@safe-global/views/components/ui/button'
import ModuleGuardCard from '@safe-global/views/components/settings/ModuleGuardCard'
import CheckWallet from '@/components/common/CheckWallet'
import EthHashInfo from '@/components/common/EthHashInfo'
import { TxModalContext } from '@/components/tx-flow'
import { RemoveModuleGuardFlow } from '@/components/tx-flow/flows/RemoveModuleGuardFlow'
import { useModuleGuard } from '@/features/policy-guard/public/hooks/useModuleGuard'
import useSafeInfo from '@/hooks/useSafeInfo'
import DeleteIcon from '@/public/images/common/delete.svg'

const ModuleGuard = () => {
  const { safe } = useSafeInfo()
  const { setTxFlow } = useContext(TxModalContext)
  const { isSupported, moduleGuard, isLoading, error, refetch } = useModuleGuard()

  if (!isSupported) {
    return null
  }

  return (
    <ModuleGuardCard isLoading={isLoading} hasError={!!error} onRetry={refetch}>
      {moduleGuard && (
        <>
          <EthHashInfo shortAddress={false} address={moduleGuard} showCopyButton hasExplorer chainId={safe.chainId} />
          <CheckWallet>
            {(isOk) => (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setTxFlow(<RemoveModuleGuardFlow address={moduleGuard} />)}
                disabled={!isOk}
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
