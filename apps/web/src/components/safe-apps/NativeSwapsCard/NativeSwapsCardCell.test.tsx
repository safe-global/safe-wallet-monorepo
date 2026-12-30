import type { MockedFunction } from 'vitest'
import { render, screen } from '@/tests/test-utils'
import NativeSwapsCardCell from './NativeSwapsCardCell'
import { useNativeSwapsCard } from './useNativeSwapsCard'

vi.mock('next/router', () => ({
  useRouter: () => ({
    query: { safe: 'eth:0x123' },
  }),
}))

vi.mock('./useNativeSwapsCard', () => ({
  useNativeSwapsCard: vi.fn(),
}))

const mockUseNativeSwapsCard = useNativeSwapsCard as MockedFunction<typeof useNativeSwapsCard>

describe('NativeSwapsCardCell', () => {
  it('wraps the card in a list item when visible', () => {
    mockUseNativeSwapsCard.mockReturnValue({ isVisible: true, dismiss: vi.fn() })

    const { container } = render(<NativeSwapsCardCell />)

    expect(screen.getByText('Native swaps are here!')).toBeInTheDocument()
    expect(container.querySelector('li')).toBeInTheDocument()
  })

  it('renders no list item at all once dismissed', () => {
    mockUseNativeSwapsCard.mockReturnValue({ isVisible: false, dismiss: vi.fn() })

    const { container } = render(<NativeSwapsCardCell />)

    expect(screen.queryByText('Native swaps are here!')).not.toBeInTheDocument()
    expect(container.querySelector('li')).not.toBeInTheDocument()
  })
})
