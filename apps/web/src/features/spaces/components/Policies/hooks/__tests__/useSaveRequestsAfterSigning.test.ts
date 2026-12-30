import type { Mock } from 'vitest'
import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import type { PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import { useSaveAllowlistConfiguration } from '../useSaveAllowlistConfiguration'
import { useSaveRequestsAfterSigning } from '../useSaveRequestsAfterSigning'

vi.mock('../useSaveAllowlistConfiguration', () => ({ useSaveAllowlistConfiguration: vi.fn() }))

const save = vi.fn()
const fail = vi.fn()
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
    vi.clearAllMocks()
    ;(useSaveAllowlistConfiguration as Mock).mockReturnValue({ save, fail })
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
  })

  it('stores nothing when the flow requested no configurations', () => {
    const { result } = renderHook(() => useSaveRequestsAfterSigning())

    result.current({ isExecuted: true, data: { configurationRequests: [] } })

    expect(save).not.toHaveBeenCalled()
    expect(fail).not.toHaveBeenCalled()
  })
})

describe('useSaveRequestsAfterSigning with a callback for the submit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useSaveAllowlistConfiguration as Mock).mockReturnValue({ save, fail })
  })

  it('passes the transaction id and whether it executed on, without the data of the flow', () => {
    const txId = txIdOf(hash())
    const onSubmitted = vi.fn()
    const { result } = renderHook(() => useSaveRequestsAfterSigning(onSubmitted))

    result.current({ txId, isExecuted: true, data: { configurationRequests: [request()] } })

    expect(onSubmitted).toHaveBeenCalledTimes(1)
    expect(onSubmitted).toHaveBeenCalledWith({ txId, isExecuted: true })
  })

  it('passes the submit on after it has started the save', () => {
    const onSubmitted = vi.fn()
    const { result } = renderHook(() => useSaveRequestsAfterSigning(onSubmitted))

    result.current({ txId: txIdOf(hash()), isExecuted: false, data: { configurationRequests: [request()] } })

    expect(save.mock.invocationCallOrder[0]).toBeLessThan(onSubmitted.mock.invocationCallOrder[0])
  })

  it('passes the submit on when the flow requested no configurations', () => {
    const txId = txIdOf(hash())
    const onSubmitted = vi.fn()
    const { result } = renderHook(() => useSaveRequestsAfterSigning(onSubmitted))

    result.current({ txId, isExecuted: false, data: { configurationRequests: [] } })

    expect(save).not.toHaveBeenCalled()
    expect(onSubmitted).toHaveBeenCalledWith({ txId, isExecuted: false })
  })

  it.each([
    ['a module transaction id', `module_${faker.finance.ethereumAddress()}_i${hash()}`],
    ['no transaction id', undefined],
  ])('passes the submit on when the save cannot run for %s', (_, txId) => {
    const onSubmitted = vi.fn()
    const { result } = renderHook(() => useSaveRequestsAfterSigning(onSubmitted))

    result.current({ txId, isExecuted: true, data: { configurationRequests: [request()] } })

    expect(fail).toHaveBeenCalledTimes(1)
    expect(onSubmitted).toHaveBeenCalledWith({ txId, isExecuted: true })
  })
})
