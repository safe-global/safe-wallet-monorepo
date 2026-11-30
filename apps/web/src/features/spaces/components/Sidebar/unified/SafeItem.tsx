import { useState, type ReactElement } from 'react'
import { X } from 'lucide-react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Button } from '@safe-global/views/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@safe-global/views/components/ui/popover'
import { useSidebar } from '@safe-global/views/components/ui/sidebar'
import FiatValue from '@/components/common/FiatValue'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useVisibleBalances } from '@/hooks/useVisibleBalances'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { getSafeAddress } from './fixtures'
import { SafeList } from './SafeList'
import type { Shell } from './useShell'

type SafeItemProps = {
  shell: Shell
  /** Off where a Back row above already leaves the Safe. */
  isClearable?: boolean
}

/** The picked Safe as its own item. It opens the same Safe list as the switcher, and × goes back to All Safes. */
export const SafeItem = ({ shell, isClearable = true }: SafeItemProps): ReactElement | null => {
  const { pickedSafe, workspace, hasAllSafes } = shell
  const { isMobile, setOpenMobile } = useSidebar()
  const [isOpen, setIsOpen] = useState(false)
  const { safe, safeLoaded } = useSafeInfo()
  const { balances, loaded: isBalanceLoaded } = useVisibleBalances()

  if (!pickedSafe) return null

  const pick = (safe: string | null) => {
    setIsOpen(false)
    if (isMobile) setOpenMobile(false)
    void shell.pickSafe(workspace.id, safe)
  }

  return (
    <div className="flex items-center gap-1 group-data-[collapsible=icon]:p-0" data-testid="unified-safe-item">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              className={cn(
                'flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left outline-hidden',
                css.safeCard,
              )}
              aria-label={`Safe: ${pickedSafe.name}. Switch Safe`}
            />
          }
        >
          <span className="shrink-0">
            <Identicon address={getSafeAddress(pickedSafe.safe)} size={24} />
          </span>
          <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-medium">{pickedSafe.name}</span>
            {safeLoaded && (
              <span className="truncate text-xs text-muted-foreground" data-testid="unified-safe-facts">
                {safe.threshold}/{safe.owners.length} signers
                {isBalanceLoaded && (
                  <>
                    {' · '}
                    <FiatValue value={balances.fiatTotal} />
                  </>
                )}
              </span>
            )}
          </span>
        </PopoverTrigger>
        <PopoverContent side={isMobile ? 'bottom' : 'right'} align="start" className="w-64 p-2">
          <SafeList
            workspace={workspace}
            selected={pickedSafe.safe}
            hasAllSafes={hasAllSafes}
            onPick={pick}
            autoFocus={!isMobile}
          />
        </PopoverContent>
      </Popover>
      {hasAllSafes && isClearable && (
        <Button
          variant="ghost"
          size="icon-xs"
          className="group-data-[collapsible=icon]:hidden"
          aria-label="Back to All Safes"
          onClick={() => pick(null)}
          data-testid="unified-safe-clear"
        >
          <X aria-hidden />
        </Button>
      )}
    </div>
  )
}
