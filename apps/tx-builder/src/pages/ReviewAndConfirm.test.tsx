import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import axios from 'axios'
import { AbiCoder, Interface } from 'ethers'
import { act, screen, waitFor } from '../test-utils'
import { SET_ADDRESS_METHOD, TEST_CONTRACT, buildBatchFile, renderApp, uploadJson } from '../test/app'
import { SAFE_INFO, fakeSdk } from '../test/sdk'
import { SIMULATION_URL, serveAbi, server } from '../test/server'
import type { TenderlySimulatePayload } from '../lib/simulation/types'
import type { BatchFile } from '../typings/models'

jest.mock('@safe-global/safe-apps-react-sdk', () => jest.requireActual('../test/sdk').safeAppsReactSdkFake)

const L1_MASTER_COPY_130 = '0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552'
const L2_MASTER_COPY_141 = '0x29fcB43b46531BcA003ddC8FCB67FFE91900C762'
const L2_MASTER_COPY_150 = '0xEdd160fEBBD92E350D4D398fb636302fccd67C7e'
const SEPOLIA_MULTI_SEND_CALL_ONLY_130 = '0xA1dabEF33b3B82c7814B6D82A79e50F4AC44102B'
const MULTI_SEND_CALL_ONLY_141 = '0x9641d764fc13c8B624c04430C7356C1C7C8102e2'
const MULTI_SEND_CALL_ONLY_150 = '0xA83c336B20401Af773B6219BA5027174338D1836'
const UNKNOWN_MASTER_COPY = '0x000000000000000000000000000000000000dEaD'
const NOT_AVAILABLE_TEXT = 'Simulation is not available for this Safe'
const ERROR_TEXT = 'An unexpected error occurred during simulation.'

const EXEC_TRANSACTION = new Interface([
  'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures)',
])

const twoCallBatch = (): BatchFile => {
  const call = buildBatchFile().transactions[0]
  return buildBatchFile({ transactions: [call, { ...call, contractInputsValues: { newValue: TEST_CONTRACT } }] })
}

const hostReportsSafe = (safe: { version: string | null; implementation?: string }) => {
  fakeSdk.safe.getInfo.mockResolvedValueOnce({
    ...SAFE_INFO,
    nonce: 0,
    modules: null,
    fallbackHandler: null,
    guard: null,
    implementation: safe.implementation as string,
    version: safe.version,
  })
}

const decodeSafeTransaction = (payload: TenderlySimulatePayload) => {
  const [to, , , operation] = EXEC_TRANSACTION.decodeFunctionData('execTransaction', payload.input)
  return { to, operation: Number(operation) }
}

const openReview = async (batch: BatchFile = buildBatchFile()): Promise<UserEvent> => {
  const user = renderApp()
  await uploadJson(user, batch)
  await user.click(await screen.findByRole('button', { name: 'Create Batch' }))
  await screen.findByText('Review and Confirm')
  return user
}

const simulationResponse = (status: boolean) =>
  HttpResponse.json({
    simulation: { id: 'simulation-id', status },
    transaction: { error_message: 'execution reverted', error_info: { address: TEST_CONTRACT } },
  })

const serveSimulation = (status: boolean, responseSent: Promise<void> = Promise.resolve()) => {
  const payloads: TenderlySimulatePayload[] = []
  server.use(
    http.post(SIMULATION_URL, async ({ request }) => {
      payloads.push((await request.json()) as TenderlySimulatePayload)
      await responseSent
      return simulationResponse(status)
    }),
  )
  return payloads
}

const pasteInto = async (user: UserEvent, field: HTMLElement, text: string): Promise<void> => {
  await user.click(field)
  await user.paste(text)
}

const addSetAddressCall = async (user: UserEvent): Promise<void> => {
  await pasteInto(user, await screen.findByLabelText('Enter Address or ENS Name'), TEST_CONTRACT)
  await pasteInto(user, await screen.findByLabelText(/^newValue \(address\)/), SAFE_INFO.owners[0])
  await user.click(screen.getByRole('button', { name: 'Add new transaction' }))
}

const deleteFirstCall = async (user: UserEvent): Promise<void> => {
  await user.click(screen.getAllByRole('button', { name: 'Delete transaction' })[0])
  await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
}

const deliverLateSimulation = async (sendResponse: () => void, simulationRequest: Promise<unknown>) => {
  await act(async () => {
    sendResponse()
    await simulationRequest
  })
}

const queryCloseSimulationButton = () => screen.queryByRole('button', { name: 'Close simulation' })

