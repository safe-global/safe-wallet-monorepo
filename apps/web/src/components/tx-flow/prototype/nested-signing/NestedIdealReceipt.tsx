/* eslint-disable no-restricted-syntax -- Storybook prototype: one-off layout overrides on shadcn primitives */
import { ChevronDown } from 'lucide-react'
import { useContext, useEffect, useState, type ReactNode } from 'react'
import type { SafeTransaction, SafeTransactionData, SafeVersion } from '@safe-global/types-kit'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Button } from '@safe-global/views/components/ui/button'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Card } from '@safe-global/views/components/ui/card'
import { Badge } from '@safe-global/views/components/ui/badge'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@safe-global/views/components/ui/accordion'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import { DrawerList, type DrawerListItem } from '@safe-global/views/components/common/Drawer/components/DrawerList'
import DecoderLinks from '@safe-global/views/components/transactions/TxDetails/Summary/DecoderLinks'
import { cn } from '@safe-global/views/utils/cn'
import { getDomainHash, getSafeTxMessageHash } from '@safe-global/utils/utils/safe-hashes'
import { useSafeShield } from '@/features/safe-shield/SafeShieldContext'
import { SafeTxContext } from '@/components/tx-flow/SafeTxProvider'
import { TxFlowStep } from '@/components/tx-flow/TxFlowStep'
import useTxPreview from '@/components/tx/confirmation-views/useTxPreview'
import TxData from '@/components/transactions/TxDetails/TxData'
import DecodedData from '@/components/transactions/TxDetails/TxData/DecodedData'
import { JsonView } from '@/components/tx/ConfirmTxDetails/JsonView'
import { isCustomTxInfo } from '@/utils/transaction-guards'
import useSafeInfo from '@/hooks/useSafeInfo'
import { AddressIdentity } from './NestedAddress'
import { MatchMark, ThinMark } from './NestedReceipt'
import {
  MOCK_SAFE_TX_DATA,
  PARENT_NONCE,
  PARENT_SAFE,
  PrototypeOptions,
  WalletRequestDialog,
  useParentApproval,
} from './NestedConfirmTxReceipt'

const PARENT_NAME = 'Ops'
const TRANSFER = 'sending 0.1 ETH'

// A small check; what it means shows on hover
const CheckBadge = ({ matches = true, children }: { matches?: boolean; children: ReactNode }) => (
  <Tooltip>
    <TooltipTrigger render={<span className="inline-flex shrink-0 cursor-default" />}>
      <MatchMark matches={matches} />
    </TooltipTrigger>
    <TooltipContent className="max-w-64">{children}</TooltipContent>
  </Tooltip>
)

// The value, then a fixed slot for its check, so values and checks line up in every row
const Checked = ({ check, children }: { check?: ReactNode; children: ReactNode }) => (
  <span className="flex items-center justify-end gap-2">
    <span className="min-w-0">{children}</span>
    <span className="flex w-4 shrink-0">{check}</span>
  </span>
)

const Address = ({ address, name }: { address: string; name?: string }) => (
  <AddressIdentity address={address} name={name} full />
)

const Mono = ({ children }: { children: ReactNode }) => (
  <span className="block break-all font-mono text-xs">{children}</span>
)

const Hash = ({ value, wrongTail }: { value: string; wrongTail?: boolean }) => (
  <Mono>
    {/* Two even lines, so the block stays tidy instead of breaking off a few characters */}
    {value.slice(0, 33)}
    <br />
    {wrongTail ? (
      <>
        {value.slice(33, -4)}
        <span className="font-bold text-destructive">{value.slice(-4)}</span>
      </>
    ) : (
      value.slice(33)
    )}
  </Mono>
)

