import { render } from '@/tests/test-utils'
import { mockPreloadedImages } from '@/tests/mocks/preloadedImages'
import { Avatar, AvatarImage } from '@safe-global/views/components/ui/avatar'

describe('AvatarImage', () => {
  const images = mockPreloadedImages()

  const renderLoaded = (image: React.ReactElement) => {
    const { container } = render(<Avatar>{image}</Avatar>)
    images.load()
    return container.querySelector('img')
  }

  it('loads the shown image with the referrer policy it is given', () => {
    const image = renderLoaded(<AvatarImage src="https://logos.example/eth.png" referrerPolicy="no-referrer" />)

    expect(image).toHaveAttribute('src', 'https://logos.example/eth.png')
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer')
  })

  it('leaves the referrer policy to the browser when none is given', () => {
    const image = renderLoaded(<AvatarImage src="https://logos.example/eth.png" />)

    expect(image).toHaveAttribute('src', 'https://logos.example/eth.png')
    expect(image).not.toHaveAttribute('referrerpolicy')
  })
})
