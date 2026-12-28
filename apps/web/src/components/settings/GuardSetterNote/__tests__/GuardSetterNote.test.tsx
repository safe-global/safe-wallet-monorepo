import userEvent from '@testing-library/user-event'
import { render, screen } from '@/tests/test-utils'
import GuardSetterNote from '..'

const NOTE = 'This Safe account has an active allowlist. Remove the allowlist on the Policies page first.'

describe('GuardSetterNote', () => {
  it('should, when the guard refuses the removal, point to the Policies page', () => {
    render(<GuardSetterNote isAllowed={false} isRefused refetch={jest.fn()} />)

    expect(screen.getByText(NOTE)).toBeInTheDocument()
  })

  it('should, when the check fails, show the error and check again on retry', async () => {
    const refetch = jest.fn()
    render(<GuardSetterNote isAllowed={false} isRefused={false} error={new Error('rpc down')} refetch={refetch} />)

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getByText('Failed to check whether the guard can be removed')).toBeInTheDocument()
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('should, when the removal is allowed, render nothing', () => {
    const { container } = render(<GuardSetterNote isAllowed isRefused={false} refetch={jest.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })
})
