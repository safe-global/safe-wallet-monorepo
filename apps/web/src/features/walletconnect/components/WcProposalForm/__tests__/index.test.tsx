import { fireEvent, render, screen } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { sessionProposalBuilder } from '@/tests/builders/walletConnect'
import WcProposalForm from '../index'

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [chainBuilder().with({ chainId: '1' }).build()] }),
  useCurrentChain: () => undefined,
}))

jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({ safe: { chainId: '1' }, safeLoaded: true }),
}))

jest.mock('@/hooks/useSanctionedAddress', () => ({
  useSanctionedAddress: () => null,
}))

const renderForm = (proposal = sessionProposalBuilder()) =>
  render(<WcProposalForm proposal={proposal} onApprove={jest.fn()} onReject={jest.fn()} />)

describe('WcProposalForm', () => {
  it('allows approving a verified dApp', () => {
    renderForm()

    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
  })

  it('blocks approving a scam', () => {
    renderForm(sessionProposalBuilder({ isScam: true }))

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
  })

  it('requires a risk acknowledgement for a warned bridge', () => {
    renderForm(sessionProposalBuilder({ origin: 'https://bridge.arbitrum.io' }))

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
  })

  it('warns that the domain of an unverified dApp could not be verified', () => {
    renderForm(sessionProposalBuilder({ name: 'Example dApp', validation: 'UNKNOWN' }))

    expect(
      screen.getByText('We could not verify the domain of Example dApp. Only connect if you trust it.'),
    ).toBeInTheDocument()
  })

  it('allows approving an unverified dApp without a risk acknowledgement', () => {
    renderForm(sessionProposalBuilder({ validation: 'UNKNOWN' }))

    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
  })

  it('shows no verification notice for a verified dApp', () => {
    renderForm(sessionProposalBuilder({ name: 'Example dApp' }))

    expect(screen.queryByText(/could not verify|does not match|known scam/)).not.toBeInTheDocument()
  })

  it('requires a risk acknowledgement for a domain that does not match the dApp', () => {
    renderForm(sessionProposalBuilder({ validation: 'INVALID' }))

    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
  })

  it('explains why a scam with a verified domain is blocked', () => {
    renderForm(sessionProposalBuilder({ name: 'Example dApp', isScam: true }))

    expect(screen.getByText('We prevent connecting to Example dApp as they are a known scam.')).toBeInTheDocument()
  })

  it('offers only closing on a chain the dApp does not support', () => {
    renderForm(sessionProposalBuilder({ chains: ['eip155:137'] }))

    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })
})
