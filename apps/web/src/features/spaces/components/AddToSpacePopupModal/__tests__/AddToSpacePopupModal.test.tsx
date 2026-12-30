import { render, screen, fireEvent } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { AddToSpacePopupModal } from '../AddToSpacePopupModal'
import { AppRoutes } from '@/config/routes'

const mockPush = vi.fn()
let mockRouterQuery: Record<string, string> = {}

vi.mock('next/router', () => ({
  useRouter: () => ({ query: mockRouterQuery, push: mockPush }),
}))

vi.mock('@/hooks/useSafeAddressFromUrl', () => ({
  useSafeQueryParam: () => {
    const safe = mockRouterQuery.safe
    return typeof safe === 'string' ? safe : ''
  },
}))

vi.mock('@safe-global/views/components/ui/button', () => ({
  Button: ({ children, className }: { children: ReactNode; className?: string }) => (
    <button type="button" className={className}>
      {children}
    </button>
  ),
}))

vi.mock('@safe-global/views/components/ui/typography', () => ({
  Typography: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}))

vi.mock('@safe-global/views/components/ui/dialog', () => ({
  DialogClose: ({
    children,
    'aria-label': ariaLabel,
    onClick,
    render: renderProp,
  }: {
    children: ReactNode
    'aria-label'?: string
    onClick?: () => void
    render?: ReactElement
  }) => (
    <button type="button" aria-label={ariaLabel} onClick={onClick}>
      {renderProp ? null : null}
      {children}
    </button>
  ),
  DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

describe('AddToSpacePopupModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRouterQuery = {}
  })

  it('renders the "Add to Space" title', () => {
    render(<AddToSpacePopupModal />)

    expect(screen.getByText('Add to Workspace')).toBeInTheDocument()
  })

  it('renders all three benefit items', () => {
    render(<AddToSpacePopupModal />)

    expect(screen.getByText('Keep all related Safes in one shared Workspace')).toBeInTheDocument()
    expect(screen.getByText('Give teams shared context around transactions and activity')).toBeInTheDocument()
    expect(screen.getByText('Streamline coordination across initiators, approvers, and executors')).toBeInTheDocument()
  })

  it('renders a close button', () => {
    render(<AddToSpacePopupModal />)

    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  it('navigates to createSpace with safe query param when "Create a Space" is clicked', () => {
    mockRouterQuery = { safe: '1:0xdeadbeef' }
    render(<AddToSpacePopupModal />)

    fireEvent.click(screen.getByRole('button', { name: /Create a Workspace/i }))

    expect(mockPush).toHaveBeenCalledWith({
      pathname: AppRoutes.welcome.createSpace,
      query: { safe: '1:0xdeadbeef' },
    })
  })
})
