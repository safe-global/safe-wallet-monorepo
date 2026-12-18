import { render, screen } from '@testing-library/react'
import ImageFallback from './index'

describe('ImageFallback', () => {
  it('should, when the src contains a double quote, render it percent-encoded as %22', () => {
    render(<ImageFallback src='https://example.com/nft"1.png' fallbackSrc="/fallback.svg" alt="NFT" />)

    expect(screen.getByRole('img', { name: 'NFT' })).toHaveAttribute('src', 'https://example.com/nft%221.png')
  })

  it('should, when the src is already percent-encoded and has a query string, render it unchanged', () => {
    render(
      <ImageFallback src="https://example.com/nft%201.png?w=500&auto=format" fallbackSrc="/fallback.svg" alt="NFT" />,
    )

    expect(screen.getByRole('img', { name: 'NFT' })).toHaveAttribute(
      'src',
      'https://example.com/nft%201.png?w=500&auto=format',
    )
  })
})
