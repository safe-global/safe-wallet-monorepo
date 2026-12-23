import { SettingsInfoType } from '@safe-global/store/gateway/types'
import { faker } from '@faker-js/faker'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import SettingsChangeTxInfo from '..'

describe('SettingsChangeTxInfo', () => {
  it('shows which guard a delete guard transaction removes', () => {
    const guard = { value: fakerChecksummedAddress(), name: faker.company.name() }

    render(<SettingsChangeTxInfo settingsInfo={{ type: SettingsInfoType.DELETE_GUARD, guard }} />)

    expect(screen.getByText('Delete guard:')).toBeInTheDocument()
    expect(screen.getByText(guard.name)).toBeInTheDocument()
  })

  it('says only "Delete guard" once the guard is gone', () => {
    render(<SettingsChangeTxInfo settingsInfo={{ type: SettingsInfoType.DELETE_GUARD, guard: null }} />)

    expect(screen.getByText('Delete guard')).toBeInTheDocument()
  })
})
