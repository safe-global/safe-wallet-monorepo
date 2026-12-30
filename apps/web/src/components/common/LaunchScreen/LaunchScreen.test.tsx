import type { Mock } from 'vitest'
import { render, screen } from '@/tests/test-utils'
import LaunchScreen from './index'
import { useLaunchScreen } from './useLaunchScreen'

vi.mock('./useLaunchScreen')

const mockUseLaunchScreen = useLaunchScreen as Mock

describe('LaunchScreen', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('renders the logo, progress bar and caption inside a status region while visible', () => {
    mockUseLaunchScreen.mockReturnValue({ visible: true })
    render(<LaunchScreen />)

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByTestId('launch-screen')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByAltText('Safe')).toBeInTheDocument()
    expect(screen.getByText('Loading Safe{Wallet}…')).toBeInTheDocument()
    expect(screen.getByTestId('launch-progress-bar')).toHaveStyle({ width: '30%' })
  })

  it('marks itself not busy and shows full progress while exiting', () => {
    mockUseLaunchScreen.mockReturnValue({ visible: false })
    render(<LaunchScreen />)

    expect(screen.getByTestId('launch-screen')).toHaveAttribute('aria-busy', 'false')
    expect(screen.getByTestId('launch-progress-bar')).toHaveStyle({ width: '100%' })
  })
})
