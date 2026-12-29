import { Interface } from 'ethers'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'

const MULTI_SEND = new Interface(['function multiSend(bytes transactions)'])

/** The calls as one MultiSendCallOnly 1.4.1 batch on the chain, the way the app batches them. */
export const multiSendBatchOf = (chainId: string, calls: MetaTransactionData[]): MetaTransactionData => ({
  to: getMultiSendCallOnlyDeployment({ version: '1.4.1', network: chainId })?.networkAddresses[chainId] ?? '',
  value: '0',
  data: MULTI_SEND.encodeFunctionData('multiSend', [
    encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
  ]),
  operation: OperationType.DelegateCall,
})
