import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueTxDataField, QueueTxTechnical } from '@safe-global/views/features/spaces/components/QueueTxDrawer'
import type { SafeVersion } from '@safe-global/types-kit'
import { getDomainHash, getSafeTxMessageHash } from '@safe-global/utils/utils/safe-hashes'
import { isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'

const OPERATIONS: Record<number, string> = { 0: '0 (call)', 1: '1 (delegate call)' }

const tryHash = (hash: () => string): string | undefined => {
  try {
    return hash()
  } catch {
    return undefined
  }
}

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
  const txData = details.txData
  const execution = isMultisigDetailedExecutionInfo(details.detailedExecutionInfo)
    ? details.detailedExecutionInfo
    : undefined
  const to = txData?.to.value ?? ''
  const value = txData?.value ?? '0'
  const data = txData?.hexData ?? '0x'
  const operation = txData?.operation ?? 0

  const signatures = (execution?.confirmations ?? [])
    .flatMap(({ signature }) => (signature ? [signature] : []))
    .map((signature, index) => ({ label: `Signature ${index + 1}`, value: signature, mono: true }))
  const dataFields: QueueTxDataField[] = [
    { label: 'To', value: to, mono: true },
    { label: 'Value', value, mono: true },
    { label: 'Data', value: data, mono: true, hex: true },
    { label: 'Operation', value: OPERATIONS[operation] ?? String(operation) },
    ...(execution
      ? [
          { label: 'SafeTxGas', value: execution.safeTxGas, mono: true },
          { label: 'BaseGas', value: execution.baseGas, mono: true },
          { label: 'GasPrice', value: execution.gasPrice, mono: true },
          { label: 'GasToken', value: execution.gasToken, mono: true },
          { label: 'RefundReceiver', value: execution.refundReceiver.value, mono: true },
          { label: 'Nonce', value: String(execution.nonce), mono: true },
        ]
      : []),
    ...signatures,
  ]

  const safeTxData = execution && {
    to,
    value,
    data,
    operation,
    safeTxGas: execution.safeTxGas,
    baseGas: execution.baseGas,
    gasPrice: execution.gasPrice,
    gasToken: execution.gasToken,
    refundReceiver: execution.refundReceiver.value,
    nonce: execution.nonce,
  }
  // Mirrors useDomainHash and useMessageHash in components/transactions/TxDetails/Summary/SafeTxHashDataRow
  const version = args.safeVersion as SafeVersion | null | undefined
  const domainHash = version
    ? tryHash(() => getDomainHash({ chainId: args.chainId, safeAddress: args.safeAddress, safeVersion: version }))
    : undefined
  const messageHash =
    version && safeTxData ? tryHash(() => getSafeTxMessageHash({ safeVersion: version, safeTxData })) : undefined
  const hashes: QueueTxDataField[] = [
    ...(domainHash ? [{ label: 'Domain hash', value: domainHash, mono: true }] : []),
    ...(messageHash ? [{ label: 'Message hash', value: messageHash, mono: true }] : []),
    ...(execution ? [{ label: 'safeTxHash', value: execution.safeTxHash, mono: true }] : []),
  ]

  return {
    state: 'ready',
    method: txData?.dataDecoded?.method,
    data: dataFields,
    hashes,
    json: JSON.stringify(
      {
        ...safeTxData,
        to,
        value,
        data,
        operation,
        signatures: execution?.confirmations.map(({ signer, signature }) => ({ signer: signer.value, signature })),
        safeTxHash: execution?.safeTxHash,
      },
      null,
      2,
    ),
  }
}
