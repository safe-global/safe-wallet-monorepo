import * as React from 'react'
import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@safe-global/views/utils/cn'

/**
 * Button Component
 *
 * Displays a button or a component that looks like a button.
 *
 * @see https://ui.shadcn.com/docs/components/base/button
 *
 * @example
 * ```tsx
 * <Button variant="outline">Button</Button>
 * ```
 *
 * @remarks
 * Key Props:
 * - `variant` ('default' | 'outline' | 'outline-foreground' | 'outline-flat' | 'outline-strong' | 'secondary' | 'ghost' | 'ghost-muted' | 'ghost-faint' | 'ghost-underline' | 'ghost-destructive' | 'destructive' | 'surface' | 'row-hover-primary' | 'dashed')
 *   `ghost-muted`: the Figma Ghost, muted at rest; `ghost` keeps the foreground
 * - `size` ('default' | '2xs' | 'xs' | 'sm' | 'sm-roomy' | 'sm-tight' | 'sm-narrow' | 'sm-wide' | 'inline' | 'compact' | 'lg' | 'action' | 'submit' | 'xl' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-circle' | 'chip')
 * - `weight` ('medium' | 'semibold')
 * - `accentIcon` (boolean): brand-green icon on a primary CTA
 * - `uppercase` (boolean)
 * - `render`
 * - `className`
 */

