import { render, screen } from '@/tests/test-utils'
import PkModulePopup from './PkModulePopup'
import pkStore from './pk-popup-store'

vi.mock('@safe-global/views/hooks/use-mobile', () => ({
  useIsMobile: vi.fn(() => false),
}))

vi.mock('./pk-popup-store', () => ({
  default: {
    useStore: vi.fn(),
    setStore: vi.fn(),
  },
}))

const mockUseStore = vi.mocked(pkStore.useStore)
const mockSetStore = vi.mocked(pkStore.setStore)

describe('PkModulePopup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseStore.mockReturnValue({ isOpen: true, privateKey: '' })
  })

  it('closes without keeping the entered key when dismissed', () => {
    mockUseStore.mockReturnValue({ isOpen: true, privateKey: '0xdeadbeef' })
    render(<PkModulePopup />)

    screen.getByTestId('modal-dialog-close-btn').click()

    expect(mockSetStore).toHaveBeenCalledWith({ isOpen: false, privateKey: '0xdeadbeef' })
  })
})
