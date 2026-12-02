import { useState, type ReactElement } from 'react'
import { MoveFundsDialog, type HubTab } from './defi/components/MoveFundsDialog'
import { OpportunityDrawer } from './defi/components/OpportunityDrawer'
import { SetUpInvestmentFlow } from './defi/components/SetUpInvestmentStepper'
import { OPERATIONS } from './defi/opportunities'
import { operationsFor } from './defi/shelf'
import type { Opportunity } from './defi/types'
import type { Holding } from './holdings'
import { buildShelf, CATALOGUE, type ShelfRow } from './treasuryShelf'
import type { Shell } from './useShell'

/** Idle tokens by symbol, for the Swap and Bridge tabs' balances. */
const idleBySymbol = (holdings: Holding[]) =>
  Object.entries(
    holdings
      .filter((h) => !h.position)
      .reduce<Record<string, number>>((sums, h) => ({ ...sums, [h.symbol]: (sums[h.symbol] ?? 0) + h.value }), {}),
  ).map(([label, value]) => ({ label, value }))

/**
 * The DES-201 fact sheet drawer and the Deposit, Swap and Bridge dialog, for any page that lists deposits. Treasury
 * and Assets open the same ones, so a deposit is managed in one place.
 */
export const useTreasuryOverlays = ({
  shell,
  holdings,
  list,
}: {
  shell: Shell
  holdings: Holding[]
  /** What the drawer's up and down arrows step through. */
  list: ShelfRow[]
}): { open: (row: Opportunity) => void; openHub: (tab: HubTab, row?: Opportunity) => void; overlays: ReactElement } => {
  const [selected, setSelected] = useState<Opportunity | null>(null)
  const [hub, setHub] = useState<{ tab: HubTab; opportunity: Opportunity | null } | null>(null)
  const { deposits } = buildShelf(holdings)
  const position = selected && deposits.find((row) => row.id === selected.id)?.position
  const options = CATALOGUE.filter((o) => o.onShelf || deposits.some((row) => row.id === o.id))
  const openHub = (tab: HubTab, opportunity: Opportunity | null = null) => setHub({ tab, opportunity })

  const overlays = (
    <>
      <MoveFundsDialog
        open={hub !== null}
        tab={hub?.tab ?? 'deposit'}
        onTabChange={(tab) => setHub((current) => ({ tab, opportunity: current?.opportunity ?? null }))}
        balances={idleBySymbol(holdings)}
        deposit={(tabs) => (
          <SetUpInvestmentFlow
            key={hub?.opportunity?.id ?? 'any'}
            tabs={tabs}
            opportunity={hub?.opportunity ?? null}
            options={options}
            nested={shell.hasPro}
            safes={shell.safe ? undefined : shell.workspace.safes.map((safe) => safe.name)}
            onClose={() => setHub(null)}
            onCreate={() => undefined}
            onView={(opportunity) => {
              setHub(null)
              setSelected(opportunity)
            }}
          />
        )}
        onClose={() => setHub(null)}
      />

      <OpportunityDrawer
        opportunity={selected}
        list={list}
        onNavigate={setSelected}
        locked={false}
        operations={selected ? operationsFor(OPERATIONS, selected.id) : []}
        canCreate={shell.hasPro}
        onDeposit={() => openHub('deposit', selected)}
        holding={position ? { invested: position.invested, pending: 0, earned: position.earned } : undefined}
        onClose={() => setSelected(null)}
        onWithdrawn={() => undefined}
      />
    </>
  )

  return { open: setSelected, openHub: (tab, row) => openHub(tab, row ?? null), overlays }
}
