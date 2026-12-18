/* eslint-disable no-restricted-syntax -- Storybook prototype: one-off layout overrides on shadcn primitives */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@safe-global/views/components/ui/collapsible'
import type { SafeTransaction, SafeTransactionData, SafeVersion } from '@safe-global/types-kit'
import { useSafeShield } from '@/features/safe-shield/SafeShieldContext'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import { Typography } from '@safe-global/views/components/ui/typography'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Button } from '@safe-global/views/components/ui/button'
import { Separator } from '@safe-global/views/components/ui/separator'
import { PaperViewToggle } from '@safe-global/views/components/common/PaperViewToggle'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@safe-global/views/components/ui/sheet'
import { Alert, AlertSeverityIcon, AlertTitle } from '@safe-global/views/components/ui/alert'
import { Badge } from '@safe-global/views/components/ui/badge'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { getDomainHash, getSafeTxMessageHash } from '@safe-global/utils/utils/safe-hashes'
import { SafeTxContext } from '@/components/tx-flow/SafeTxProvider'
import { TxFlowStep } from '@/components/tx-flow/TxFlowStep'
import useTxPreview from '@/components/tx/confirmation-views/useTxPreview'
import { MatchMark, NestedReceipt } from './NestedReceipt'
import TxDetailsRow from '@/components/tx/ConfirmTxDetails/TxDetailsRow'
import { JsonView } from '@/components/tx/ConfirmTxDetails/JsonView'
import { HexEncodedData } from '@/components/transactions/HexEncodedData'
import { calculateSafeTransactionHash } from '@safe-global/protocol-kit'
import { AddressIdentity } from './NestedAddress'
import useSafeInfo from '@/hooks/useSafeInfo'

// Made-up parent Safe account for the prototype
export const PARENT_SAFE = '0x7a3f2c91e4b8d05a6c1e9f72b4d38a0e5c6b1f47'
export const PARENT_NONCE = 93
const APPROVE_HASH_SELECTOR = '0xd4d9bdcd'

export const PrototypeOptions = createContext<{
  hardwareWallet: boolean
  hashMismatch: boolean
  ideal: boolean
  onSigned?: () => void
}>({ hardwareWallet: false, hashMismatch: false, ideal: false })

export const useParentApproval = (safeTxData: SafeTransactionData | undefined, hashMismatch: boolean) => {
  const { safe, safeAddress } = useSafeInfo()

  return useMemo(() => {
    if (!safeTxData) return undefined
    const safeVersion = (safe.version || '1.3.0').split('+')[0] as SafeVersion
    let nestedHash: string
    try {
      nestedHash = calculateSafeTransactionHash(safeAddress, safeTxData, safeVersion, BigInt(safe.chainId))
    } catch {
      return undefined
    }
    const parentTxData: SafeTransactionData = {
      to: safeAddress,
      value: '0',
      // Mismatch state: the parent approves a different hash than the nested transaction's
      data: APPROVE_HASH_SELECTOR + (hashMismatch ? nestedHash.slice(2, -4) + '7c31' : nestedHash.slice(2)),
      operation: 0,
      safeTxGas: '0',
      baseGas: '0',
      gasPrice: '0',
      gasToken: ZERO_ADDRESS,
      refundReceiver: ZERO_ADDRESS,
      nonce: PARENT_NONCE,
    }
    try {
      return {
        nestedHash,
        parentTxData,
        parentHash: calculateSafeTransactionHash(PARENT_SAFE, parentTxData, safeVersion, BigInt(safe.chainId)),
        domainHash: getDomainHash({ chainId: safe.chainId, safeAddress: PARENT_SAFE, safeVersion }),
        messageHash: getSafeTxMessageHash({ safeVersion, safeTxData: parentTxData }),
      }
    } catch {
      return { nestedHash, parentTxData, parentHash: '', domainHash: '', messageHash: '' }
    }
  }, [safeTxData, hashMismatch, safe.version, safe.chainId, safeAddress])
}

export type Approval = NonNullable<ReturnType<typeof useParentApproval>>

