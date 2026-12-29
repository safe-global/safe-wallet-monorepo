import { render } from '@testing-library/react'
import type { SpaceAuditLogEntryDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { getAuditEventDescription, getDefaultTargetDisplay, getTargetUserId } from '../auditEventCopy'

const buildEvent = (overrides: Partial<SpaceAuditLogEntryDto>): SpaceAuditLogEntryDto => ({
  id: '1',
  eventType: 'SPACE_CREATED',
  actorUserId: 1,
  actor: '0x1234567890abcdef1234567890abcdef12345678',
  targetUser: null,
  payload: {},
  createdAt: '2026-06-11T10:00:00Z',
  ...overrides,
})

/** Renders the (possibly JSX) description and returns its text content. */
const describeEvent = (overrides: Partial<SpaceAuditLogEntryDto>): string => {
  const { container } = render(<div>{getAuditEventDescription(buildEvent(overrides))}</div>)
  return container.textContent ?? ''
}

describe('getAuditEventDescription', () => {
  it.each([
    [
      'SPACE_CREATED',
      { eventType: 'SPACE_CREATED' as const, payload: { name: 'Treasury' } },
      'created the Workspace Treasury',
    ],
    [
      'SPACE_UPDATED (rename)',
      { eventType: 'SPACE_UPDATED' as const, payload: { old: { name: 'A' }, new: { name: 'B' } } },
      'renamed the Workspace from A to B',
    ],
    [
      'SPACE_UPDATED (currency change)',
      { eventType: 'SPACE_UPDATED' as const, payload: { old: { currency: 'USD' }, new: { currency: 'EUR' } } },
      'changed the currency from USD to EUR',
    ],
    [
      'SPACE_UPDATED (name and currency change)',
      {
        eventType: 'SPACE_UPDATED' as const,
        payload: { old: { name: 'A', currency: 'USD' }, new: { name: 'B', currency: 'EUR' } },
      },
      'renamed the Workspace from A to B and changed the currency from USD to EUR',
    ],
    [
      'SPACE_UPDATED (currency missing on one side)',
      { eventType: 'SPACE_UPDATED' as const, payload: { old: {}, new: { currency: 'EUR' } } },
      'updated the Workspace',
    ],
    [
      'SPACE_UPDATED (no name change)',
      { eventType: 'SPACE_UPDATED' as const, payload: { old: {}, new: {} } },
      'updated the Workspace',
    ],
    [
      'SPACE_DELETED',
      { eventType: 'SPACE_DELETED' as const, payload: { name: 'Treasury' } },
      'deleted the Workspace Treasury',
    ],
    [
      'MEMBER_INVITED',
      {
        eventType: 'MEMBER_INVITED' as const,
        targetUser: 'alice.eth',
        payload: { targetUserId: 2, role: 'MEMBER' },
      },
      'invited alice.eth as member',
    ],
    [
      'MEMBER_INVITED (reinvite)',
      {
        eventType: 'MEMBER_INVITED' as const,
        targetUser: 'alice.eth',
        payload: { targetUserId: 2, role: 'ADMIN', reinvite: true },
      },
      're-invited alice.eth as admin',
    ],
    ['MEMBER_INVITE_ACCEPTED', { eventType: 'MEMBER_INVITE_ACCEPTED' as const }, 'accepted their invitation'],
    ['MEMBER_INVITE_DECLINED', { eventType: 'MEMBER_INVITE_DECLINED' as const }, 'declined their invitation'],
    [
      'MEMBER_INVITE_RENEWED',
      { eventType: 'MEMBER_INVITE_RENEWED' as const, targetUser: 'bob' },
      'renewed the invitation for bob',
    ],
    [
      'MEMBER_ROLE_UPDATED',
      {
        eventType: 'MEMBER_ROLE_UPDATED' as const,
        targetUser: 'bob',
        payload: { targetUserId: 2, oldRole: 'MEMBER', newRole: 'ADMIN' },
      },
      'changed the role of bob from member to admin',
    ],
    ['MEMBER_ALIAS_UPDATED', { eventType: 'MEMBER_ALIAS_UPDATED' as const }, 'updated their alias'],
    ['MEMBER_REMOVED', { eventType: 'MEMBER_REMOVED' as const, targetUser: 'bob' }, 'removed bob from the Workspace'],
    ['MEMBER_LEFT', { eventType: 'MEMBER_LEFT' as const }, 'left the Workspace'],
    [
      'MEMBER_LEFT (account deleted)',
      { eventType: 'MEMBER_LEFT' as const, payload: { targetUserId: 2, accountDeleted: true } },
      'left the Workspace (account deleted)',
    ],
    ['SAFE_ADDED', { eventType: 'SAFE_ADDED' as const, payload: { safes: [{}, {}] } }, 'added 2 Safe accounts'],
    ['SAFE_ADDED (missing safes)', { eventType: 'SAFE_ADDED' as const, payload: {} }, 'added Safe accounts'],
    ['SAFE_REMOVED', { eventType: 'SAFE_REMOVED' as const, payload: { safes: [{}] } }, 'removed 1 Safe account'],
    [
      'ADDRESS_BOOK_UPSERTED (created only)',
      { eventType: 'ADDRESS_BOOK_UPSERTED' as const, payload: { created: [{}], updated: [] } },
      'added 1 contact',
    ],
    [
      'ADDRESS_BOOK_UPSERTED (created + updated)',
      { eventType: 'ADDRESS_BOOK_UPSERTED' as const, payload: { created: [{}, {}], updated: [{}] } },
      'added 2 contacts and updated 1 contact',
    ],
    [
      'ADDRESS_BOOK_UPSERTED (on behalf of)',
      {
        eventType: 'ADDRESS_BOOK_UPSERTED' as const,
        payload: { created: [{}], updated: [], onBehalfOfUserId: 7 },
      },
      'added 1 contact (approved request)',
    ],
    [
      'ADDRESS_BOOK_UPSERTED (single created with details)',
      {
        eventType: 'ADDRESS_BOOK_UPSERTED' as const,
        payload: {
          created: [{ name: 'Vendor', address: '0x1111111111111111111111111111111111111111' }],
          updated: [],
        },
      },
      'added the contact Vendor (0x1111111111111111111111111111111111111111)',
    ],
    [
      'ADDRESS_BOOK_UPSERTED (single updated with details)',
      {
        eventType: 'ADDRESS_BOOK_UPSERTED' as const,
        payload: {
          created: [],
          updated: [{ name: 'Vendor', address: '0x1111111111111111111111111111111111111111' }],
        },
      },
      'updated the contact Vendor (0x1111111111111111111111111111111111111111)',
    ],
    [
      'ADDRESS_BOOK_TAGS_UPDATED',
      {
        eventType: 'ADDRESS_BOOK_TAGS_UPDATED' as const,
        payload: {
          changes: [
            { address: '0x1111111111111111111111111111111111111111', oldTags: ['Vendor'], newTags: ['Vendor', 'EU'] },
          ],
        },
      },
      'changed the tags of 0x1111111111111111111111111111111111111111 from Vendor to Vendor, EU',
    ],
    [
      'ADDRESS_BOOK_TAGS_UPDATED (first tags)',
      {
        eventType: 'ADDRESS_BOOK_TAGS_UPDATED' as const,
        payload: {
          changes: [{ address: '0x1111111111111111111111111111111111111111', oldTags: [], newTags: ['Vendor'] }],
        },
      },
      'changed the tags of 0x1111111111111111111111111111111111111111 from no tags to Vendor',
    ],
    [
      'ADDRESS_BOOK_TAGS_UPDATED (several contacts)',
      {
        eventType: 'ADDRESS_BOOK_TAGS_UPDATED' as const,
        payload: {
          changes: [
            { address: '0x1111111111111111111111111111111111111111', oldTags: [], newTags: ['Vendor'] },
            { address: '0x2222222222222222222222222222222222222222', oldTags: ['EU'], newTags: [] },
          ],
        },
      },
      'changed the tags of 2 contacts',
    ],
    [
      'ADDRESS_BOOK_TAGS_UPDATED (missing changes)',
      { eventType: 'ADDRESS_BOOK_TAGS_UPDATED' as const },
      'changed the tags of contacts',
    ],
    [
      'ADDRESS_BOOK_TAGS_UPDATED (missing address)',
      {
        eventType: 'ADDRESS_BOOK_TAGS_UPDATED' as const,
        payload: { changes: [{ oldTags: [], newTags: ['Vendor'] }] },
      },
      'changed the tags of a contact from no tags to Vendor',
    ],
    [
      'ADDRESS_BOOK_TAG_CREATED',
      { eventType: 'ADDRESS_BOOK_TAG_CREATED' as const, payload: { name: 'Vendor', color: 'cobalt' } },
      'created the tag Vendor',
    ],
    ['ADDRESS_BOOK_TAG_CREATED (missing name)', { eventType: 'ADDRESS_BOOK_TAG_CREATED' as const }, 'created a tag'],
    [
      'ADDRESS_BOOK_TAG_RENAMED',
      {
        eventType: 'ADDRESS_BOOK_TAG_RENAMED' as const,
        payload: { oldName: 'Vendor', newName: 'Supplier', merged: false },
      },
      'renamed the tag Vendor to Supplier',
    ],
    [
      'ADDRESS_BOOK_TAG_RENAMED (merged)',
      {
        eventType: 'ADDRESS_BOOK_TAG_RENAMED' as const,
        payload: { oldName: 'Vendors', newName: 'Vendor', merged: true },
      },
      'renamed the tag Vendors to Vendor, merging it into the existing tag',
    ],
    ['ADDRESS_BOOK_TAG_RENAMED (missing names)', { eventType: 'ADDRESS_BOOK_TAG_RENAMED' as const }, 'renamed a tag'],
    [
      'ADDRESS_BOOK_TAG_DELETED',
      { eventType: 'ADDRESS_BOOK_TAG_DELETED' as const, payload: { name: 'Vendor', contactCount: 4 } },
      'deleted the tag Vendor from 4 contacts',
    ],
    [
      'ADDRESS_BOOK_TAG_DELETED (unused)',
      { eventType: 'ADDRESS_BOOK_TAG_DELETED' as const, payload: { name: 'Vendor', contactCount: 0 } },
      'deleted the tag Vendor',
    ],
    ['ADDRESS_BOOK_TAG_DELETED (missing name)', { eventType: 'ADDRESS_BOOK_TAG_DELETED' as const }, 'deleted a tag'],
    [
      'ADDRESS_BOOK_DELETED (with address)',
      {
        eventType: 'ADDRESS_BOOK_DELETED' as const,
        payload: { address: '0x2222222222222222222222222222222222222222', name: 'Carol' },
      },
      'removed the contact Carol (0x2222222222222222222222222222222222222222)',
    ],
    [
      'ADDRESS_BOOK_DELETED',
      { eventType: 'ADDRESS_BOOK_DELETED' as const, payload: { address: '0xabc', name: 'Carol' } },
      'removed the contact Carol (0xabc)',
    ],
    [
      'ADDRESS_BOOK_REQUEST_CREATED',
      {
        eventType: 'ADDRESS_BOOK_REQUEST_CREATED' as const,
        payload: { address: '0x3333333333333333333333333333333333333333', name: 'Dave' },
      },
      'requested to add the contact Dave (0x3333333333333333333333333333333333333333) to Workspace',
    ],
    [
      'ADDRESS_BOOK_REQUEST_CREATED (no contact details)',
      { eventType: 'ADDRESS_BOOK_REQUEST_CREATED' as const, payload: {} },
      'requested to add a contact to Workspace',
    ],
    [
      'ADDRESS_BOOK_REQUEST_REJECTED',
      {
        eventType: 'ADDRESS_BOOK_REQUEST_REJECTED' as const,
        payload: { address: '0x4444444444444444444444444444444444444444', name: 'Erin' },
      },
      'rejected the request to add the contact Erin (0x4444444444444444444444444444444444444444) to Workspace',
    ],
    [
      'ADDRESS_BOOK_REQUEST_REJECTED (no contact details)',
      { eventType: 'ADDRESS_BOOK_REQUEST_REJECTED' as const, payload: {} },
      'rejected the request to add a contact to Workspace',
    ],
  ])('describes %s', (_label, overrides, expected) => {
    expect(describeEvent(overrides)).toBe(expected)
  })

  it('falls back to a generic description for unknown event types', () => {
    expect(describeEvent({ eventType: 'SOMETHING_NEW' as SpaceAuditLogEntryDto['eventType'] })).toBe('made a change')
  })

  it('tolerates missing payload fields on every known event type', () => {
    const eventTypes: SpaceAuditLogEntryDto['eventType'][] = [
      'SPACE_CREATED',
      'SPACE_UPDATED',
      'SPACE_DELETED',
      'MEMBER_INVITED',
      'MEMBER_INVITE_ACCEPTED',
      'MEMBER_INVITE_DECLINED',
      'MEMBER_INVITE_RENEWED',
      'MEMBER_ROLE_UPDATED',
      'MEMBER_ALIAS_UPDATED',
      'MEMBER_REMOVED',
      'MEMBER_LEFT',
      'SAFE_ADDED',
      'SAFE_REMOVED',
      'ADDRESS_BOOK_UPSERTED',
      'ADDRESS_BOOK_DELETED',
      'ADDRESS_BOOK_REQUEST_CREATED',
      'ADDRESS_BOOK_REQUEST_REJECTED',
    ]
    for (const eventType of eventTypes) {
      expect(describeEvent({ eventType, targetUser: null, payload: {} })).not.toBe('')
    }
  })

  it('falls back to "a former member" when the event has no resolved target', () => {
    expect(
      describeEvent({
        eventType: 'MEMBER_REMOVED',
        targetUser: null,
        payload: { targetUserId: 2 },
      }),
    ).toBe('removed a former member from the Workspace')
  })

  it('prefers an explicitly passed target display (member name) over the server string', () => {
    const event = buildEvent({
      eventType: 'MEMBER_REMOVED',
      targetUser: '0x9876543210fedCba9876543210FEdcBA98765432',
      payload: { targetUserId: 2 },
    })
    const { container } = render(<div>{getAuditEventDescription(event, 'Alice Member')}</div>)
    expect(container.textContent).toBe('removed Alice Member from the Workspace')
  })

  it('returns the server-resolved target verbatim (full address) in the default target display', () => {
    const event = buildEvent({
      eventType: 'MEMBER_REMOVED',
      targetUser: '0x9876543210fedCba9876543210FEdcBA98765432',
      payload: { targetUserId: 2 },
    })
    expect(getDefaultTargetDisplay(event)).toBe('0x9876543210fedCba9876543210FEdcBA98765432')
  })

  it('extracts targetUserId from payloads tolerantly', () => {
    expect(getTargetUserId({ targetUserId: 7 })).toBe(7)
    expect(getTargetUserId({ targetUserId: 'x' })).toBeUndefined()
    expect(getTargetUserId({})).toBeUndefined()
  })

  it('uses the server-resolved target display string verbatim', () => {
    expect(
      describeEvent({
        eventType: 'MEMBER_REMOVED',
        targetUser: 'Former member',
        payload: { targetUserId: 2 },
      }),
    ).toBe('removed Former member from the Workspace')
  })
})
