import { typographyVariants } from './typography'

describe('typographyVariants', () => {
  it('does not emit negative tracking classes', () => {
    const variants = [
      'h1',
      'h2',
      'h3',
      'h4',
      'paragraph-large',
      'paragraph-large-bold',
      'paragraph',
      'paragraph-small',
      'paragraph-mini',
    ] as const

    for (const variant of variants) {
      expect(typographyVariants({ variant })).not.toContain('tracking-[-')
    }
  })

  it.each([
    ['supporting', 'text-[var(--color-primary-light)]'],
    ['subtle', 'text-[var(--color-text-secondary)]'],
    ['strong', 'text-[var(--color-text-primary)]'],
    ['destructive', 'text-destructive'],
  ] as const)('maps color %s to %s', (color, className) => {
    expect(typographyVariants({ color }).split(' ')).toContain(className)
  })
})
