import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import { TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import { useContinueWithRequests } from '../useContinueWithRequests'

const onNext = jest.fn()
const setIsSubmitDisabled = jest.fn()
const data = { rules: [] }

const wrapper = ({ children }: { children: ReactNode }) => (
  <TxFlowContext.Provider value={{ data, onNext, setIsSubmitDisabled } as unknown as TxFlowContextType}>
    {children}
  </TxFlowContext.Provider>
)

const request = (): PolicyConfigurationRequest => ({
  configurations: [],
  root: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
})

describe('useContinueWithRequests', () => {
  beforeEach(() => jest.clearAllMocks())

  it('continues with the flow data and the requests', () => {
    const requests = [request()]
    const { result } = renderHook(() => useContinueWithRequests(requests), { wrapper })

    result.current()

    expect(onNext).toHaveBeenCalledWith({ ...data, configurationRequests: requests })
  })

  it('continues with no requests when the transaction makes none', () => {
    const { result } = renderHook(() => useContinueWithRequests([]), { wrapper })

    result.current()

    expect(onNext).toHaveBeenCalledWith({ ...data, configurationRequests: [] })
    expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(false)
  })

  it('disables submit and does not continue until the requests are built', () => {
    const { result } = renderHook(() => useContinueWithRequests(undefined), { wrapper })

    result.current()

    expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(true)
    expect(onNext).not.toHaveBeenCalled()
  })

  it('enables submit again on unmount', () => {
    const { unmount } = renderHook(() => useContinueWithRequests(undefined), { wrapper })
    setIsSubmitDisabled.mockClear()

    unmount()

    expect(setIsSubmitDisabled).toHaveBeenCalledWith(false)
  })
})
