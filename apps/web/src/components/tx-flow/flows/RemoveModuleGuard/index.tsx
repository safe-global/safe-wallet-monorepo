import { useContext } from 'react'
import { TxFlow } from '../../TxFlow'
import { TxFlowContext } from '../../TxFlowProvider'
import { TxFlowType } from '@/services/analytics/types'
import { ReviewRemoveModuleGuard } from './ReviewRemoveModuleGuard'
import { type ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'

export type RemoveModuleGuardFlowProps = {
  address: string
}

const ReviewRemoveModuleGuardStep = (props: ReviewTransactionProps) => {
  const { data } = useContext(TxFlowContext)
  return <ReviewRemoveModuleGuard params={data} {...props} />
}

const RemoveModuleGuardFlow = ({ address }: RemoveModuleGuardFlowProps) => {
  return (
    <TxFlow
      initialData={{ address }}
      subtitle="Remove module guard"
      eventCategory={TxFlowType.REMOVE_MODULE_GUARD}
      ReviewTransactionComponent={ReviewRemoveModuleGuardStep}
    />
  )
}

export default RemoveModuleGuardFlow
