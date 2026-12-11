import { useEffect, useState, type ReactElement } from 'react'

import Identicon from '@safe-global/views/components/common/Identicon'
import { getPartyTitle, QueuePartyCard } from '@safe-global/views/features/spaces/components/SpaceQueue/QueuePartyCard'
import QueueSafeTag from '@safe-global/views/features/spaces/components/SpaceQueue/QueueSafeTag'
import type { ChainInfo } from '@safe-global/views/features/spaces/types'

const COPIED_MS = 1500

/** A Safe account in a report line: the queue's Safe tag, whose card has the whole address, copy and Open Safe. */
export const ReportSafeTag = ({
  name,
  address,
  chain,
  href,
  onCopy,
}: {
  name: string
  address: string
  /** Set when the line is the Safe account on one network */
  chain?: ChainInfo
  href?: string
  onCopy: (value: string) => void
}): ReactElement => {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    // The tag sits in a row that toggles on click
    <span className="flex min-w-0" onClick={(event) => event.stopPropagation()}>
      <QueueSafeTag
        address={address}
        name={name}
        chain={chain}
        href={href}
        card={
          <QueuePartyCard
            avatar={<Identicon address={address} size={32} />}
            title={getPartyTitle(name, chain?.chainName)}
            address={address}
            copied={copied}
            onCopy={() => {
              onCopy(address)
              setCopied(true)
            }}
            safeHref={href}
          />
        }
      />
    </span>
  )
}
