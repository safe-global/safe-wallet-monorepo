import type * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@safe-global/views/utils/cn'

/**
 * Card Component
 *
 * Displays a card with header, content, and footer.
 *
 * @see https://ui.shadcn.com/docs/components/base/card
 *
 * @example
 * ```tsx
 * <Card>
 *   <CardHeader>
 *     <CardTitle>Title</CardTitle>
 *     <CardDescription>Description</CardDescription>
 *   </CardHeader>
 *   <CardContent><p>Content</p></CardContent>
 *   <CardFooter><p>Footer</p></CardFooter>
 * </Card>
 * ```
 *
 * @remarks
 * Key Props:
 * - Card: `as`, `size` ('default' | 'sm' | 'lg' | 'none' | 'offer'),
 *   `variant` ('default' | 'outlined' | 'muted' | 'muted-secondary' | 'brand'),
 *   `surface` ('default' | 'sunken', default 'default'), `radius` ('lg' | 'lg-xl' | 'xl' | 'none', default 'lg'),
 *   `selected` (mint border + shadow for a picked option), `elevated` (shadow only, for the one card that stands out),
 *   `bordered` (the standard `border-border` outline on top of any fill variant),
 *   `highlightOnHover` (card surface, a 2px stroke and `shadow-lg` on hover and focus-within, matching `selected`),
 *   `shadowOnHover` (no resting shadow, `shadow-lg` on hover and focus-within; overrides `selected`'s shadow),
 *   `className` (layout-only: w-*, margins, flex/grid)
 * - CardHeader / CardTitle / CardDescription / CardAction / CardContent / CardFooter: `className`
 *
 * `className` is layout-only. Padding, gap, radius, background and borders belong to `size`/`variant`/`radius`.
 * The Card-family ESLint guard enforces this.
 *
 * Figma: https://www.figma.com/design/trBVcpjZslO63zxiNUI9io/?node-id=179:29234
 *
 * Intentional differences from Figma:
 * - gap-6/gap-4: Figma has no gap (slots handle spacing), code adds default for DX
 * - py-6/py-4: Figma has no padding, code adds default for DX
 *
 * Changelog:
 * - 2026-01-29: Removed shadow-xs and ring-1 to match Figma (no elevation/border)
 * - 2026-07-10: Added `size="lg"` (gap-8/py-8, slot px-8); flipped the default `radius` xl→lg (`--radius-lg`, 16px)
 * - 2026-08-25: Added `surface="sunken"` (bg-surface-sunken) for inset cards nested on the page surface;
 *   orthogonal to `variant`, so it composes with `outlined`
 * - 2026-09-02: Added `variant="muted-secondary"` (bg-muted-secondary) from the Figma DS, for plan cards
 * - 2026-09-02: Added `radius="lg-xl"` (rounded-lg-xl, 20px) from the Figma DS, for plan cards
 * - 2026-09-09: Added `variant="brand"` (mint gradient over muted-secondary) for Safe Pro entry points
 * - 2026-09-09: Added `selected` (2px mint border + shadow-lg; transparent border when false) for a picked option
 * - 2026-09-21: Added `elevated` (shadow-lg without the selection border) for the current plan card
 * - 2026-09-28: Added `size="offer"` (28px top, 24px bottom) for the plan cards
 * - 2026-10-05: Added `bordered` (standard `border-border` outline that keeps the fill variant) for the plan cards
 * - 2026-10-05: Added `highlightOnHover` (card surface on hover and focus-within) for the plan cards
 * - 2026-10-07: `highlightOnHover` adds a 2px stroke (border + inset ring, `foreground/25`, `/40` in dark) and `shadow-lg`, matching `selected` without shifting content
 * - 2026-10-13: Added `shadowOnHover` for the current plan card
 */
