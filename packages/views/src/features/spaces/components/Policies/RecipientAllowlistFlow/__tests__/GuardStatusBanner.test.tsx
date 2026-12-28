import { faker } from '@faker-js/faker'
import { render, renderWithUserEvent, screen } from '@/tests/test-utils'
import GuardStatusBanner, { type GuardStatus } from '../GuardStatusBanner'

const FOREIGN_GUARD = faker.finance.ethereumAddress()

const renderBanner = (guard: GuardStatus) => render(<GuardStatusBanner guard={guard} safeName="Treasury" />)

describe('GuardStatusBanner', () => {
  it('names the Safe being checked while loading', () => {
    renderBanner({ status: 'loading' })

    expect(screen.getByText('Checking guards on Treasury…')).toBeInTheDocument()
  })

  it.each<GuardStatus>([{ status: 'none' }, { status: 'known' }])('renders nothing for the $status state', (guard) => {
    const { container } = renderBanner(guard)

    expect(container).toBeEmptyDOMElement()
  })

  it('asks to remove an unknown policy and leads to the Safe settings', () => {
    render(
      <GuardStatusBanner
        guard={{ status: 'unknown', foreignGuards: [{ slot: 'module', address: FOREIGN_GUARD }] }}
        safeName="Treasury"
        settingsLink={<a href="/settings">Go to Safe settings</a>}
      />,
    )

    expect(screen.getByText('This Safe account has an unknown policy installed')).toBeInTheDocument()
    expect(
      screen.getByText('A Safe account can only have one policy of this kind, remove it to set up an allowlist.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Safe settings' })).toHaveAttribute('href', '/settings')
  })

  it('lists every installed unknown policy', () => {
    const moduleGuard = faker.finance.ethereumAddress()
    render(
      <GuardStatusBanner
        guard={{
          status: 'unknown',
          foreignGuards: [
            { slot: 'transaction', address: FOREIGN_GUARD },
            { slot: 'module', address: moduleGuard },
          ],
        }}
        safeName="Treasury"
        renderAddress={(address, name) => <span data-testid={`policy-${address}`}>{name}</span>}
      />,
    )

    const list = screen.getByTestId('installed-policies')
    expect(list).toHaveTextContent('Installed policies')
    expect(list).toHaveTextContent('Unknown policy 1')
    expect(list).toHaveTextContent('Unknown policy 2')
    expect(screen.getByTestId(`policy-${FOREIGN_GUARD}`)).toHaveTextContent('Unknown policy 1')
    expect(screen.getByTestId(`policy-${moduleGuard}`)).toHaveTextContent('Unknown policy 2')
  })

  it('shows the short address of an unknown policy without an app renderer', () => {
    renderBanner({ status: 'unknown', foreignGuards: [{ slot: 'transaction', address: FOREIGN_GUARD }] })

    const list = screen.getByTestId('installed-policies')
    expect(list).toHaveTextContent(FOREIGN_GUARD.slice(-4))
    expect(screen.getByText('Unknown policy')).toBeInTheDocument()
    expect(list).not.toHaveTextContent('Unknown policy 1')
  })

  it('should, when only the module guard slot is empty, say in red that modules skip the policies and offer to remove the allowlist and set it up again', () => {
    render(
      <GuardStatusBanner
        guard={{ status: 'partial', missingSlot: 'module' }}
        safeName="Treasury"
        removeAllowlistAction={<button type="button">Remove allowlist</button>}
      />,
    )

    const banner = screen.getByTestId('guard-status-destructive')
    expect(banner).toHaveTextContent('The Safe policy guard is only partly enabled')
    expect(banner).toHaveTextContent('transactions sent through modules skip your policies')
    expect(banner).toHaveTextContent('To fix this, remove the allowlist and set it up again.')
    expect(banner).toContainElement(screen.getByRole('button', { name: 'Remove allowlist' }))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('should, when only the module guard slot is empty and the allowlist is not loaded, not tell to remove it but offer a retry', async () => {
    const onRetry = jest.fn()
    const { user } = renderWithUserEvent(
      <GuardStatusBanner guard={{ status: 'partial', missingSlot: 'module' }} safeName="Treasury" onRetry={onRetry} />,
    )

    const banner = screen.getByTestId('guard-status-destructive')
    expect(banner).not.toHaveTextContent('To fix this')
    expect(banner).toHaveTextContent("We couldn't load this Safe's allowlist yet.")
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('should, when only the module guard slot is empty and the Safe has no allowlist, say to contact support', () => {
    render(
      <GuardStatusBanner
        guard={{ status: 'partial', missingSlot: 'module' }}
        safeName="Treasury"
        onRetry={jest.fn()}
        hasNoAllowlist
      />,
    )

    const banner = screen.getByTestId('guard-status-destructive')
    expect(banner).toHaveTextContent('transactions sent through modules skip your policies')
    expect(banner).toHaveTextContent(
      "This Safe has no allowlist, so you can't set one up here. Contact support to remove the guard.",
    )
    expect(banner).not.toHaveTextContent("We couldn't load this Safe's allowlist yet.")
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('should, when only the transaction guard slot is empty and the Safe has an allowlist, say the owners can still send anything and offer to remove the allowlist', () => {
    render(
      <GuardStatusBanner
        guard={{ status: 'partial', missingSlot: 'transaction' }}
        safeName="Treasury"
        removeAllowlistAction={<button type="button">Remove allowlist</button>}
      />,
    )

    expect(screen.getByTestId('guard-status-destructive')).toHaveTextContent(
      'so the owners can still send any token to any address. To fix this, remove the allowlist and set it up again.',
    )
    expect(screen.getByRole('button', { name: 'Remove allowlist' })).toBeInTheDocument()
  })

  it('should, when only the transaction guard slot is empty and the allowlist is not loaded, offer a retry', () => {
    render(
      <GuardStatusBanner
        guard={{ status: 'partial', missingSlot: 'transaction' }}
        safeName="Treasury"
        onRetry={jest.fn()}
      />,
    )

    expect(screen.getByTestId('guard-status-destructive')).not.toHaveTextContent('To fix this')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('should, when only the transaction guard slot is empty and the Safe has no allowlist, say the owners can still send anything and offer to remove the guard', () => {
    render(
      <GuardStatusBanner
        guard={{ status: 'partial', missingSlot: 'transaction' }}
        safeName="Treasury"
        removeGuardAction={<button type="button">Remove guard</button>}
      />,
    )

    const banner = screen.getByTestId('guard-status-destructive')
    expect(banner).toHaveTextContent(
      "It checks transactions sent through modules, but it isn't set as the transaction guard, so the owners can still send any token to any address. To fix this, remove the guard and set the allowlist up again.",
    )
    expect(screen.getByRole('button', { name: 'Remove guard' })).toBeInTheDocument()
  })

  it('should, when only the module guard slot is empty, not offer to remove the guard', () => {
    render(
      <GuardStatusBanner
        guard={{ status: 'partial', missingSlot: 'module' }}
        safeName="Treasury"
        removeGuardAction={<button type="button">Remove guard</button>}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Remove guard' })).not.toBeInTheDocument()
  })

  it('names the version a Safe needs', () => {
    renderBanner({ status: 'unsupported' })

    expect(screen.getByText('Recipient allowlists need Safe v1.5.0 or newer.')).toBeInTheDocument()
  })

  it('says a Safe that is not deployed yet needs activating', () => {
    renderBanner({ status: 'not-activated' })

    expect(screen.getByText("This Safe account isn't activated yet")).toBeInTheDocument()
  })

  it('retries a failed check', async () => {
    const onRetry = jest.fn()
    const { user } = renderWithUserEvent(
      <GuardStatusBanner guard={{ status: 'error' }} safeName="Treasury" onRetry={onRetry} />,
    )

    expect(screen.getByText("Couldn't check the guards on Treasury")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
