import type { MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { QueueTxSignatures } from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { getMemberDisplayName } from '../../../../public/hooks/useSpaceMembers'

/** A prefilled email asking a Workspace member to sign. Undefined for a signer who isn't one or has no email. */
export const getNotifyHref = (args: {
  address: string
  members: MemberDto[]
  title: string
  link: string
}): string | undefined => {
  const member = args.members.find(({ user }) => !!user.address && sameAddress(user.address, args.address))
  if (!member?.user.email) return undefined
  const subject = `Your signature is needed: ${args.title}`
  const body = `Hi ${getMemberDisplayName(member)},\n\nThis transaction needs your signature:\n${args.link}`
  return `mailto:${encodeURIComponent(member.user.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/** Adds Notify to each other signer whose signature is still needed and who can be emailed */
export const withNotify = (
  signatures: QueueTxSignatures,
  notifyHref: (address: string) => string | undefined,
): QueueTxSignatures => ({
  ...signatures,
  rows: signatures.rows.map((row) =>
    row.status === 'needed' && !row.you ? { ...row, notifyHref: notifyHref(row.signer.address) } : row,
  ),
})
