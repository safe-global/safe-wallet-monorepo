import { render, screen } from '@/tests/test-utils'
import AllowlistRuleSummary from '../AllowlistRuleSummary'

describe('AllowlistRuleSummary', () => {
  it('should, when rendered, show the token and its recipients under their count', () => {
    render(
      <AllowlistRuleSummary token={<span>USDC</span>} recipientCount={2}>
        <span>Alice</span>
        <span>Bob</span>
      </AllowlistRuleSummary>,
    )

    expect(screen.getByText('Token')).toBeInTheDocument()
    expect(screen.getByText('USDC')).toBeInTheDocument()
    expect(screen.getByText('Allowed recipients (2)')).toBeInTheDocument()
    expect(screen.getByText('Bob')).toBeInTheDocument()
  })
})
