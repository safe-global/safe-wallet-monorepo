import type { Meta, StoryObj } from '@storybook/react'
import { delay, http, HttpResponse, type RequestHandler } from 'msw'
import type { SpaceReport } from '@safe-global/store/gateway/spaceReports'
import {
  ACME_REPORT,
  ACME_REPORT_ALL_READ,
  ACME_REPORT_NO_SAFES,
  ACME_WORKSPACE_NAME,
} from '@safe-global/views/features/spaces/components/Reports/mocks/fixtures'
import { MOCK_SPACE_ID } from '@/stories/mocks/ids'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { createChainData, createChainsPageDataV2 } from '@/stories/mocks/chains'
import { createMockSpace } from '@/stories/mocks/handlers'
import SpaceReportsPage from './Page'

const REPORT_URL = /\/v1\/spaces\/[\w-]+\/reports\/now$/

const chainsPage = createChainsPageDataV2(createChainData())
const ethereum = chainsPage.results.find((chain) => chain.chainId === '1')!
const withBase = {
  ...chainsPage,
  results: [...chainsPage.results, { ...ethereum, chainId: '8453', chainName: 'Base', shortName: 'base' }],
}

const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  authenticated: true,
  pathname: '/spaces/reports',
  query: { spaceId: MOCK_SPACE_ID },
  shadcn: true,
})

// Prepended because MSW answers with the first match: the defaults have neither Base nor this Workspace name
const withReport = (report: RequestHandler) => ({
  ...setup.parameters,
  msw: {
    handlers: [
      report,
      http.get(/\/v2\/chains$/, () => HttpResponse.json(withBase)),
      http.get(new RegExp(`/v1/spaces/${MOCK_SPACE_ID}$`), () =>
        HttpResponse.json({ ...createMockSpace(MOCK_SPACE_ID), name: ACME_WORKSPACE_NAME }),
      ),
      ...setup.parameters.msw.handlers,
    ],
  },
})

const reportHandler = (report: SpaceReport) => http.get(REPORT_URL, () => HttpResponse.json(report))

const meta = {
  title: 'Features/Spaces/Reports/ReportsPage',
  component: SpaceReportsPage,
  args: { spaceId: MOCK_SPACE_ID },
  parameters: withReport(reportHandler(ACME_REPORT_ALL_READ)),
  decorators: [setup.decorator],
} satisfies Meta<typeof SpaceReportsPage>

export default meta
type Story = StoryObj<typeof meta>

/** Every Safe account was read. Export CSV opens the statement; Download CSV saves the file. */
export const Default: Story = {}

/** Payroll on Polygon could not be read: the total leaves it out and the notice offers to try again. */
export const SomeSafesUnavailable: Story = { parameters: withReport(reportHandler(ACME_REPORT)) }

export const NoSafeAccounts: Story = { parameters: withReport(reportHandler(ACME_REPORT_NO_SAFES)) }

/** Skeletons stay on screen: the report never arrives in this story. */
export const Loading: Story = {
  parameters: withReport(
    http.get(REPORT_URL, async () => {
      await delay('infinite')
      return HttpResponse.json(ACME_REPORT)
    }),
  ),
  tags: ['skip-visual-test'],
}

export const Error: Story = {
  parameters: withReport(http.get(REPORT_URL, () => HttpResponse.json({ message: 'Bad gateway' }, { status: 502 }))),
}
