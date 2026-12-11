import type { ReactElement } from 'react'
import { useRouter } from 'next/router'
import { AppRoutes } from '@/config/routes'
import { useIsSignedIn } from '@/hooks/useIsSignedIn'
import { ProPreview } from './ProPreview'

/**
 * The real Workspace pages need sign-in, so signed out the prototype shows a stand-in that names them. Transactions
 * is the exception: the prototype shows the shipped page there, on mock data in Storybook.
 */
export const ShellStandIn = ({ children }: { children: ReactElement }): ReactElement => {
  const isSignedIn = useIsSignedIn()
  const { pathname } = useRouter()
  return isSignedIn || pathname === AppRoutes.spaces.transactions ? children : <ProPreview />
}
