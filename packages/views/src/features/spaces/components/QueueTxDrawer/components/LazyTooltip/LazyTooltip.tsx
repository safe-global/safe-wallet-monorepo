import { cloneElement, useRef, useState, type HTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'

type TriggerElement = ReactElement<HTMLAttributes<HTMLElement>>

type LazyTooltipProps = {
  /** The trigger's element, such as a focusable span */
  render: TriggerElement
  children: ReactNode
  content: ReactNode
  contentClassName?: string
}

/**
 * A tooltip whose trigger sets up hover and focus tracking only once the pointer or the focus first reaches it, not for
 * every party the drawer renders. Arming by hover only sets it up: the tooltip opens as the pointer moves on, after the
 * usual delay. Base UI does that setup in the trigger itself, so the trigger can't stay mounted while it arms.
 */
const LazyTooltip = ({ render, children, content, contentClassName }: LazyTooltipProps): ReactElement => {
  const [armed, setArmed] = useState(false)
  // Arming by focus remounts the trigger, so give the focus back to it, once, and the tooltip opens from that focus
  const pendingFocus = useRef(false)
  const refocus = (node: HTMLElement | null) => {
    if (!node || !pendingFocus.current) {
      return
    }
    pendingFocus.current = false
    node.focus()
  }

  if (!armed) {
    return cloneElement(
      render,
      {
        onPointerEnter: () => setArmed(true),
        onFocus: () => {
          pendingFocus.current = true
          setArmed(true)
        },
      },
      children,
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger ref={refocus} render={render}>
        {children}
      </TooltipTrigger>
      <TooltipContent className={contentClassName}>{content}</TooltipContent>
    </Tooltip>
  )
}

export default LazyTooltip
