import type { ReactElement, ReactNode } from 'react'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { Button } from '@safe-global/views/components/ui/button'
import { DrawerList } from '@safe-global/views/components/common/Drawer/components/DrawerList'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@safe-global/views/components/ui/tabs'
import type { QueueTxDataField, QueueTxTechnical, SectionsState } from '../../types'
import { truncateHex } from '../../utils'
import type { RenderParty } from '../RowValue/RowValue'
import { PanelSection } from '../Panel/Panel'
import { useSectionOpen } from '../Panel/useSectionOpen'

// The URLs components/transactions/TxDetails/Summary/DecoderLinks links to
const SAFE_UTILS_URL = 'https://safeutils.openzeppelin.com'
const TX_DECODER_URL = 'https://transaction-decoder.pages.dev'

export type RenderHexData = (hex: string) => ReactNode
export type RenderCopy = (text: string) => ReactNode

const toItems = (fields: QueueTxDataField[], renderParty: RenderParty, renderHexData?: RenderHexData) =>
  fields.map(({ label, value, mono, hex, party }) => ({
    label,
    content: party ? (
      renderParty(party)
    ) : hex && renderHexData ? (
      renderHexData(value)
    ) : mono ? (
      <span className="block break-all text-right font-mono text-xs">{truncateHex(value)}</span>
    ) : (
      value
    ),
  }))

const toHashItems = (hashes: QueueTxDataField[], renderCopy?: RenderCopy) =>
  hashes.map(({ label, value }) => ({
    label,
    content: (
      <span className="flex items-center justify-end gap-1">
        <span className="min-w-0 break-all text-right font-mono text-xs">{truncateHex(value)}</span>
        {renderCopy && <span className="shrink-0">{renderCopy(value)}</span>}
      </span>
    ),
  }))

const TechnicalContent = ({
  technical,
  renderParty,
  renderHexData,
  renderCopy,
}: {
  technical: QueueTxTechnical
  renderParty: RenderParty
  renderHexData?: RenderHexData
  renderCopy?: RenderCopy
}): ReactElement => {
  if (technical.state === 'loading') {
    return (
      <div className="flex flex-col gap-2" aria-label="Loading transaction data">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    )
  }
  if (technical.state === 'error') {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">The transaction data couldn&apos;t load.</p>
        <Button variant="outline" size="sm" onClick={technical.onRetry}>
          Retry
        </Button>
      </div>
    )
  }
  return (
    <Tabs defaultValue="data">
      <TabsList aria-label="Transaction data views">
        <TabsTrigger value="data">Data</TabsTrigger>
        <TabsTrigger value="hashes">Hashes</TabsTrigger>
        <TabsTrigger value="json">JSON</TabsTrigger>
      </TabsList>
      <TabsContent value="data">
        <DrawerList mobileStack items={toItems(technical.data, renderParty, renderHexData)} />
      </TabsContent>
      <TabsContent value="hashes">
        <DrawerList mobileStack items={toHashItems(technical.hashes, renderCopy)} />
      </TabsContent>
      <TabsContent value="json">
        <div className="flex flex-col rounded-lg bg-muted p-3">
          {renderCopy && <div className="-m-1 self-end">{renderCopy(technical.json)}</div>}
          <code className="min-w-0 font-mono text-xs leading-4 break-words whitespace-pre-wrap">{technical.json}</code>
        </div>
      </TabsContent>
    </Tabs>
  )
}

const TransactionDataSection = ({
  technical,
  sections,
  renderParty,
  renderHexData,
  renderCopy,
}: {
  technical: QueueTxTechnical
  sections: SectionsState
  renderParty: RenderParty
  /** Without it, hex data shows shortened */
  renderHexData?: RenderHexData
  /** The copy control for the JSON view and each hash; without it they have none */
  renderCopy?: RenderCopy
}): ReactElement => {
  const section = useSectionOpen(sections)
  const method = technical.state === 'ready' ? technical.method : undefined
  return (
    <PanelSection
      title="Transaction data"
      rightNode={method && <code className="font-mono text-xs">{method}</code>}
      {...section}
    >
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground">
          Cross-verify your transaction data with <ExternalLink href={SAFE_UTILS_URL}>Safe Utils</ExternalLink> and{' '}
          <ExternalLink href={TX_DECODER_URL}>Transaction Decoder</ExternalLink>.
        </p>
        <TechnicalContent
          technical={technical}
          renderParty={renderParty}
          renderHexData={renderHexData}
          renderCopy={renderCopy}
        />
      </div>
    </PanelSection>
  )
}

export default TransactionDataSection
