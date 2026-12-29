import { render, screen } from '@/tests/test-utils'
import ReplacedFallbackHandlerWarning from '../ReplacedFallbackHandlerWarning'

describe('ReplacedFallbackHandlerWarning', () => {
  it('says the setup replaces the fallback handler and the removal does not bring it back', () => {
    render(<ReplacedFallbackHandlerWarning replacedBy="setup" identity={<span>0x1234...abcd</span>} />)

    const warning = screen.getByTestId('replaced-fallback-handler-warning')
    expect(warning).toHaveTextContent('The setup replaces the fallback handler')
    expect(warning).toHaveTextContent('This Safe account uses this fallback handler:')
    expect(warning).toHaveTextContent(
      'The setup replaces it with the TokenCallbackHandler, and the removal does not bring it back.',
    )
  })

  it('says removing the guard replaces the fallback handler with the default one', () => {
    render(<ReplacedFallbackHandlerWarning replacedBy="guardRemoval" identity={<span>0x1234...abcd</span>} />)

    const warning = screen.getByTestId('replaced-fallback-handler-warning')
    expect(warning).toHaveTextContent('This transaction replaces the fallback handler')
    expect(warning).toHaveTextContent('This Safe account uses this fallback handler:')
    expect(warning).toHaveTextContent(
      'Removing the guard replaces it with the default CompatibilityFallbackHandler. If you still need your current one, set it up again after the removal.',
    )
  })

  it('shows the identity of the replaced handler', () => {
    render(<ReplacedFallbackHandlerWarning replacedBy="setup" identity={<span>0x1234...abcd</span>} />)

    expect(screen.getByTestId('replaced-fallback-handler-warning')).toHaveTextContent('0x1234...abcd')
  })
})
