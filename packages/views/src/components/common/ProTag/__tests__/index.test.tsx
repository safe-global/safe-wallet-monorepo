import { faker } from '@faker-js/faker'
import { act, fireEvent, render, screen } from '@/tests/test-utils'
import ProTag from '..'

const openHoverCard = async () => {
  fireEvent.focus(screen.getByLabelText('Safe Pro'))
  await act(() => jest.advanceTimersByTimeAsync(500))
  return screen.findByRole('link', { name: 'Try for free' })
}

describe('ProTag', () => {
  it('shows the tag without its hover card', () => {
    render(<ProTag href={faker.internet.url()} />)

    expect(screen.getByLabelText('Safe Pro')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Try for free' })).not.toBeInTheDocument()
  })

  it('offers the free trial in a new tab from its hover card', async () => {
    const href = faker.internet.url()
    render(<ProTag href={href} />)

    const tryForFree = await openHoverCard()

    expect(screen.getByText('Not available on the free plan')).toBeInTheDocument()
    expect(tryForFree).toHaveAttribute('href', href)
    expect(tryForFree).toHaveAttribute('target', '_blank')
    expect(tryForFree).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('reports a click on "Try for free"', async () => {
    const onUpgradeClick = jest.fn()
    render(<ProTag href={faker.internet.url()} onUpgradeClick={onUpgradeClick} />)

    fireEvent.click(await openHoverCard())

    expect(onUpgradeClick).toHaveBeenCalledTimes(1)
  })
})
