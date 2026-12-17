import { useCallback, useState, useMemo } from 'react'
import { BrowserProvider, Interface } from 'ethers'
import { ChainInfo, getChainConfig } from '@safe-global/safe-gateway-typescript-sdk'
import type SafeAppsSDK from '@safe-global/safe-apps-sdk'
import { TenderlySimulation } from '../lib/simulation/types'
import {
  getSimulationPayload,
  getSimulation,
  getSimulationLink,
  isSimulationSupported,
  isZkChain,
  SimulationUnavailableError,
  type MultiSendCallOnlyInputs,
} from '../lib/simulation/simulation'
import { useNetwork } from '../store/networkContext'
import { useTransactions } from '../store'
import { FETCH_STATUS } from '../utils'
import useAsync from './useAsync'

type UseSimulationReturn =
  | {
      simulationRequestStatus: FETCH_STATUS.NOT_ASKED | FETCH_STATUS.ERROR | FETCH_STATUS.LOADING
      simulation: undefined
      simulateTransaction: () => void
      simulationLink: string
      simulationSupported: boolean
      simulationError: string
    }
  | {
      simulationRequestStatus: FETCH_STATUS.SUCCESS
      simulation: TenderlySimulation
      simulateTransaction: () => void
      simulationLink: string
      simulationSupported: boolean
      simulationError: string
    }

const UNEXPECTED_SIMULATION_ERROR = 'An unexpected error occurred during simulation.'

const SAFE_VERSION_INTERFACE = new Interface(['function VERSION() view returns (string)'])

const readSafeVersion = async (provider: BrowserProvider, safeAddress: string): Promise<string> => {
  const result = await provider.call({ to: safeAddress, data: SAFE_VERSION_INTERFACE.encodeFunctionData('VERSION') })
  const [version] = SAFE_VERSION_INTERFACE.decodeFunctionResult('VERSION', result)
  return String(version)
}

// Safe Wallet sends a null version for a master copy it does not support, so read it from the Safe
const getMultiSendCallOnlyInputs = async (
  sdk: SafeAppsSDK,
  provider: BrowserProvider,
  safeAddress: string,
  chainConfig: ChainInfo,
): Promise<MultiSendCallOnlyInputs> => {
  const { version, implementation } = await sdk.safe.getInfo()
  const safeVersion = version ?? (await readSafeVersion(provider, safeAddress))
  return { safeVersion, implementation, isZkChain: isZkChain(chainConfig) }
}

const getBlockGasLimit = async (provider: BrowserProvider): Promise<number> => {
  const block = await provider.getBlock('latest')
  return parseInt(block?.gasLimit?.toString() || '30000000')
}

const useSimulation = (): UseSimulationReturn => {
  const { transactions } = useTransactions()
  const [simulation, setSimulation] = useState<TenderlySimulation | undefined>()
  const [simulationRequestStatus, setSimulationRequestStatus] = useState<FETCH_STATUS>(FETCH_STATUS.NOT_ASKED)
  const [simulationError, setSimulationError] = useState<string>(UNEXPECTED_SIMULATION_ERROR)
  const simulationLink = useMemo(() => getSimulationLink(simulation?.simulation.id || ''), [simulation])
  const { sdk, safe, provider } = useNetwork()
  const [chainConfig] = useAsync(() => getChainConfig(safe.chainId.toString()), [safe.chainId])
  const simulationSupported = chainConfig ? isSimulationSupported(chainConfig) : false

  const simulateTransaction = useCallback(async () => {
    if (!provider || !chainConfig) return

    setSimulationRequestStatus(FETCH_STATUS.LOADING)
    try {
      const rawTransactions = transactions.map((t) => t.raw)
      // A single call is simulated on its target, without a MultiSendCallOnly
      const multiSendCallOnly =
        rawTransactions.length > 1
          ? await getMultiSendCallOnlyInputs(sdk, provider, safe.safeAddress, chainConfig)
          : undefined
      const safeNonce = await provider.getStorage(safe.safeAddress, `0x${'3'.padStart(64, '0')}`)

      const simulationPayload = getSimulationPayload({
        chainId: safe.chainId.toString(),
        safeAddress: safe.safeAddress,
        executionOwner: safe.owners[0],
        safeNonce,
        transactions: rawTransactions,
        gasLimit: await getBlockGasLimit(provider),
        multiSendCallOnly,
      })

      const simulationResponse = await getSimulation(simulationPayload)
      setSimulation(simulationResponse)
      setSimulationRequestStatus(FETCH_STATUS.SUCCESS)
    } catch (error) {
      if (error instanceof SimulationUnavailableError) {
        setSimulationError(error.message)
      } else {
        console.error(error)
        setSimulationError(UNEXPECTED_SIMULATION_ERROR)
      }
      setSimulationRequestStatus(FETCH_STATUS.ERROR)
    }
  }, [sdk, safe, transactions, provider, chainConfig])

  return {
    simulateTransaction,
    simulationRequestStatus,
    simulation,
    simulationLink,
    simulationSupported,
    simulationError,
  } as UseSimulationReturn
}

export { useSimulation }
