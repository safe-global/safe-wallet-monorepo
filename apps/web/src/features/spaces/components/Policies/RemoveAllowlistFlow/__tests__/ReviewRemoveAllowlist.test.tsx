import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { AllowlistRule, PolicyConfigurationRequest } from '@/features/policy-guard/public/types'
import AllowlistTransactionCalls from '../../RecipientAllowlistFlow/ReviewStep/AllowlistTransactionCalls'
import { useBuildRemoveAllowlistTransaction } from '../useBuildRemoveAllowlistTransaction'
import ReviewRemoveAllowlist from '../ReviewRemoveAllowlist'

jest.mock('../useBuildRemoveAllowlistTransaction', () => ({ useBuildRemoveAllowlistTransaction: jest.fn() }))
jest.mock('@/features/policy-guard/public/hooks/usePolicyGuardDelay', () => ({ usePolicyGuardDelay: () => 86_400 }))
jest.mock('../../RecipientAllowlistFlow/ReviewStep/AllowlistTransactionCalls', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({ children, onSubmit }: { children?: ReactNode; onSubmit: () => void }) => (
    <div>
      {children}
      <button onClick={() => onSubmit()}>continue</button>
    </div>
  ),
}))

const GUARD = faker.finance.ethereumAddress()
const onNext = jest.fn()

const request = (): PolicyConfigurationRequest => ({
  configurations: [
    {
      target: faker.finance.ethereumAddress(),
      selector: faker.string.hexadecimal({ length: 8, casing: 'lower' }),
      operation: 0,
      policy: faker.finance.ethereumAddress(),
      data: '0x',
    },
  ],
  root: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
})

const renderReview = (rules: AllowlistRule[]) =>
  render(
    <TxFlowContext.Provider
      value={
        {
          ...initialContext,
          onNext,
          data: { chainId: '11155111', safeAddress: faker.finance.ethereumAddress(), guardAddress: GUARD, rules },
        } as unknown as TxFlowContextType
      }
    >
      <SafeTxContext.Provider value={{} as SafeTxContextParams}>
        <ReviewRemoveAllowlist onSubmit={jest.fn()} />
      </SafeTxContext.Provider>
    </TxFlowContext.Provider>,
  )

describe('ReviewRemoveAllowlist', () => {
  it('should, when an owner reviews a removal, say that it is a request and that the allowlist stays active until its rules are deleted', () => {
    renderReview([{ tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] }])

    const summary = screen.getByTestId('remove-allowlist-summary')
    expect(summary).toHaveTextContent('Request to remove the allowlist.')
    expect(summary).toHaveTextContent(
      'After 1 day, a second transaction needs to be executed to delete its rules, and a third to take the guard off. Until the second one is executed, the allowlist stays active.',
    )
  })

  it('should, when an owner reviews a removal, build it from the guard and the rules the Safe enforces', () => {
    const rules = [{ tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] }]

    renderReview(rules)

    expect(useBuildRemoveAllowlistTransaction).toHaveBeenLastCalledWith(GUARD, rules)
  })

  it('should, on continue, hand the one request of the removal to the flow to store once signed', () => {
    const removal = request()
    jest.mocked(useBuildRemoveAllowlistTransaction).mockReturnValue(removal)

    renderReview([{ tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] }])
    fireEvent.click(screen.getByText('continue'))

    expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ configurationRequests: [removal] }))
  })

  it('should, when the removal is built, list the rules of its one request under the call', () => {
    const removal = request()
    jest.mocked(useBuildRemoveAllowlistTransaction).mockReturnValue(removal)

    renderReview([{ tokenAddress: faker.finance.ethereumAddress(), recipients: [faker.finance.ethereumAddress()] }])

    expect(jest.mocked(AllowlistTransactionCalls).mock.lastCall?.[0]).toMatchObject({
      requestedConfigurations: removal.configurations,
    })
  })
})
