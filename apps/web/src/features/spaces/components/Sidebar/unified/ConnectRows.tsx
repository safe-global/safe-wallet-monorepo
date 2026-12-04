import { useState, type ReactElement } from 'react'
import { Bot, CodeXml } from 'lucide-react'
import { SidebarMenuButton, SidebarMenuItem } from '@safe-global/views/components/ui/sidebar'
import { cn } from '@safe-global/views/utils/cn'
import css from '../styles.module.css'
import { ApiKeyDialog } from './ApiKeyDialog'
import { useShell } from './useShell'

const ROW_CLASS = cn('h-9 gap-3', css.sidebarInteractive, css.sidebarNavItem)

/** The Connect section: ways for code and agents to reach the Workspace's Safes. Safe API opens a key in place. */
export const ConnectRows = (): ReactElement => {
  const shell = useShell()
  const [isApiOpen, setIsApiOpen] = useState(false)
  return (
    <>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          className={ROW_CLASS}
          onClick={() => setIsApiOpen(true)}
          data-testid="unified-connect-api"
        >
          <CodeXml aria-hidden />
          <span className="truncate group-data-[collapsible=icon]:hidden">Safe API</span>
          <span className={cn('ml-auto group-data-[collapsible=icon]:hidden', css.planTag)}>New</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        {/* No page for it yet, so the row says so rather than linking somewhere made up. */}
        <SidebarMenuButton size="lg" className={ROW_CLASS} aria-disabled data-testid="unified-connect-mcp">
          <Bot aria-hidden />
          <span className="truncate group-data-[collapsible=icon]:hidden">Safe MCP</span>
          <span className={cn('ml-auto group-data-[collapsible=icon]:hidden', css.planTag)}>Soon</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <ApiKeyDialog shell={shell} open={isApiOpen} onClose={() => setIsApiOpen(false)} />
    </>
  )
}