const Steps = ({ hardwareWallet }: { hardwareWallet: boolean }) => {
  const steps = [
    {
      label: 'Review what you will sign',
      description: (
        <Typography>
          Signing is an irreversible action so make sure you know what you are signing.{' '}
          <ExternalLink href="https://help.safe.global/articles/2485383995-How-to-perform-basic-transactions-checks-on-Safe{Wallet}">
            Read more
          </ExternalLink>
          .
        </Typography>
      ),
    },
    {
      label: 'Compare with your wallet',
      description: (
        <Typography>
          Check that the parent approval matches your wallet. Your wallet shows the parent Safe account&apos;s approval,
          not the transaction it approves.
        </Typography>
      ),
    },
    ...(hardwareWallet
      ? [
          {
            label: 'Compare with your device',
            description: (
              <Typography>
                If you&apos;re using a hardware wallet with &ldquo;blind signing&rdquo;, please compare what you see on
                your device with the hashes in the parent approval.
              </Typography>
            ),
          },
        ]
      : []),
    {
      label: 'Verify with external tools',
      description: (
        <Typography>
          You can additionally cross-verify your transaction data in a third-party tool like{' '}
          <ExternalLink href="https://safeutils.openzeppelin.com/">Safe Utils</ExternalLink>.
        </Typography>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6 px-1">
      {steps.map(({ label, description }, index) => (
        <div key={label} className="flex flex-row gap-4">
          <div className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium">
            {index + 1}
          </div>
          <div className="flex flex-col gap-2">
            <Typography className="font-bold">{label}</Typography>
            {description}
          </div>
        </div>
      ))}
    </div>
  )
}

const Hash = ({ value }: { value: string }) => (
  <Typography variant="paragraph-small" className="w-full break-all font-mono">
    {value}
  </Typography>
)

const DataStack = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col divide-y divide-[var(--color-border-light)] [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
    {children}
  </div>
)

const ScrollWrapper = ({ children }: { children: ReactNode }) => (
  <div className="max-h-[550px] flex-1 overflow-y-auto px-4 pt-2">{children}</div>
)

const HashRow = ({ label, value }: { label: string; value: string }) => (
  <TxDetailsRow label={label}>
    <Typography variant="paragraph-small" className="w-full break-words">
      <HexEncodedData hexData={value} limit={66} highlightFirstBytes={false} />
    </Typography>
  </TxDetailsRow>
)

const Address = ({ address }: { address: string }) => <AddressIdentity address={address} />

// Same panel as the production Receipt, filled with the parent Safe account's approval
export const ParentReceipt = ({
  approval,
  safeAddress,
  matches,
}: {
  approval: Approval
  safeAddress: string
  matches: boolean
}) => {
  const { parentTxData } = approval
  return (
    <PaperViewToggle activeView={0}>
      {[
        {
          title: 'Data',
          content: (
            <ScrollWrapper>
              <DataStack>
                <TxDetailsRow label="Safe account">
                  <Address address={PARENT_SAFE} />
                </TxDetailsRow>
                <TxDetailsRow label="To">
                  <Address address={safeAddress} />
                </TxDetailsRow>
                <TxDetailsRow label="Value">{parentTxData.value}</TxDetailsRow>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <Typography variant="paragraph-small" className="text-[var(--color-text-secondary)]">
                      Data
                    </Typography>
                    {matches ? (
                      <Badge
                        variant="positive"
                        size="status"
                        shape="status"
                        className="h-auto max-w-full whitespace-normal"
                      >
                        <MatchMark matches />
                        Contains nested transaction hash
                      </Badge>
                    ) : (
                      <Badge
                        variant="negative"
                        size="status"
                        shape="status"
                        className="h-auto max-w-full whitespace-normal"
                      >
                        <MatchMark matches={false} />
                        Hash doesn&apos;t match
                      </Badge>
                    )}
                  </div>
                  <Typography variant="paragraph-small">
                    <HexEncodedData hexData={parentTxData.data} limit={140} />
                  </Typography>
                </div>
                <TxDetailsRow label="Operation">
                  <Typography variant="paragraph-small" className="flex items-center gap-1">
                    0 (call)
                    <Check className="size-[1em] text-[var(--color-success-main)]" />
                  </Typography>
                </TxDetailsRow>
                <TxDetailsRow label="SafeTxGas">{parentTxData.safeTxGas}</TxDetailsRow>
                <TxDetailsRow label="BaseGas">{parentTxData.baseGas}</TxDetailsRow>
                <TxDetailsRow label="GasPrice">{parentTxData.gasPrice}</TxDetailsRow>
                <TxDetailsRow label="GasToken">
                  <Address address={parentTxData.gasToken} />
                </TxDetailsRow>
                <TxDetailsRow label="RefundReceiver">
                  <Address address={parentTxData.refundReceiver} />
                </TxDetailsRow>
                <TxDetailsRow label="Nonce">{parentTxData.nonce}</TxDetailsRow>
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
            <ScrollWrapper>
              <DataStack>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <Typography
                      variant="paragraph-small"
                      className="whitespace-nowrap text-[var(--color-text-secondary)]"
                    >
                      Approved hash
                    </Typography>
                    {matches ? (
                      <Badge
                        variant="positive"
                        size="status"
                        shape="status"
                        className="h-auto max-w-full whitespace-normal"
                      >
                        <MatchMark matches />
                        Matches nested transaction
                      </Badge>
                    ) : (
                      <Badge
                        variant="negative"
                        size="status"
                        shape="status"
                        className="h-auto max-w-full whitespace-normal"
                      >
                        <MatchMark matches={false} />
                        Hash doesn&apos;t match
                      </Badge>
                    )}
                  </div>
                  <Typography variant="paragraph-small" className="w-full break-words">
                    <HexEncodedData
                      hexData={'0x' + approval.parentTxData.data.slice(10)}
                      limit={66}
                      highlightFirstBytes={false}
                    />
                  </Typography>
                </div>
                {approval.domainHash && <HashRow label="Domain hash" value={approval.domainHash} />}
                {approval.messageHash && <HashRow label="Message hash" value={approval.messageHash} />}
                {approval.parentHash && <HashRow label="safeTxHash" value={approval.parentHash} />}
              </DataStack>
            </ScrollWrapper>
          ),
        },
        {
          title: 'JSON',
          content: (
            <ScrollWrapper>
              <JsonView data={parentTxData} />
            </ScrollWrapper>
          ),
        },
      ]}
    </PaperViewToggle>
  )
}

export const WalletRequestDialog = ({
  open,
  onOpenChange,
  approval,
  safeAddress,
  hardwareWallet,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  approval: Approval
  safeAddress: string
  hardwareWallet: boolean
  onConfirm?: () => void
}) => (
  <Sheet open={open} onOpenChange={onOpenChange} modal={false}>
    <SheetContent side="right" variant="floating" size="md" overlayClassName="hidden">
      <SheetHeader>
        <SheetTitle>Signature request</SheetTitle>
        <SheetDescription>Mock of the wallet request, next to the screen so you can compare.</SheetDescription>
      </SheetHeader>
      <div className="px-4">
        <DataStack>
          <TxDetailsRow label="Interacting with">
            <Typography variant="paragraph-small" className="font-mono">
              {PARENT_SAFE.slice(0, 6)}…{PARENT_SAFE.slice(-4)}
            </Typography>
          </TxDetailsRow>
          <TxDetailsRow label="Primary type">SafeTx</TxDetailsRow>
          <TxDetailsRow label="To">
            <Typography variant="paragraph-small" className="font-mono">
              {safeAddress.slice(0, 6)}…{safeAddress.slice(-4)}
            </Typography>
          </TxDetailsRow>
          <TxDetailsRow label="Value">0</TxDetailsRow>
          <div className="flex flex-col gap-1">
            <Typography variant="paragraph-small" className="text-[var(--color-text-secondary)]">
              Data
            </Typography>
            <Hash value={approval.parentTxData.data} />
          </div>
          <TxDetailsRow label="Operation">0</TxDetailsRow>
          <TxDetailsRow label="Nonce">{PARENT_NONCE}</TxDetailsRow>
          {hardwareWallet && approval.domainHash && <HashRow label="Domain hash" value={approval.domainHash} />}
          {hardwareWallet && approval.messageHash && <HashRow label="Message hash" value={approval.messageHash} />}
        </DataStack>
      </div>
      <SheetFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Reject
        </Button>
        <Button
          onClick={() => {
            onOpenChange(false)
            onConfirm?.()
          }}
        >
          Confirm
        </Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
)

// Storybook can't build a real Safe transaction, so the prototype falls back to this one (0.1 ETH send)
export const MOCK_SAFE_TX_DATA: SafeTransactionData = {
  to: '0x6a5602335a878ADDCa4BF63a050E34946B56B5bC',
  value: '100000000000000000',
  data: '0x',
  operation: 0,
  safeTxGas: '0',
  baseGas: '0',
  gasPrice: '0',
  gasToken: ZERO_ADDRESS,
  refundReceiver: ZERO_ADDRESS,
  nonce: 62,
}

export const NestedConfirmTxReceipt = () => {
  const { safeTx } = useContext(SafeTxContext)
  const safeTxData = safeTx?.data ?? MOCK_SAFE_TX_DATA
  const { setSafeTx: setShieldTx } = useSafeShield()

  // Gives Safe Shield a transaction to analyse, as in production
  useEffect(() => {
    if (!safeTx) setShieldTx({ data: MOCK_SAFE_TX_DATA, signatures: new Map() } as unknown as SafeTransaction)
  }, [safeTx, setShieldTx])
  const [txPreview] = useTxPreview(safeTxData)
  const { safeAddress } = useSafeInfo()
  const { hardwareWallet, hashMismatch } = useContext(PrototypeOptions)
  const approval = useParentApproval(safeTxData, hashMismatch)
  const matches = !hashMismatch
  const [walletOpen, setWalletOpen] = useState(false)

  if (!approval) {
    return (
      <TxFlowStep title="Review details" fixedNonce>
        <TxCard>
          <div className="flex items-center justify-center py-10">
            <Spinner className="size-6" />
          </div>
        </TxCard>
      </TxFlowStep>
    )
  }

  return (
    <TxFlowStep title="Review details" fixedNonce>
      <TxCard>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Steps hardwareWallet={hardwareWallet} />

          <Tabs defaultValue="parent" className="gap-3">
            <Collapsible>
              <CollapsibleTrigger className="group flex cursor-pointer items-center gap-1 text-sm font-medium">
                How it works
                <ChevronDown className="size-4 transition-transform group-data-[panel-open]:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Typography variant="paragraph-small" className="mt-1 text-muted-foreground">
                  Your wallet signs the parent approval, not the nested transaction. When the parent Safe account
                  executes the approval, it counts as its signature on the nested transaction.
                </Typography>
              </CollapsibleContent>
            </Collapsible>

            <TabsList className="h-auto! w-full">
              <TabsTrigger value="parent" className="h-auto flex-col gap-0 whitespace-normal py-1 leading-tight">
                Parent approval <span className="text-xs text-muted-foreground">#{PARENT_NONCE}</span>
              </TabsTrigger>
              <TabsTrigger value="nested" className="h-auto flex-col gap-0 whitespace-normal py-1 leading-tight">
                Nested transaction <span className="text-xs text-muted-foreground">#{safeTxData.nonce}</span>
              </TabsTrigger>
            </TabsList>

            {matches ? (
              <Alert variant="success">
                <AlertSeverityIcon variant="success" />
                <AlertTitle>Parent approval matches the nested transaction</AlertTitle>
              </Alert>
            ) : (
              <Alert variant="destructive" outlined={false} className="border-[var(--color-error-light)]">
                <AlertSeverityIcon variant="destructive" />
                <AlertTitle>Parent approval doesn&apos;t match the nested transaction</AlertTitle>
              </Alert>
            )}

            <TabsContent value="parent">
              <ParentReceipt approval={approval} safeAddress={safeAddress} matches={matches} />
            </TabsContent>

            <TabsContent value="nested">
              <NestedReceipt
                safeTxData={safeTxData}
                txData={txPreview?.txData}
                txInfo={txPreview?.txInfo}
                matches={matches}
              />
            </TabsContent>
          </Tabs>
        </div>

        <div>
          <Separator bleed="6" />
          <TxCardActions>
            <Button onClick={() => setWalletOpen(true)}>Sign</Button>
          </TxCardActions>
        </div>

        <WalletRequestDialog
          open={walletOpen}
          onOpenChange={setWalletOpen}
          approval={approval}
          safeAddress={safeAddress}
          hardwareWallet={hardwareWallet}
        />
      </TxCard>
    </TxFlowStep>
  )
}
