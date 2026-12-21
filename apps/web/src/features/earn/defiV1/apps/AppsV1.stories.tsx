import type { Decorator, Meta, StoryObj } from '@storybook/react'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import type { SafeApp } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import { safeAppsFixtures } from '@safe-global/test/msw/fixtures'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { safeAppsHandlers } from '@/stories/mocks/handlers'
import SafeApps from '@/pages/apps'
import { jobOf, type Job } from './catalogue'
import { DefiV1Context } from '../context'
import { AppsV1Context, type AppsView } from './context'

type Args = { view: AppsView; noSafe: boolean }

const MOCK_TAGS: Record<Job, string[]> = {
  grow: ['DeFi', 'Yield'],
  trade: ['DeFi', 'DEX'],
  pay: ['Payments'],
  govern: ['DAO Tooling', 'Security'],
  build: ['Infrastructure'],
  more: [],
}

const SAFE_APPS: SafeApp[] = safeAppsFixtures.mainnet.map((app) => ({
  ...app,
  tags: [...new Set([...app.tags, ...MOCK_TAGS[jobOf(app)]])],
}))

const CUSTOM_APP = {
  ...SAFE_APPS[0],
  id: -1,
  name: 'Payroll tool',
  description: 'Our own payroll app',
  url: 'https://payroll.example',
  iconUrl: '',
  tags: [],
  features: [],
} as SafeApp

const mockStory = (query: Record<string, string> = {}) =>
  createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    layout: 'fullPage',
    pathname: '/apps',
    query,
    features: { earn: true },
    shadcn: true,
    store: { safeApps: { '1': { pinned: [24, 1, 58], opened: [24, 1] } } },
  })

const setup = mockStory()
const sharedSetup = mockStory({ app: '24', chain: 'eth' })
const sharedParameters = {
  ...sharedSetup.parameters,
  msw: { handlers: [...safeAppsHandlers(SAFE_APPS), ...sharedSetup.parameters.msw.handlers] },
}

const withPrototype: Decorator<Args> = (Story, { args }) => (
  <DefiV1Context.Provider value={{ framing: 'treasury', nudge: 'off', plan: 'free', scope: 'safe' }}>
    <AppsV1Context.Provider value={{ view: args.view, customApps: [CUSTOM_APP], noSafe: args.noSafe }}>
      <Story />
    </AppsV1Context.Provider>
  </DefiV1Context.Provider>
)

/**
 * DES-201 prototype: the production Apps page as cards. Deposit, Swap and Bridge and the featured apps sit on
 * top, apps open in a drawer, and custom apps get their own tab. Popularity numbers and one-liners are mock data.
 */
const meta = {
  title: 'Prototypes/Apps V1',
  parameters: {
    layout: 'fullscreen',
    ...setup.parameters,
    msw: { handlers: [...safeAppsHandlers(SAFE_APPS), ...setup.parameters.msw.handlers] },
  },
  decorators: [setup.decorator, withPrototype],
  args: { view: 'grid', noSafe: false },
  argTypes: { view: { control: 'inline-radio', options: ['grid', 'table'] } },
  render: () => <SafeApps />,
} satisfies Meta<Args>

export default meta
type Story = StoryObj<typeof meta>

export const Cards: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByTestId('app-card-built-in-treasury')
    await canvas.findByTestId('featured-24')
    await canvas.findByTestId('app-tile-1')
  },
}

/** Picking a purpose narrows the list to that section and hides the shortcuts and Featured. */
export const FilteredByPurpose: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByTestId('purpose-grow'))
    await waitFor(() => expect(canvas.queryByTestId('featured-apps')).toBeNull())
    await canvas.findByTestId('app-tile-1')
    await expect(canvas.queryByTestId('app-tile--1')).toBeNull()
  },
}

/** Swap opens on its own, with no tabs to switch to Deposit or Bridge. */
export const SwapDialog: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByTestId('app-card-built-in-swap'))
    const dialog = await within(canvasElement.ownerDocument.body).findByTestId('quick-action-dialog')
    await expect(dialog).toBeVisible()
    await expect(within(dialog).queryByRole('tablist')).toBeNull()
  },
}

export const Table: Story = {
  args: { view: 'table' },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Grow idle funds')
  },
}

export const CustomAppsTab: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByTestId('apps-tab-custom'))
    await canvas.findByTestId('app-tile--1')
  },
}

/** Removing a custom app asks first. */
export const RemoveCustomApp: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await canvas.findByTestId('apps-tab-custom'))
    await userEvent.click(await canvas.findByTestId('remove--1'))
    await body.findByTestId('remove-custom-app-dialog')
  },
}

/** A shared link, /apps?app=24&chain=eth, lands on the Apps page with the app's drawer open. */
export const SharedLink: Story = {
  parameters: sharedParameters,
  decorators: [sharedSetup.decorator],
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByTestId('app-preview')
    await body.findByTestId('preview-open-app')
    await body.findByTestId('app-support')
  },
}

/** The same link for someone without a Safe: create one or try the demo instead of opening the app. */
export const SharedLinkNoSafe: Story = {
  args: { noSafe: true },
  parameters: sharedParameters,
  decorators: [sharedSetup.decorator],
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByTestId('preview-create-safe')
    await body.findByTestId('preview-try-demo')
  },
}
