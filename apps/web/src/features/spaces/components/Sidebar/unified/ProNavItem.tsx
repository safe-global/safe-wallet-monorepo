import { useId, useState, type ReactElement } from 'react'
import Link from 'next/link'
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from '@safe-global/views/components/ui/sidebar'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@safe-global/views/components/ui/hover-card'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import type { Role } from './scenario'
import { PLAN_NAMES, type ShellHref, type ShellPage } from './shellPages'

type ProNavItemProps = {
  page: ShellPage
  /** Overrides the page's own label and description, for a row that stands for two pages. */
  label?: string
  what?: string
  href: ShellHref
  isActive: boolean
  role: Role
}

/** A locked item. Always a real link, never `disabled`, so keyboards and screen readers reach it on every plan. */
export const ProNavItem = ({
  page,
  label = page.label,
  what = page.what ?? '',
  href,
  isActive,
  role,
}: ProNavItemProps): ReactElement => {
  const planName = page.plan ? PLAN_NAMES[page.plan] : 'Pro'
  const { isMobile, setOpenMobile } = useSidebar()
  const descriptionId = useId()
  const [isOpen, setIsOpen] = useState(false)

  const button = (
    <SidebarMenuButton
      size="lg"
      isActive={isActive}
      className={cn('h-9 gap-3 text-muted-foreground', css.sidebarInteractive, css.sidebarNavItem)}
      render={<Link href={href} aria-describedby={descriptionId} />}
      onClick={() => isMobile && setOpenMobile(false)}
      data-testid={`unified-pro-item-${page.key}`}
    >
      <div className={cn('opacity-60', isActive && css.activeIcon)}>
        <page.icon />
      </div>
      <span className="truncate group-data-[collapsible=icon]:hidden">{label}</span>
      {/* Quiet until hovered: "Pro" in the row, the exact plan in the card. */}
      <span className={cn('ml-auto group-data-[collapsible=icon]:hidden', css.planTag, css.hoverTag)} aria-hidden>
        Pro
      </span>
    </SidebarMenuButton>
  )

  return (
    <SidebarMenuItem>
      <span id={descriptionId} className="sr-only">
        On the {planName} plan, not on yours. {what} Opens a read-only preview.
      </span>
      <HoverCard open={isOpen} onOpenChange={setIsOpen}>
        {/* The preview card opens on hover only, so keyboard focus opens it here. */}
        <HoverCardTrigger
          delay={250}
          render={button}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setIsOpen(true)}
          onBlur={() => setIsOpen(false)}
          onKeyDown={(event) => event.key === 'Escape' && setIsOpen(false)}
        />
        {/* Three things: the name and its plan, one line on what you get, one way in. */}
        <HoverCardContent side="right" align="start" sideOffset={8} className="flex w-64 flex-col gap-3 p-3">
          <span className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">{label}</span>
            <span className={css.planTag}>{planName}</span>
          </span>
          <p className="text-sm leading-5 text-muted-foreground">{what}</p>
          {role === 'admin' ? (
            <span className="flex items-center gap-2">
              <Button size="2xs" nativeButton={false} render={<Link href={href} />}>
                Try it free
              </Button>
              <span className="text-xs text-muted-foreground">30 days, no card</span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Ask an admin to try it free.</span>
          )}
        </HoverCardContent>
      </HoverCard>
    </SidebarMenuItem>
  )
}
