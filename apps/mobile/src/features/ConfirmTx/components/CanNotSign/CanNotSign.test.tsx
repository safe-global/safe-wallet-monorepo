import { render } from '@/src/tests/test-utils'
import { CanNotSign } from './CanNotSign'

describe('CanNotSign', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the correct message', () => {
    const { getByText } = render(<CanNotSign />)
    expect(getByText('Only signers of this Safe Account can confirm this transaction')).toBeTruthy()
  })
})
