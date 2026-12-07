import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import { useSaveAllowlistConfiguration } from '../useSaveAllowlistConfiguration'
import { useSaveRequestsAfterSigning } from '../useSaveRequestsAfterSigning'

jest.mock('../useSaveAllowlistConfiguration', () => ({ useSaveAllowlistConfiguration: jest.fn() }))

const save = jest.fn()
const hash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })
const txIdOf = (safeTxHash: string) => `multisig_${faker.finance.ethereumAddress()}_${safeTxHash}`
const request = (): PolicyConfigurationRequest => ({
  configurations: [
    {
      target: faker.finance.ethereumAddress(),
      selector: '0xa9059cbb',
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: '0x',
    },
  ],
  root: hash(),
})

describe('useSaveRequestsAfterSigning', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSaveAllowlistConfiguration as jest.Mock).mockReturnValue({ save })
  })

  it('stores each request with the hash of the signed transaction', () => {
    const safeTxHash = hash()
    const requests = [request(), request()]
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ txId: txIdOf(safeTxHash), isExecuted: false, data: { configurationRequests: requests } })

    expect(save).toHaveBeenCalledTimes(2)
    expect(save).toHaveBeenNthCalledWith(1, requests[0].configurations, { safeTxHash, isExecuted: false })
    expect(save).toHaveBeenNthCalledWith(2, requests[1].configurations, { safeTxHash, isExecuted: false })
  })

  it('tells the store the transaction executed', () => {
    const safeTxHash = hash()
    const only = request()
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ txId: txIdOf(safeTxHash), isExecuted: true, data: { configurationRequests: [only] } })

    expect(save).toHaveBeenCalledWith(only.configurations, { safeTxHash, isExecuted: true })
  })

  it('stores nothing without a multisig transaction id', () => {
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ data: { configurationRequests: [request()] } })

    expect(save).not.toHaveBeenCalled()
  })

  it('stores nothing when the flow requested no configurations', () => {
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ txId: txIdOf(hash()), isExecuted: false, data: { configurationRequests: [] } })

    expect(save).not.toHaveBeenCalled()
  })
})
