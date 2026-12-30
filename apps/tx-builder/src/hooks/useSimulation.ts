import { useCallback, useState, useMemo } from 'react'
import { Contract, type BrowserProvider } from 'ethers'
import type SafeAppsSDK from '@safe-global/safe-apps-sdk'
import type { SafeInfo } from '@safe-global/safe-apps-sdk'
import { resolveMultiSendCallOnlyAddress } from '@safe-global/utils/services/contracts/deploymentLookups'
import type { TenderlySimulation } from '../lib/simulation/types'
import {
  getSimulationPayload,
  getSimulation,
  getSimulationLink,
  isSimulationSupported,
} from '../lib/simulation/simulation'
import { useNetwork } from '../store/networkContext'
import { useTransactions } from '../store'
import type { ProposedTransaction } from '../typings/models'
import { FETCH_STATUS } from '../utils'
import useAsync from './useAsync'

type UseSimulationReturn =
  | {
      simulationRequestStatus:
        FETCH_STATUS.NOT_ASKED | FETCH_STATUS.ERROR | FETCH_STATUS.LOADING | FETCH_STATUS.NOT_AVAILABLE
      simulation: undefined
      simulateTransaction: () => void
      simulationLink: string
      simulationSupported: boolean
    }
  | {
      simulationRequestStatus: FETCH_STATUS.SUCCESS
      simulation: TenderlySimulation
      simulateTransaction: () => void
      simulationLink: string
      simulationSupported: boolean
    }

type SimulationResult = { status: FETCH_STATUS; simulation?: TenderlySimulation }

type SimulationState = SimulationResult & { transactions: ProposedTransaction[] }

const NOT_ASKED: SimulationResult = { status: FETCH_STATUS.NOT_ASKED }

const SAFE_VERSION_ABI = ['function VERSION() view returns (string)']

const getMultiSendCallOnlyAddress = async (
  sdk: SafeAppsSDK,
  provider: BrowserProvider,
  chainId: string,
): Promise<string | undefined> => {
  const { safeAddress, version, implementation } = await sdk.safe.getInfo()
  if (!implementation) {
    return undefined
  }

  const safeVersion: string = version ?? (await new Contract(safeAddress, SAFE_VERSION_ABI, provider).VERSION())
  return resolveMultiSendCallOnlyAddress({ chainId, safeVersion, implementation })
}

type SimulationContext = {
  sdk: SafeAppsSDK
  provider: BrowserProvider
  safe: SafeInfo
  transactions: ProposedTransaction[]
}

const simulate = async ({ sdk, provider, safe, transactions }: SimulationContext): Promise<SimulationResult> => {
  const chainId = safe.chainId.toString()
  const isBatch = transactions.length > 1
  const multiSendCallOnlyAddress = isBatch ? await getMultiSendCallOnlyAddress(sdk, provider, chainId) : undefined
  if (isBatch && !multiSendCallOnlyAddress) {
    return { status: FETCH_STATUS.NOT_AVAILABLE }
  }

  const block = await provider.getBlock('latest')
  const blockGasLimit = block?.gasLimit?.toString() || '30000000'

  const simulationPayload = getSimulationPayload({
    chainId,
    safeAddress: safe.safeAddress,
    executionOwner: safe.owners[0],
    transactions: transactions.map((t) => t.raw),
    gasLimit: parseInt(blockGasLimit),
    multiSendCallOnlyAddress,
  })

  return { status: FETCH_STATUS.SUCCESS, simulation: await getSimulation(simulationPayload) }
}

const useSimulation = (): UseSimulationReturn => {
  const { transactions } = useTransactions()
  const [state, setState] = useState<SimulationState>({ ...NOT_ASKED, transactions })
  const { status, simulation } = state.transactions === transactions ? state : NOT_ASKED
  const simulationLink = useMemo(() => getSimulationLink(simulation?.simulation.id || ''), [simulation])
  const { safe, sdk, provider } = useNetwork()
  const [simulationSupported = false] = useAsync(() => isSimulationSupported(safe.chainId.toString()), [safe.chainId])

  const simulateTransaction = useCallback(async () => {
    if (!provider) {
      return
    }

    const settle = (result: SimulationResult) =>
      setState((current) => (current.transactions === transactions ? { ...result, transactions } : current))

    setState({ status: FETCH_STATUS.LOADING, transactions })
    try {
      settle(await simulate({ sdk, provider, safe, transactions }))
    } catch (error) {
      console.error(error)
      settle({ status: FETCH_STATUS.ERROR })
    }
  }, [safe, sdk, transactions, provider])

  return {
    simulateTransaction,
    simulationRequestStatus: status,
    simulation,
    simulationLink,
    simulationSupported,
  } as UseSimulationReturn
}

export { useSimulation }
