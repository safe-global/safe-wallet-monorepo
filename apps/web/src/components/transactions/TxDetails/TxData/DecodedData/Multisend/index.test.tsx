import type { Mock } from 'vitest'
import { render, renderWithUserEvent, waitFor, within } from '@/tests/test-utils'
import Multisend from '.'
import { Operation } from '@safe-global/store/gateway/types'
import { faker } from '@faker-js/faker'
import { Safe__factory } from '@safe-global/utils/types/contracts'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import useSafeAddress from '@/hooks/useSafeAddress'
import { multiSendDefaultsToSelf } from '@safe-global/utils/utils/multiSend'
import { basicTypesActions, multiSendTxDataBuilder } from '@/tests/builders/dataDecoded'
import { transactionDataBuilder } from '@/tests/builders/transactionDetails'

vi.mock('@/hooks/useSafeAddress')
vi.mock('@safe-global/utils/utils/multiSend', async () => ({
  ...(await vi.importActual('@safe-global/utils/utils/multiSend')),
  multiSendDefaultsToSelf: vi.fn(),
}))

const safeInterface = Safe__factory.createInterface()
const encodeEnableModule = (module: string) => safeInterface.encodeFunctionData('enableModule', [module])

const buildMultisendTxData = (innerTxs: Array<{ to: string; module: string }>) => ({
  to: { value: faker.finance.ethereumAddress() },
  value: '0',
  operation: Operation.DELEGATE,
  addressInfoIndex: {},
  dataDecoded: {
    method: 'multiSend',
    parameters: [
      {
        name: 'transactions',
        type: 'bytes',
        value: '0x',
        valueDecoded: innerTxs.map(({ to, module }) => ({
          operation: Operation.CALL,
          to,
          value: '0',
          data: encodeEnableModule(module),
          dataDecoded: {
            method: 'enableModule',
            parameters: [{ name: 'module', type: 'address', value: module }],
          },
        })),
      },
    ],
  },
})

describe('Multisend', () => {
  const safeAddress = faker.finance.ethereumAddress()

  beforeEach(() => {
    ;(useSafeAddress as Mock).mockReturnValue(safeAddress)
    // Default: the batch's MultiSend version defaults a zero `to` to the Safe (v1.5.0+)
    ;(multiSendDefaultsToSelf as Mock).mockReturnValue(true)
  })

  it('resolves a zero-address inner action to the Safe (MultiSend v1.5.0+ defaults `to` to address(this))', async () => {
    const moduleAddress = faker.finance.ethereumAddress()
    const result = renderWithUserEvent(
      <Multisend txData={buildMultisendTxData([{ to: ZERO_ADDRESS, module: moduleAddress }])} />,
    )

    await result.user.click(result.getByTestId('expande-all-btn'))

    // The action is shown as targeting the Safe, not a bare call to the zero address
    expect(result.getByText('This Safe account')).toBeInTheDocument()
    expect(result.queryByText('0x0000...0000')).not.toBeInTheDocument()
  })

  it('leaves a non-zero inner action target unchanged', async () => {
    const contract = faker.finance.ethereumAddress()
    const moduleAddress = faker.finance.ethereumAddress()
    const result = renderWithUserEvent(
      <Multisend txData={buildMultisendTxData([{ to: contract, module: moduleAddress }])} />,
    )

    await result.user.click(result.getByTestId('expande-all-btn'))

    // A real target is not rewritten to the Safe
    expect(result.queryByText('This Safe account')).not.toBeInTheDocument()
  })

  it('does NOT resolve the zero address for a pre-1.5.0 MultiSend (keeps the raw zero address)', async () => {
    // Older MultiSend versions call the zero address as-is — no zero->Safe default
    ;(multiSendDefaultsToSelf as Mock).mockReturnValue(false)
    const moduleAddress = faker.finance.ethereumAddress()
    const result = renderWithUserEvent(
      <Multisend txData={buildMultisendTxData([{ to: ZERO_ADDRESS, module: moduleAddress }])} />,
    )

    await result.user.click(result.getByTestId('expande-all-btn'))

    expect(result.getByText('0x0000...0000')).toBeInTheDocument()
    expect(result.queryByText('This Safe Account')).not.toBeInTheDocument()
  })

  it('renders every action of a batch that uses every ABI type', async () => {
    const actions = basicTypesActions()
    const result = renderWithUserEvent(<Multisend txData={multiSendTxDataBuilder(actions).build()} />)

    await result.user.click(result.getByTestId('expande-all-btn'))

    const items = result.getAllByTestId('action-item')
    expect(items).toHaveLength(actions.length)
    items.forEach((item, index) => {
      expect(within(item).getByText(actions[index].dataDecoded.method)).toBeInTheDocument()
    })
    expect(result.queryByText('Error parsing data')).not.toBeInTheDocument()
  }, 15_000)

  it('lists the actions under an "All actions" header', async () => {
    const { getByTestId } = render(<Multisend txData={multiSendTxDataBuilder().build()} />)

    await waitFor(() => expect(getByTestId('all-actions')).toHaveTextContent('All actions'))
  })

  it('expands every action with "Expand all" and collapses them with "Collapse all"', async () => {
    const actions = basicTypesActions()
    const result = renderWithUserEvent(<Multisend txData={multiSendTxDataBuilder(actions).build()} />)
    const expandedStates = () => result.getAllByTestId('action-item').map((item) => item.getAttribute('aria-expanded'))

    expect(expandedStates()).toEqual(actions.map(() => 'false'))

    await result.user.click(result.getByRole('button', { name: 'Expand all' }))
    expect(expandedStates()).toEqual(actions.map(() => 'true'))

    await result.user.click(result.getByRole('button', { name: 'Collapse all' }))
    expect(expandedStates()).toEqual(actions.map(() => 'false'))
  })

  it('opens delegate call actions by default and keeps plain calls closed', async () => {
    const [call, delegateCall] = basicTypesActions()
    const actions = [call, { ...delegateCall, operation: Operation.DELEGATE }]
    const result = render(<Multisend txData={multiSendTxDataBuilder(actions).build()} />)

    await waitFor(() =>
      expect(result.getAllByTestId('action-item').map((item) => item.getAttribute('aria-expanded'))).toEqual([
        'false',
        'true',
      ]),
    )
  })

  it('renders nothing when the multiSend call has no parameters', () => {
    const txData = transactionDataBuilder()
      .with({ dataDecoded: { method: 'multiSend', parameters: [] } })
      .build()

    const { container } = render(<Multisend txData={txData} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('resolves a zero-address inner action to the executing Safe when overridden (nested Safe)', async () => {
    // Nested Safe: the batch executes in a different Safe than the connected one
    const nestedSafe = faker.finance.ethereumAddress()
    const moduleAddress = faker.finance.ethereumAddress()
    const result = renderWithUserEvent(
      <Multisend
        txData={buildMultisendTxData([{ to: ZERO_ADDRESS, module: moduleAddress }])}
        executingSafeAddress={nestedSafe}
      />,
    )

    await result.user.click(result.getByTestId('expande-all-btn'))

    // Resolves to the nested Safe, not the connected one ("This Safe account" is the connected Safe)
    expect(result.queryByText('This Safe account')).not.toBeInTheDocument()
    expect(result.queryByText('0x0000...0000')).not.toBeInTheDocument()
  })
})
