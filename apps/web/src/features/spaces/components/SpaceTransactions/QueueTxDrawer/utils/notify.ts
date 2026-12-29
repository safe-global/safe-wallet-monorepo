import type { MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type {
  QueueTxNotify,
  QueueTxSignatures,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { getMemberDisplayName } from '../../../../public/hooks/useSpaceMembers'

/** Undefined for a signer who isn't a Workspace member */
export const getNotify = (args: {
  address: string
  members: MemberDto[]
  title: string
  link: string
}): QueueTxNotify | undefined => {
  const member = args.members.find(({ user }) => !!user.address && sameAddress(user.address, args.address))
  if (!member) {
    return undefined
  }
  const name = getMemberDisplayName(member)
  if (!member.user.email) {
    return { reason: `${name} has no email in this Workspace, so we can't notify them.` }
  }
  const subject = `Your signature is needed: ${args.title}`
  const body = `Hi ${name},\n\nThis transaction needs your signature:\n${args.link}`
  return {
    href: `mailto:${encodeURIComponent(member.user.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  }
}

export const withNotify = (
  signatures: QueueTxSignatures,
  notify: (address: string) => QueueTxNotify | undefined,
): QueueTxSignatures => ({
  ...signatures,
  rows: signatures.rows.map((row) =>
    row.status === 'needed' && !row.you ? { ...row, notify: notify(row.signer.address) } : row,
  ),
})
