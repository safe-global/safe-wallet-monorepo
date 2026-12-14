import { faker } from '@faker-js/faker'
import { render, screen } from '@/tests/test-utils'
import { DashboardHeader } from './DashboardHeader'

jest.mock('@/features/actions-tray/public/components/ActionsTray', () => ({ __esModule: true, default: () => null }))

describe('DashboardHeader', () => {
  it('shows the total value', () => {
    const value = faker.finance.amount()

    render(<DashboardHeader value={value} noAssets={false} />)

    expect(screen.getByText(value)).toBeInTheDocument()
  })

  it('shows the error in place of the total value', () => {
    const value = faker.finance.amount()

    render(<DashboardHeader value={value} valueError={<p>Failed to load the total balance</p>} noAssets={false} />)

    expect(screen.getByText('Failed to load the total balance')).toBeInTheDocument()
    expect(screen.queryByText(value)).not.toBeInTheDocument()
  })
})
