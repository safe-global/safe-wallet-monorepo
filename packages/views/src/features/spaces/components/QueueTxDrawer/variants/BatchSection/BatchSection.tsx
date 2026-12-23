import { useState, type ReactElement } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@safe-global/views/components/ui/accordion'
import { Button } from '@safe-global/views/components/ui/button'
import { DrawerList } from '@safe-global/views/components/common/Drawer/components/DrawerList'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import type { SectionsState } from '../../types'
import { PanelSection } from '../../components/Panel/Panel'
import { useSectionOpen } from '../../components/Panel/useSectionOpen'
import RowValue, { TokenLogo, type RenderParty } from '../../components/RowValue/RowValue'
import { renderRows } from '../../components/RowValue/rows'
import PolicyConfigurations from '../../components/PolicyConfigurations/PolicyConfigurations'
import type { QueueTxParty } from '../../types'
import type { BatchAction, BatchSectionProps, SectionHeading } from '../types'
import { sectionHeading } from '../heading'

const INITIAL_ACTIONS = 10

const partyLabel = (party: QueueTxParty): string => party.name ?? shortenAddress(party.address)

/** A gateway name can be anyone's, so a named recipient keeps its short address beside it */
const RecipientLabel = ({ recipient }: { recipient: QueueTxParty }): ReactElement => (
  <>
    <span className="font-medium">{partyLabel(recipient)}</span>
    {recipient.name && <span className="text-muted-foreground"> {shortenAddress(recipient.address)}</span>}
  </>
)

/** Plain text, not renderParty: the trigger is a button and can't hold a party's copy button */
const ActionTitle = ({ action, index }: { action: BatchAction; index: number }): ReactElement => (
  <span className="min-w-0 truncate">
    <span className="tabular-nums text-muted-foreground">{index + 1}.</span>{' '}
    {action.transfer ? (
      <>
        Send{' '}
        <span aria-hidden className="inline-flex align-middle">
          <TokenLogo src={action.transfer.logoUri} />
        </span>{' '}
        <span className="font-medium">{action.transfer.amount}</span> to{' '}
        <RecipientLabel recipient={action.transfer.recipient} />
      </>
    ) : (
      <>
        {action.method} {action.call ? 'on' : '·'} {partyLabel(action.to)}
      </>
    )}
  </span>
)

const BatchActions = ({ actions, renderParty }: { actions: BatchAction[]; renderParty: RenderParty }): ReactElement => {
  const [showAll, setShowAll] = useState(false)
  const [expanded, setExpanded] = useState<string[]>([])
  const shown = showAll ? actions : actions.slice(0, INITIAL_ACTIONS)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-end gap-1">
        <span className="mr-auto text-sm font-medium">All actions</span>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => {
            setShowAll(true)
            setExpanded(actions.map((action) => action.id))
          }}
        >
          Expand all
        </Button>
        <Button variant="ghost" size="xs" onClick={() => setExpanded([])}>
          Collapse all
        </Button>
      </div>
      <Accordion multiple value={expanded} onValueChange={setExpanded}>
        {shown.map((action, index) => (
          <AccordionItem key={action.id} value={action.id}>
            <AccordionTrigger>
              <ActionTitle action={action} index={index} />
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-4">
              <DrawerList
                mobileStack
                items={[
                  action.call
                    ? {
                        label: 'Call',
                        content: (
                          <RowValue
                            value={{ kind: 'code', method: action.call, target: action.to }}
                            renderParty={renderParty}
                          />
                        ),
                      }
                    : { label: 'To', content: renderParty(action.to) },
                  ...(action.value
                    ? [{ label: 'Value', content: <RowValue value={action.value} renderParty={renderParty} /> }]
                    : []),
                  ...action.parameters.map((parameter) => ({
                    label: parameter.label,
                    content: <RowValue value={parameter.value} renderParty={renderParty} />,
                  })),
                ]}
              />
              {action.policyConfigurations && (
                <PolicyConfigurations configurations={action.policyConfigurations} renderParty={renderParty} />
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {!showAll && actions.length > INITIAL_ACTIONS && (
        <Button variant="outline" size="sm" className="w-full" onClick={() => setShowAll(true)}>
          Show all {actions.length} actions
        </Button>
      )}
    </div>
  )
}

const BatchSection = ({
  summary,
  rows,
  actions,
  sections,
  renderParty,
  heading,
}: BatchSectionProps & {
  sections: SectionsState
  renderParty: RenderParty
  heading?: SectionHeading
}): ReactElement => {
  const section = useSectionOpen(sections, heading?.defaultOpen)
  return (
    <PanelSection {...sectionHeading(heading, 'Batch', summary)} {...section}>
      {renderRows(rows, renderParty)}
      {actions.state === 'loading' ? (
        <Skeleton aria-label="Loading actions" className="h-24 w-full" />
      ) : actions.state === 'error' ? (
        <p className="text-sm text-muted-foreground">The actions couldn&apos;t load.</p>
      ) : actions.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          The actions couldn&apos;t be decoded. Check the transaction data.
        </p>
      ) : (
        <BatchActions actions={actions.items} renderParty={renderParty} />
      )}
    </PanelSection>
  )
}

export default BatchSection
