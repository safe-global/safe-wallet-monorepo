import { SafeBottomSheet } from '@/src/components/SafeBottomSheet'
import { useCallback, useMemo } from 'react'
import type { RouteProp } from 'expo-router/react-navigation'
import { useRoute } from 'expo-router/react-navigation'
import { SignersCard } from '@/src/components/transactions-list/Card/SignersCard'
import { Badge } from '@/src/components/Badge'
import { Text, View } from 'tamagui'
import { SafeFontIcon } from '@/src/components/SafeFontIcon'
import type { Address } from '@/src/types/address'
import type { AddressInfo, MultisigExecutionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { selectSigners } from '@/src/store/signersSlice'
import { useAppSelector } from '@/src/store/hooks'
import { ContactDisplayNameContainer } from '../AddressBook'
import { useTransactionData } from '@/src/features/ConfirmTx/hooks/useTransactionData'

const NO_CONFIRMATIONS: MultisigExecutionDetails['confirmations'] = []
const NO_SIGNERS: MultisigExecutionDetails['signers'] = []

export const ConfirmationsSheetContainer = () => {
  const importedSigners = useAppSelector(selectSigners)
  const txId = useRoute<RouteProp<{ params: { txId: string } }>>().params.txId
  const { data, isLoading } = useTransactionData(txId)

  const details = data?.detailedExecutionInfo as MultisigExecutionDetails | undefined
  const { confirmations = NO_CONFIRMATIONS, signers = NO_SIGNERS, proposer } = details ?? {}

  // Detect if this is a history transaction (executed) vs pending transaction
  const isHistoryTransaction = Boolean(data?.executedAt)

  const confirmationsMapper = useMemo(() => {
    const mapper = confirmations.reduce((acc, confirmation) => {
      acc.set(confirmation.signer.value as Address, true)

      return acc
    }, new Map<Address, boolean>())

    return mapper
  }, [confirmations])

  // For history transactions, only show signers who have signed
  // For pending transactions, show all signers
  const displaySigners = useMemo(() => {
    if (isHistoryTransaction) {
      // Only show confirmed signers for history transactions
      return confirmations.map((confirmation) => confirmation.signer)
    } else {
      // Show all signers for pending transactions
      return Array.from(signers.values())
    }
  }, [isHistoryTransaction, confirmations, signers])

  const sortedSigners = useMemo(() => {
    return displaySigners.sort((a, b) => a.value.toLowerCase().localeCompare(b.value.toLowerCase()))
  }, [displaySigners])

  const getSignerTag = useMemo(() => {
    return (signerAddress: Address): string | undefined => {
      if (proposer?.value === signerAddress) {
        return 'Creator'
      }

      if (importedSigners[signerAddress]?.value) {
        return 'You'
      }

      return undefined
    }
  }, [proposer, importedSigners])

  const renderItem = useCallback(
    ({ item }: { item: AddressInfo }) => {
      const hasSigned = confirmationsMapper.has(item.value as Address)

      return (
        <View width="100%">
          <SignersCard
            name={<ContactDisplayNameContainer address={item.value as Address} />}
            getSignerTag={getSignerTag}
            address={item.value as Address}
            rightNode={
              <Badge
                circular={false}
                content={
                  <View alignItems="center" flexDirection="row" gap="$1">
                    {(isHistoryTransaction || hasSigned) && <SafeFontIcon size={12} name="check" />}

                    <Text fontWeight={600} color="$color" testID="confirmations-sheet-signer-status-text">
                      {isHistoryTransaction || hasSigned ? 'Signed' : 'Pending'}
                    </Text>
                  </View>
                }
                themeName={isHistoryTransaction || hasSigned ? 'badge_success_variant1' : 'badge_warning'}
              />
            }
          />
        </View>
      )
    },
    [confirmationsMapper, isHistoryTransaction, getSignerTag],
  )

  return (
    <SafeBottomSheet
      title={isHistoryTransaction ? 'Signed by' : 'Confirmations'}
      loading={isLoading}
      items={sortedSigners}
      keyExtractor={({ item }) => item.value}
      renderItem={renderItem}
    />
  )
}
