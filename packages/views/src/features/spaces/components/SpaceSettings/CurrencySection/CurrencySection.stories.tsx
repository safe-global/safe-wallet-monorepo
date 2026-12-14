import type { Meta, StoryObj } from '@storybook/react'
import { fn } from 'storybook/test'

import {
  CurrencySection,
  CurrencySectionLoadFailed,
} from '@safe-global/views/features/spaces/components/SpaceSettings/CurrencySection/CurrencySection'

const CURRENCIES = [
  { value: 'USD', label: 'USD · US dollar' },
  { value: 'EUR', label: 'EUR · Euro' },
  { value: 'GBP', label: 'GBP · British pound' },
  { value: 'CHF', label: 'CHF · Swiss franc' },
  { value: 'ETH', label: 'ETH · Ether' },
]

const CONFIRMATION = {
  currentLabel: 'USD · US dollar',
  next: 'EUR',
  nextLabel: 'EUR · Euro',
  isSaving: false,
}

const PENDING_EUR = {
  selected: 'EUR',
  preview: '€17,073,862.78',
  isChanged: true,
}

const meta = {
  title: 'Features/Spaces/SpaceSettings/CurrencySection',
  component: CurrencySection,
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="max-w-180">
        <Story />
      </div>
    ),
  ],
  args: {
    isLoading: false,
    canEdit: true,
    currencies: CURRENCIES,
    selected: 'USD',
    currentLabel: 'USD · US dollar',
    preview: '$18,558,546.50',
    isChanged: false,
    onSelect: fn(),
    onCancel: fn(),
    onSave: fn(),
    onCloseConfirmation: fn(),
    onConfirm: fn(),
  },
} satisfies Meta<typeof CurrencySection>

export default meta
type Story = StoryObj<typeof meta>

export const Admin: Story = {}

export const PendingChange: Story = { args: PENDING_EUR }

export const Confirmation: Story = { args: { ...PENDING_EUR, confirmation: CONFIRMATION } }

/** The confirm button is disabled while the change is saved. */
export const Saving: Story = { args: { ...PENDING_EUR, confirmation: { ...CONFIRMATION, isSaving: true } } }

/** Members see the currency read only. */
export const Member: Story = { args: { canEdit: false } }

/** Stays loading. */
export const Loading: Story = { args: { isLoading: true } }

/** The total in the chosen currency is still loading. */
export const PreviewLoading: Story = { args: { ...PENDING_EUR, preview: undefined } }
export const PreviewFailed: Story = { args: { ...PENDING_EUR, preview: undefined, isPreviewFailed: true } }

/** The Workspace currency could not be loaded. */
export const LoadFailed: Story = { render: () => <CurrencySectionLoadFailed /> }

/** The dialog stays open with the error. */
export const SaveFailed: Story = {
  args: {
    ...PENDING_EUR,
    confirmation: {
      ...CONFIRMATION,
      saveError: 'Something went wrong. Please try again, or contact support if it persists.',
    },
  },
}
