import { OPPORTUNITIES } from '../opportunities'
import type { Opportunity } from '../types'
import type { AppRow } from './catalogue'

const EARN_BY_APP: Record<string, string> = {
  'Aave v3': 'aave-usdc',
  'Lido Staking': 'lido-steth',
  Kiln: 'kiln-eth',
}

const byId = (id: string) => OPPORTUNITIES.find((item) => item.id === id)

const MORE_ON_SHELF = ['spark-savings', 'compound-usdc', 'etherfi']

/** Earn opportunities shown on the Apps page: protocols that are also apps first, then a few more open to everyone. */
export const EARN_SHELF: Opportunity[] = [...Object.values(EARN_BY_APP), ...MORE_ON_SHELF]
  .map(byId)
  .filter((item): item is Opportunity => Boolean(item))

/** Everything on the Earn page, for the section count. */
export const EARN_TOTAL = OPPORTUNITIES.length

/** What a deposit can switch to inside the flow: everything open to every plan. */
export const EARN_OPTIONS: Opportunity[] = OPPORTUNITIES.filter((item) => item.access === 'all' && !item.kyc)

/** The listed app's name for an Earn opportunity, to reuse its icon. */
export const appNameFor = (opportunityId: string): string | undefined =>
  Object.keys(EARN_BY_APP).find((name) => EARN_BY_APP[name] === opportunityId)

/** The Earn opportunity behind a listed app, if Safe offers it natively. */
export const earnFor = (row: AppRow): Opportunity | undefined => {
  const id = row.app && !row.custom ? EARN_BY_APP[row.name] : undefined
  return id ? byId(id) : undefined
}
