import { useContext, useEffect } from 'react'
import type { SafeTransaction } from '@safe-global/types-kit'
import type { ReactElement } from 'react'

import useSafeInfo from '@/hooks/useSafeInfo'
import { createMultiSendCallOnlyTx, createTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { getRecoveryProposalTransactions } from '@/features/recovery/public/services/transaction'
import ReviewTransaction from '@/components/tx/ReviewTransactionV2'
import { TxFlowContext } from '../../TxFlowProvider'
import type { ManageSignersForm } from '.'
import type { TxFlowContextType } from '../../TxFlowProvider'
import type { ReviewTransactionContentProps } from '@/components/tx/ReviewTransactionV2/ReviewTransactionContent'
import { upsertAddressBookEntries } from '@/store/addressBookSlice'
import { useAppDispatch } from '@/store'

export function ReviewSigners({ onSubmit, ...props }: ReviewTransactionContentProps): ReactElement {
  const { data } = useContext<TxFlowContextType<ManageSignersForm>>(TxFlowContext)
  const { setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()
  const { safe } = useSafeInfo()
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (!data || !safeSDK) {
      return
    }

    const transactions = getRecoveryProposalTransactions({
      safe,
      newThreshold: data.threshold,
      newOwners: data.owners.map((owner) => ({
        value: owner.address,
      })),
    })

    const createSafeTx = async (): Promise<SafeTransaction> => {
      const isMultiSend = transactions.length > 1
      return isMultiSend ? createMultiSendCallOnlyTx(transactions) : createTx(transactions[0])
    }

    createSafeTx().then(setSafeTx).catch(setSafeTxError)
  }, [data, safe, safeSDK, setSafeTx, setSafeTxError])

  const addAddressBookEntry = () => {
    if (!data) {
      return
    }

    // Add address book entries for new owners with names
    data.owners
      .filter((owner) => !!owner.name)
      .forEach((owner) => {
        dispatch(
          upsertAddressBookEntries({
            chainIds: [safe.chainId],
            address: owner.address,
            name: owner.name,
          }),
        )
      })
  }

  const handleSubmit = () => {
    addAddressBookEntry()
    onSubmit()
  }

  return <ReviewTransaction onSubmit={handleSubmit} {...props} />
}
