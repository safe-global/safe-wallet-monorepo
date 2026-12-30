import { fireEvent, render, renderHook, waitFor } from '@/tests/test-utils'
import { useState, type ReactNode } from 'react'
import { SafeShieldProvider } from '../public/components/SafeShieldProvider'
import { useSafeShield, useSafeShieldForAddressPoisoning } from '../public/hooks/useSafeShield'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { StatusGroup } from '@safe-global/utils/features/safe-shield/types'

const mockUseHasFeature = vi.fn(() => true)
vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: () => undefined,
  useHasFeature: () => mockUseHasFeature(),
}))

// mock ONLY the sibling analyses (like the real create step: nothing registered)
vi.mock('../hooks/useRecipientAnalysis', async () => ({
  ...(await vi.importActual('../hooks/useRecipientAnalysis')),
  useRecipientAnalysis: vi.fn(() => undefined),
}))
vi.mock('../hooks/useCounterpartyAnalysis', async () => ({
  ...(await vi.importActual('../hooks/useCounterpartyAnalysis')),
  useCounterpartyAnalysis: vi.fn(() => ({
    recipient: [undefined, undefined, false],
    contract: [undefined, undefined, false],
    deadlock: [undefined, undefined, false],
  })),
}))
vi.mock('../hooks/useThreatAnalysis', async () => ({
  ...(await vi.importActual('../hooks/useThreatAnalysis')),
  useThreatAnalysis: vi.fn(() => [undefined, undefined, false]),
}))
vi.mock('@/hooks/useIsTrustedSafe', () => ({ default: vi.fn(() => true) }))
vi.mock('@/features/spaces/public/hooks/useSafeProAccess', () => ({
  useSafeProAccess: () => ({ hasProFeatures: true, isLoading: false }),
}))
vi.mock('@/features/myAccounts/public/hooks/useTrustSafe', () => ({
  useTrustSafe: vi.fn(() => ({ trustSafe: vi.fn() })),
}))
vi.mock('@/features/hypernative/public/hooks/useAuthToken', () => ({
  useAuthToken: vi.fn(() => [{ token: undefined }]),
}))

const ANCHOR = checksumAddress('0xa1b2c3d4e5f60718293a4b5c6d7e8f9012345678')
const LOOKALIKE = checksumAddress('0xa1b2ffffffffffffffffffffffffffffffff5678')
const CLEAN = checksumAddress('0x7f3e9a01bc4d2e8f00112233445566778899aabb')
const addressBookState = { addressBook: { '11155111': { [ANCHOR]: 'Alice' } } } as never

const wrapper = ({ children }: { children: ReactNode }) => <SafeShieldProvider>{children}</SafeShieldProvider>

describe('integration: poisoning-only registration through the real provider', () => {
  it('produces a recipient entry with the ADDRESS_POISONING group', async () => {
    const { result } = renderHook(() => useSafeShieldForAddressPoisoning([LOOKALIKE]), {
      wrapper,
      initialReduxState: { addressBook: { '11155111': { [ANCHOR]: 'Alice' } } } as never,
    })

    await waitFor(() => {
      const [data] = result.current
      expect(data?.[LOOKALIKE]?.[StatusGroup.ADDRESS_POISONING]?.[0]?.title).toBe('Potential address poisoning')
    })
  })
})

describe('useSafeShieldForAddressPoisoning: falsy filtering & value-keying', () => {
  it('registers a look-alike (ignoring falsy entries) and re-checks when the value changes', async () => {
    const { result, rerender } = renderHook(
      ({ addrs }: { addrs: Array<string | undefined> }) => {
        useSafeShieldForAddressPoisoning(addrs)
        return useSafeShield().recipient
      },
      { wrapper, initialProps: { addrs: [LOOKALIKE, undefined] }, initialReduxState: addressBookState },
    )

    // The look-alike is flagged; the undefined entry is filtered out.
    await waitFor(() => expect(result.current[0]?.[LOOKALIKE]?.[StatusGroup.ADDRESS_POISONING]).toBeDefined())

    // A fresh array with the same value keeps the flag (stable, no thrash).
    rerender({ addrs: [LOOKALIKE] })
    expect(result.current[0]?.[LOOKALIKE]?.[StatusGroup.ADDRESS_POISONING]).toBeDefined()

    // Changing to a non-look-alike drops the entry.
    rerender({ addrs: [CLEAN] })
    await waitFor(() => expect(result.current[0]?.[LOOKALIKE]).toBeUndefined())
  })
})

describe('useSafeShieldForAddressPoisoning: registration lifetime', () => {
  const Registrar = () => {
    useSafeShieldForAddressPoisoning([LOOKALIKE])
    return <span data-testid="registrar" />
  }

  const PoisoningTitle = () => {
    const [data] = useSafeShield().recipient
    return <span data-testid="poisoning-title">{data?.[LOOKALIKE]?.[StatusGroup.ADDRESS_POISONING]?.[0]?.title}</span>
  }

  const TwoStepHarness = () => {
    const [isFirstStep, setIsFirstStep] = useState(true)
    return (
      <SafeShieldProvider>
        <PoisoningTitle />
        {isFirstStep && <Registrar />}
        <button onClick={() => setIsFirstStep(false)}>Next</button>
      </SafeShieldProvider>
    )
  }

  it('keeps the look-alike flagged after the registering component unmounts', async () => {
    const { getByTestId, queryByTestId, getByRole } = render(<TwoStepHarness />, {
      initialReduxState: addressBookState,
    })

    await waitFor(() => expect(getByTestId('poisoning-title')).toHaveTextContent('Potential address poisoning'))

    fireEvent.click(getByRole('button', { name: 'Next' }))

    expect(queryByTestId('registrar')).not.toBeInTheDocument()
    expect(getByTestId('poisoning-title')).toHaveTextContent('Potential address poisoning')
  })
})
