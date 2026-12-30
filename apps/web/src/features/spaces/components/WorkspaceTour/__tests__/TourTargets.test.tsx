import '@/tests/storybook-setup'
import { composeStories } from '@storybook/react'
import type { HttpHandler } from 'msw'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { AppRoutes } from '@/config/routes'
import * as chainHooks from '@/hooks/useChains'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import { server } from '@/tests/server'
import { fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import * as stories from '../WorkspaceTour.stories'
import { TOUR_STEPS } from '../constants'
import type { TourStep } from '../types'

let mockPathname = ''
jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  usePathname: () => mockPathname,
}))

// The flags the tour's pages need, all enabled on every chain in production.
const TOUR_PAGE_FEATURES = [FEATURES.WORKSPACE_TOUR, FEATURES.WORKSPACES_ADDRESS_BOOK_V2, FEATURES.PRIVATE_ADDRESS_BOOK]

class NoopIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}

const { OnDashboard, OnSafeAccounts, OnSafeAccountsWhenEmpty, OnAddressBook, OnSettings } = composeStories(stories)

type Page = { name: string; story: typeof OnDashboard }

const PAGES: Record<string, Page[]> = {
  [AppRoutes.spaces.index]: [{ name: 'Dashboard', story: OnDashboard }],
  [AppRoutes.spaces.safeAccounts]: [
    { name: 'Safe accounts', story: OnSafeAccounts },
    { name: 'empty Safe accounts', story: OnSafeAccountsWhenEmpty },
  ],
  [AppRoutes.spaces.addressBook]: [{ name: 'Address book', story: OnAddressBook }],
  [AppRoutes.spaces.settingsGeneral]: [{ name: 'Settings', story: OnSettings }],
}

const cases = TOUR_STEPS.flatMap((step) => (PAGES[step.route] ?? []).map((page) => ({ step, ...page })))

const waitForElement = (selector: string) =>
  waitFor(() => {
    const element = document.querySelector(selector)
    if (!element) {
      throw new Error(`Nothing on the page matches ${selector}`)
    }
    return element
  })

const findTargets = async (step: TourStep) => {
  if (step.tabToClick) {
    fireEvent.click(await waitForElement(step.tabToClick))
  }
  if (step.anchor) {
    await waitForElement(step.anchor)
  }
  if (step.sidebarItem) {
    await waitForElement(step.sidebarItem)
  }
}

describe('Workspace tour targets', () => {
  beforeAll(() => {
    // jsdom has no IntersectionObserver; the Safe rows use one to load their details lazily.
    window.IntersectionObserver = NoopIntersectionObserver as unknown as typeof IntersectionObserver
    const { useHasFeature } = chainHooks
    jest.spyOn(chainHooks, 'useHasFeature').mockImplementation((feature) => {
      const isChainFeature = useHasFeature(feature)
      return TOUR_PAGE_FEATURES.includes(feature) || isChainFeature
    })
  })

  it('has a page for every step', () => {
    const routesWithoutPage = TOUR_STEPS.map(({ route }) => route).filter((route) => !PAGES[route])

    expect(routesWithoutPage).toEqual([])
  })

  it.each(cases)('step "$step.id" finds its targets on the real $name page', async ({ step, story: Story }) => {
    mockPathname = step.route
    server.use(...(Story.parameters.msw as { handlers: HttpHandler[] }).handlers)
    await Story.load()
    render(<Story />, { routerProps: { pathname: step.route, query: { spaceId: MOCK_SPACE_ID } } })

    expect(await screen.findByTestId('workspace-tour-welcome')).toBeVisible()
    await findTargets(step)
  })
})
