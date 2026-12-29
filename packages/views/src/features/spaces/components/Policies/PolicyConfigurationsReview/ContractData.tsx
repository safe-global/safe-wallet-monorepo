import type { ReactElement, ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@safe-global/views/components/ui/collapsible'

/** What a rule is on chain, closed until asked for. */
const ContractData = ({ children }: { children: ReactNode }): ReactElement => (
  <Collapsible>
    <CollapsibleTrigger
      className="group flex items-center gap-1 text-xs text-muted-foreground"
      data-testid="rule-contract-data"
    >
      Contract data
      <ChevronDown className="size-3 group-data-[panel-open]:rotate-180" aria-hidden />
    </CollapsibleTrigger>
    <CollapsibleContent>
      <div className="flex flex-col gap-4 pt-2">{children}</div>
    </CollapsibleContent>
  </Collapsible>
)

export default ContractData
