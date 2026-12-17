import { faker } from '@faker-js/faker'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { openProTag } from '@/tests/proTag'
import ProTag from '..'

describe('ProTag', () => {
  it('shows the tag with its card closed', () => {
    render(<ProTag href={faker.internet.url()} />)

    expect(screen.getByLabelText('Safe Pro')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Try for free' })).not.toBeInTheDocument()
  })

  it('opens its card on a click and offers the free trial in a new tab', async () => {
    const href = faker.internet.url()
    render(<ProTag href={href} />)

    const tryForFree = await openProTag()

    expect(screen.getByText('Not available on the free plan')).toBeInTheDocument()
    expect(tryForFree).toHaveAttribute('href', href)
    expect(tryForFree).toHaveAttribute('target', '_blank')
    expect(tryForFree).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('reports a click on "Try for free"', async () => {
    const onUpgradeClick = jest.fn()
    render(<ProTag href={faker.internet.url()} onUpgradeClick={onUpgradeClick} />)

    fireEvent.click(await openProTag())

    expect(onUpgradeClick).toHaveBeenCalledTimes(1)
  })
})
