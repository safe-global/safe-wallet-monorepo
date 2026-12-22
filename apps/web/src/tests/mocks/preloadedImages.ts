import { act } from '@testing-library/react'

/**
 * Catches each `new Image()` that Base UI's Avatar preloads before it shows an image, so a test can answer the load.
 * Call it in a `describe`: it swaps `window.Image` before each test and puts it back after.
 */
export function mockPreloadedImages() {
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

  return {
    load: () => act(() => images.forEach((image) => image.onload?.(new Event('load')))),
    fail: () => act(() => images.forEach((image) => image.onerror?.(new Event('error')))),
  }
}
