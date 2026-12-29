import { render, screen } from '@/tests/test-utils'
import SetupFallbackHandlerWarning from '../SetupFallbackHandlerWarning'

describe('SetupFallbackHandlerWarning', () => {
  it('says the setup replaces the fallback handler and the removal does not bring it back', () => {
    render(<SetupFallbackHandlerWarning identity={<span>0x1234...abcd</span>} />)

    const warning = screen.getByTestId('setup-fallback-handler-warning')
    expect(warning).toHaveTextContent('The setup replaces the fallback handler')
    expect(warning).toHaveTextContent('This Safe account uses this fallback handler:')
    expect(warning).toHaveTextContent(
      'The setup replaces it with the TokenCallbackHandler, and the removal does not bring it back.',
    )
  })

  it('shows the identity of the replaced handler', () => {
    render(<SetupFallbackHandlerWarning identity={<span>0x1234...abcd</span>} />)

    expect(screen.getByTestId('setup-fallback-handler-warning')).toHaveTextContent('0x1234...abcd')
  })
})
