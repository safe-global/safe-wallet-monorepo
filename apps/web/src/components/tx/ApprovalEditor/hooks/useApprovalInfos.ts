import type { TypedData } from '@safe-global/store/gateway/AUTO_GENERATED/messages'
import useAsync from '@safe-global/utils/hooks/useAsync'
import useBalances from '@/hooks/useBalances'
import { ApprovalModule } from '@safe-global/utils/services/security/modules/ApprovalModule'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { getERC20TokenInfoOnChain, getErc721Symbol, isErc721Token } from '@/utils/tokens'
import { type SafeTransaction } from '@safe-global/types-kit'
import { TokenType } from '@safe-global/store/gateway/types'
import { useMemo } from 'react'
import {
  formatApprovalAmount,
  type ApprovalInfo,
} from '@safe-global/utils/components/tx/ApprovalEditor/utils/approvals'
import { type Balance } from '@safe-global/store/gateway/AUTO_GENERATED/balances'

export type { ApprovalInfo } from '@safe-global/utils/components/tx/ApprovalEditor/utils/approvals'

const ApprovalModuleInstance = new ApprovalModule()

export const useApprovalInfos = (payload: {
  safeTransaction?: SafeTransaction
  safeMessage?: TypedData
}): [ApprovalInfo[] | undefined, Error | undefined, boolean] => {
  const { safeTransaction, safeMessage } = payload
  const { balances } = useBalances()
  const approvals = useMemo(() => {
    if (safeTransaction) {
      return ApprovalModuleInstance.scanTransaction({ safeTransaction })
    }
    if (safeMessage) {
      return ApprovalModuleInstance.scanMessage({ safeMessage })
    }
  }, [safeMessage, safeTransaction])

  const hasApprovalSignatures = !!approvals && !!approvals.payload && approvals.payload.length > 0

  // biome-ignore lint/correctness/useExhaustiveDependencies: suppressed before the move to Biome
  const [approvalInfos, error, loading] = useAsync<ApprovalInfo[] | undefined>(
    async () => {
      if (!hasApprovalSignatures) {
        return
      }

      return Promise.all(
        approvals.payload.map(async (approval) => {
          let tokenInfo: Omit<Balance['tokenInfo'], 'name' | 'logoUri'> | undefined = balances.items.find((item) =>
            sameAddress(item.tokenInfo.address, approval.tokenAddress),
          )?.tokenInfo

          if (!tokenInfo) {
            try {
              tokenInfo = (await getERC20TokenInfoOnChain(approval.tokenAddress))?.[0]
            } catch (e) {
              const isErc721 = await isErc721Token(approval.tokenAddress)
              const symbol = await getErc721Symbol(approval.tokenAddress)

              tokenInfo = {
                address: approval.tokenAddress,
                symbol,
                decimals: 1, // Doesn't exist for ERC-721 tokens
                type: isErc721 ? TokenType.ERC721 : TokenType.ERC20,
              }
            }
          }

          const amountFormatted = formatApprovalAmount(approval.amount, tokenInfo?.decimals)

          return { ...approval, tokenInfo, amountFormatted }
        }),
      )
    },
    [hasApprovalSignatures, balances.items.length],
    false, // Do not clear data on balance updates
  )

  return [hasApprovalSignatures ? approvalInfos : [], error, loading]
}
