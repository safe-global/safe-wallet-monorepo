import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { useRouter } from 'next/navigation'

import { render } from '@/tests/test-utils'
import { _FeatureWrapper } from '@/components/wrappers/FeatureWrapper'
import type * as useChains from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'

const mockRouter = {
  replace: vi.fn(),
} as unknown as ReturnType<typeof useRouter>
const mockUseHasFeature: MockedFunction<(typeof useChains)['useHasFeature']> = vi.fn()

vi.mock('next/navigation', { spy: true })

describe('FeatureWrapper', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.mocked(useRouter).mockReturnValue(mockRouter)
  })

  it('should render the children if the feature is enabled', () => {
    mockUseHasFeature.mockReturnValue(true)

    const { queryByText } = render(
      <_FeatureWrapper
        feature={faker.helpers.objectValue(FEATURES)}
        fallbackRoute="/test"
        isFeatureEnabled={mockUseHasFeature}
      >
        <>Feature enabled</>
      </_FeatureWrapper>,
    )

    expect(queryByText('Feature enabled')).toBeTruthy()
    expect(mockRouter.replace).not.toHaveBeenCalled()
  })

  it('should replace the current route if the feature is disabled', () => {
    const route = '/test'
    mockUseHasFeature.mockReturnValue(false)

    const { queryByText } = render(
      <_FeatureWrapper
        feature={faker.helpers.objectValue(FEATURES)}
        fallbackRoute={route}
        isFeatureEnabled={mockUseHasFeature}
      >
        <>Feature enabled</>
      </_FeatureWrapper>,
    )

    expect(queryByText('Feature enabled')).toBeNull()
    expect(mockRouter.replace).toHaveBeenCalledWith(route)
  })

  it('should not render anything if the enabled features are loading', () => {
    mockUseHasFeature.mockReturnValue(undefined)

    const { queryByText } = render(
      <_FeatureWrapper
        feature={faker.helpers.objectValue(FEATURES)}
        fallbackRoute="/test"
        isFeatureEnabled={mockUseHasFeature}
      >
        <>Feature enabled</>
      </_FeatureWrapper>,
    )

    expect(queryByText('Feature enabled')).toBeNull()
    expect(mockRouter.replace).not.toHaveBeenCalled()
  })
})
