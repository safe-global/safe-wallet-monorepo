import type { MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { QueueTxSignatures } from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import { getNotifyHref, withNotify } from './notify'
import { randomAddress } from './test-helpers'

const member = (address: string | null, email: string | null, name = 'Max'): MemberDto => ({
  id: 1,
  role: 'MEMBER',
  status: 'ACTIVE',
  name,
  invitedBy: null,
  createdAt: '',
  updatedAt: '',
  user: { id: 1, status: 'ACTIVE', email, address },
})

describe('getNotifyHref', () => {
  const address = randomAddress()
  const link = 'https://app.safe.global/spaces/transactions?spaceId=1&tx=tx1'

  it('emails the member whose wallet signs, with the transaction and its link', () => {
    const href = getNotifyHref({
      address: address.toLowerCase(),
      members: [member(address, 'max@example.com')],
      title: 'Send 1 ETH',
      link,
    })

    const url = new URL(href ?? '')
    expect(url.protocol).toBe('mailto:')
    expect(decodeURIComponent(url.pathname)).toBe('max@example.com')
    expect(url.searchParams.get('subject')).toBe('Your signature is needed: Send 1 ETH')
    expect(url.searchParams.get('body')).toContain(link)
    expect(url.searchParams.get('body')).toContain('Hi Max')
  })

  it('has no link for a signer who is not a member, or a member without an email', () => {
    expect(getNotifyHref({ address, members: [member(randomAddress(), 'a@example.com')], title: '', link })).toBe(
      undefined,
    )
    expect(getNotifyHref({ address, members: [member(address, null)], title: '', link })).toBe(undefined)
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
    const rows = withNotify(signatures, () => 'mailto:x').rows

    expect(rows.map((row) => ('notifyHref' in row ? row.notifyHref : undefined))).toEqual([
      undefined,
      undefined,
      undefined,
      'mailto:x',
      undefined,
    ])
  })
})
