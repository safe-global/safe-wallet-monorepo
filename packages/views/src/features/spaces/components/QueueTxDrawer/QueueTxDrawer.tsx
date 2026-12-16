import { useState, type ReactElement, type ReactNode } from 'react'
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import Identicon from '@safe-global/views/components/common/Identicon'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Drawer } from '@safe-global/views/components/common/Drawer/Drawer'
import { DrawerBody } from '@safe-global/views/components/common/Drawer/components/DrawerBody'
import {
  DrawerHeader,
  type DrawerHeaderNavigation,
} from '@safe-global/views/components/common/Drawer/components/DrawerHeader'
import type { QueueTxDrawerModel, QueueTxSecurity, SectionsState } from './types'
import type { RenderParty } from './components/RowValue/RowValue'
import NestedTxSection, { type NestedTxSlot } from './components/NestedTxSection/NestedTxSection'
import NoteSection from './components/NoteSection/NoteSection'
import QueueTxDrawerFooter from './components/QueueTxDrawerFooter/QueueTxDrawerFooter'
import SecurityBanner from './components/SecurityBanner/SecurityBanner'
import SecuritySection from './components/SecuritySection/SecuritySection'
import StatusAlerts from './components/StatusAlerts/StatusAlerts'
import SummarySection from './components/SummarySection/SummarySection'
import TransactionDataSection, {
  type RenderCopy,
  type RenderHexData,
} from './components/TransactionDataSection/TransactionDataSection'
import { TypeSection } from './variants'
import PolicyConfigurationsSection from './variants/PolicyConfigurationsSection/PolicyConfigurationsSection'

type QueueTxDrawerSlots = {
  security: QueueTxSecurity
  /** The transaction type's icon, e.g. an arrow for a send. Without it the header shows the Safe's identicon. */
  typeIcon?: ReactNode
  /** The configurations of a policy guard transaction. With it the drawer shows them in place of the type's section. */
  policyConfigurations?: ReactNode
  /** The transaction a nested Safe approval or execution runs on the child Safe */
  nested?: NestedTxSlot
  primary?: ReactNode
  menu?: ReactNode
}

export type QueueTxDrawerContentProps = {
  model: QueueTxDrawerModel
  slots: QueueTxDrawerSlots
  navigation: Omit<DrawerHeaderNavigation, 'shortcuts'>
  sections: SectionsState
  onToggleSections: () => void
  renderParty: RenderParty
  renderHexData?: RenderHexData
  renderCopy?: RenderCopy
  linkCopied: boolean
  onCopyLink: () => void
}

const SHORTCUTS = { previous: 'K', next: 'J' }
// Fits a full address on one line beside a Summary label
const DEFAULT_WIDTH = 480

/** Shown open when the transaction isn't in the loaded queue */
export const QueueTxDrawerNotFound = (): ReactElement => (
  <>
    <DrawerHeader title="Transaction not found" />
    <DrawerBody>
      <p className="text-sm text-muted-foreground">
        It isn&apos;t in the pending queue. It may have been executed, replaced or deleted.
      </p>
    </DrawerBody>
  </>
)