describe('Reviewing a batch', () => {
  beforeEach(() => {
    fakeSdk.txs.send.mockClear()
    fakeSdk.safe.getInfo.mockReset()
    fakeSdk.eth.call.mockClear()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('sends every call of the batch to the Safe and shows the success', async () => {
    const user = await openReview()

    await user.click(screen.getByRole('button', { name: 'Send Batch' }))

    expect(await screen.findByText('Transaction Batch in the queue.')).toBeInTheDocument()
    expect(fakeSdk.txs.send).toHaveBeenCalledWith({ txs: [expect.objectContaining({ to: TEST_CONTRACT })] })
  })

  it('keeps the batch on the review when the Safe does not send it', async () => {
    const logError = jest.spyOn(console, 'error').mockImplementation(() => {})
    fakeSdk.txs.send.mockRejectedValueOnce(new Error('Transaction was rejected'))
    const user = await openReview()

    await user.click(screen.getByRole('button', { name: 'Send Batch' }))

    await waitFor(() => expect(logError).toHaveBeenCalledWith('Error sending transactions:', expect.any(Error)))
    expect(screen.queryByText('Transaction Batch in the queue.')).not.toBeInTheDocument()
    expect(screen.getByText('Review and Confirm')).toBeInTheDocument()
    expect(screen.getByText('testAddressValue')).toBeInTheDocument()
  })

  it('keeps the batch when the user goes back to add another call', async () => {
    serveAbi([{ ...SET_ADDRESS_METHOD, type: 'function', stateMutability: 'nonpayable' }])
    const user = await openReview()

    await user.click(screen.getByRole('link', { name: 'Back to Transaction Creation' }))
    await addSetAddressCall(user)
    await user.click(screen.getByRole('button', { name: 'Create Batch' }))

    await screen.findByText('Review and Confirm')
    expect(screen.getAllByText('testAddressValue')).toHaveLength(2)
  })

  it('clears the batch when the user confirms the cancel', async () => {
    const user = await openReview()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Yes, clear' }))

    expect(await screen.findByText('choose a file')).toBeInTheDocument()
  })

  it('keeps the batch when the user goes back from the cancel', async () => {
    const user = await openReview()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByText('Review and Confirm')).toBeInTheDocument()
    expect(screen.getByText('testAddressValue')).toBeInTheDocument()
  })

  it('simulates the batch as executed by a Safe owner and shows the success', async () => {
    const payloads = serveSimulation(true)
    const user = await openReview()

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText('Success')).toBeInTheDocument()
    expect(payloads[0]).toMatchObject({ network_id: '11155111', from: SAFE_INFO.owners[0], to: SAFE_INFO.safeAddress })
  })

  it('simulates a single call directly on its contract without asking the host for the Safe', async () => {
    const payloads = serveSimulation(true)
    const user = await openReview()

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    await screen.findByText('Success')
    expect(decodeSafeTransaction(payloads[0])).toEqual({ to: TEST_CONTRACT, operation: 0 })
    expect(fakeSdk.safe.getInfo).not.toHaveBeenCalled()
  })

  it.each([
    ['1.3.0', L1_MASTER_COPY_130, SEPOLIA_MULTI_SEND_CALL_ONLY_130],
    ['1.4.1+L2', L2_MASTER_COPY_141, MULTI_SEND_CALL_ONLY_141],
    ['1.5.0+L2', L2_MASTER_COPY_150, MULTI_SEND_CALL_ONLY_150],
  ])(
    'simulates a batch of a %s Safe as a DELEGATECALL of the MultiSendCallOnly that Safe Wallet proposes',
    async (version, implementation, multiSendCallOnly) => {
      hostReportsSafe({ version, implementation })
      const payloads = serveSimulation(true)
      const user = await openReview(twoCallBatch())

      await user.click(await screen.findByRole('button', { name: 'Simulate' }))

      await screen.findByText('Success')
      expect(decodeSafeTransaction(payloads[0])).toEqual({ to: multiSendCallOnly, operation: 1 })
    },
  )

  it('reads the Safe version from the Safe contract when the host reports none', async () => {
    hostReportsSafe({ version: null, implementation: L2_MASTER_COPY_141 })
    fakeSdk.eth.call.mockResolvedValueOnce(AbiCoder.defaultAbiCoder().encode(['string'], ['1.4.1']))
    const payloads = serveSimulation(true)
    const user = await openReview(twoCallBatch())

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    await screen.findByText('Success')
    expect(decodeSafeTransaction(payloads[0])).toEqual({ to: MULTI_SEND_CALL_ONLY_141, operation: 1 })
  })

  it.each([
    ['the host reports no master copy', undefined],
    ['the master copy is unknown', UNKNOWN_MASTER_COPY],
  ])('shows that a batch simulation is not available when %s', async (_, implementation) => {
    hostReportsSafe({ version: '1.3.0', implementation })
    const payloads = serveSimulation(true)
    const user = await openReview(twoCallBatch())

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText(NOT_AVAILABLE_TEXT)).toBeInTheDocument()
    expect(payloads).toHaveLength(0)
  })

  it('shows the simulation error and simulates nothing when the host cannot report the Safe', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    fakeSdk.safe.getInfo.mockRejectedValueOnce(new Error('The host did not answer'))
    const payloads = serveSimulation(true)
    const user = await openReview(twoCallBatch())

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument()
    expect(payloads).toHaveLength(0)
  })

  it('shows the simulation error and simulates nothing when the Safe version cannot be read', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    hostReportsSafe({ version: null, implementation: L2_MASTER_COPY_141 })
    fakeSdk.eth.call.mockRejectedValueOnce(new Error('execution reverted'))
    const payloads = serveSimulation(true)
    const user = await openReview(twoCallBatch())

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument()
    expect(payloads).toHaveLength(0)
  })

  it('shows the simulation error when Tenderly does not answer', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    server.use(http.post(SIMULATION_URL, () => HttpResponse.error()))
    const user = await openReview()

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText(ERROR_TEXT)).toBeInTheDocument()
  })

  it('hides the simulation result when a call is deleted from the batch', async () => {
    hostReportsSafe({ version: '1.3.0', implementation: L1_MASTER_COPY_130 })
    serveSimulation(true)
    const user = await openReview(twoCallBatch())
    await user.click(await screen.findByRole('button', { name: 'Simulate' }))
    await screen.findByText('Success')
    expect(queryCloseSimulationButton()).toBeInTheDocument()

    await deleteFirstCall(user)

    expect(queryCloseSimulationButton()).not.toBeInTheDocument()
  })

  it('hides the simulation result when the user closes it', async () => {
    serveSimulation(true)
    const user = await openReview()
    await user.click(await screen.findByRole('button', { name: 'Simulate' }))
    await screen.findByText('Success')

    await user.click(screen.getByRole('button', { name: 'Close simulation' }))

    expect(queryCloseSimulationButton()).not.toBeInTheDocument()
    expect(screen.queryByText('Success')).not.toBeInTheDocument()
  })

  it('keeps the result of the current batch when the simulation of an earlier batch finishes later', async () => {
    hostReportsSafe({ version: '1.3.0', implementation: L1_MASTER_COPY_130 })
    let sendEarlierResponse = () => {}
    const earlierResponseSent = new Promise<void>((resolve) => (sendEarlierResponse = resolve))
    let requestCount = 0
    server.use(
      http.post(SIMULATION_URL, async () => {
        requestCount += 1
        const isEarlierBatch = requestCount === 1
        if (isEarlierBatch) {
          await earlierResponseSent
        }
        return simulationResponse(!isEarlierBatch)
      }),
    )
    const simulationRequests = jest.spyOn(axios, 'post')
    const user = await openReview(twoCallBatch())
    await user.click(await screen.findByRole('button', { name: 'Simulate' }))
    await waitFor(() => expect(requestCount).toBe(1))
    await deleteFirstCall(user)
    await user.click(screen.getByRole('button', { name: 'Simulate' }))
    await screen.findByText('Success')

    await deliverLateSimulation(sendEarlierResponse, simulationRequests.mock.results[0].value)

    expect(screen.getByText('Success')).toBeInTheDocument()
    expect(screen.queryByText('Failed')).not.toBeInTheDocument()
  })

  it('shows no simulation of a batch other than the current one, also after its response arrives', async () => {
    hostReportsSafe({ version: '1.3.0', implementation: L1_MASTER_COPY_130 })
    let sendResponse = () => {}
    const payloads = serveSimulation(true, new Promise<void>((resolve) => (sendResponse = resolve)))
    const simulationRequests = jest.spyOn(axios, 'post')
    const user = await openReview(twoCallBatch())
    await user.click(await screen.findByRole('button', { name: 'Simulate' }))
    await waitFor(() => expect(payloads).toHaveLength(1))
    expect(queryCloseSimulationButton()).toBeInTheDocument()

    await deleteFirstCall(user)
    await deliverLateSimulation(sendResponse, simulationRequests.mock.results[0].value)

    expect(queryCloseSimulationButton()).not.toBeInTheDocument()
  })

  it('shows why a failed simulation reverted', async () => {
    serveSimulation(false)
    const user = await openReview()

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText('Failed')).toBeInTheDocument()
    expect(screen.getByText('execution reverted')).toBeInTheDocument()
  })
})
