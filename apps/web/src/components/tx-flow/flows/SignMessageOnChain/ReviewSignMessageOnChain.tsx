import type { ReactElement } from 'react'
import { useContext, useEffect, useState } from 'react'
import { useMemo } from 'react'
import { hashMessage, TypedDataEncoder } from 'ethers'
import { Typography } from '@safe-global/views/components/ui/typography'
import WarningIcon from '@safe-global/views/assets/images/notifications/warning.svg'
import { type EIP712TypedData, Methods, type RequestId } from '@safe-global/safe-apps-sdk'
import { OperationType } from '@safe-global/types-kit'

import SendFromBlock from '@/components/tx/SendFromBlock'
import { InfoDetails } from '@safe-global/views/components/transactions/InfoDetails'
import EthHashInfo from '@/components/common/EthHashInfo'
import { getReadOnlySignMessageLibContract } from '@/services/contracts/safeContracts'
import { DecodedMsg } from '@/components/safe-messages/DecodedMsg'
import CopyButton from '@/components/common/CopyButton'
import { getDecodedMessage } from '@/components/safe-apps/utils'
import { createTx } from '@/services/tx/tx-sender/create'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import useSafeInfo from '@/hooks/useSafeInfo'
import useHighlightHiddenTab from '@/hooks/useHighlightHiddenTab'
import type { SafeApp as SafeAppData } from '@safe-global/store/gateway/AUTO_GENERATED/safe-apps'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { isEIP712TypedData } from '@safe-global/utils/utils/safe-messages'
import ApprovalEditor from '@/components/tx/ApprovalEditor'
import ParsingErrorBoundary from '@/components/common/ObservabilityErrorBoundary/ParsingErrorBoundary'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { HexEncodedData } from '@/components/transactions/HexEncodedData'
import ReviewTransaction, { type ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'

export type SignMessageOnChainProps = {
  app?: SafeAppData
  requestId: RequestId
  message: string | EIP712TypedData
  method: Methods.signMessage | Methods.signTypedMessage
} & ReviewTransactionProps

const ReviewSignMessageOnChain = ({ message, method, children, ...props }: SignMessageOnChainProps): ReactElement => {
  const { safe } = useSafeInfo()
  const { safeTx, setSafeTx, setSafeTxError } = useContext(SafeTxContext)
  const safeSDK = useSafeSDK()
  useHighlightHiddenTab()

  const isTextMessage = method === Methods.signMessage && typeof message === 'string'
  const isTypedMessage = method === Methods.signTypedMessage && isEIP712TypedData(message)

  const [readOnlySignMessageLibContract] = useAsync(
    async () => (safeSDK ? getReadOnlySignMessageLibContract(safe.version) : undefined),
    [safe.version, safeSDK],
  )

  const [signMessageAddress, setSignMessageAddress] = useState<string>('')

  useEffect(() => {
    if (!readOnlySignMessageLibContract) {
      return
    }
    setSignMessageAddress(readOnlySignMessageLibContract.getAddress())
  }, [readOnlySignMessageLibContract])

  const [decodedMessage, readableMessage] = useMemo(() => {
    if (isTextMessage) {
      const decoded = getDecodedMessage(message)
      return [decoded, decoded]
    } else if (isTypedMessage) {
      return [message, JSON.stringify(message, null, 2)]
    }
    return []
  }, [isTextMessage, isTypedMessage, message])

  useEffect(() => {
    let txData

    if (!readOnlySignMessageLibContract || !signMessageAddress || !safeSDK) {
      return
    }

    if (isTextMessage) {
      txData = readOnlySignMessageLibContract.encode('signMessage', [
        hashMessage(getDecodedMessage(message)) as `0x${string}`,
      ])
    } else if (isTypedMessage) {
      const typesCopy = { ...message.types }

      // We need to remove the EIP712Domain type from the types object
      // Because it's a part of the JSON-RPC payload, but for the `.hash` in ethers.js
      // The types are not allowed to be recursive, so ever type must either be used by another type, or be
      // the primary type. And there must only be one type that is not used by any other type.
      delete typesCopy.EIP712Domain
      txData = readOnlySignMessageLibContract.encode('signMessage', [
        // @ts-ignore
        TypedDataEncoder.hash(message.domain, typesCopy, message.message),
      ])
    }

    const params = {
      to: signMessageAddress,
      value: '0',
      data: txData ?? '0x',
      operation: OperationType.DelegateCall,
    }
    createTx(params).then(setSafeTx).catch(setSafeTxError)
  }, [
    isTextMessage,
    isTypedMessage,
    message,
    readOnlySignMessageLibContract,
    safeSDK,
    setSafeTx,
    setSafeTxError,
    signMessageAddress,
  ])

  return (
    <ReviewTransaction {...props}>
      <SendFromBlock />

      <InfoDetails title="Interact with SignMessageLib">
        <EthHashInfo address={signMessageAddress} shortAddress={false} showCopyButton hasExplorer />
      </InfoDetails>

      {isEIP712TypedData(decodedMessage) && (
        <ParsingErrorBoundary>
          <ApprovalEditor safeMessage={decodedMessage} />
        </ParsingErrorBoundary>
      )}

      {safeTx && (
        <div className="pb-2">
          <HexEncodedData title="Data:" hexData={safeTx.data.data} />
        </div>
      )}

      <Typography className="my-2">
        <b>Signing method:</b> <code>{method}</code>
      </Typography>

      <Typography className="my-4">
        <b>Signing message:</b> {readableMessage && <CopyButton text={readableMessage} />}
      </Typography>
      <DecodedMsg message={decodedMessage} isInModal />

      <div className="my-4 flex items-center">
        <WarningIcon className="size-4 text-[var(--color-warning-main)]" />
        <Typography className="ml-2">
          Signing a message with your Safe account requires a transaction on the blockchain
        </Typography>
      </div>

      {children}
    </ReviewTransaction>
  )
}

export default ReviewSignMessageOnChain