const cardVariants = cva(
  'bg-card text-card-foreground overflow-hidden text-sm has-[>img:first-child]:pt-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl group/card flex flex-col',
  {
    variants: {
      variant: {
        default: '',
        outlined: 'border border-border',
        muted: 'bg-muted',
        /* For a card nested inside a `muted` one. Translucent on purpose: over `muted` it resolves to
           the design's #fafafa in light mode, and in dark mode it keeps stepping toward the dialog
           surface instead of hard-coding a hex that would flip the nesting. */
        'muted-nested': 'bg-card/50',
        'muted-secondary': 'bg-muted-secondary',
        brand:
          'bg-muted-secondary bg-[linear-gradient(90deg,color-mix(in_srgb,var(--mint)_40%,var(--muted-secondary)),color-mix(in_srgb,var(--mint)_8%,var(--muted-secondary)))]',
      },
      surface: {
        default: '',
        sunken: 'bg-surface-sunken',
      },
      size: {
        default: 'gap-6 py-6',
        sm: 'gap-4 py-4',
        lg: 'gap-8 py-8',
        none: 'gap-0 py-0',
        offer: 'gap-0 pt-7 pb-6',
      },
      radius: {
        lg: 'rounded-lg',
        'lg-xl': 'rounded-lg-xl',
        xl: 'rounded-xl',
        none: 'rounded-none',
      },
      selected: {
        true: 'border-2 border-mint shadow-lg',
        false: 'border-2 border-transparent',
      },
      elevated: {
        true: 'shadow-lg',
        false: '',
      },
      bordered: {
        true: 'border border-border',
        false: '',
      },
      highlightOnHover: {
        true: [
          'transition-[background-color,border-color,box-shadow] duration-200 motion-reduce:transition-none',
          'hover:bg-card hover:border-foreground/25 hover:ring-1 hover:ring-inset hover:ring-foreground/25 hover:shadow-lg',
          'focus-within:bg-card focus-within:border-foreground/25 focus-within:ring-1 focus-within:ring-inset focus-within:ring-foreground/25 focus-within:shadow-lg',
          'dark:hover:border-foreground/40 dark:hover:ring-foreground/40 dark:focus-within:border-foreground/40 dark:focus-within:ring-foreground/40',
        ],
        false: '',
      },
      shadowOnHover: {
        true: 'shadow-none transition-[background-color,box-shadow] duration-200 hover:shadow-lg focus-within:shadow-lg motion-reduce:transition-none',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      surface: 'default',
      size: 'default',
      radius: 'lg',
    },
  },
)

type CardProps<TElement extends React.ElementType = 'div'> = {
  as?: TElement
} & VariantProps<typeof cardVariants> &
  Omit<React.ComponentPropsWithoutRef<TElement>, 'as' | keyof VariantProps<typeof cardVariants>>

function Card<TElement extends React.ElementType = 'div'>({
  as,
  className,
  size = 'default',
  variant = 'default',
  surface = 'default',
  radius = 'lg',
  selected,
  elevated,
  bordered,
  highlightOnHover,
  shadowOnHover,
  ...props
}: CardProps<TElement>) {
  const Component = as ?? 'div'

  return (
    <Component
      data-slot="card"
      data-size={size}
      data-variant={variant}
      data-surface={surface}
      data-radius={radius}
      className={cn(
        cardVariants({ size, variant, surface, radius, selected, elevated, bordered, highlightOnHover, shadowOnHover }),
        className,
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'gap-1 rounded-t-xl px-6 group-data-[size=sm]/card:px-4 group-data-[size=lg]/card:px-8 group-data-[size=none]/card:px-0 [.border-b]:pb-6 group-data-[size=sm]/card:[.border-b]:pb-4 group-data-[size=lg]/card:[.border-b]:pb-8 group/card-header @container/card-header grid auto-rows-min items-start has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]',
        className,
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-title"
      className={cn('text-base leading-normal font-medium group-data-[size=sm]/card:text-sm', className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-description" className={cn('text-muted-foreground text-sm', className)} {...props} />
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-content"
      className={cn(
        'px-6 group-data-[size=sm]/card:px-4 group-data-[size=lg]/card:px-8 group-data-[size=none]/card:px-0',
        className,
      )}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        'rounded-b-xl px-6 group-data-[size=sm]/card:px-4 group-data-[size=lg]/card:px-8 group-data-[size=none]/card:px-0 [.border-t]:pt-6 group-data-[size=sm]/card:[.border-t]:pt-4 group-data-[size=lg]/card:[.border-t]:pt-8 flex items-center',
        className,
      )}
      {...props}
    />
  )
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent }
