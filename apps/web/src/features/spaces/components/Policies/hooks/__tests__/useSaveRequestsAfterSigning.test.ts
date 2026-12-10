import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import { useSaveAllowlistConfiguration } from '../useSaveAllowlistConfiguration'
import { useSaveRequestsAfterSigning } from '../useSaveRequestsAfterSigning'
import { focusRequestedRow } from '../useRequestedRowFocus'

jest.mock('../useSaveAllowlistConfiguration', () => ({ useSaveAllowlistConfiguration: jest.fn() }))
jest.mock('../useRequestedRowFocus', () => ({ focusRequestedRow: jest.fn() }))

const save = jest.fn()
const fail = jest.fn()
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
    ;(useSaveAllowlistConfiguration as jest.Mock).mockReturnValue({ save, fail })
  })

  it('stores each request with the hash of the signed transaction', () => {
    const safeTxHash = hash()
    const requests = [request(), request()]
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ txId: txIdOf(safeTxHash), isExecuted: false, data: { configurationRequests: requests } })

    expect(save).toHaveBeenCalledTimes(2)
    expect(save).toHaveBeenNthCalledWith(1, requests[0].configurations, safeTxHash)
    expect(save).toHaveBeenNthCalledWith(2, requests[1].configurations, safeTxHash)
  })

  it('should, once the request is stored, mark its row to open when the flow closes', () => {
    const safeTxHash = hash()
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ txId: txIdOf(safeTxHash), isExecuted: false, data: { configurationRequests: [request()] } })

    expect(focusRequestedRow).toHaveBeenCalledWith(safeTxHash)
  })

  it('should store the request of an executed transaction too', () => {
    const safeTxHash = hash()
    const only = request()
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ txId: txIdOf(safeTxHash), isExecuted: true, data: { configurationRequests: [only] } })

    expect(save).toHaveBeenCalledWith(only.configurations, safeTxHash)
  })

  it.each([
    ['a module transaction id, as a role execution submits', `module_${faker.finance.ethereumAddress()}_i${hash()}`],
    ['no transaction id', undefined],
  ])('should report the save as failed, storing nothing, for %s', (_, txId) => {
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ txId, isExecuted: true, data: { configurationRequests: [request()] } })

    expect(save).not.toHaveBeenCalled()
    expect(fail).toHaveBeenCalledTimes(1)
    expect(focusRequestedRow).not.toHaveBeenCalled()
  })

  it('stores nothing when the flow requested no configurations', () => {
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ isExecuted: true, data: { configurationRequests: [] } })

    expect(save).not.toHaveBeenCalled()
    expect(fail).not.toHaveBeenCalled()
  })
})
