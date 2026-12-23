import { chainBuilder } from '@/tests/builders/chains'
import { sessionProposalBuilder } from '@/tests/builders/walletConnect'
import { getAutoApproveOrigin, getProposalRisk, needsConnectionForm, type ProposalRisk } from '../proposalRisk'

const configs = [chainBuilder().with({ chainId: '1' }).build(), chainBuilder().with({ chainId: '137' }).build()]

describe('getProposalRisk', () => {
  it('reports no risk for a verified dApp on a supported chain', () => {
    const risk = getProposalRisk(sessionProposalBuilder(), configs, '1')

    expect(risk).toEqual({
      chainIds: ['1'],
      isUnsupportedChain: false,
      isBlocked: false,
      isHighRisk: false,
      isVerified: true,
      isSafePass: false,
    })
  })

  it.each([
    ['a scam', { isScam: true }, { isBlocked: true }],
    ['a blocked bridge', { origin: 'https://cbridge.celer.network' }, { isBlocked: true }],
    ['a warned bridge by origin', { origin: 'https://bridge.arbitrum.io' }, { isHighRisk: true }],
    ['a warned bridge by name', { name: 'Hop' }, { isHighRisk: true }],
    ['a spoofed domain', { validation: 'INVALID' as const }, { isHighRisk: true, isVerified: false }],
    ['an unverified domain', { validation: 'UNKNOWN' as const }, { isVerified: false }],
    ['Safe{Pass}', { origin: 'https://community.safe.global' }, { isSafePass: true }],
  ])('flags %s', (_, overrides, expected) => {
    const risk = getProposalRisk(sessionProposalBuilder(overrides), configs, '1')

    expect(risk).toMatchObject(expected)
  })

  it('flags a chain the dApp does not support', () => {
    const risk = getProposalRisk(sessionProposalBuilder({ chains: ['eip155:137'] }), configs, '1')

    expect(risk).toMatchObject({ chainIds: ['137'], isUnsupportedChain: true })
  })

  it('ignores dApp chains that the Safe does not know', () => {
    const risk = getProposalRisk(sessionProposalBuilder({ chains: ['eip155:1', 'eip155:999'] }), configs, '1')

    expect(risk.chainIds).toEqual(['1'])
  })
})

describe('needsConnectionForm', () => {
  const noRisk: ProposalRisk = {
    chainIds: ['1'],
    isUnsupportedChain: false,
    isBlocked: false,
    isHighRisk: false,
    isVerified: true,
    isSafePass: false,
  }

  it('lets a verified dApp without warnings skip the form', () => {
    expect(needsConnectionForm(noRisk, undefined)).toBe(false)
  })

  it.each([
    ['an unverified domain', { isVerified: false }],
    ['a blocked dApp', { isBlocked: true }],
    ['a high-risk dApp', { isHighRisk: true }],
    ['an unsupported chain', { isUnsupportedChain: true }],
  ])('requires the form for %s', (_, override) => {
    expect(needsConnectionForm({ ...noRisk, ...override }, undefined)).toBe(true)
  })

  it('requires the form for a sanctioned address on Safe{Pass} only', () => {
    expect(needsConnectionForm({ ...noRisk, isSafePass: true }, '0x1234')).toBe(true)
    expect(needsConnectionForm(noRisk, '0x1234')).toBe(false)
  })

  it('requires the form for a warned bridge even when its domain is verified', () => {
    const risk = getProposalRisk(sessionProposalBuilder({ origin: 'https://bridge.arbitrum.io' }), configs, '1')

    expect(risk.isVerified).toBe(true)
    expect(needsConnectionForm(risk, undefined)).toBe(true)
  })
})

describe('getAutoApproveOrigin', () => {
  const origin = 'https://app.example.org'

  it('returns the origin of a verified dApp', () => {
    expect(getAutoApproveOrigin(sessionProposalBuilder({ origin }))).toBe(origin)
  })

  it.each([
    ['an unverified domain', { validation: 'UNKNOWN' as const }],
    ['a domain that does not match the dApp', { validation: 'INVALID' as const }],
    ['a verified scam', { isScam: true }],
  ])('returns nothing for %s', (_, overrides) => {
    expect(getAutoApproveOrigin(sessionProposalBuilder({ origin, ...overrides }))).toBeUndefined()
  })
})
