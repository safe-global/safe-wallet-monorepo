import type { Meta, StoryObj } from '@storybook/react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { Toaster } from '@safe-global/views/components/ui/sonner'

import { ReportsPrototype } from './ReportsPrototype'
import { SAMPLE_MIXED_CURRENCY_HISTORY, SAMPLE_SAFES } from './sampleData'
import { WorkspaceCurrencyPrototype } from './WorkspaceCurrencyPrototype'
import type { CurrencySettingsScenario } from './hooks/useWorkspaceCurrency'

const NOVEMBER = '2026-11'
const MOBILE = {
  parameters: {
    viewport: {
      options: { mobile390: { name: 'Mobile 390', styles: { width: '390px', height: '844px' }, type: 'mobile' } },
    },
  },
  globals: { viewport: { value: 'mobile390', isRotated: false } },
}

const meta = {
  title: 'Design System/Prototypes/Reports',
  component: ReportsPrototype,
  parameters: { layout: 'fullscreen' },
  args: { onChangeCurrency: fn(), onChoosePlan: fn(), onAddAccounts: fn() },
  decorators: [
    (Story) => (
      <div className="min-h-screen bg-[var(--color-background-main)] px-4 py-6 md:pr-8 md:pl-15">
        <Story />
        <Toaster position="bottom-center" />
      </div>
    ),
  ],
} satisfies Meta<typeof ReportsPrototype>

export default meta
type Story = StoryObj<typeof meta>

const exportNovember: Story['play'] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'Export CSV, End of November 2026' }))
}

const settings = (scenario: Partial<CurrencySettingsScenario>): Story => ({
  render: () => (
    <div className="max-w-180">
      <WorkspaceCurrencyPrototype
        isAdmin
        history={[{ from: '0000-00-00', code: 'USD' }]}
        load="ready"
        saveOutcome="saved"
        {...scenario}
      />
    </div>
  ),
})

// Page

/** Admin on an active plan: Now and the last 6 month ends. */
export const Default: Story = {}

/** Members see the currency without the Change link. */
export const Member: Story = { args: { isAdmin: false } }

/** The first day of Reports: only Now, no month ends yet. */
export const DayOne: Story = { args: { monthEndCount: 0 } }

/** The currency changed from USD to EUR on 15 October 2026. Older month ends stay in USD and do not compare. */
export const MixedCurrencies: Story = { args: { currencyHistory: SAMPLE_MIXED_CURRENCY_HISTORY } }

export const Mobile: Story = { ...MOBILE, args: { openRowId: NOVEMBER } }

// Breakdown

export const BySafeAccount: Story = { args: { openRowId: NOVEMBER } }

/** A Safe account on more than one network expands to one line per network. */
export const NetworkBreakdownOpen: Story = {
  args: {
    openRowId: NOVEMBER,
    openSafeLineIds: [`${NOVEMBER}|${SAMPLE_SAFES[0].address}`, `${NOVEMBER}|${SAMPLE_SAFES[1].address}`],
  },
}

export const ByAsset: Story = { args: { openRowId: NOVEMBER, breakdownView: 'asset' } }

// Loading and failure

/** Not in the HTML reference: skeletons in the loaded page's footprint. Stays loading. */
export const Loading: Story = { args: { load: 'loading' } }

/** Not in the HTML reference: a month end's breakdown while it loads. Stays loading. */
export const RowLoading: Story = { args: { loadingRowId: NOVEMBER } }

/** Not in the HTML reference: nothing could be read. "Try again" loads the page. */
export const FailedToLoad: Story = { args: { load: 'failed' } }

/** One Safe account could not be read: the total is incomplete and Now has no change. */
export const SafeAccountUnavailable: Story = { args: { hasUnreadSafeAccount: true, openRowId: 'now' } }

/** Stays preparing. */
export const ExportInProgress: Story = { args: { exportingRowId: NOVEMBER } }

export const ExportFailed: Story = {
  args: { exportOutcome: 'failed' },
  play: async (context) => {
    await exportNovember(context)
    await waitFor(() => expect(within(context.canvasElement).getByText(/Export failed/)).toBeVisible())
  },
}

export const ExportLimitReached: Story = {
  args: { exportOutcome: 'limitReached' },
  play: async (context) => {
    await exportNovember(context)
    await waitFor(() => expect(within(context.canvasElement).getByText(/export limit/)).toBeVisible())
  },
}

// Plan and access

export const TrialEndsThisMonth: Story = { args: { plan: 'trialEnding' } }

export const TrialEndsThisMonthMember: Story = { args: { plan: 'trialEnding', isAdmin: false } }

export const LockedWorkspace: Story = { args: { plan: 'locked' } }

export const LockedWorkspaceMember: Story = { args: { plan: 'locked', isAdmin: false } }

export const NoSafeAccounts: Story = { args: { hasSafeAccounts: false } }

// Dialogs

export const BalanceStatement: Story = {
  play: async (context) => {
    await exportNovember(context)
    await waitFor(() => expect(within(document.body).getByRole('dialog')).toBeVisible())
  },
}

// Settings

export const CurrencyAdmin: Story = settings({})

export const CurrencyPendingChange: Story = settings({ pendingCode: 'EUR' })

export const CurrencyConfirmation: Story = settings({ pendingCode: 'EUR', isConfirming: true })

export const CurrencyMember: Story = settings({ isAdmin: false })

export const CurrencyWithHistory: Story = settings({ history: SAMPLE_MIXED_CURRENCY_HISTORY })

/** Not in the HTML reference. Stays loading. */
export const CurrencyLoading: Story = settings({ load: 'loading' })

/** Not in the HTML reference: the dialog stays open with the error. */
export const CurrencySaveFailed: Story = {
  ...settings({ pendingCode: 'EUR', isConfirming: true, saveOutcome: 'failed' }),
  play: async () => {
    await userEvent.click(within(document.body).getByRole('button', { name: 'Change currency' }))
    await waitFor(() => expect(within(document.body).getByText(/could not be changed/)).toBeVisible())
  },
}
