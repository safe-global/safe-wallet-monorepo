import { render, renderWithUserEvent, screen } from '@/tests/test-utils'
import { initialState } from '@/store/settingsSlice'

const normalizer = (text: string) => text.replace(/\u200A/g, ' ')

describe('FiatValue', () => {
  beforeEach(() => {
    // Only override `language`; replacing the whole navigator object removes
    // `userAgent`, which Base UI (tooltip) reads at import time.
    Object.defineProperty(window.navigator, 'language', {
      value: 'en-US',
      configurable: true,
    })
  })

  it('should render fiat value', async () => {
    const FiatValue = (await import('.')).default
    const { user, getByText } = renderWithUserEvent(<FiatValue value={100} />)
    const span = getByText((content) => normalizer(content) === '$ 100', { normalizer })
    expect(span).toBeInTheDocument()

    // Full-precision value is now shown in a hover tooltip (was an aria-label)
    await user.hover(span)
    const tooltip = await screen.findByText('$ 100.00', { selector: '[data-slot="tooltip-content"]' })
    expect(tooltip).toBeInTheDocument()
  })

  it('should render fiat value in the selected currency', async () => {
    const FiatValue = (await import('.')).default
    const { container } = render(<FiatValue value={100} />, {
      initialReduxState: { settings: { ...initialState, currency: 'eur' } },
    })

    expect(normalizer(container.textContent ?? '')).toMatch(/^€\s?100/)
  })

  it('should render a big fiat value', async () => {
    const FiatValue = (await import('.')).default
    const { user, getByText } = renderWithUserEvent(<FiatValue value={100_285_367} />)
    const span = getByText((content) => normalizer(content) === '$ 100.29M', { normalizer })
    expect(span).toBeInTheDocument()

    await user.hover(span)
    const tooltip = await screen.findByText('$ 100,285,367.00', { selector: '[data-slot="tooltip-content"]' })
    expect(tooltip).toBeInTheDocument()
  })

  it('exposes the full-precision value to assistive tech without hovering', async () => {
    const FiatValue = (await import('.')).default
    const { container } = render(<FiatValue value={100_285_367} />)

    // The tooltip is hover-only, so the abbreviated figure alone would reach a screen reader.
    expect(container).toHaveTextContent('$ 100,285,367.00')
  })

  it('does not repeat the value when the abbreviated and precise formats agree', async () => {
    const FiatValue = (await import('.')).default
    // Below $1 `formatCurrency` already shows both decimals, so there is no extra precision to
    // announce — a second copy would duplicate the figure for text selection and `getByText`.
    const { getByText } = render(<FiatValue value={0.35} />)

    expect(getByText((content) => normalizer(content) === '$ 0.35', { normalizer })).toBeInTheDocument()
  })

  it('should render fiat value with precise=true', async () => {
    const FiatValue = (await import('.')).default
    const { getByText } = render(<FiatValue value={100.35} precise />)
    expect(getByText((content) => normalizer(content) === '$ 100', { normalizer })).toBeInTheDocument()
    expect(getByText('.35')).toBeInTheDocument()
  })

  it('should render fiat value with maxLength=3', async () => {
    const FiatValue = (await import('.')).default
    const { getByText } = render(<FiatValue value={100.35} maxLength={3} />)
    expect(getByText((content) => normalizer(content) === '$ 100', { normalizer })).toBeInTheDocument()
  })

  it('should render fiat value with maxLength=3 and precise=true', async () => {
    const FiatValue = (await import('.')).default
    const { getByText } = render(<FiatValue value={100.35} maxLength={3} precise />)
    expect(getByText((content) => normalizer(content) === '$ 100', { normalizer })).toBeInTheDocument()
  })

  it('should render `--` if passed value is null', async () => {
    const FiatValue = (await import('.')).default
    const { getByText } = render(<FiatValue value={null} />)
    expect(getByText('--')).toBeInTheDocument()
  })
})
