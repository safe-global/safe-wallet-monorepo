import type * as React from 'react'
import { Dialog as SheetPrimitive } from '@base-ui/react/dialog'
import { usePopupInitialFocus } from '@safe-global/views/hooks/use-popup-initial-focus'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@safe-global/views/utils/cn'
import { usePortalContainer } from '@safe-global/views/components/ui/ShadcnProvider'
import { overlayVariants } from '@safe-global/views/components/ui/overlay'
import { Button } from '@safe-global/views/components/ui/button'
import { XIcon } from 'lucide-react'

/**
 * Sheet Component
 *
 * Slide-over panel (dialog that slides in from an edge).
 *
 * @see https://ui.shadcn.com/docs/components/base/sheet
 *
 * @example
 * ```tsx
 * <Sheet>
 *   <SheetTrigger render={<Button />}>Open</SheetTrigger>
 *   <SheetContent side="right">
 *     <SheetHeader>
 *       <SheetTitle>Title</SheetTitle>
 *       <SheetDescription>Description</SheetDescription>
 *     </SheetHeader>
 *     Content
 *     <SheetFooter>
 *       <SheetClose render={<Button variant="outline" />}>Close</SheetClose>
 *     </SheetFooter>
 *   </SheetContent>
 * </Sheet>
 * ```
 *
 * @remarks
 * Key Props:
 * - SheetContent: `side` ('top' | 'right' | 'bottom' | 'left'), `variant` ('default' | 'floating'),
 *   `size` ('sm' | 'md' | 'lg' | 'auto' | 'full'), `surface` ('card' | 'paper' | 'muted' | 'raised'), `padding` ('none' | 'md'), `showCloseButton`
 * - SheetHeader / SheetFooter: `divided` (true = full border, 'subtle' = border-border/50)
 * - Root / Trigger / Close: see Base UI dialog
 *
 * @remarks
 * The base keeps its side-scoped `data-[side]:w-*` widths; the `size` tokens layer on top for opt-in
 * widths. `variant="floating"` uses important (`!`) utilities to detach the panel from the viewport edge
 * (margin, rounded corners, no border) — those beat the side-scoped base classes without call-site `!`.
 */

const sheetContentVariants = cva(
  // `data-closed:pointer-events-none` mirrors the guard on SheetOverlay — a closed panel that is
  // still mounted (stuck exit animation) must not intercept clicks either. See SheetOverlay.
  'outline-none bg-background data-closed:pointer-events-none data-open:animate-in data-closed:animate-out data-[side=right]:data-closed:slide-out-to-right-10 data-[side=right]:data-open:slide-in-from-right-10 data-[side=left]:data-closed:slide-out-to-left-10 data-[side=left]:data-open:slide-in-from-left-10 data-[side=top]:data-closed:slide-out-to-top-10 data-[side=top]:data-open:slide-in-from-top-10 data-closed:fade-out-0 data-open:fade-in-0 data-[side=bottom]:data-closed:slide-out-to-bottom-10 data-[side=bottom]:data-open:slide-in-from-bottom-10 fixed z-[var(--z-overlay)] flex flex-col gap-4 bg-clip-padding text-sm shadow-lg transition duration-200 ease-in-out data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:border-r data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:border-l data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b',
  {
    variants: {
      variant: {
        default: '',
        floating:
          'inset-y-3! right-3! h-auto! max-w-[calc(100vw-24px)]! rounded-3xl border-0! shadow-xl overflow-hidden',
      },
      // Widths are data-[side]-scoped so they match the base positioning specificity and actually
      // win for left/right sheets (a plain `w-*` would be beaten by base `data-[side]:*`). Top/bottom
      // sheets take full width via `data-[side]:inset-x-0`, so `size` intentionally only sets side widths.
      size: {
        sm: 'data-[side=left]:w-3/4 data-[side=right]:w-3/4 data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm',
        md: 'data-[side=left]:w-[440px] data-[side=right]:w-[440px] data-[side=left]:max-w-[calc(100vw-24px)] data-[side=right]:max-w-[calc(100vw-24px)]',
        lg: 'data-[side=left]:w-[700px] data-[side=right]:w-[700px] data-[side=left]:max-w-[100vw] data-[side=right]:max-w-[100vw]',
        auto: 'data-[side=left]:w-auto data-[side=right]:w-auto data-[side=left]:max-w-none data-[side=right]:max-w-none',
        full: 'data-[side=left]:w-screen data-[side=right]:w-screen data-[side=left]:max-w-none data-[side=right]:max-w-none',
      },
      surface: {
        card: 'bg-card',
        paper: 'bg-[var(--color-background-paper)]',
        // Recessed surface, a step darker than `bg-card` in both themes so the cards inside stand out.
        muted: 'bg-muted-secondary dark:bg-[var(--color-background-main)]',
        // Dark mode can't lean on a shadow, so it lifts the fill, adds an edge and steps inner cards up
        raised:
          'bg-muted-secondary dark:bg-dialog dark:[--card:var(--muted)] dark:shadow-[inset_0_0_0_1px_var(--color-border-light),inset_0_1px_0_var(--color-elevation-highlight),0_24px_64px_var(--color-elevation-shadow)]',
      },
      padding: {
        none: 'p-0',
        md: 'p-6',
      },
    },
    // Default to `sm` so sheets that don't set `size` keep the original w-3/4 + sm:max-w-sm widths.
    defaultVariants: {
      size: 'sm',
    },
  },
)

const sheetHeaderVariants = cva('gap-1.5 p-4 flex flex-col', {
  variants: {
    divided: {
      true: 'border-b',
      subtle: 'border-b border-border/50',
    },
  },
})

const sheetFooterVariants = cva('gap-2 p-4 mt-auto flex flex-col', {
  variants: {
    divided: {
      true: 'border-t',
      subtle: 'border-t border-border/50',
    },
  },
})

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  const portalContainer = usePortalContainer()
  return <SheetPrimitive.Portal data-slot="sheet-portal" container={portalContainer} {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return <SheetPrimitive.Backdrop data-slot="sheet-overlay" className={cn(overlayVariants(), className)} {...props} />
}

function SheetContent({
  className,
  overlayClassName,
  children,
  side = 'right',
  showCloseButton = true,
  variant,
  size,
  surface,
  padding,
  ref,
  initialFocus,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: 'top' | 'right' | 'bottom' | 'left'
  showCloseButton?: boolean
  overlayClassName?: string
} & VariantProps<typeof sheetContentVariants>) {
  const popupFocus = usePopupInitialFocus(ref, initialFocus)
  return (
    <SheetPortal>
      <SheetOverlay className={overlayClassName} />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={side}
        className={cn(sheetContentVariants({ variant, size, surface, padding }), className)}
        {...props}
        ref={popupFocus.ref}
        initialFocus={popupFocus.initialFocus}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  )
}

function SheetHeader({
  className,
  divided,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof sheetHeaderVariants>) {
  return <div data-slot="sheet-header" className={cn(sheetHeaderVariants({ divided }), className)} {...props} />
}

function SheetFooter({
  className,
  divided,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof sheetFooterVariants>) {
  return <div data-slot="sheet-footer" className={cn(sheetFooterVariants({ divided }), className)} {...props} />
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title data-slot="sheet-title" className={cn('text-foreground font-medium', className)} {...props} />
  )
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  )
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription }
