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

const TechnicalContent = ({
  technical,
  renderParty,
  renderHexData,
}: {
  technical: QueueTxTechnical
  renderParty: RenderParty
  renderHexData?: RenderHexData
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
        <DrawerList mobileStack items={toItems(technical.hashes, renderParty)} />
      </TabsContent>
      <TabsContent value="json">
        <pre className="max-w-full overflow-auto rounded-lg bg-muted p-3 text-xs">{technical.json}</pre>
      </TabsContent>
    </Tabs>
  )
}

const TransactionDataSection = ({
  technical,
  sections,
  renderParty,
  renderHexData,
}: {
  technical: QueueTxTechnical
  sections: SectionsState
  renderParty: RenderParty
  /** Without it, hex data shows shortened */
  renderHexData?: RenderHexData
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
        <TechnicalContent technical={technical} renderParty={renderParty} renderHexData={renderHexData} />
      </div>
    </PanelSection>
  )
}

export default TransactionDataSection
