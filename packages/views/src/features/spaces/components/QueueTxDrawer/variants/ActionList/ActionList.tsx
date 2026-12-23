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
import RowValue, { TokenLogo, type RenderParty } from '../../components/RowValue/RowValue'
import type { QueueTxParty } from '../../types'
import type { BatchAction, BatchActions } from '../types'

const INITIAL_ACTIONS = 10

const partyLabel = (party: QueueTxParty): string => party.name ?? shortenAddress(party.address)

/** A gateway name can be anyone's, so a named party keeps its short address beside it */
const PartyLabel = ({ party }: { party: QueueTxParty }): ReactElement => (
  <>
    <span className="font-medium">{partyLabel(party)}</span>
    {party.name && <span className="text-muted-foreground"> {shortenAddress(party.address)}</span>}
  </>
)

const TokenAmount = ({ amount, logoUri }: { amount: string; logoUri?: string }): ReactElement => (
  <>
    <span aria-hidden className="inline-flex align-middle">
      <TokenLogo src={logoUri} />
    </span>{' '}
    <span className="font-medium">{amount}</span>
  </>
)

const ActionSummary = ({ action }: { action: BatchAction }): ReactElement => {
  if (action.transfer) {
    return (
      <>
        Send <TokenAmount amount={action.transfer.amount} logoUri={action.transfer.logoUri} /> to{' '}
        <PartyLabel party={action.transfer.recipient} />
      </>
    )
  }
  if (action.approval) {
    return (
      <>
        Approve <TokenAmount amount={action.approval.amount} logoUri={action.approval.logoUri} /> for{' '}
        <PartyLabel party={action.approval.spender} />
      </>
    )
  }
  return (
    <>
      {action.method} {action.call ? 'on' : '·'} {partyLabel(action.to)}
    </>
  )
}

/** Plain text, not renderParty: the trigger is a button and can't hold a party's copy button */
const ActionTitle = ({ action, index }: { action: BatchAction; index: number }): ReactElement => (
  <span className="min-w-0 truncate">
    <span className="tabular-nums text-muted-foreground">{index + 1}.</span> <ActionSummary action={action} />
  </span>
)

const ActionDetails = ({ action, renderParty }: { action: BatchAction; renderParty: RenderParty }): ReactElement => (
  <DrawerList
    mobileStack
    items={[
      action.call
        ? {
            label: 'Call',
            content: (
              <RowValue value={{ kind: 'code', method: action.call, target: action.to }} renderParty={renderParty} />
            ),
          }
        : { label: 'To', content: renderParty(action.to) },
      ...(action.value
        ? [{ label: 'Value', content: <RowValue value={action.value} renderParty={renderParty} /> }]
        : []),
      ...action.parameters.map((parameter) => ({
        label: parameter.label,
        hint: parameter.hint,
        content: <RowValue value={parameter.value} renderParty={renderParty} />,
      })),
    ]}
  />
)

const Actions = ({ actions, renderParty }: { actions: BatchAction[]; renderParty: RenderParty }): ReactElement => {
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
            <AccordionContent>
              <ActionDetails action={action} renderParty={renderParty} />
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

/** The calls of a batch, one row each, with what each sends or approves in its title */
const ActionList = ({ actions, renderParty }: { actions: BatchActions; renderParty: RenderParty }): ReactElement => {
  if (actions.state === 'loading') {
    return <Skeleton aria-label="Loading actions" className="h-24 w-full" />
  }
  if (actions.state === 'error') {
    return <p className="text-sm text-muted-foreground">The actions couldn&apos;t load.</p>
  }
  if (actions.items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">The actions couldn&apos;t be decoded. Check the transaction data.</p>
    )
  }
  return <Actions actions={actions.items} renderParty={renderParty} />
}

export default ActionList
