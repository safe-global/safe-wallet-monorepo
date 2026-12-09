import type { ReactElement } from 'react'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import { useIsCancelAwaitingServe } from './useIsCancelAwaitingServe'

type CancelServedFinishProps = {
  safe: PolicySafe
  roots: readonly string[]
  children: (isHeld: boolean) => ReactElement
}

/** Holds the success screen's "Finish" until CGW no longer lists the change that the cancel stopped. */
const CancelServedFinish = ({ safe, roots, children }: CancelServedFinishProps): ReactElement =>
  children(useIsCancelAwaitingServe(safe, roots))

export default CancelServedFinish
