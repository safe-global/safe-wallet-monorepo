import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  CurrencySection,
  type CurrencyConfirmation,
  type CurrencySectionProps,
} from '@safe-global/views/features/spaces/components/SpaceSettings/CurrencySection/CurrencySection'

const confirmation = (overrides: Partial<CurrencyConfirmation> = {}): CurrencyConfirmation => ({
  currentLabel: 'USD · US dollar',
  next: 'EUR',
  nextLabel: 'EUR · Euro',
  saveFailed: false,
  isSaving: false,
  ...overrides,
})

const renderSection = (overrides: Partial<CurrencySectionProps> = {}) => {
  const onCloseConfirmation = jest.fn()
  render(
    <CurrencySection
      isLoading={false}
      canEdit
      currencies={[
        { value: 'USD', label: 'USD · US dollar' },
        { value: 'EUR', label: 'EUR · Euro' },
      ]}
      selected="EUR"
      currentLabel="USD · US dollar"
      isChanged
      onSelect={jest.fn()}
      onCancel={jest.fn()}
      onSave={jest.fn()}
      onCloseConfirmation={onCloseConfirmation}
      onConfirm={jest.fn()}
      {...overrides}
    />,
  )
  return { onCloseConfirmation }
}

describe('CurrencySection', () => {
  it('keeps the confirmation open while the change is saving', async () => {
    const { onCloseConfirmation } = renderSection({ confirmation: confirmation({ isSaving: true }) })

    await userEvent.keyboard('{Escape}')

    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(dialog.getByRole('button', { name: /Change currency/ })).toBeDisabled()
    expect(dialog.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
    expect(onCloseConfirmation).not.toHaveBeenCalled()
  })

  it('closes the confirmation on Cancel when nothing is saving', async () => {
    const { onCloseConfirmation } = renderSection({ confirmation: confirmation() })

    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))

    expect(onCloseConfirmation).toHaveBeenCalledTimes(1)
  })
})