/** The queue the transaction comes from failed to load */
export const QueueTxDrawerLoadError = ({ onRetry }: { onRetry: () => void }): ReactElement => (
  <>
    <DrawerHeader title="Transaction details" />
    <DrawerBody>
      <StatusAlert
        tone="error"
        title="The transaction couldn't load"
        action={
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    </DrawerBody>
  </>
)

/** While the queue the transaction comes from is still loading */
export const QueueTxDrawerLoading = (): ReactElement => (
  <>
    <DrawerHeader
      media={<Skeleton className="size-9 rounded-full" />}
      title="Transaction details"
      subtitle={<Skeleton className="h-4 w-32" />}
    />
    <DrawerBody>
      <div aria-label="Loading transaction" className="flex flex-col gap-6">
        {[0, 1, 2].map((section) => (
          <div key={section} className="flex flex-col gap-2">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    </DrawerBody>
  </>
)

/** The drawer's header, sections and footer for one transaction */
export const QueueTxDrawerContent = ({
  model,
  slots,
  navigation,
  sections,
  onToggleSections,
  renderParty,
  renderHexData,
  renderCopy,
  linkCopied,
  onCopyLink,
}: QueueTxDrawerContentProps): ReactElement => {
  const [reviewRequest, setReviewRequest] = useState(0)
  const expanded = sections.mode === 'expanded'
  // `key` keeps the focus on the button when its label flips
  const sectionsAction = {
    key: 'sections',
    label: expanded ? 'Collapse all sections' : 'Expand all sections',
    icon: expanded ? <ChevronsDownUp /> : <ChevronsUpDown />,
    onClick: onToggleSections,
    shortcut: 'E',
  }
  return (
    <>
      <DrawerHeader
        media={
          slots.typeIcon ? (
            <span
              data-testid="queue-tx-type-icon"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted [&_img]:size-5 [&_svg]:size-5"
            >
              {slots.typeIcon}
            </span>
          ) : (
            <Identicon address={model.header.safeAddress} size={36} />
          )
        }
        title={model.header.title}
        subtitle={model.header.subtitle}
        navigation={{ ...navigation, shortcuts: SHORTCUTS }}
        actions={[sectionsAction]}
      />
      {/* Outside DrawerBody, so the sections scroll beneath it */}
      <SecurityBanner issues={model.issues} onReview={() => setReviewRequest((count) => count + 1)} />
      <DrawerBody>
        {/* Keyed so each transaction starts from the defaults, or from "Expand all" while stepping */}
        <div key={model.id} data-queue-tx-drawer="" className="flex flex-col gap-6">
          {model.detailsError && (
            <StatusAlert
              tone="error"
              title="Some details couldn't load"
              action={
                <Button variant="outline" size="sm" onClick={model.detailsError.onRetry}>
                  Retry
                </Button>
              }
            />
          )}
          <StatusAlerts alerts={model.alerts} />
          <NoteSection note={model.note} sections={sections} />
          <SummarySection
            summary={model.summary}
            conflicts={model.conflicts}
            issues={model.issues}
            sections={sections}
            renderParty={renderParty}
          />
          <SecuritySection
            security={slots.security}
            issues={model.issues}
            openOnItsOwn={model.securityOpen}
            sections={sections}
            reviewRequest={reviewRequest}
          />
          {slots.policyConfigurations ? (
            <PolicyConfigurationsSection sections={sections}>{slots.policyConfigurations}</PolicyConfigurationsSection>
          ) : (
            <TypeSection {...model.typeSection} sections={sections} renderParty={renderParty} />
          )}
          <NestedTxSection slot={slots.nested} sections={sections} renderParty={renderParty} />
          <TransactionDataSection
            technical={model.technical}
            sections={sections}
            renderParty={renderParty}
            renderHexData={renderHexData}
            renderCopy={renderCopy}
          />
        </div>
      </DrawerBody>
      <QueueTxDrawerFooter
        key={model.id}
        signatures={model.signatures}
        hint={model.hint}
        primary={slots.primary}
        menu={slots.menu}
        linkCopied={linkCopied}
        onCopyLink={onCopyLink}
      />
    </>
  )
}

type QueueTxDrawerProps = {
  open: boolean
  onClose: () => void
  ariaLabel?: string
  /** `QueueTxDrawerContent`, inside whatever the app wraps it in, or `QueueTxDrawerNotFound` */
  children?: ReactNode
}

/** A pending transaction in full, beside the Workspace queue */
const QueueTxDrawer = ({ open, onClose, ariaLabel, children }: QueueTxDrawerProps): ReactElement => (
  <Drawer resizable expandable defaultWidth={DEFAULT_WIDTH} open={open} onClose={onClose} ariaLabel={ariaLabel}>
    {children}
  </Drawer>
)

export default QueueTxDrawer
