import { faker } from '@faker-js/faker'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { openProTag } from '@/tests/proTag'
import ProTag from '..'

describe('ProTag', () => {
  it('shows the tag with its card closed', () => {
    render(<ProTag title={faker.lorem.sentence()} href={faker.internet.url()} />)

    expect(screen.getByLabelText('Safe Pro')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Try for free' })).not.toBeInTheDocument()
  })

  it('opens its card on a click with its title and offers the free trial in a new tab', async () => {
    const title = faker.lorem.sentence()
    const href = faker.internet.url()
    render(<ProTag title={title} href={href} />)

    const tryForFree = await openProTag()

    expect(screen.getByText(title)).toBeInTheDocument()
    expect(screen.getByText('Start a 14-day Safe Pro trial. No card needed.')).toBeInTheDocument()
    expect(tryForFree).toHaveAttribute('href', href)
    expect(tryForFree).toHaveAttribute('target', '_blank')
    expect(tryForFree).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('sets the card title in bold', async () => {
    const title = faker.lorem.sentence()
    render(<ProTag title={title} href={faker.internet.url()} />)

    await openProTag()

    expect(screen.getByText(title)).toHaveClass('font-semibold')
    expect(screen.getByText(title)).not.toHaveClass('font-medium')
  })

  it('reports a click on "Try for free"', async () => {
    const onUpgradeClick = jest.fn()
    render(<ProTag title={faker.lorem.sentence()} href={faker.internet.url()} onUpgradeClick={onUpgradeClick} />)

    fireEvent.click(await openProTag())

    expect(onUpgradeClick).toHaveBeenCalledTimes(1)
  })
})
