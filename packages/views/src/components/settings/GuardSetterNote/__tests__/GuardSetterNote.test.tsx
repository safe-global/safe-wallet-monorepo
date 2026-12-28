import userEvent from '@testing-library/user-event'
import { render, screen } from '@/tests/test-utils'
import GuardSetterNote from '..'

describe('GuardSetterNote', () => {
  it('should, when the guard refuses the removal, say to remove the allowlist first', () => {
    render(<GuardSetterNote status="refused" onRetry={jest.fn()} />)

    expect(
      screen.getByText(
        'The policy guard refuses this removal while its rules are in force. First remove the recipient allowlist on the Policies page of the Workspace.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('should, when the check fails, show the error and check again on retry', async () => {
    const onRetry = jest.fn()
    render(<GuardSetterNote status="failed" onRetry={onRetry} />)

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getByText('Failed to check whether the guard can be removed')).toBeInTheDocument()
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('should, while the check runs, say so without a retry', () => {
    render(<GuardSetterNote status="checking" onRetry={jest.fn()} />)

    expect(screen.getByText('Checking whether the guard can be removed…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  })

  it('should, when the removal is allowed, render nothing', () => {
    const { container } = render(<GuardSetterNote status="allowed" onRetry={jest.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })
})
