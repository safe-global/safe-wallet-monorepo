import { cloneElement, type ReactElement, type ReactNode } from 'react'
import userEvent from '@testing-library/user-event'
import { render, screen } from '@/tests/test-utils'
import OpenApprovalsWarning from '../OpenApprovalsWarning'

jest.mock('@safe-global/views/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children, render }: { children: ReactNode; render: ReactElement }) =>
    cloneElement(render, {}, children),
  TooltipContent: ({ children }: { children: ReactNode }) => <div data-testid="tooltip-content">{children}</div>,
}))

describe('OpenApprovalsWarning', () => {
  it('should, when rendered, show the title and the text, and the details behind the info icon', () => {
    render(<OpenApprovalsWarning onRevoke={jest.fn()} />)

    expect(screen.getByText('Your Safe may have open approvals')).toBeInTheDocument()
    expect(screen.getByText('Make sure to revoke them all before proceeding')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'About open approvals' })).toBeInTheDocument()
    expect(screen.getByTestId('tooltip-content')).toHaveTextContent(
      'The allowlist only works as expected for a token when all approvals for that token on this chain are revoked.',
    )
  })

  it('should, when Revoke approvals is clicked, call onRevoke', async () => {
    const onRevoke = jest.fn()
    render(<OpenApprovalsWarning onRevoke={onRevoke} />)

    await userEvent.click(screen.getByRole('button', { name: 'Revoke approvals' }))

    expect(onRevoke).toHaveBeenCalledTimes(1)
  })

  it('should, without onRevoke, show no Revoke approvals button', () => {
    render(<OpenApprovalsWarning />)

    expect(screen.queryByRole('button', { name: 'Revoke approvals' })).not.toBeInTheDocument()
  })
})
