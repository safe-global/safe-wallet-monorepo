import { fireEvent, render, screen } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { sessionProposalBuilder } from '@/tests/builders/walletConnect'
import WcProposalForm from '../index'

vi.mock('@/hooks/useChains', () => ({
  default: () => ({ configs: [chainBuilder().with({ chainId: '1' }).build()] }),
  useCurrentChain: () => undefined,
}))

vi.mock('@/hooks/useSafeInfo', () => ({
  default: () => ({ safe: { chainId: '1' }, safeLoaded: true }),
}))

vi.mock('@/hooks/useSanctionedAddress', () => ({
  useSanctionedAddress: () => null,
}))

const renderForm = (proposal = sessionProposalBuilder()) =>
  render(<WcProposalForm proposal={proposal} onApprove={vi.fn()} onReject={vi.fn()} />)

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

  it('offers only closing on a chain the dApp does not support', () => {
    renderForm(sessionProposalBuilder({ chains: ['eip155:137'] }))

    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })
})
