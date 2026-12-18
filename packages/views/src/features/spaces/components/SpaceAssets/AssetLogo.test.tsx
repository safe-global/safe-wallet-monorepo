import { act, render, screen } from '@/tests/test-utils'
import AssetLogo from './AssetLogo'

describe('AssetLogo', () => {
  const OriginalImage = window.Image
  let images: HTMLImageElement[] = []

  beforeEach(() => {
    images = []
    window.Image = class extends OriginalImage {
      constructor() {
        super()
        images.push(this)
      }
    } as typeof Image
  })

  afterEach(() => {
    window.Image = OriginalImage
  })

  it('shows the token placeholder for a token without a logo', () => {
    const { container } = render(<AssetLogo />)

    expect(screen.getByTestId('asset-logo-placeholder').querySelector('img')).toHaveAttribute(
      'src',
      '/images/common/token-placeholder.svg',
    )
    expect(container.querySelectorAll('img')).toHaveLength(1)
  })

  it('shows the token placeholder when the logo fails to load', () => {
    const { container } = render(<AssetLogo src="https://logos.example/missing.png" />)

    act(() => images.forEach((image) => image.onerror?.(new Event('error'))))

    expect(screen.getByTestId('asset-logo-placeholder').querySelector('img')).toHaveAttribute(
      'src',
      '/images/common/token-placeholder.svg',
    )
    expect(container.querySelectorAll('img')).toHaveLength(1)
  })

  it('shows the logo once it loads', () => {
    const { container } = render(<AssetLogo src="https://logos.example/eth.png" />)

    act(() => images.forEach((image) => image.onload?.(new Event('load'))))

    expect(container.querySelector('img')).toHaveAttribute('src', 'https://logos.example/eth.png')
    expect(screen.queryByTestId('asset-logo-placeholder')).not.toBeInTheDocument()
  })

  it('loads the logo without sending the page as referrer', () => {
    const { container } = render(<AssetLogo src="https://logos.example/eth.png" />)

    act(() => images.forEach((image) => image.onload?.(new Event('load'))))

    expect(container.querySelector('img')).toHaveAttribute('referrerpolicy', 'no-referrer')
  })
})
