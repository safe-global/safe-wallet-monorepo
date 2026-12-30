import type { NavigationState } from 'expo-router/react-navigation'
import { resetNavigation, type ResettableNavigation } from './resetNavigation'

const makeState = (key: string, routeNames: string[]): NavigationState =>
  ({
    key,
    index: 0,
    routeNames,
    routes: [{ key: `${routeNames[0]}-1`, name: routeNames[0] }],
    routeKeySeq: 7,
    stale: false,
    type: 'stack',
    preloadedRoutes: [],
  }) as unknown as NavigationState

const makeNavigation = (state: NavigationState | undefined, parent?: ResettableNavigation) => ({
  getState: () => state,
  getParent: () => parent,
  dispatch: jest.fn(),
})

describe('resetNavigation', () => {
  const rootState = makeState('root', ['onboarding', '(tabs)', '(import-accounts)'])
  const nestedState = makeState('import', ['index', 'form', 'signers'])

  it('resets the parent navigator that owns the route with a complete state', () => {
    const root = makeNavigation(rootState)
    const nested = makeNavigation(nestedState, root)

    resetNavigation(nested, [{ name: '(tabs)' }])

    expect(nested.dispatch).not.toHaveBeenCalled()
    expect(root.dispatch).toHaveBeenCalledWith({
      type: 'RESET',
      payload: {
        ...rootState,
        index: 0,
        routes: [{ name: '(tabs)' }],
        stale: false,
      },
    })
  })

  it('focuses the last route when given several routes', () => {
    const root = makeNavigation(rootState)

    resetNavigation(root, [{ name: '(tabs)' }, { name: 'onboarding', params: { from: 'test' } }])

    expect(root.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          key: 'root',
          index: 1,
          routes: [{ name: '(tabs)' }, { name: 'onboarding', params: { from: 'test' } }],
        }),
      }),
    )
  })

  it('throws when no navigator has the route', () => {
    const root = makeNavigation(rootState)
    const nested = makeNavigation(nestedState, root)

    expect(() => resetNavigation(nested, [{ name: 'missing' }])).toThrow('no navigator has a screen named "missing"')
  })

  it('skips a navigator without state', () => {
    const root = makeNavigation(rootState)
    const nested = makeNavigation(undefined, root)

    resetNavigation(nested, [{ name: 'onboarding' }])

    expect(root.dispatch).toHaveBeenCalledTimes(1)
  })
})
