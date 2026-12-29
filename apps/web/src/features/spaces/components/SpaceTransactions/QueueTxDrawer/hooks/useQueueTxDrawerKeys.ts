import { useEffect, useEffectEvent } from 'react'

type Handlers = { onPrevious: () => void; onNext: () => void; onToggleSections: () => void }

const KEYS: Record<string, keyof Handlers> = { j: 'onNext', k: 'onPrevious', e: 'onToggleSections' }

const DRAWER = '[data-queue-tx-drawer]'
const FIELDS = 'input, textarea, select, [role="textbox"], [role="combobox"]'

const isInDrawer = (element: Element): boolean => !!element.closest('[role="dialog"]')?.querySelector(DRAWER)

// An open menu, or a modal dialog or flow over the drawer, owns the keyboard; a non-modal popover doesn't
const hasOverlay = (): boolean =>
  !!document.querySelector('[role="menu"]') ||
  Array.from(document.querySelectorAll('[aria-modal="true"]')).some((dialog) => !dialog.querySelector(DRAWER))

const isShortcutOrHandled = (event: KeyboardEvent): boolean =>
  event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey

/** A key for the drawer: typed with the focus in it, not into a field, and no browser or system shortcut */
const isOwnKey = (event: KeyboardEvent): boolean => {
  if (isShortcutOrHandled(event)) {
    return false
  }
  const target = event.target
  if (!(target instanceof HTMLElement) || !isInDrawer(target)) {
    return false
  }
  return !(target.isContentEditable || target.closest(FIELDS)) && !hasOverlay()
}

/** J and K step through the queue and E expands or collapses every section, while the drawer is open */
export const useQueueTxDrawerKeys = (enabled: boolean, handlers: Handlers): void => {
  const onKey = useEffectEvent((handler: keyof Handlers) => handlers[handler]())

  useEffect(() => {
    if (!enabled) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const handler = KEYS[event.key.toLowerCase()]
      if (!handler || event.shiftKey || !isOwnKey(event)) {
        return
      }
      event.preventDefault()
      onKey(handler)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
