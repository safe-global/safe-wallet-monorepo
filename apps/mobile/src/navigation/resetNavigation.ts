import { CommonActions, type NavigationState } from 'expo-router/react-navigation'

export interface ResetRoute {
  name: string
  params?: object
}

export interface ResettableNavigation {
  getState(): NavigationState | undefined
  getParent(): ResettableNavigation | undefined
  dispatch(action: ReturnType<typeof CommonActions.reset>): void
}

const findNavigatorWithRoute = (navigation: ResettableNavigation, routeName: string) => {
  let current: ResettableNavigation | undefined = navigation
  while (current) {
    const state = current.getState()
    if (state?.routeNames.includes(routeName)) {
      return { navigator: current, state }
    }
    current = current.getParent()
  }
  return undefined
}

/**
 * Replaces the routes of the navigator that owns `routes[0]`, focusing the last route.
 *
 * Since expo-router 58, a RESET action must carry a complete navigation state, so a payload with
 * only `routes` is ignored. This keeps the navigator's key, route names and key sequence from its
 * current state and lets the router mint keys for the new routes.
 *
 * @param navigation - Any navigation object at or below the navigator that owns the routes.
 * @param routes - The new routes, bottom first. All must belong to the same navigator.
 * @throws Error when no navigator up the tree has a screen named `routes[0].name`.
 */
export function resetNavigation(navigation: ResettableNavigation, routes: [ResetRoute, ...ResetRoute[]]) {
  const target = findNavigatorWithRoute(navigation, routes[0].name)
  if (!target) {
    throw new Error(`resetNavigation: no navigator has a screen named "${routes[0].name}"`)
  }

  target.navigator.dispatch(
    CommonActions.reset({
      ...target.state,
      index: routes.length - 1,
      routes,
      stale: false,
    }),
  )
}
