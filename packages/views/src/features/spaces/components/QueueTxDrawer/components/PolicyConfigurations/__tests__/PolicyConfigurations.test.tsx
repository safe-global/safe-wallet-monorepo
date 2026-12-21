import { render, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import PolicyConfigurations from '../PolicyConfigurations'
import { POLICY_CONFIGURATIONS, renderStoryParty } from '../../../storyData'

describe('PolicyRules', () => {
  it('groups the configurations by intent and marks what the change adds and removes', () => {
    render(<PolicyConfigurations configurations={POLICY_CONFIGURATIONS} renderParty={renderStoryParty} />)

    expect(
      screen.getAllByTestId('policy-group').map((group) => within(group).getByRole('heading').textContent),
    ).toEqual(['Allowed transfers', 'Still possible for signers', 'Everything else'])
    expect(screen.getByText('Payroll')).toBeVisible()
    expect(screen.getAllByTestId('change-marker-added')).toHaveLength(3)
    expect(screen.getAllByTestId('change-marker-removed')).toHaveLength(1)
  })

  it("shows a configuration's contract data as the drawer's rows, closed until asked for", async () => {
    const { user } = renderWithUserEvent(
      <PolicyConfigurations configurations={POLICY_CONFIGURATIONS} renderParty={renderStoryParty} />,
    )
    expect(screen.queryByText('selector')).not.toBeInTheDocument()

    await user.click(screen.getAllByTestId('rule-contract-data')[0])

    expect(screen.getByText('selector')).toBeVisible()
    expect(screen.getByText('0xa9059cbb')).toBeVisible()
  })

  it('shows a placeholder while the configurations load and nothing when they are unavailable', () => {
    const { container, rerender } = render(
      <PolicyConfigurations configurations={{ state: 'loading' }} renderParty={renderStoryParty} />,
    )
    expect(screen.getByLabelText('Loading rules')).toBeInTheDocument()

    rerender(<PolicyConfigurations configurations={{ state: 'unavailable' }} renderParty={renderStoryParty} />)
    expect(container).toBeEmptyDOMElement()
  })
})
