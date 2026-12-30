import { getPolicyGuardsOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import { POLICY_GUARD_DELAY_SECONDS } from '@safe-global/utils/features/policy-guard/constants'
import * as delayRead from '@/features/policy-guard/public/hooks/usePolicyGuardDelayRead'
import { createRequestConfigurationTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { mockChainId, mockSafeInfo } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, fireEvent, render, screen } from '@/tests/test-utils'
import { mockConfigurationRoot } from '../../../mocks/configurationRoot'
import { firstSetupCalls } from '../../../mocks/firstSetupCalls'
import SetupDelay from '../SetupDelay'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useSafeInfo')

const SEPOLIA = '11155111'
const SAFE = fakerChecksummedAddress()
const [OTHER_BUILD_GUARD] = getPolicyGuardsOnChain(SEPOLIA).filter(({ delay }) => delay !== POLICY_GUARD_DELAY_SECONDS)

const setupWith = (guardAddress: string) => firstSetupCalls({ chainId: SEPOLIA, safeAddress: SAFE, guardAddress })

const mockDelayRead = (read: Partial<ReturnType<typeof delayRead.usePolicyGuardDelayRead>>) =>
  jest
    .spyOn(delayRead, 'usePolicyGuardDelayRead')
    .mockImplementation((_, guard) => ({ isError: false, refetch: jest.fn(), ...(guard ? read : {}) }))

describe('SetupDelay', () => {
  beforeEach(() => {
    mockChainId(SEPOLIA)
    mockSafeInfo({ address: { value: SAFE } })
  })

  afterEach(() => jest.restoreAllMocks())

  it.each([
    [86_400, 'After the setup, every change or removal of this allowlist waits 1 day before it can be applied.'],
    [60, 'After the setup, every change or removal of this allowlist waits 1 minute before it can be applied.'],
    [0, 'After the setup, every change or removal of this allowlist can be applied immediately.'],
  ])('should, when the guard has a delay of %i seconds, say "%s"', (delaySeconds, text) => {
    mockDelayRead({ delaySeconds })

    render(<SetupDelay calls={setupWith(OTHER_BUILD_GUARD.address)} />)

    expect(screen.getByTestId('allowlist-setup-delay')).toHaveTextContent(text)
  })

  it('should read the guard of the transaction, when the build setting selects another one', () => {
    const read = mockDelayRead({ delaySeconds: OTHER_BUILD_GUARD.delay })

    render(<SetupDelay calls={setupWith(OTHER_BUILD_GUARD.address)} />)

    expect(read).toHaveBeenCalledWith(SEPOLIA, OTHER_BUILD_GUARD.address)
  })

  it('should show nothing, while the delay is loading', () => {
    mockDelayRead({ delaySeconds: undefined })

    render(<SetupDelay calls={setupWith(OTHER_BUILD_GUARD.address)} />)

    expect(screen.queryByTestId('allowlist-setup-delay')).not.toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-setup-delay-error')).not.toBeInTheDocument()
  })

  it('should offer to read again without naming a delay, when the read failed', () => {
    const refetch = jest.fn()
    mockDelayRead({ isError: true, refetch })

    render(<SetupDelay calls={setupWith(OTHER_BUILD_GUARD.address)} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(refetch).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('allowlist-setup-delay')).not.toBeInTheDocument()
  })

  it('should show nothing, when the setup has a rule that the app does not know', () => {
    mockDelayRead({ delaySeconds: 86_400 })
    const unknownRule = {
      target: fakerChecksummedAddress(),
      selector: '0xa9059cbb',
      operation: 0 as const,
      policy: fakerChecksummedAddress(),
      data: '0x',
    }

    render(
      <SetupDelay
        calls={firstSetupCalls({
          chainId: SEPOLIA,
          safeAddress: SAFE,
          guardAddress: OTHER_BUILD_GUARD.address,
          configurations: [unknownRule],
        })}
      />,
    )

    expect(screen.queryByTestId('allowlist-setup-delay')).not.toBeInTheDocument()
  })

  it('should show nothing, when the calls install no guard', () => {
    mockDelayRead({ delaySeconds: 86_400 })

    render(<SetupDelay calls={[createRequestConfigurationTx(OTHER_BUILD_GUARD.address, mockConfigurationRoot())]} />)

    expect(screen.queryByTestId('allowlist-setup-delay')).not.toBeInTheDocument()
  })
})
