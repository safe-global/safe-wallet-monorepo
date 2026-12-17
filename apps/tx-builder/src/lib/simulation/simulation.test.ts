import { Interface, TypedDataEncoder } from 'ethers'
import { getMultiSendCallOnlyDeployments, getSafeL2SingletonDeployments } from '@safe-global/safe-deployments'
import { getSimulationPayload, SimulationUnavailableError } from './simulation'

const EXEC_TRANSACTION = new Interface([
  'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures)',
])

const SAFE_TX_TYPES = {
  SafeTx: [
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'data', type: 'bytes' },
    { name: 'operation', type: 'uint8' },
    { name: 'safeTxGas', type: 'uint256' },
    { name: 'baseGas', type: 'uint256' },
    { name: 'gasPrice', type: 'uint256' },
    { name: 'gasToken', type: 'address' },
    { name: 'refundReceiver', type: 'address' },
    { name: 'nonce', type: 'uint256' },
  ],
}

const decodeExecTransaction = (input: string) => {
  const [to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver] =
    EXEC_TRANSACTION.decodeFunctionData('execTransaction', input)
  return { to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver }
}

// A 1.3.0 Safe on Polygon and the five calls of a batch that Safe Wallet proposed at nonce 40
const POLYGON_SAFE = {
  chainId: '137',
  safeAddress: '0xeE071f4B516F69a1603dA393CdE8e76C40E5Be85',
  multiSendCallOnly: {
    safeVersion: '1.3.0+L2',
    implementation: getSafeL2SingletonDeployments({ version: '1.3.0' })!.deployments.canonical!.address,
    isZkChain: false,
  },
}
const PROPOSED_NONCE = 40
const PROPOSED_SAFE_TX_HASH = '0xae4173056f52da2b087a7ca4655a6e26fc0544a3675848df6b8796279223f558'
const RECIPIENT = '0000000000000000000000009ff471f9f98f42e5151c7855fd1b5aa906b1af7e'
const PROPOSED_CALLS = [
  {
    to: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    value: '0',
    data: `0xa9059cbb${RECIPIENT}0000000000000000000000000000000000000000000000000000000045845545`,
  },
  {
    to: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
    value: '0',
    data: `0xa9059cbb${RECIPIENT}0000000000000000000000000000000000000000000000000000000090d20f63`,
  },
  {
    to: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
    value: '0',
    data: `0xa9059cbb${RECIPIENT}000000000000000000000000000000000000000000000000000000025d080f6f`,
  },
  {
    to: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619',
    value: '0',
    data: `0xa9059cbb${RECIPIENT}000000000000000000000000000000000000000000000000000d4c66f3313274`,
  },
  {
    to: '0x794a61358D6845594F94dc1DB02A252b5b4814aD',
    value: '0',
    data: `0x69328dec0000000000000000000000009a71012b13ca4d3d0cdc72a177df3ef03b0e76a3ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff${RECIPIENT}`,
  },
]

const simulationParams = {
  ...POLYGON_SAFE,
  safeNonce: `0x${PROPOSED_NONCE.toString(16).padStart(64, '0')}`,
  executionOwner: '0x6578183A203b41C419b93DF9121b5e3b26561aC5',
  transactions: PROPOSED_CALLS,
  gasLimit: 30_000_000,
}

describe('getSimulationPayload', () => {
  it('simulates a batch with the safeTxHash that Safe Wallet proposes for it', () => {
    const { input } = getSimulationPayload(simulationParams)
    const safeTx = decodeExecTransaction(input)

    const safeTxHash = TypedDataEncoder.hash(
      { chainId: POLYGON_SAFE.chainId, verifyingContract: POLYGON_SAFE.safeAddress },
      SAFE_TX_TYPES,
      { ...safeTx, nonce: PROPOSED_NONCE },
    )

    expect(safeTx.to).toBe(getMultiSendCallOnlyDeployments({ version: '1.3.0' })!.deployments.canonical!.address)
    expect(safeTx.operation).toBe(1n)
    expect(safeTxHash).toBe(PROPOSED_SAFE_TX_HASH)
  })

  it('does not simulate a batch when the MultiSendCallOnly of the Safe is unknown', () => {
    expect(() => getSimulationPayload({ ...simulationParams, chainId: '99999999' })).toThrow(SimulationUnavailableError)
  })

  it('does not simulate a batch of a Safe below 1.4.1 with an unknown master copy on an EraVM chain', () => {
    const unknownMasterCopy = { safeVersion: '1.3.0', implementation: '0x000000000000000000000000000000000000dEaD' }

    expect(() =>
      getSimulationPayload({
        ...simulationParams,
        chainId: '324',
        multiSendCallOnly: { ...unknownMasterCopy, isZkChain: true },
      }),
    ).toThrow(SimulationUnavailableError)
  })

  it('simulates a single call directly on its target', () => {
    const [call] = PROPOSED_CALLS

    const { input } = getSimulationPayload({
      ...simulationParams,
      multiSendCallOnly: undefined,
      transactions: [call],
    })

    expect(decodeExecTransaction(input)).toMatchObject({ to: call.to, data: call.data, operation: 0n })
  })
})
