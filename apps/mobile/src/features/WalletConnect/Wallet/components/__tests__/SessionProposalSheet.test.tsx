import React from 'react'
import { fireEvent } from '@testing-library/react-native'
import type { WalletKitTypes } from '@reown/walletkit'
import { renderWithStore, createTestStore } from '@/src/tests/test-utils'
import { SessionProposalSheet } from '../SessionProposalSheet'

type Verified = { validation: 'VALID' | 'UNKNOWN' | 'INVALID'; origin?: string; isScam?: boolean }

const makePending = (
  verified: Verified = { validation: 'VALID', origin: 'https://uniswap.org' },
  metadata: { url?: string } = { url: 'https://uniswap.org/' },
): { id: number; proposal: WalletKitTypes.SessionProposal } => ({
  id: 123,
  proposal: {
    id: 123,
    params: {
      proposer: { metadata: { name: 'Uniswap', icons: ['https://x/icon.png'], ...metadata } },
      requiredNamespaces: { eip155: { chains: ['eip155:1'], methods: [], events: [] } },
      optionalNamespaces: {},
    },
    verifyContext: { verified },
  } as unknown as WalletKitTypes.SessionProposal,
})

const renderSheet = (
  pending: ReturnType<typeof makePending>,
  props: Partial<React.ComponentProps<typeof SessionProposalSheet>> = {},
) =>
  renderWithStore(
    <SessionProposalSheet pending={pending} riskAcknowledged={false} onRiskAcknowledgedChange={jest.fn()} {...props} />,
    createTestStore(),
  )

// Presentation only: the Connect CTA lives in RequestSheetHost's footer (tested there).
describe('SessionProposalSheet', () => {
  it('renders dApp name and domain', () => {
    const { getByText } = renderSheet(makePending())
    expect(getByText('Uniswap')).toBeTruthy()
    expect(getByText('uniswap.org')).toBeTruthy()
  })

  it('asks the host to open the permissions panel when the domain pill is pressed', () => {
    const onOpenPermissions = jest.fn()
    const { getByTestId } = renderSheet(makePending(), { onOpenPermissions })
    fireEvent.press(getByTestId('wc-proposal-domain'))
    expect(onOpenPermissions).toHaveBeenCalledTimes(1)
  })

  it('hides the domain pill when neither the request origin nor the dApp URL is known', () => {
    const { getByText, queryByTestId } = renderSheet(makePending({ validation: 'VALID' }, {}))
    expect(getByText('Uniswap')).toBeTruthy()
    expect(queryByTestId('wc-proposal-domain')).toBeNull()
  })

  it('shows the verified origin as the domain instead of the URL the dApp declares', () => {
    const pending = makePending(
      { validation: 'INVALID', origin: 'https://evil.example' },
      { url: 'https://uniswap.org/' },
    )

    const { getByTestId } = renderSheet(pending)

    expect(getByTestId('wc-proposal-domain')).toHaveTextContent(/evil\.example/)
  })

  it('flags the declared URL when its domain differs from the verified origin', () => {
    const pending = makePending(
      { validation: 'INVALID', origin: 'https://evil.example' },
      { url: 'https://uniswap.org/' },
    )

    const { getByTestId } = renderSheet(pending)

    expect(getByTestId('wc-declared-domain-text')).toHaveTextContent(/The app claims to be uniswap\.org/)
  })

  it('does not flag the declared URL when it matches the verified origin', () => {
    const { queryByTestId } = renderSheet(makePending())

    expect(queryByTestId('wc-declared-domain-text')).toBeNull()
  })

  it('shows the declared URL without a mismatch line when the domain could not be verified', () => {
    const { getByTestId, queryByTestId } = renderSheet(
      makePending({ validation: 'UNKNOWN', origin: 'https://uniswap.org/' }, { url: 'https://uniswap.org/' }),
    )

    expect(getByTestId('wc-proposal-domain')).toHaveTextContent(/uniswap\.org/)
    expect(queryByTestId('wc-declared-domain-text')).toBeNull()
  })

  it('shows the verification notice in the sheet itself', () => {
    const { getByTestId } = renderSheet(
      makePending({ validation: 'VALID', origin: 'https://uniswap.org', isScam: true }),
    )

    expect(getByTestId('wc-verify-notice-malicious-alert')).toBeTruthy()
  })

  it('asks for a risk acknowledgement when the domain does not match the dApp', () => {
    const { getByTestId } = renderSheet(makePending({ validation: 'INVALID', origin: 'https://evil.example' }))

    expect(getByTestId('wc-proposal-risk-checkbox')).toBeTruthy()
  })

  it('does not ask for a risk acknowledgement when the domain could not be verified', () => {
    const { queryByTestId } = renderSheet(makePending({ validation: 'UNKNOWN', origin: 'https://uniswap.org' }))

    expect(queryByTestId('wc-proposal-risk-checkbox')).toBeNull()
  })

  it('reports the risk acknowledgement when the checkbox is ticked', () => {
    const onRiskAcknowledgedChange = jest.fn()
    const { getByTestId } = renderSheet(makePending({ validation: 'INVALID', origin: 'https://evil.example' }), {
      onRiskAcknowledgedChange,
    })

    fireEvent.press(getByTestId('wc-proposal-risk-checkbox'))

    expect(onRiskAcknowledgedChange).toHaveBeenCalledWith(true)
  })
})
