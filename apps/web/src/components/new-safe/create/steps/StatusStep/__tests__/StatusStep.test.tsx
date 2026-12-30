import { render, waitFor } from '@testing-library/react'
import { faker } from '@faker-js/faker'
import { CreateSafeStatus } from '../index'
import type { StepRenderProps } from '@/components/new-safe/CardStepper/useCardStepper'
import type { NewSafeFormData } from '@/components/new-safe/create'

const mockPush = vi.fn()
const mockAddNewSafeToUrlSpace = vi.fn()
const listeners = new Map<string, () => void>()

const safeAddress = faker.finance.ethereumAddress()
const spaceId = faker.string.uuid()

vi.mock('next/router', () => ({ useRouter: () => ({ push: mockPush, query: {} }) }))

vi.mock('@/features/spaces/public/hooks/useAddNewSafeToUrlSpace', () => ({
  useAddNewSafeToUrlSpace: () => mockAddNewSafeToUrlSpace,
}))

vi.mock('@/features/counterfactual/public/utils/safeCreationPendingStatuses', () => ({
  safeCreationPendingStatuses: { SUCCESS: null },
}))

vi.mock('@/features/counterfactual/public/utils/typeGuards', async () => ({
  ...(await vi.importActual('@/features/counterfactual/public/utils/typeGuards')),
  isPredictedSafeProps: () => false,
}))
vi.mock('@/features/counterfactual/public/services/safeCreationEvents', async () => ({
  ...(await vi.importActual('@/features/counterfactual/public/services/safeCreationEvents')),
  safeCreationSubscribe: (event: string, listener: () => void) => {
    listeners.set(event, listener)
    return () => listeners.delete(event)
  },
}))

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: () => ({ chainId: '137', shortName: 'matic' }),
}))

vi.mock('../useUndeployedSafe', () => ({
  default: () => [safeAddress, undefined],
}))

vi.mock('../StatusMessage', () => ({ default: () => null }))

vi.mock('@/components/common/Notifications/useCounter', () => ({ useCounter: () => undefined }))

const props = { setStep: vi.fn() } as unknown as StepRenderProps<NewSafeFormData>

const deploy = async () => {
  render(<CreateSafeStatus {...props} />)
  await waitFor(() => expect(listeners.has('SUCCESS')).toBe(true))
  listeners.get('SUCCESS')?.()
  await waitFor(() => expect(mockAddNewSafeToUrlSpace).toHaveBeenCalled())
}

describe('CreateSafeStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listeners.clear()
  })

  it('should, once deployed, add the Safe to the Workspace and go to its home in that Workspace', async () => {
    mockAddNewSafeToUrlSpace.mockResolvedValue(spaceId)

    await deploy()

    expect(mockAddNewSafeToUrlSpace).toHaveBeenCalledWith('137', safeAddress)
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/home', query: { safe: `matic:${safeAddress}`, spaceId } }),
    )
  })

  it('should, when the Safe stays outside the Workspace, go to its home without a Workspace', async () => {
    mockAddNewSafeToUrlSpace.mockResolvedValue(null)

    await deploy()

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/home', query: { safe: `matic:${safeAddress}` } }),
    )
  })
})
