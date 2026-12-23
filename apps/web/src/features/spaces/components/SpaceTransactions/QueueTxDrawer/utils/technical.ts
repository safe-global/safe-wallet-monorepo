import type {
  AddressInfo,
  MultisigExecutionDetails,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type {
  QueueTxDataField,
  QueueTxTechnical,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import type { SafeVersion } from '@safe-global/types-kit'
import { getDomainHash, getSafeTxMessageHash } from '@safe-global/utils/utils/safe-hashes'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { isCustomTxInfo, isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'
import { toParty } from './format'

const OPERATIONS: Record<number, string> = { 0: '0 (call)', 1: '1 (delegate call)' }

type CallFields = { to: string; value: string; data: string; operation: number }

type SafeTxData = CallFields & {
  safeTxGas: string
  baseGas: string
  gasPrice: string
  gasToken: string
  refundReceiver: string
  nonce: number
}

const tryHash = (hash: () => string): string | undefined => {
  try {
    return hash()
  } catch {
    return undefined
  }
}

const EMPTY_CALL: CallFields = { to: '', value: '0', data: '0x', operation: 0 }

const getCallFields = (txData: TransactionDetails['txData']): CallFields => {
  if (!txData) {
    return EMPTY_CALL
  }
  return {
    to: txData.to.value ?? EMPTY_CALL.to,
    value: txData.value ?? EMPTY_CALL.value,
    data: txData.hexData ?? EMPTY_CALL.data,
    operation: txData.operation ?? EMPTY_CALL.operation,
  }
}

const getSafeTxData = (call: CallFields, execution?: MultisigExecutionDetails): SafeTxData | undefined =>
  execution && {
    ...call,
    safeTxGas: execution.safeTxGas,
    baseGas: execution.baseGas,
    gasPrice: execution.gasPrice,
    gasToken: execution.gasToken,
    refundReceiver: execution.refundReceiver.value,
    nonce: execution.nonce,
  }

type KnownAddresses = { to?: AddressInfo; index: Record<string, AddressInfo> }

// Names as in components/transactions/TxDetails/Summary: the custom tx's `to`, then the gateway's address index
const getKnownAddresses = ({ txInfo, txData }: TransactionDetails): KnownAddresses => {
  const index = txData?.addressInfoIndex ?? {}
  const to = txData && ((isCustomTxInfo(txInfo) && txInfo.to) || index[txData.to.value] || txData.to)
  return { to: to ?? undefined, index }
}

const getGasTokenInfo = ({ gasToken, gasTokenInfo }: MultisigExecutionDetails): AddressInfo | undefined =>
  gasTokenInfo ? { value: gasToken, name: gasTokenInfo.name, logoUri: gasTokenInfo.logoUri } : undefined

const addressField = (label: string, address: string, known?: AddressInfo): QueueTxDataField => ({
  label,
  value: address,
  mono: true,
  party: address ? toParty({ ...known, value: address }) : undefined,
})

// A zero GasToken or RefundReceiver means "none": nothing to copy, open or save
const optionalAddressField = (label: string, address: string, known?: AddressInfo): QueueTxDataField =>
  sameAddress(address, ZERO_ADDRESS) ? { label, value: address, mono: true } : addressField(label, address, known)

const getDataFields = (
  call: CallFields,
  known: KnownAddresses,
  execution?: MultisigExecutionDetails,
): QueueTxDataField[] => {
  const signatures = (execution?.confirmations ?? [])
    .flatMap(({ signature }) => (signature ? [signature] : []))
    .map((signature, index) => ({ label: `Signature ${index + 1}`, value: signature, mono: true }))
  return [
    addressField('To', call.to, known.to),
    { label: 'Value', value: call.value, mono: true },
    { label: 'Data', value: call.data, mono: true, hex: true },
    { label: 'Operation', value: OPERATIONS[call.operation] ?? String(call.operation) },
    ...(execution
      ? [
          { label: 'SafeTxGas', value: execution.safeTxGas, mono: true },
          { label: 'BaseGas', value: execution.baseGas, mono: true },
          { label: 'GasPrice', value: execution.gasPrice, mono: true },
          optionalAddressField(
            'GasToken',
            execution.gasToken,
            known.index[execution.gasToken] ?? getGasTokenInfo(execution),
          ),
          optionalAddressField(
            'RefundReceiver',
            execution.refundReceiver.value,
            known.index[execution.refundReceiver.value] ?? execution.refundReceiver,
          ),
          { label: 'Nonce', value: String(execution.nonce), mono: true },
        ]
      : []),
    ...signatures,
  ]
}

// Mirrors useDomainHash and useMessageHash in components/transactions/TxDetails/Summary/SafeTxHashDataRow
const getHashes = (
  safe: { chainId: string; safeAddress: string; safeVersion?: string | null },
  execution?: MultisigExecutionDetails,
  safeTxData?: SafeTxData,
): QueueTxDataField[] => {
  const version = safe.safeVersion as SafeVersion | null | undefined
  const domainHash = version
    ? tryHash(() => getDomainHash({ chainId: safe.chainId, safeAddress: safe.safeAddress, safeVersion: version }))
    : undefined
  const messageHash =
    version && safeTxData ? tryHash(() => getSafeTxMessageHash({ safeVersion: version, safeTxData })) : undefined
  return [
    ...(domainHash ? [{ label: 'Domain hash', value: domainHash, mono: true }] : []),
    ...(messageHash ? [{ label: 'Message hash', value: messageHash, mono: true }] : []),
    ...(execution ? [{ label: 'safeTxHash', value: execution.safeTxHash, mono: true }] : []),
  ]
}

const getJson = (call: CallFields, execution?: MultisigExecutionDetails, safeTxData?: SafeTxData): string =>
  JSON.stringify(
    {
      ...safeTxData,
      ...call,
      signatures: execution?.confirmations.map(({ signer, signature }) => ({ signer: signer.value, signature })),
      safeTxHash: execution?.safeTxHash,
    },
    null,
    2,
  )

/** The Safe transaction's fields, hashes and raw JSON, as the receipt of a signing flow shows them */
export const getTechnical = (args: {
  details?: TransactionDetails
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  chainId: string
  safeAddress: string
  /** The Safe's version, for the domain and message hashes; unknown until its info loads */
  safeVersion?: string | null
}): QueueTxTechnical => {
  const { details } = args
  if (!details) {
    return args.isError ? { state: 'error', onRetry: args.onRetry } : { state: 'loading' }
  }
  const execution = isMultisigDetailedExecutionInfo(details.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  const call = getCallFields(details.txData)
  const safeTxData = getSafeTxData(call, execution)

  return {
    state: 'ready',
    method: details.txData?.dataDecoded?.method,
    data: getDataFields(call, getKnownAddresses(details), execution),
    hashes: getHashes(args, execution, safeTxData),
    json: getJson(call, execution, safeTxData),
  }
}
