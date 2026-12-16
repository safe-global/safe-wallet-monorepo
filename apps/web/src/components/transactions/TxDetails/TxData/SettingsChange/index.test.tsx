import { faker } from '@faker-js/faker'
import { SettingsInfoType } from '@safe-global/store/gateway/types'
import { addressExBuilder } from '@/tests/builders/safe'
import { render, screen } from '@/tests/test-utils'
import SettingsChangeTxInfo from '.'

describe('SettingsChangeTxInfo', () => {
  it('should, when a transaction sets a module guard, show the name and address of the module guard', () => {
    const name = faker.company.name()
    const moduleGuard = addressExBuilder().with({ name }).build()

    render(<SettingsChangeTxInfo settingsInfo={{ type: SettingsInfoType.SET_MODULE_GUARD, moduleGuard }} />)

    expect(screen.getByText('Set module guard:')).toBeInTheDocument()
    expect(screen.getByText(name)).toBeInTheDocument()
    expect(screen.getByText(moduleGuard.value)).toBeInTheDocument()
  })

  it('should, when a queued transaction deletes the module guard, show the name and address of the module guard it deletes', () => {
    const name = faker.company.name()
    const moduleGuard = addressExBuilder().with({ name }).build()

    render(<SettingsChangeTxInfo settingsInfo={{ type: SettingsInfoType.DELETE_MODULE_GUARD, moduleGuard }} />)

    expect(screen.getByText('Delete module guard:')).toBeInTheDocument()
    expect(screen.getByText(name)).toBeInTheDocument()
    expect(screen.getByText(moduleGuard.value)).toBeInTheDocument()
  })

  it('should, when an executed transaction deleted the module guard, show only that the module guard was deleted', () => {
    const { container } = render(
      <SettingsChangeTxInfo
        settingsInfo={{ type: SettingsInfoType.DELETE_MODULE_GUARD, moduleGuard: null }}
        isTxExecuted
      />,
    )

    expect(container).toHaveTextContent(/^Delete module guard$/)
  })
})
