import type { ReactElement } from 'react'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { useIsCancelAwaitingServe } from './useIsCancelAwaitingServe'

type CancelServedFinishProps = {
  safe: PolicySafe
  root: string
  children: (isHeld: boolean) => ReactElement
}

/** Holds the success screen's "Finish" until CGW no longer lists the change that the cancel stopped. */
const CancelServedFinish = ({ safe, root, children }: CancelServedFinishProps): ReactElement =>
  children(useIsCancelAwaitingServe(safe, root))

export default CancelServedFinish
