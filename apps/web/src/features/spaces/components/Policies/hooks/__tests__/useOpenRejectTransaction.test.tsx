import type { ReactElement, ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { TxModalContext } from '@/components/tx-flow'
import { ReplaceTxFlow } from '@/components/tx-flow/flows/ReplaceTxFlow'
import { SafeScopeProvider } from '@/components/tx-flow/safe-scope/SafeScopeProvider'
import { useOpenRejectTransaction, type RejectableTransaction } from '../useOpenRejectTransaction'

const setTxFlow = jest.fn()

const wrapper = ({ children }: { children: ReactNode }) => (
  <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
    {children}
  </TxModalContext.Provider>
)

const safe = () => ({
  chainId: faker.string.numeric({ length: 3, allowLeadingZeros: false }),
  address: fakerChecksummedAddress(),
})

const queuedTransaction = (): Required<RejectableTransaction> => ({
  nonce: faker.number.int({ min: 0, max: 500 }),
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  proposer: fakerChecksummedAddress(),
})

type OpenedFlow = ReactElement<{ initial: unknown; children: ReactElement }>

describe('useOpenRejectTransaction', () => {
  beforeEach(() => setTxFlow.mockClear())

  it('should offer nothing to open, when there is no transaction to reject', () => {
    const { result } = renderHook(() => useOpenRejectTransaction(safe(), undefined), { wrapper })

    expect(result.current).toBeUndefined()
    expect(setTxFlow).not.toHaveBeenCalled()
  })

  it('should open the reject flow for the transaction, scoped to the Safe that queued it', () => {
    const policySafe = safe()
    const transaction = queuedTransaction()
    const { result } = renderHook(() => useOpenRejectTransaction(policySafe, transaction), { wrapper })

    result.current?.()

    const [scope] = setTxFlow.mock.calls[0] as [OpenedFlow]
    expect(scope.type).toBe(SafeScopeProvider)
    expect(scope.props.initial).toEqual({ chainId: policySafe.chainId, safeAddress: policySafe.address })
    expect(scope.props.children.type).toBe(ReplaceTxFlow)
    expect(scope.props.children.props).toEqual({
      txNonce: transaction.nonce,
      safeTxHash: transaction.safeTxHash,
      proposer: transaction.proposer,
    })
  })

  it('should open the reject flow of a transaction at nonce 0', () => {
    const transaction = { ...queuedTransaction(), nonce: 0 }
    const { result } = renderHook(() => useOpenRejectTransaction(safe(), transaction), { wrapper })

    result.current?.()

    const [scope] = setTxFlow.mock.calls[0] as [OpenedFlow]
    expect(scope.props.children.props).toMatchObject({ txNonce: 0 })
  })

  it('should open the flow without the discard warning on close', () => {
    const { result } = renderHook(() => useOpenRejectTransaction(safe(), queuedTransaction()), { wrapper })

    result.current?.()

    expect(setTxFlow).toHaveBeenCalledWith(expect.anything(), undefined, false)
  })
})
