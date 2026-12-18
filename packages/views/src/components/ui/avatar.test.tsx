import { act, render } from '@/tests/test-utils'
import { Avatar, AvatarImage } from '@safe-global/views/components/ui/avatar'

describe('AvatarImage', () => {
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

  const renderLoaded = (image: React.ReactElement) => {
    const { container } = render(<Avatar>{image}</Avatar>)
    act(() => images.forEach((preloaded) => preloaded.onload?.(new Event('load'))))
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
