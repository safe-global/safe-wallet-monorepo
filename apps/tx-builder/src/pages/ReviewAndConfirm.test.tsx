import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { AbiCoder, Interface } from 'ethers'
import { getMultiSendCallOnlyDeployments, getSafeL2SingletonDeployments } from '@safe-global/safe-deployments'
import { screen, waitFor } from '../test-utils'
import { SET_ADDRESS_METHOD, TEST_CONTRACT, buildBatchFile, renderApp, uploadJson } from '../test/app'
import { CHAIN_INFO, SAFE_INFO, fakeSdk } from '../test/sdk'
import { SIMULATION_URL, serveAbi, server } from '../test/server'
import { TenderlySimulatePayload } from '../lib/simulation/types'

jest.mock('@safe-global/safe-apps-react-sdk', () => jest.requireActual('../test/sdk').safeAppsReactSdkFake)

const EXEC_TRANSACTION = new Interface([
  'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures)',
])

const openReview = async (): Promise<UserEvent> => {
  const user = renderApp()
  await uploadJson(user, buildBatchFile())
  await user.click(await screen.findByRole('button', { name: 'Create Batch' }))
  await screen.findByText('Review and Confirm')
  return user
}

const serveSimulation = (status: boolean) => {
  const payloads: TenderlySimulatePayload[] = []
  server.use(
    http.post(SIMULATION_URL, async ({ request }) => {
      payloads.push((await request.json()) as TenderlySimulatePayload)
      return HttpResponse.json({
        simulation: { id: 'simulation-id', status },
        transaction: { error_message: 'execution reverted', error_info: { address: TEST_CONTRACT } },
      })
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

describe('Reviewing a batch', () => {
  beforeEach(() => {
    fakeSdk.txs.send.mockClear()
    fakeSdk.safe.getInfo.mockClear()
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

  describe('of two or more calls', () => {
    const multiSendCallOnly = (version: string) => getMultiSendCallOnlyDeployments({ version })!.deployments
    const l2Singleton = (version: string) => getSafeL2SingletonDeployments({ version })!.deployments

    const openTwoCallReview = async (): Promise<UserEvent> => {
      const [call] = buildBatchFile().transactions
      const user = renderApp()
      await uploadJson(user, buildBatchFile({ transactions: [call, call] }))
      await user.click(await screen.findByRole('button', { name: 'Create Batch' }))
      await screen.findByText('Review and Confirm')
      return user
    }

    const simulatedSafeTxTarget = (payload: TenderlySimulatePayload): string =>
      EXEC_TRANSACTION.decodeFunctionData('execTransaction', payload.input)[0]

    it.each([
      {
        version: '1.3.0+L2',
        implementation: l2Singleton('1.3.0').canonical!.address,
        // Sepolia lists the eip155 MultiSendCallOnly 1.3.0 first, which protocol-kit selects
        expected: multiSendCallOnly('1.3.0').eip155!.address,
      },
      {
        version: '1.4.1',
        implementation: l2Singleton('1.4.1').canonical!.address,
        expected: multiSendCallOnly('1.4.1').canonical!.address,
      },
    ])(
      'simulates a $version Safe through the MultiSendCallOnly that Safe Wallet proposes with',
      async ({ version, implementation, expected }) => {
        fakeSdk.safe.getInfo.mockResolvedValueOnce({ ...SAFE_INFO, version, implementation })
        const payloads = serveSimulation(true)
        const user = await openTwoCallReview()

        await user.click(await screen.findByRole('button', { name: 'Simulate' }))

        expect(await screen.findByText('Success')).toBeInTheDocument()
        expect(simulatedSafeTxTarget(payloads[0])).toBe(expected)
      },
    )

    it('reads the version from the Safe contract when Safe Wallet does not know it', async () => {
      fakeSdk.safe.getInfo.mockResolvedValueOnce({
        ...SAFE_INFO,
        version: null,
        implementation: l2Singleton('1.4.1').canonical!.address,
      })
      fakeSdk.eth.call.mockResolvedValueOnce(AbiCoder.defaultAbiCoder().encode(['string'], ['1.4.1']))
      const payloads = serveSimulation(true)
      const user = await openTwoCallReview()

      await user.click(await screen.findByRole('button', { name: 'Simulate' }))

      expect(await screen.findByText('Success')).toBeInTheDocument()
      expect(simulatedSafeTxTarget(payloads[0])).toBe(multiSendCallOnly('1.4.1').canonical!.address)
    })

    it('tells that simulation is not available when the MultiSendCallOnly of the Safe is unknown', async () => {
      // A chain that safe-deployments does not list
      jest.replaceProperty(SAFE_INFO, 'chainId', 99999999)
      const payloads = serveSimulation(true)
      const user = await openTwoCallReview()

      await user.click(await screen.findByRole('button', { name: 'Simulate' }))

      expect(await screen.findByText('Simulation is not available for this Safe')).toBeInTheDocument()
      expect(payloads).toHaveLength(0)
    })

    describe('on zkSync', () => {
      const ZKSYNC = 324
      const UNKNOWN_MASTER_COPY = '0x000000000000000000000000000000000000dEaD'

      beforeEach(() => {
        jest.replaceProperty(SAFE_INFO, 'chainId', ZKSYNC)
        server.use(
          http.get('*/v1/chains/:chainId', () =>
            HttpResponse.json({ ...CHAIN_INFO, chainId: String(ZKSYNC), features: ['TX_SIMULATION'], zk: true }),
          ),
        )
      })

      it('simulates a 1.4.1 Safe with an unknown master copy through the zksync MultiSendCallOnly', async () => {
        fakeSdk.safe.getInfo.mockResolvedValueOnce({
          ...SAFE_INFO,
          version: '1.4.1',
          implementation: UNKNOWN_MASTER_COPY,
        })
        const payloads = serveSimulation(true)
        const user = await openTwoCallReview()

        await user.click(await screen.findByRole('button', { name: 'Simulate' }))

        expect(await screen.findByText('Success')).toBeInTheDocument()
        expect(simulatedSafeTxTarget(payloads[0])).toBe(multiSendCallOnly('1.4.1').zksync!.address)
      })

      it('tells that simulation is not available for a 1.3.0 Safe with an unknown master copy', async () => {
        fakeSdk.safe.getInfo.mockResolvedValueOnce({ ...SAFE_INFO, implementation: UNKNOWN_MASTER_COPY })
        const payloads = serveSimulation(true)
        const user = await openTwoCallReview()

        await user.click(await screen.findByRole('button', { name: 'Simulate' }))

        expect(await screen.findByText('Simulation is not available for this Safe')).toBeInTheDocument()
        expect(payloads).toHaveLength(0)
      })
    })
  })

  it('simulates a single call without reading the contract info of the Safe', async () => {
    const payloads = serveSimulation(true)
    const user = await openReview()

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText('Success')).toBeInTheDocument()
    expect(payloads).toHaveLength(1)
    expect(fakeSdk.safe.getInfo).not.toHaveBeenCalled()
  })

  it('shows why a failed simulation reverted', async () => {
    serveSimulation(false)
    const user = await openReview()

    await user.click(await screen.findByRole('button', { name: 'Simulate' }))

    expect(await screen.findByText('Failed')).toBeInTheDocument()
    expect(screen.getByText('execution reverted')).toBeInTheDocument()
  })
})
