import { render } from '@testing-library/react'
import { useRouter } from 'next/navigation'

import { Navigate } from '@/components/common/Navigate'

const mockRouter = {
  replace: vi.fn(),
  push: vi.fn(),
} as unknown as ReturnType<typeof useRouter>

vi.mock('next/navigation', { spy: true })

describe('Navigate', () => {
  beforeEach(() => {
    vi.resetAllMocks()

    vi.mocked(useRouter).mockReturnValue(mockRouter)
  })

  it('should navigate to the specified route', () => {
    render(<Navigate to="/test" />)

    expect(mockRouter.push).toHaveBeenCalledWith('/test')
  })

  it('should replace the current route', () => {
    render(<Navigate to="/test" replace />)

    expect(mockRouter.replace).toHaveBeenCalledWith('/test')
  })
})
