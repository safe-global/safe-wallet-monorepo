import { render, screen } from '@/tests/test-utils'
import BlockedModulesWarning from '../BlockedModulesWarning'

describe('BlockedModulesWarning', () => {
  it('should, when the allowlist blocks recovery, name it and say what stops working', () => {
    render(<BlockedModulesWarning hasRecovery spendingLimitSymbols={[]} otherModules={null} />)

    const warning = screen.getByTestId('blocked-modules-warning')
    expect(warning).toHaveTextContent('The allowlist also blocks these modules')
    expect(warning).toHaveTextContent("Account recoveryRecoverers can't restore access to this Safe account.")
    expect(warning).not.toHaveTextContent('Spending limits')
  })

  it('should, when the allowlist blocks spending limits, name their tokens', () => {
    render(<BlockedModulesWarning hasRecovery={false} spendingLimitSymbols={['USDC', 'DAI']} otherModules={null} />)

    const warning = screen.getByTestId('blocked-modules-warning')
    expect(warning).toHaveTextContent('Spending limitsNot in the allowlist: USDC, DAI')
    expect(warning).not.toHaveTextContent('Account recovery')
  })

  it('shows the identities of the other modules', () => {
    render(
      <BlockedModulesWarning hasRecovery={false} spendingLimitSymbols={[]} otherModules={<span>0x1234...abcd</span>} />,
    )

    expect(screen.getByTestId('blocked-modules-warning')).toHaveTextContent('0x1234...abcd')
  })
})
