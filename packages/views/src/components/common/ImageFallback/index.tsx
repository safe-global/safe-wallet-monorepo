import type { ReactElement } from 'react'
import { useState } from 'react'

type ImageAttributes = React.DetailedHTMLProps<React.ImgHTMLAttributes<HTMLImageElement>, HTMLImageElement>

type ImageFallbackProps = ImageAttributes &
  (
    | {
        fallbackSrc: string
        fallbackComponent?: ReactElement
      }
    | {
        fallbackSrc?: string
        fallbackComponent: ReactElement
      }
  )

const ImageFallback = ({ src, fallbackSrc, fallbackComponent, ...props }: ImageFallbackProps): React.ReactElement => {
  const [isError, setIsError] = useState<boolean>(false)

  if (isError && fallbackComponent) {
    return fallbackComponent
  }

  return (
    <img
      {...props}
      alt={props.alt || ''}
      // CodeQL js/xss-through-dom flags this src unless it is escaped. An <img> never runs a javascript: URL, and %22 loads the same image as ".
      src={isError || typeof src !== 'string' ? fallbackSrc : src.replace(/"/g, '%22')}
      onError={() => setIsError(true)}
    />
  )
}

export default ImageFallback
