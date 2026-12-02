import type { ReactElement } from 'react'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import type { QueueTxAlert } from '../../types'

/** Urgent problems first: a missing nonce that stops the queue, a possible imitation, an expired order */
const StatusAlerts = ({ alerts }: { alerts: QueueTxAlert[] }): ReactElement | null =>
  alerts.length === 0 ? null : (
    <div className="flex flex-col gap-2">
      {alerts.map((alert) => (
        <StatusAlert key={alert.id} tone={alert.tone} title={alert.title} description={alert.description} />
      ))}
    </div>
  )

export default StatusAlerts
