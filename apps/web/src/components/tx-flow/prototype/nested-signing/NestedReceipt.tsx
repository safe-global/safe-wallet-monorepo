/* eslint-disable no-restricted-syntax -- Storybook prototype: one-off layout overrides on shadcn primitives */
import type { TransactionDetails, TransactionData } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useContext, useMemo, type ReactElement, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'
import type { SafeTransaction } from '@safe-global/types-kit'
import { PaperViewToggle } from '@safe-global/views/components/common/PaperViewToggle'
import EthHashInfo from '@/components/common/EthHashInfo'
import { Operation } from '@safe-global/store/gateway/types'
import { HexEncodedData } from '@/components/transactions/HexEncodedData'
import { SafeTxContext } from '@/components/tx-flow/SafeTxProvider'
import { isGtfFeePreviewAvailable, useGtfFeePreview } from '@/features/gtf'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useCurrentChain } from '@/hooks/useChains'
import {
  useDomainHash,
  useMessageHash,
  useSafeTxHash,
} from '@/components/transactions/TxDetails/Summary/SafeTxHashDataRow'
import TxDetailsRow from '@/components/tx/ConfirmTxDetails/TxDetailsRow'
import NameChip from '@/components/tx/ConfirmTxDetails/NameChip'
import { isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'
import { JsonView } from '@/components/tx/ConfirmTxDetails/JsonView'
import { AddressIdentity } from './NestedAddress'

type ReceiptProps = {
  safeTxData: SafeTransaction['data']
  txData?: TransactionData | null
  txDetails?: TransactionDetails
  txInfo?: TransactionDetails['txInfo']
  grid?: boolean
  withSignatures?: boolean
  outlined?: boolean
  matches: boolean
  hashBadge?: { match: string; mismatch: string }
  hashCheck?: { match: string; mismatch: string }
}

const ScrollWrapper = ({ children, padded = true }: { children: ReactElement | ReactElement[]; padded?: boolean }) => (
  <div className={cn('max-h-[550px] flex-1 overflow-y-auto', padded && 'px-4 pt-2')}>{children}</div>
)

const DataStack = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col divide-y divide-[var(--color-border-light)] [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
    {children}
  </div>
)

export const MatchMark = ({ matches }: { matches: boolean }) => (
  <span
    aria-label={matches ? 'Matches' : "Doesn't match"}
    className={cn(
      'inline-flex size-4 shrink-0 items-center justify-center rounded-full text-white',
      matches ? 'bg-[var(--color-success-main)]' : 'bg-[var(--color-error-main)]',
    )}
  >
    {matches ? <Check className="size-2.5!" strokeWidth={3} /> : <X className="size-2.5!" strokeWidth={3} />}
  </span>
)

// Thin check like the production Operation row's; a red X when it doesn't match
export const ThinMark = ({ matches }: { matches: boolean }) =>
  matches ? (
    <Check aria-label="Matches" className="size-4 shrink-0 text-[var(--color-success-main)]" />
  ) : (
    <X aria-label="Doesn't match" className="size-4 shrink-0 text-[var(--color-error-main)]" />
  )

// Prototype copy of the production Receipt, with the nested Safe hash match marked
export const NestedReceipt = ({
  safeTxData,
  txData,
  txDetails,
  txInfo,
  grid,
  withSignatures = false,
  outlined = false,
  matches,
  hashBadge = { match: 'Same hash as in parent approval', mismatch: 'Not in parent approval' },
  hashCheck,
}: ReceiptProps) => {
  const chain = useCurrentChain()
  const { safe, safeAddress } = useSafeInfo()
  const { safeTx, gtfPaymentMode, gtfSelectedGasToken } = useContext(SafeTxContext)
  const operation = Number(safeTxData.operation) as Operation

  const confirmations = useMemo(() => {
    const detailedExecutionInfo = txDetails?.detailedExecutionInfo
    return isMultisigDetailedExecutionInfo(detailedExecutionInfo) ? detailedExecutionInfo.confirmations : []
  }, [txDetails?.detailedExecutionInfo])

  const shouldPreviewGtf =
    isGtfFeePreviewAvailable(chain) &&
    (!safeTx || safeTx.signatures.size === 0) &&
    gtfPaymentMode === 'safe' &&
    !!gtfSelectedGasToken
  const displayGasToken = shouldPreviewGtf ? gtfSelectedGasToken : safeTxData.gasToken
  const { data: previewData } = useGtfFeePreview({
    enabled: shouldPreviewGtf,
    safeTx,
    chain,
    safeAddress,
    gasToken: gtfSelectedGasToken,
    numberSignatures: safe.threshold,
  })

  const previewTxData = shouldPreviewGtf ? previewData?.txData : undefined
  const displayRefundReceiver = previewTxData?.refundReceiver ?? safeTxData.refundReceiver
  const displaySafeTxGas = previewTxData?.safeTxGas ?? safeTxData.safeTxGas
  const displayBaseGas = previewTxData?.baseGas ?? safeTxData.baseGas
  const displayGasPrice = previewTxData?.gasPrice ?? safeTxData.gasPrice

  // The payload actually signed in Safe-pays carries the merged GTF fee fields. Build it once so the
  // Data/JSON/Hashes tabs all reflect what the wallet will sign and not the bare pre-merge safeTx.
  const displaySafeTxData = useMemo(
    () => ({
      ...safeTxData,
      safeTxGas: displaySafeTxGas,
      baseGas: displayBaseGas,
      gasPrice: displayGasPrice,
      gasToken: displayGasToken,
      refundReceiver: displayRefundReceiver,
    }),
    [safeTxData, displaySafeTxGas, displayBaseGas, displayGasPrice, displayGasToken, displayRefundReceiver],
  )

  const safeTxHash = useSafeTxHash({ safeTxData: displaySafeTxData })
  const domainHash = useDomainHash()
  const messageHash = useMessageHash({ safeTxData: displaySafeTxData })

  const toAddress = (
    <EthHashInfo
      address={safeTxData.to}
      avatarSize={20}
      showPrefix={false}
      showName={false}
      shortAddress={false}
      hasExplorer
      showAvatar
      highlight4bytes
    />
  )

  return (
    <PaperViewToggle activeView={0} leftAlign={grid} outlined={outlined}>
      {[
        {
          title: 'Data',
          content: (
            <ScrollWrapper padded={!outlined}>
              <DataStack>
                <TxDetailsRow label="To" grid={grid}>
                  {grid ? (
                    <div>
                      <span className="inline-flex -ml-2.5">
                        <NameChip txData={txData} txInfo={txInfo} />
                      </span>

                      <Typography
                        variant="paragraph-small"
                        className="mt-1.5 [&_*]:whitespace-normal [&_*]:break-words [&_*]:!items-start"
                      >
                        {toAddress}
                      </Typography>
                    </div>
                  ) : (
                    <>
                      <NameChip txData={txData} txInfo={txInfo} />

                      <Typography
                        variant="paragraph-small"
                        className="w-full text-right [&>*]:justify-end [&_*]:whitespace-normal [&_*]:break-words [&_*]:!items-start"
                      >
                        {toAddress}
                      </Typography>
                    </>
                  )}
                </TxDetailsRow>

                <TxDetailsRow label="Value" grid={grid}>
                  {safeTxData.value}
                </TxDetailsRow>

                <TxDetailsRow label="Data" grid={grid}>
                  <Typography variant="paragraph-small" className={grid ? 'w-[70%]' : undefined}>
                    <HexEncodedData hexData={safeTxData.data} limit={140} />
                  </Typography>
                </TxDetailsRow>

                <TxDetailsRow label="Operation" grid={grid}>
                  <Typography variant="paragraph-small" className="flex items-center gap-1">
                    {safeTxData.operation} ({operation === Operation.CALL ? 'call' : 'delegate call'})
                    {operation === Operation.CALL && <Check className="size-[1em] text-[var(--color-success-main)]" />}
                  </Typography>
                </TxDetailsRow>

                <TxDetailsRow label="SafeTxGas" grid={grid}>
                  {displaySafeTxGas}
                </TxDetailsRow>

                <TxDetailsRow label="BaseGas" grid={grid}>
                  {displayBaseGas}
                </TxDetailsRow>

                <TxDetailsRow label="GasPrice" grid={grid}>
                  {displayGasPrice}
                </TxDetailsRow>

                <TxDetailsRow label="GasToken" grid={grid}>
                  <AddressIdentity address={displayGasToken} />
                </TxDetailsRow>

                <TxDetailsRow label="RefundReceiver" grid={grid}>
                  <AddressIdentity address={displayRefundReceiver} />
                </TxDetailsRow>

                <TxDetailsRow label="Nonce" grid={grid}>
                  {safeTxData.nonce}
                </TxDetailsRow>

                {withSignatures &&
                  confirmations?.map(
                    ({ signature }, index) =>
                      !!signature && (
                        <TxDetailsRow
                          data-testid="tx-signature"
                          label={`Signature ${index + 1}`}
                          key={`signature-${index}`}
                          grid={grid}
                        >
                          <Typography variant="paragraph-small" className={grid ? 'w-[70%]' : undefined}>
                            <HexEncodedData hexData={signature} highlightFirstBytes={false} limit={30} />
                          </Typography>
                        </TxDetailsRow>
                      ),
                  )}
              </DataStack>
            </ScrollWrapper>
          ),
        },
        {
          title: (
            <span className="inline-flex items-center gap-1.5">
              Hashes
              <MatchMark matches={matches} />
            </span>
          ),
          content: (
            <ScrollWrapper padded={!outlined}>
              <DataStack>
                {domainHash && (
                  <TxDetailsRow label="Domain hash" grid={grid}>
                    <Typography variant="paragraph-small" className="w-full break-words">
                      <HexEncodedData hexData={domainHash} limit={66} highlightFirstBytes={false} />
                    </Typography>
                  </TxDetailsRow>
                )}

                {messageHash && (
                  <TxDetailsRow label="Message hash" grid={grid}>
                    <Typography variant="paragraph-small" className="w-full break-words">
                      <HexEncodedData hexData={messageHash} limit={66} highlightFirstBytes={false} />
                    </Typography>
                  </TxDetailsRow>
                )}

                {safeTxHash && (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <Typography variant="paragraph-small" className="text-[var(--color-text-secondary)]">
                        safeTxHash
                      </Typography>
                      {hashCheck ? (
                        <Tooltip>
                          <TooltipTrigger render={<span className="inline-flex cursor-default" />}>
                            <ThinMark matches={matches} />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-64">
                            {matches ? hashCheck.match : hashCheck.mismatch}
                          </TooltipContent>
                        </Tooltip>
                      ) : matches ? (
                        <Badge
                          variant="positive"
                          size="status"
                          shape="status"
                          className="h-auto max-w-full whitespace-normal"
                        >
                          <MatchMark matches />
                          {hashBadge.match}
                        </Badge>
                      ) : (
                        <Badge
                          variant="negative"
                          size="status"
                          shape="status"
                          className="h-auto max-w-full whitespace-normal"
                        >
                          <MatchMark matches={false} />
                          {hashBadge.mismatch}
                        </Badge>
                      )}
                    </div>
                    <Typography variant="paragraph-small" className="w-full break-words">
                      <HexEncodedData hexData={safeTxHash} limit={66} highlightFirstBytes={false} />
                    </Typography>
                  </div>
                )}
              </DataStack>
            </ScrollWrapper>
          ),
        },
        {
          title: 'JSON',
          content: (
            <ScrollWrapper padded={!outlined}>
              <JsonView data={displaySafeTxData} />
            </ScrollWrapper>
          ),
        },
      ]}
    </PaperViewToggle>
  )
}
