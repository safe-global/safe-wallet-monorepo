import type { ReactElement, ReactNode } from 'react'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import type { SectionsState } from '../../types'
import { TypeSection } from '../../variants'
import { TypeSectionKind, type QueueTxNested } from '../../variants/types'
import { PanelSection } from '../Panel/Panel'
import { useSectionOpen } from '../Panel/useSectionOpen'
import type { RenderParty } from '../RowValue/RowValue'
import { renderRows } from '../RowValue/rows'

const TITLE = 'Original transaction'

export type NestedTxSlot = {
  nested: QueueTxNested
  /** Opens the original transaction, or its Safe, on its own page */
  openLink?: ReactNode
}

type NestedTxSectionProps = {
  slot?: NestedTxSlot
  sections: SectionsState
  renderParty: RenderParty
}

/** A loading or failed original transaction, or one that fits in Summary, such as a transfer */
const NestedPanel = ({
  nested,
  openLink,
  sections,
  renderParty,
}: NestedTxSlot & Omit<NestedTxSectionProps, 'slot'>): ReactElement => {
  // Open by default: signers approve a bare hash otherwise
  const section = useSectionOpen(sections, true)
  return (
    <PanelSection title={TITLE} rightNode={openLink} {...section}>
      {nested.state === 'loading' ? (
        <Skeleton aria-label="Loading the original transaction" className="h-16 w-full" />
      ) : nested.state === 'error' ? (
        <p className="text-sm text-muted-foreground">The original transaction couldn&apos;t load.</p>
      ) : (
        renderRows(nested.rows, renderParty)
      )}
    </PanelSection>
  )
}

/** The transaction a nested Safe approval or execution runs, shown with the drawer's own type sections */
const NestedTxSection = ({ slot, sections, renderParty }: NestedTxSectionProps): ReactElement | null => {
  if (!slot) {
    return null
  }
  const { nested, openLink } = slot
  if (nested.state === 'ready' && nested.section.kind !== TypeSectionKind.NONE) {
    return (
      <TypeSection
        {...nested.section}
        heading={{ title: TITLE, action: openLink, defaultOpen: true }}
        sections={sections}
        renderParty={renderParty}
      />
    )
  }
  return <NestedPanel nested={nested} openLink={openLink} sections={sections} renderParty={renderParty} />
}

export default NestedTxSection