const ExpandToggle = ({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) => (
  <button
    type="button"
    className="inline-flex items-center gap-1 hover:underline"
    aria-expanded={open}
    onClick={onToggle}
  >
    {children}
    <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
  </button>
)

// The five gas fields fold into one "Gas refund: None" row
const useGasItems = (tx: SafeTransactionData, checks: boolean): DrawerListItem[] => {
  const [open, setOpen] = useState(false)
  const check = (text: string) => (checks ? <CheckBadge>{text}</CheckBadge> : undefined)

  return [
    {
      label: 'Gas refund',
      content: (
        <Checked check={check(`No gas refund, so ${PARENT_NAME} pays no extra fees`)}>
          <ExpandToggle open={open} onToggle={() => setOpen((value) => !value)}>
            None
          </ExpandToggle>
        </Checked>
      ),
    },
    ...(open
      ? [
          {
            label: 'SafeTxGas',
            content: <Checked check={check('No gas set aside for a refund')}>{tx.safeTxGas}</Checked>,
          },
          { label: 'BaseGas', content: <Checked check={check('No extra gas is charged')}>{tx.baseGas}</Checked> },
          { label: 'GasPrice', content: <Checked check={check('No gas price for a refund')}>{tx.gasPrice}</Checked> },
          {
            label: 'GasToken',
            content: (
              <Checked check={check('No token is used to pay a refund')}>
                <Address address={tx.gasToken} />
              </Checked>
            ),
          },
          {
            label: 'RefundReceiver',
            content: (
              <Checked check={check('No one receives a gas refund')}>
                <Address address={tx.refundReceiver} />
              </Checked>
            ),
          },
        ]
      : []),
  ]
}

// Same Data / Hashes / JSON views as production, with every view in the app's label-value list
const TabLabel = ({ children, matches }: { children: ReactNode; matches?: boolean }) => (
  <span className="inline-flex items-center gap-1">
    {children}
    {matches !== undefined && <MatchMark matches={matches} />}
  </span>
)

const DetailViews = ({
  data,
  hashes,
  json,
  dataMatches,
  hashesMatches,
}: {
  data: DrawerListItem[]
  hashes: DrawerListItem[]
  json: object
  dataMatches?: boolean
  hashesMatches?: boolean
}) => (
  <Tabs defaultValue="data" className="gap-3">
    <TabsList>
      <TabsTrigger value="data">
        <TabLabel matches={dataMatches}>Data</TabLabel>
      </TabsTrigger>
      <TabsTrigger value="hashes">
        <TabLabel matches={hashesMatches}>Hashes</TabLabel>
      </TabsTrigger>
      <TabsTrigger value="json">JSON</TabsTrigger>
    </TabsList>
    <TabsContent value="data">
      <DrawerList items={data} />
    </TabsContent>
    <TabsContent value="hashes">
      <DrawerList items={hashes} />
    </TabsContent>
    <TabsContent value="json">
      <div className="rounded-lg bg-muted p-3">
        <JsonView data={json} />
      </div>
    </TabsContent>
  </Tabs>
)

const BoxIntro = ({ title, children }: { title?: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1">
    {title && <Typography variant="paragraph-small-bold">{title}</Typography>}
    <Typography variant="paragraph-small" color="muted">
      {children}
    </Typography>
  </div>
)

export const NestedIdealReceipt = () => {
  const { safeTx } = useContext(SafeTxContext)
  const safeTxData = safeTx?.data ?? MOCK_SAFE_TX_DATA
  const mockSafeTx = { data: MOCK_SAFE_TX_DATA, signatures: new Map() } as unknown as SafeTransaction
  const { setSafeTx: setShieldTx } = useSafeShield()

  useEffect(() => {
    if (!safeTx) setShieldTx(mockSafeTx)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeTx, setShieldTx])

  const [txPreview] = useTxPreview(safeTxData)
  const { safe, safeAddress } = useSafeInfo()
  const { hashMismatch, onSigned } = useContext(PrototypeOptions)
  const approval = useParentApproval(safeTxData, hashMismatch)
  const matches = !hashMismatch
  const [walletOpen, setWalletOpen] = useState(false)
  const approvedHash = approval ? '0x' + approval.parentTxData.data.slice(10) : ''
  const nestedGas = useGasItems(safeTxData, false)
  const parentGas = useGasItems(approval?.parentTxData ?? safeTxData, false)

  const safeVersion = (safe.version || '1.3.0').split('+')[0] as SafeVersion
  const nestedDomainHash = getDomainHash({ chainId: safe.chainId, safeAddress, safeVersion })
  const nestedMessageHash = getSafeTxMessageHash({ safeVersion, safeTxData })
  const hashCheck = (
    <CheckBadge matches={matches}>
      {matches ? 'Same as the data hash in Approval details' : "Doesn't match the data hash in Approval details"}
    </CheckBadge>
  )

  const nestedData: DrawerListItem[] = [
    {
      label: 'To',
      content: (
        <Checked>
          <Address address={safeTxData.to} />
        </Checked>
      ),
    },
    { label: 'Value', content: <Checked>{safeTxData.value}</Checked> },
    {
      label: 'Data',
      content: (
        <Checked>
          <Mono>{safeTxData.data}</Mono>
        </Checked>
      ),
    },
    {
      label: 'Operation',
      content: <Checked>0 (call)</Checked>,
    },
    ...nestedGas,
    { label: 'Nonce', content: <Checked>{safeTxData.nonce}</Checked> },
  ]

  const nestedHashes: DrawerListItem[] = [
    {
      label: 'Domain hash',
      content: (
        <Checked>
          <Hash value={nestedDomainHash} />
        </Checked>
      ),
    },
    {
      label: 'Message hash',
      content: (
        <Checked>
          <Hash value={nestedMessageHash} />
        </Checked>
      ),
    },
    ...(approval
      ? [
          {
            label: 'safeTxHash',
            content: (
              <Checked check={hashCheck}>
                <Hash value={approval.nestedHash} wrongTail={!matches} />
              </Checked>
            ),
          },
        ]
      : []),
  ]

  const parentData: DrawerListItem[] = approval
    ? [
        {
          label: 'Interacting with',
          content: (
            <Checked>
              <Address address={PARENT_SAFE} name={PARENT_NAME} />
            </Checked>
          ),
        },
        {
          label: 'To',
          content: (
            <Checked>
              <Address address={safeAddress} />
            </Checked>
          ),
        },
        {
          label: 'Value',
          content: <Checked>0</Checked>,
        },
        {
          label: 'Data hash',
          content: (
            <Checked
              check={
                <CheckBadge matches={matches}>
                  {matches ? `Approves ${TRANSFER}` : "Doesn't match the safeTxHash in Transaction details"}
                </CheckBadge>
              }
            >
              <Hash value={approvedHash} wrongTail={!matches} />
            </Checked>
          ),
        },
        {
          label: 'Operation',
          content: <Checked>0 (call)</Checked>,
        },
        ...parentGas,
        {
          label: 'Nonce',
          content: <Checked>{PARENT_NONCE}</Checked>,
        },
      ]
    : []

  const parentHashes: DrawerListItem[] = approval
    ? [
        {
          label: 'Domain hash',
          content: (
            <Checked>
              <Hash value={approval.domainHash} />
            </Checked>
          ),
        },
        {
          label: 'Message hash',
          content: (
            <Checked>
              <Hash value={approval.messageHash} />
            </Checked>
          ),
        },
      ]
    : []

  return (
    <TxFlowStep title="Review details" fixedNonce>
      <TxCard>
        {txPreview && (
          <TxData txData={txPreview.txData} txInfo={txPreview.txInfo} imitation={false} trusted>
            <DecodedData
              txData={txPreview.txData}
              toInfo={isCustomTxInfo(txPreview.txInfo) ? txPreview.txInfo.to : txPreview.txData?.to}
            />
          </TxData>
        )}

        {/* Production's Transaction details, without the green fill when open */}
        <Card
          size="none"
          radius="lg"
          className="gap-0 overflow-hidden border border-[var(--color-border-light)] shadow-none"
        >
          <Accordion>
            <AccordionItem value="tx-details" className="border-0">
              <AccordionTrigger className="min-h-14 items-center px-4 hover:no-underline">
                <div className="flex w-full flex-row items-center justify-between">
                  <Typography variant="paragraph-small-bold">Transaction details</Typography>
                  <Badge variant={matches ? 'success' : 'destructive'}>
                    <ThinMark matches={matches} />
                    {matches ? 'Matches approval details' : "Doesn't match approval details"}
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent className="flex flex-col gap-3 px-4 pb-4">
                <BoxIntro>The transaction the current Safe account runs once {PARENT_NAME} approves it.</BoxIntro>
                <DetailViews data={nestedData} hashes={nestedHashes} json={safeTxData} hashesMatches={matches} />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Card>

        <Card size="none" radius="lg" className="gap-3 border border-[var(--color-border-light)] p-4 shadow-none">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <Typography variant="paragraph-small-bold">Approval details</Typography>
              <Typography variant="paragraph-small" color="muted">
                Your signer wallet signs through {PARENT_NAME}, the Safe account that owns the current Safe account.
              </Typography>
            </div>
          </div>

          {approval && (
            <DetailViews data={parentData} hashes={parentHashes} json={approval.parentTxData} dataMatches={matches} />
          )}
        </Card>

        <div className="[&_p]:mb-0">
          <DecoderLinks />
        </div>

        <div>
          <Separator bleed="6" />
          <TxCardActions>
            <Button size="submit" disabled={!matches} onClick={() => setWalletOpen(true)}>
              Sign
            </Button>
          </TxCardActions>
        </div>

        {approval && (
          <WalletRequestDialog
            open={walletOpen}
            onOpenChange={setWalletOpen}
            approval={approval}
            safeAddress={safeAddress}
            hardwareWallet={false}
            onConfirm={onSigned}
          />
        )}
      </TxCard>
    </TxFlowStep>
  )
}
