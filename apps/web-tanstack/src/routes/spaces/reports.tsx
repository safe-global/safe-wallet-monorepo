import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { Route as RootRoute } from '../__root'

// Lazy, so the page's imports stay out of the initial bundle
export const Route = createRoute({
  getParentRoute: () => RootRoute,
  path: '/spaces/reports',
  component: lazyRouteComponent(() => import('@/pages/spaces/reports')),
})
