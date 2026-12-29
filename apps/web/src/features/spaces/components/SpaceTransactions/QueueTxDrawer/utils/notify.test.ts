import type { QueueTxSignatures } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import { memberBuilder, memberUserBuilder } from '@/tests/builders/member'
import { getNotify, withNotify } from './notify'
import { randomAddress } from './test-helpers'

const member = (address: string | null, email: string | null) =>
  memberBuilder()
    .with({ name: 'Max', alias: null, status: 'ACTIVE', user: memberUserBuilder().with({ address, email }).build() })
    .build()

describe('getNotify', () => {
  const address = randomAddress()
  const link = 'https://app.safe.global/spaces/transactions?spaceId=1&tx=tx1'

  it('emails the member whose wallet signs, with the transaction and its link', () => {
    const notify = getNotify({
      address: address.toLowerCase(),
      members: [member(address, 'max@example.com')],
      title: 'Send 1 ETH',
      link,
    })

    const url = new URL(notify && 'href' in notify ? notify.href : '')
    expect(url.protocol).toBe('mailto:')
    expect(decodeURIComponent(url.pathname)).toBe('max@example.com')
    expect(url.searchParams.get('subject')).toBe('Your signature is needed: Send 1 ETH')
    expect(url.searchParams.get('body')).toContain(link)
    expect(url.searchParams.get('body')).toContain('Hi Max')
  })

  it('says why it cannot notify a member without an email', () => {
    expect(getNotify({ address, members: [member(address, null)], title: '', link })).toEqual({
      reason: "Max has no email in this Workspace, so we can't notify them.",
    })
  })

  it('has nothing for a signer who is not a member', () => {
    expect(getNotify({ address, members: [member(randomAddress(), 'a@example.com')], title: '', link })).toBe(undefined)
  })
})

describe('withNotify', () => {
  const signer = { address: randomAddress() }
  const signatures: QueueTxSignatures = {
    count: 1,
    threshold: 2,
    tone: 'warning',
    loading: false,
    rows: [
      { id: 'created', status: 'created', name: 'Ana' },
      { id: 'signed', status: 'signed', signer },
      { id: 'you', status: 'needed', signer, you: true },
      { id: 'other', status: 'needed', signer },
      { id: 'spare', status: 'not-needed', signer },
    ],
  }

  it('asks only the other signers whose signature is still needed', () => {
    const notify = { href: 'mailto:x' }
    const rows = withNotify(signatures, () => notify).rows

    expect(rows.map((row) => ('notify' in row ? row.notify : undefined))).toEqual([
      undefined,
      undefined,
      undefined,
      notify,
      undefined,
    ])
  })
})
