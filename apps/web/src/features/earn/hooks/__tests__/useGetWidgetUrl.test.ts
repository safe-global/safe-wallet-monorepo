import { renderHook } from '@testing-library/react'
import useGetWidgetUrl from '../useGetWidgetUrl'
import { WIDGET_TESTNET_URL, WIDGET_PRODUCTION_URL } from '../../public/constants'

const mockUseDarkMode = vi.fn()
const mockUseChainId = vi.fn()
const mockUseChains = vi.fn()

vi.mock('@/hooks/useDarkMode', () => ({
  useDarkMode: () => mockUseDarkMode(),
}))

vi.mock('@/hooks/useChainId', () => ({
  default: () => mockUseChainId(),
}))

vi.mock('@/hooks/useChains', () => ({
  default: () => mockUseChains(),
}))

describe('useGetWidgetUrl', () => {
  beforeEach(() => {
    mockUseDarkMode.mockReturnValue(false)
    mockUseChainId.mockReturnValue('1')
    mockUseChains.mockReturnValue({
      configs: [
        { chainId: '1', isTestnet: false },
        { chainId: '5', isTestnet: true },
      ],
    })
  })

  afterEach(() => vi.clearAllMocks())

  it('returns production URL for mainnet', () => {
    const { result } = renderHook(() => useGetWidgetUrl())

    expect(result.current).toContain(WIDGET_PRODUCTION_URL)
  })

  it('returns testnet URL for test chains', () => {
    mockUseChainId.mockReturnValue('5')

    const { result } = renderHook(() => useGetWidgetUrl())

    expect(result.current).toContain(WIDGET_TESTNET_URL)
  })

  it('includes light theme param by default', () => {
    const { result } = renderHook(() => useGetWidgetUrl())

    expect(result.current).toContain('theme=light')
  })

  it('includes dark theme param when dark mode is active', () => {
    mockUseDarkMode.mockReturnValue(true)

    const { result } = renderHook(() => useGetWidgetUrl())

    expect(result.current).toContain('theme=dark')
  })

  it('includes asset_id param when asset is provided', () => {
    const { result } = renderHook(() => useGetWidgetUrl('0xtoken'))

    expect(result.current).toContain('asset_id=0xtoken')
  })

  it('does not include asset_id param when no asset', () => {
    const { result } = renderHook(() => useGetWidgetUrl())

    expect(result.current).not.toContain('asset_id')
  })
})
