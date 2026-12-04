import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import * as router from 'next/router'
import SpaceReportsPage from '../../pages/spaces/reports'

const mockUseHasFeature = jest.fn<boolean | undefined, []>()
const mockReportsMounted = jest.fn()

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}))

jest.mock('@/hooks/useChains', () => ({
  useHasFeature: () => mockUseHasFeature(),
}))

jest.mock('@/features/spaces/public/hooks/useFeatureRedirect', () => ({
  useRedirectWhenOff: jest.fn(),
}))

// The reports component fetches on mount, so not mounting it means no request goes out
jest.mock('@/features/spaces/public/components/WorkspaceReportsPage', () => ({
  __esModule: true,
  default: function MockReports({ spaceId }: { spaceId: string }) {
    // Runs once per mount, so a remount shows up as a second call
    useState(() => mockReportsMounted(spaceId))
    return <div data-testid="reports">reports {spaceId}</div>
  },
}))

const SPACE_ID = 'space-uuid-1'

describe('SpaceReportsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(router.useRouter as jest.Mock).mockReturnValue({ isReady: true, query: { spaceId: SPACE_ID } })
  })

  it('shows the reports when the flag is on', () => {
    mockUseHasFeature.mockReturnValue(true)

    render(<SpaceReportsPage />)

    expect(screen.getByTestId('reports')).toHaveTextContent(`reports ${SPACE_ID}`)
  })

  it('mounts the reports afresh for each Workspace, so no state carries over', () => {
    mockUseHasFeature.mockReturnValue(true)
    const showWorkspace = (spaceId: string) =>
      (router.useRouter as jest.Mock).mockReturnValue({ isReady: true, query: { spaceId } })

    const { rerender } = render(<SpaceReportsPage />)
    showWorkspace('space-uuid-2')
    rerender(<SpaceReportsPage />)
    showWorkspace(SPACE_ID)
    rerender(<SpaceReportsPage />)

    expect(mockReportsMounted.mock.calls).toEqual([[SPACE_ID], ['space-uuid-2'], [SPACE_ID]])
  })

  it.each([
    ['off', false],
    ['still loading', undefined],
  ])('mounts nothing that fetches while the flag is %s', (_label, flag) => {
    mockUseHasFeature.mockReturnValue(flag)

    const { container } = render(<SpaceReportsPage />)

    expect(container).toBeEmptyDOMElement()
    expect(mockReportsMounted).not.toHaveBeenCalled()
  })
})
