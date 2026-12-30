import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import AllowlistLimitNotice from '../AllowlistLimitNotice'

describe('AllowlistLimitNotice', () => {
  it('shows nothing when tokens and recipients can be added', () => {
    render(<AllowlistLimitNotice canAddToken canAddRecipients />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    { canAddToken: false, canAddRecipients: true, text: 'No more tokens can be added.' },
    { canAddToken: true, canAddRecipients: false, text: 'No more recipients can be added.' },
    { canAddToken: false, canAddRecipients: false, text: 'No more tokens or recipients can be added.' },
  ])('says "$text" when that is what no longer fits', ({ text, ...room }) => {
    render(<AllowlistLimitNotice {...room} />)

    expect(screen.getByRole('status')).toHaveTextContent(text)
  })

  it('shows only the size error when the allowlist is too large', () => {
    const sizeError = faker.lorem.sentence()

    render(<AllowlistLimitNotice sizeError={sizeError} canAddToken={false} canAddRecipients={false} />)

    expect(screen.getByRole('alert')).toHaveTextContent(sizeError)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
