import type { ReactNode } from 'react'
import type { SpaceAuditLogEntryDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

// Payload shapes mirror the CGW audit event taxonomy. Payloads arrive
// untyped, so every field is treated as optional and unknown event types
// fall back to a generic description.

const FALLBACK_TARGET = 'a former member'

type Payload = Record<string, unknown>

const asPayload = (payload: object | undefined): Payload =>
  payload && typeof payload === 'object' ? (payload as Payload) : {}

const asString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

const asCount = (value: unknown): number => (Array.isArray(value) ? value.length : 0)

const formatRole = (value: unknown): string | undefined => asString(value)?.toLowerCase()

const pluralize = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`

const Em = ({ children }: { children: ReactNode }) => <span className="font-bold">{children}</span>

type Contact = { name?: string; address?: string }

const asContact = (value: unknown): Contact => {
  const item = asPayload(value as object)
  return { name: asString(item.name), address: asString(item.address) }
}

const asContacts = (value: unknown): Contact[] => (Array.isArray(value) ? value.map(asContact) : [])

const hasContactDetail = (contact: Contact): boolean => Boolean(contact.name || contact.address)

const ContactRef = ({ contact }: { contact: Contact }) => (
  <>
    {contact.name ? <Em>{contact.name}</Em> : 'a contact'}
    {contact.address ? <span className="break-all"> ({contact.address})</span> : null}
  </>
)

const TagList = ({ tags }: { tags: unknown }) => {
  const names = Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string') : []
  return names.length > 0 ? <Em>{names.join(', ')}</Em> : <>no tags</>
}

/** The old and new value of a Workspace field, when the update carries both. */
const changeOf = (payload: Payload, field: string): { from: string; to: string } | undefined => {
  const from = asString(asPayload(payload.old as object)[field])
  const to = asString(asPayload(payload.new as object)[field])
  return from && to ? { from, to } : undefined
}

const describeSpaceUpdate = (payload: Payload): ReactNode => {
  const name = changeOf(payload, 'name')
  const currency = changeOf(payload, 'currency')
  const rename = name && (
    <>
      renamed the Workspace from <Em>{name.from}</Em> to <Em>{name.to}</Em>
    </>
  )
  const currencyChange = currency && (
    <>
      changed the currency from <Em>{currency.from}</Em> to <Em>{currency.to}</Em>
    </>
  )
  if (rename && currencyChange) {
    return (
      <>
        {rename} and {currencyChange}
      </>
    )
  }
  return rename || currencyChange || 'updated the Workspace'
}

export function getTargetUserId(payload: SpaceAuditLogEntryDto['payload']): number | undefined {
  const targetUserId = asPayload(payload).targetUserId
  return typeof targetUserId === 'number' ? targetUserId : undefined
}

export function getDefaultTargetDisplay(event: SpaceAuditLogEntryDto): string {
  return event.targetUser || FALLBACK_TARGET
}

export function getAuditEventDescription(
  event: SpaceAuditLogEntryDto,
  targetDisplay: string = getDefaultTargetDisplay(event),
): ReactNode {
  const payload = asPayload(event.payload)
  const target = targetDisplay

  switch (event.eventType) {
    case 'SPACE_CREATED': {
      const name = asString(payload.name)
      return name ? (
        <>
          created the Workspace <Em>{name}</Em>
        </>
      ) : (
        'created the Workspace'
      )
    }
    case 'SPACE_UPDATED':
      return describeSpaceUpdate(payload)
    case 'SPACE_DELETED': {
      const name = asString(payload.name)
      return name ? (
        <>
          deleted the Workspace <Em>{name}</Em>
        </>
      ) : (
        'deleted the Workspace'
      )
    }
    case 'MEMBER_INVITED': {
      const role = formatRole(payload.role)
      return (
        <>
          {payload.reinvite === true ? 're-invited' : 'invited'} <Em>{target}</Em>
          {role ? ` as ${role}` : ''}
        </>
      )
    }
    case 'MEMBER_INVITE_ACCEPTED':
      return 'accepted their invitation'
    case 'MEMBER_INVITE_DECLINED':
      return 'declined their invitation'
    case 'MEMBER_INVITE_RENEWED':
      return (
        <>
          renewed the invitation for <Em>{target}</Em>
        </>
      )
    case 'MEMBER_ROLE_UPDATED': {
      const oldRole = formatRole(payload.oldRole)
      const newRole = formatRole(payload.newRole)
      if (oldRole && newRole) {
        return (
          <>
            changed the role of <Em>{target}</Em> from {oldRole} to {newRole}
          </>
        )
      }
      return (
        <>
          changed the role of <Em>{target}</Em>
        </>
      )
    }
    case 'MEMBER_ALIAS_UPDATED':
      return 'updated their alias'
    case 'MEMBER_REMOVED':
      return (
        <>
          removed <Em>{target}</Em> from the Workspace
        </>
      )
    case 'MEMBER_LEFT':
      return payload.accountDeleted === true ? 'left the Workspace (account deleted)' : 'left the Workspace'
    case 'SAFE_ADDED': {
      const count = asCount(payload.safes)
      return count > 0 ? `added ${pluralize(count, 'Safe account')}` : 'added Safe accounts'
    }
    case 'SAFE_REMOVED': {
      const count = asCount(payload.safes)
      return count > 0 ? `removed ${pluralize(count, 'Safe account')}` : 'removed Safe accounts'
    }
    case 'ADDRESS_BOOK_UPSERTED': {
      const created = asContacts(payload.created)
      const updated = asContacts(payload.updated)
      const approvedSuffix = typeof payload.onBehalfOfUserId === 'number' ? ' (approved request)' : ''

      if (created.length === 1 && updated.length === 0 && hasContactDetail(created[0])) {
        return (
          <>
            added the contact <ContactRef contact={created[0]} />
            {approvedSuffix}
          </>
        )
      }
      if (updated.length === 1 && created.length === 0 && hasContactDetail(updated[0])) {
        return (
          <>
            updated the contact <ContactRef contact={updated[0]} />
            {approvedSuffix}
          </>
        )
      }

      const parts: string[] = []
      if (created.length > 0) {
        parts.push(`added ${pluralize(created.length, 'contact')}`)
      }
      if (updated.length > 0) {
        parts.push(`updated ${pluralize(updated.length, 'contact')}`)
      }
      const summary = parts.length > 0 ? parts.join(' and ') : 'updated the address book'
      return `${summary}${approvedSuffix}`
    }
    case 'ADDRESS_BOOK_DELETED': {
      const contact = asContact(payload)
      return hasContactDetail(contact) ? (
        <>
          removed the contact <ContactRef contact={contact} />
        </>
      ) : (
        'removed a contact'
      )
    }
    case 'ADDRESS_BOOK_REQUEST_CREATED': {
      const contact = asContact(payload)
      return hasContactDetail(contact) ? (
        <>
          requested to add the contact <ContactRef contact={contact} /> to Workspace
        </>
      ) : (
        'requested to add a contact to Workspace'
      )
    }
    case 'ADDRESS_BOOK_REQUEST_REJECTED': {
      const contact = asContact(payload)
      return hasContactDetail(contact) ? (
        <>
          rejected the request to add the contact <ContactRef contact={contact} /> to Workspace
        </>
      ) : (
        'rejected the request to add a contact to Workspace'
      )
    }
    case 'ADDRESS_BOOK_TAGS_UPDATED': {
      const changes = Array.isArray(payload.changes) ? payload.changes.map((change) => asPayload(change)) : []
      if (changes.length === 0) {
        return 'changed the tags of contacts'
      }
      if (changes.length !== 1) {
        return `changed the tags of ${pluralize(changes.length, 'contact')}`
      }
      const [change] = changes
      const address = asString(change.address)
      return (
        <>
          changed the tags of {address ? <span className="break-all">{address}</span> : 'a contact'} from{' '}
          <TagList tags={change.oldTags} /> to <TagList tags={change.newTags} />
        </>
      )
    }
    case 'ADDRESS_BOOK_TAG_CREATED': {
      const name = asString(payload.name)
      return name ? (
        <>
          created the tag <Em>{name}</Em>
        </>
      ) : (
        'created a tag'
      )
    }
    case 'ADDRESS_BOOK_TAG_RENAMED': {
      const oldName = asString(payload.oldName)
      const newName = asString(payload.newName)
      if (!oldName || !newName) {
        return 'renamed a tag'
      }
      return (
        <>
          renamed the tag <Em>{oldName}</Em> to <Em>{newName}</Em>
          {payload.merged === true ? ', merging it into the existing tag' : ''}
        </>
      )
    }
    case 'ADDRESS_BOOK_TAG_DELETED': {
      const name = asString(payload.name)
      const contactCount = typeof payload.contactCount === 'number' ? payload.contactCount : 0
      if (!name) {
        return 'deleted a tag'
      }
      return (
        <>
          deleted the tag <Em>{name}</Em>
          {contactCount > 0 ? ` from ${pluralize(contactCount, 'contact')}` : ''}
        </>
      )
    }
    default:
      return 'made a change'
  }
}
