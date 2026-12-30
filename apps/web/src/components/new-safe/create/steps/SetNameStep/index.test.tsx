import type { Mock } from 'vitest'
import { render } from '@/tests/test-utils'
import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { type SafeVersion } from '@safe-global/types-kit'
import { LATEST_SAFE_VERSION } from '@safe-global/utils/config/constants'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'

import SetNameStep from '@/components/new-safe/create/steps/SetNameStep'
import { type NewSafeFormData } from '@/components/new-safe/create'
import { AppRoutes } from '@/config/routes'
import * as useChains from '@/hooks/useChains'
import * as useWallet from '@/hooks/wallets/useWallet'
import { type ConnectedWallet } from '@/hooks/wallets/useOnboard'

const mockChain = {
  chainId: '100',
  chainName: 'Gnosis Chain',
  l2: false,
  features: [] as Chain['features'],
  theme: { backgroundColor: '#000', textColor: '#fff' },
} as Chain

const mockData: NewSafeFormData = {
  name: 'Test',
  networks: [mockChain],
  threshold: 1,
  owners: [{ name: '', address: ZERO_ADDRESS }],
  safeVersion: LATEST_SAFE_VERSION as SafeVersion,
}

const renderStep = (routerProps: { query?: Record<string, string>; push?: Mock }) =>
  render(
    <SetNameStep
      data={mockData}
      onSubmit={vi.fn()}
      onBack={vi.fn()}
      setStep={vi.fn()}
      setSafeName={vi.fn()}
      setOverviewNetworks={vi.fn()}
      setDynamicHint={vi.fn()}
    />,
    { routerProps },
  )

describe('SetNameStep', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.spyOn(useChains, 'useCurrentChain').mockReturnValue(mockChain)
    vi.spyOn(useChains, 'useChain').mockReturnValue(mockChain)
    vi.spyOn(useWallet, 'default').mockReturnValue({ address: ZERO_ADDRESS, chainId: '100' } as ConnectedWallet)
  })

  it('returns to the page in the next param on cancel', async () => {
    const mockPush = vi.fn()
    renderStep({ query: { next: '/welcome/accounts?chain=sep' }, push: mockPush })

    await userEvent.click(screen.getByTestId('cancel-btn'))

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/welcome/accounts', query: { chain: 'sep' } })
  })

  it('falls back to the spaces welcome page on cancel without a next param', async () => {
    const mockPush = vi.fn()
    renderStep({ query: {}, push: mockPush })

    await userEvent.click(screen.getByTestId('cancel-btn'))

    expect(mockPush).toHaveBeenCalledWith(AppRoutes.welcome.spaces)
  })

  it('suggests a name for the selected network as the placeholder', () => {
    renderStep({})

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute(
      'placeholder',
      expect.stringMatching(/^[A-Z][a-z-]+ Gnosis Chain Safe$/),
    )
  })

  it('disables Next when no network is selected', async () => {
    vi.spyOn(useChains, 'default').mockReturnValue({ configs: [mockChain], loading: false })
    renderStep({})

    await waitFor(() => expect(screen.getByTestId('next-btn')).toBeEnabled())

    await userEvent.click(screen.getByRole('button', { name: 'Remove Gnosis Chain' }))

    await waitFor(() => expect(screen.getByTestId('next-btn')).toBeDisabled())
  })
})
