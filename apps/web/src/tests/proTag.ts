import { fireEvent, screen } from '@/tests/test-utils'

/** Opens the PRO tag's card the way a tap or click does, and returns its "Try for free" link */
export const openProTag = async (): Promise<HTMLElement> => {
  fireEvent.click(screen.getByRole('button', { name: 'Safe Pro' }))
  return screen.findByRole('link', { name: 'Try for free' })
}