const buttonVariants = cva(
  "focus-visible:border-ring cursor-pointer focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 rounded-md border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-[3px] aria-invalid:ring-[3px] [&_svg:not([class*='size-'])]:size-4 inline-flex items-center justify-center whitespace-nowrap transition-all disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [&_svg]:pointer-events-none shrink-0 [&_svg]:shrink-0 outline-none group/button select-none",
  {
    variants: {
      variant: {
        // NB dark disabled: opacity-50 alone still reads as an actionable green (#12ff80) pill,
        // so the filled primary swaps to the muted surface — mirroring how light mode grays out.
        default:
          // Disabled: solid muted pill in BOTH modes (light previously fell back to 50%-opacity
          // black, which read as a broken gray button next to the dark mode treatment).
          'bg-primary text-primary-foreground hover:bg-primary/80 disabled:bg-muted disabled:text-muted-foreground aria-disabled:bg-muted aria-disabled:text-muted-foreground disabled:[&_svg]:text-muted-foreground aria-disabled:[&_svg]:text-muted-foreground dark:[&_svg]:text-black dark:disabled:bg-muted dark:disabled:text-muted-foreground dark:aria-disabled:bg-muted dark:aria-disabled:text-muted-foreground dark:disabled:[&_svg]:text-muted-foreground dark:aria-disabled:[&_svg]:text-muted-foreground',
        // Transparent fill: it reads via the `border-border` hairline + `shadow-xs`, so it works on
        // the page background, cards and dialogs alike. Hover/open use a translucent `foreground`
        // tint rather than `bg-muted` — `--muted` (#f5f5f5) is a 1-value delta from the page
        // background (#f4f4f4) and identical to a `bg-muted` panel, so a surface-coloured hover
        // would be invisible on exactly the surfaces this variant is meant for.
        outline:
          'border-border bg-transparent hover:bg-foreground/[0.06] hover:text-foreground dark:border-border aria-expanded:bg-foreground/[0.06] aria-expanded:text-foreground shadow-xs',
        // Hover darkens via the `secondary-hover` token: `bg-secondary/80` lightened instead, since
        // `--secondary` (#f5f5f5) is lighter than the white surfaces this variant sits on.
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary-hover aria-expanded:bg-secondary-hover aria-expanded:text-secondary-foreground',
        ghost:
          'hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground',
        // Underlines on hover instead of filling; dark mode keeps a faint fill.
        'ghost-underline': 'hover:text-foreground hover:underline dark:hover:bg-muted/50',
        // A dialog's close ✕: border-grey at rest.
        'ghost-faint':
          'text-[var(--color-border-main)] hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground',
        // `outline` that sets its own text colour, for surfaces with muted text such as alerts.
        'outline-foreground':
          'border-border bg-transparent text-foreground hover:bg-foreground/[0.06] hover:text-foreground dark:border-border aria-expanded:bg-foreground/[0.06] aria-expanded:text-foreground shadow-xs',
        // A select-like trigger: no shadow, solid `muted` hover.
        'outline-flat':
          'border-border bg-transparent text-foreground hover:bg-muted hover:text-foreground dark:border-border aria-expanded:bg-muted aria-expanded:text-foreground',
        // `outline` with the darker light-mode hairline.
        'outline-strong':
          'border-[var(--color-border-main)] bg-transparent hover:bg-foreground/[0.06] hover:text-foreground dark:border-border aria-expanded:bg-foreground/[0.06] aria-expanded:text-foreground shadow-xs',
        // Remove/clear affordance that sits inside the thing it deletes (a card's corner ✕ or
        // trash). Reads as quiet secondary text at rest and only resolves to `destructive` under
        // the cursor, so a row of them does not turn a form into a wall of red. Pair with
        // `size="icon-circle"` for the round disc the hover tint paints.
        'ghost-destructive':
          'text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20',
        // Figma's Ghost reads muted at rest; `ghost` keeps the foreground for the 130+ existing icon buttons.
        'ghost-muted':
          'text-muted-foreground hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground',
        destructive:
          'bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30',
        // Card-surface CTA: reads as a raised card on a coloured/promo surface (Earn/Stake/
        // Add-funds style). Same border+shadow as outline, filled with the `card` token
        // instead of the page background. Replaces per-call `bg-card`/`bg-[--color-background-paper]`.
        surface: 'border-border bg-card text-card-foreground hover:bg-muted hover:text-foreground shadow-xs',
        // A table row's main action inside a `group/transaction` row: outline at rest, the filled primary while the row is hovered.
        'row-hover-primary':
          'border-border bg-transparent hover:bg-foreground/[0.06] hover:text-foreground shadow-xs group-hover/transaction:enabled:border-transparent group-hover/transaction:enabled:bg-primary group-hover/transaction:enabled:text-primary-foreground group-hover/transaction:enabled:shadow-none group-hover/transaction:enabled:hover:bg-primary/80',
        // An empty slot to fill (a contact's "+ Add tag"): outline's hover on a dashed, muted hairline.
        dashed:
          'border-border border-dashed bg-transparent text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground aria-expanded:bg-foreground/[0.06] aria-expanded:text-foreground',
      },
      size: {
        default:
          'h-9 gap-1.5 px-4 in-data-[slot=button-group]:rounded-md has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
        sm: 'h-8 gap-1 px-4 in-data-[slot=button-group]:rounded-sm has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5',
        // `sm`'s box with the 12px label scale: for secondary controls that sit beside body text
        // (a section header's "Expand all"/"Collapse all") and should not compete with it.
        xs: "h-8 gap-1 px-4 text-xs in-data-[slot=button-group]:rounded-sm [&_svg:not([class*='size-'])]:size-3",
        // 24px with the 12px label: a persistent per-row action in a dense table that must not outweigh the row.
        '2xs': "h-6 gap-1 px-2.5 text-xs in-data-[slot=button-group]:rounded-sm [&_svg:not([class*='size-'])]:size-3",
        // `sm` with the default icon gap.
        'sm-roomy': 'h-8 gap-1.5 px-4 in-data-[slot=button-group]:rounded-sm',
        // `sm` at three other paddings, for compact toolbars and text actions.
        'sm-tight': 'h-8 gap-1 px-2 in-data-[slot=button-group]:rounded-sm',
        'sm-narrow': 'h-8 gap-1 px-2.5 in-data-[slot=button-group]:rounded-sm',
        'sm-wide': 'h-8 gap-1 px-6 in-data-[slot=button-group]:rounded-sm',
        // Takes its height from the content, to sit inside an input.
        inline: 'gap-1 px-4 in-data-[slot=button-group]:rounded-sm',
        // Narrow sides at the default height: an icon, alone or with a short label.
        compact: 'h-9 gap-2 px-2',
        lg: 'h-10 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3',
        // Prominent call-to-action pill: use for the main action(s) of a surface
        // (Send/Receive/Swap, Confirm/Execute, Save settings, Filter/Export). Pair
        // with variant="default" for the primary action and variant="secondary" for
        // secondary actions so they share one height, padding, and icon size.
        //
        // `h-9` on purpose — the same height as `default`; the wider px-6 and larger icon are what
        // set an action apart, not a taller box. Only the deliberate exceptions run at 40px (`lg`)
        // or 48px (`xl`), so reach for those rather than overriding a height here.
        action: "h-9 gap-2 px-6 [&_svg:not([class*='size-'])]:size-5",
        // Modal / flow / settings submit button: the action pill plus a stable minimum width so
        // the label can swap (e.g. "Execute" → spinner) without the button resizing. Replaces the
        // per-call magic min-w-[82/112/114/122px]. In a tx flow it shares one row with the Back
        // button at every width (see TxCardActions), so never make it full-width. Same `h-9` as
        // `action` — a dialog footer should not be taller than the CTA it mirrors on the page.
        submit: "h-9 gap-2 px-6 min-w-[7rem] [&_svg:not([class*='size-'])]:size-5",
        // Full-screen onboarding / flow footer CTA: the taller 48px scale used by the Spaces
        // onboarding Back/Continue buttons. Use via the OnboardingFooter preset, which shares one
        // row between them and stacks only when a long label leaves no room.
        xl: 'h-12 gap-2 px-6',
        icon: 'size-9',
        'icon-xs': "size-6 in-data-[slot=button-group]:rounded-sm [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-8 in-data-[slot=button-group]:rounded-sm',
        // 24px disc around a 16px glyph: the icon-button geometry the design system uses for a
        // control tucked into a corner. `icon-xs` shares the box but keeps the square-ish radius
        // and a 12px glyph, which reads as a different control.
        'icon-circle': "size-6 rounded-full [&_svg:not([class*='size-'])]:size-4",
        chip: 'h-8 gap-1.5 px-2 text-xs in-data-[slot=button-group]:rounded-sm',
      },
      weight: {
        medium: '',
        semibold: 'font-semibold',
      },
      uppercase: {
        true: 'uppercase',
      },
      // Brand-green icon on a primary CTA (Safe Pro "Start free access" pattern).
      accentIcon: {
        true: '[&_svg]:text-icon-brand dark:[&_svg]:text-primary-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      weight: 'medium',
    },
  },
)

type ButtonProps = ButtonPrimitive.Props & VariantProps<typeof buttonVariants>
type AnchorRenderElement = React.ReactElement<React.ComponentPropsWithoutRef<'a'>, 'a'>
type AnchorButtonProps = React.ComponentPropsWithoutRef<'a'> & {
  'data-slot': string
}

const isAnchorRender = (render: ButtonProps['render']): render is AnchorRenderElement => {
  return React.isValidElement<Record<string, unknown>>(render) && (render.type === 'a' || 'href' in render.props)
}

const preventDisabledActivation = (event: React.MouseEvent<HTMLAnchorElement>) => event.preventDefault()

function Button({
  className,
  variant = 'default',
  size = 'default',
  weight = 'medium',
  accentIcon,
  uppercase,
  render,
  nativeButton,
  disabled,
  focusableWhenDisabled,
  ...props
}: ButtonProps) {
  const buttonClassName = cn(buttonVariants({ variant, size, weight, accentIcon, uppercase, className }))

  if (isAnchorRender(render)) {
    const anchorProps = props as React.ComponentPropsWithoutRef<'a'>
    // An `<a>` ignores `disabled`, so mirror base-ui's non-native button contract instead. Spread
    // conditionally: cloneElement treats an explicit `undefined` as an override, which would wipe an
    // `onClick` living on the render element itself.
    const disabledAnchorProps = disabled
      ? { 'aria-disabled': true, tabIndex: -1, onClick: preventDisabledActivation }
      : undefined

    const clonedAnchorProps: AnchorButtonProps = {
      ...anchorProps,
      'data-slot': 'button',
      className: cn(buttonClassName, render.props.className),
      ...disabledAnchorProps,
    }

    return React.cloneElement(render, clonedAnchorProps)
  }

  return (
    <ButtonPrimitive
      data-slot="button"
      className={buttonClassName}
      render={render}
      nativeButton={nativeButton ?? !render}
      disabled={disabled}
      focusableWhenDisabled={focusableWhenDisabled}
      {...props}
    />
  )
}

export { Button, buttonVariants }
