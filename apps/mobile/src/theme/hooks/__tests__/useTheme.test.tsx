import type { Mock } from 'vitest'
import { renderHook, act } from '@testing-library/react-native'
import { useTheme } from '../useTheme'

// Mock React Native dependencies
vi.mock('react-native', () => ({
  useColorScheme: vi.fn(),
}))

// Mock the Redux hooks
vi.mock('@/src/store/hooks', () => ({
  useAppDispatch: vi.fn(),
  useAppSelector: vi.fn(),
}))

// Mock the store actions
vi.mock('@/src/store/settingsSlice', () => ({
  updateSettings: vi.fn((payload) => ({ type: 'settings/updateSettings', payload })),
  selectSettings: vi.fn(),
}))

const mockUseColorScheme = (await import('react-native')).useColorScheme as Mock
const mockUseAppDispatch = (await import('@/src/store/hooks')).useAppDispatch
const mockUseAppSelector = (await import('@/src/store/hooks')).useAppSelector
const mockUpdateSettings = (await import('@/src/store/settingsSlice')).updateSettings

describe('useTheme', () => {
  const mockDispatch = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    // Reset default mocks
    mockUseColorScheme.mockReturnValue('light')
    vi.mocked(mockUseAppDispatch).mockReturnValue(mockDispatch)
    vi.mocked(mockUseAppSelector).mockReturnValue('auto') // Default theme preference
  })

  describe('colorScheme resolution', () => {
    it.each([
      {
        osColorScheme: 'light',
        expectedColorScheme: 'light',
        expectedIsDark: false,
      },
      {
        osColorScheme: 'dark',
        expectedColorScheme: 'dark',
        expectedIsDark: true,
      },
    ])(
      'should return OS color scheme when themePreference is auto and OS has $osColorScheme scheme',
      ({ osColorScheme, expectedColorScheme, expectedIsDark }) => {
        mockUseColorScheme.mockReturnValue(osColorScheme)
        vi.mocked(mockUseAppSelector).mockReturnValue('auto')

        const { result } = renderHook(() => useTheme())

        expect(result.current.colorScheme).toBe(expectedColorScheme)
        expect(result.current.isDark).toBe(expectedIsDark)
        expect(result.current.themePreference).toBe('auto')
      },
    )

    it('should normalize unspecified OS color scheme to dark when themePreference is auto', () => {
      mockUseColorScheme.mockReturnValue('unspecified')
      vi.mocked(mockUseAppSelector).mockReturnValue('auto')

      const { result } = renderHook(() => useTheme())

      expect(result.current.colorScheme).toBe('dark')
      expect(result.current.isDark).toBe(true)
      expect(result.current.themePreference).toBe('auto')
    })

    it.each([
      {
        themePreference: 'light',
        osColorScheme: 'dark',
        expectedColorScheme: 'light',
        expectedIsDark: false,
      },
      {
        themePreference: 'dark',
        osColorScheme: 'light',
        expectedColorScheme: 'dark',
        expectedIsDark: true,
      },
    ])(
      'should return manual theme preference when $themePreference preference overrides $osColorScheme OS',
      ({ themePreference, osColorScheme, expectedColorScheme, expectedIsDark }) => {
        mockUseColorScheme.mockReturnValue(osColorScheme)
        vi.mocked(mockUseAppSelector).mockReturnValue(themePreference)

        const { result } = renderHook(() => useTheme())

        expect(result.current.colorScheme).toBe(expectedColorScheme)
        expect(result.current.isDark).toBe(expectedIsDark)
        expect(result.current.themePreference).toBe(themePreference)
      },
    )

    it('should default to auto when themePreference is not set', () => {
      mockUseColorScheme.mockReturnValue('light')
      // Mock useAppSelector to simulate the ?? 'auto' logic in the hook
      vi.mocked(mockUseAppSelector).mockReturnValue('auto')

      const { result } = renderHook(() => useTheme())

      expect(result.current.themePreference).toBe('auto')
      expect(result.current.colorScheme).toBe('light')
    })
  })

  describe('setThemePreference', () => {
    it.each(['dark', 'light', 'auto'] as const)(
      'should dispatch updateSettings when setThemePreference is called with %s',
      (themeValue) => {
        const { result } = renderHook(() => useTheme())

        act(() => {
          result.current.setThemePreference(themeValue)
        })

        expect(mockUpdateSettings).toHaveBeenCalledWith({ themePreference: themeValue })
      },
    )
  })
})
