import { faker } from '@faker-js/faker'
import { render, renderWithUserEvent, screen } from '@/tests/test-utils'
import AllowlistBlockBanner from './AllowlistBlockBanner'

const tokenSymbol = () => faker.string.alpha({ length: 4, casing: 'upper' })

describe('AllowlistBlockBanner', () => {
  it("should, when the allowlist blocks every token, say the spending limit can't be used and name the tokens", () => {
    const tokens = `${tokenSymbol()} and ${tokenSymbol()}`

    render(<AllowlistBlockBanner blocksAll tokens={tokens} />)

    const banner = screen.getByTestId('spending-limit-allowlist-block')
    expect(banner).toHaveTextContent("This spending limit can't be used anymore")
    expect(banner).toHaveTextContent(`The recipient allowlist on this Safe account blocks ${tokens}.`)
    expect(banner).toHaveAttribute('role', 'alert')
  })

  it('should, when the allowlist blocks some tokens, say what is blocked and that the others still work', () => {
    const token = tokenSymbol()

    render(<AllowlistBlockBanner blocksAll={false} tokens={token} />)

    const banner = screen.getByTestId('spending-limit-allowlist-block')
    expect(banner).toHaveTextContent('Part of this spending limit is blocked')
    expect(banner).toHaveTextContent(
      `The recipient allowlist on this Safe account blocks ${token}. Spenders can still use their limits for the other tokens.`,
    )
  })

  it('should, when View allowlist is clicked, open the allowlist', async () => {
    const onOpenAllowlist = jest.fn()
    const { user } = renderWithUserEvent(
      <AllowlistBlockBanner blocksAll tokens={tokenSymbol()} onOpenAllowlist={onOpenAllowlist} />,
    )

    await user.click(screen.getByRole('button', { name: 'View allowlist' }))

    expect(onOpenAllowlist).toHaveBeenCalledTimes(1)
  })
})
