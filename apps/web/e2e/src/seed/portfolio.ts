/** The local Zerion's portfolio of a seeded Safe, for networks that read tokens and positions from the portfolio */
import { registerZerionPositions } from '../../environment/scenarios/zerion.mjs'
import type { SeededSafe } from './safe'

export type ZerionToken = { address: string | null; symbol: string; name: string; decimals: number }

export type ZerionRow = {
  chainId: string
  type: 'wallet' | 'deposit' | 'staked' | 'loan'
  token: ZerionToken
  quantity: string
  value: number
  price: number
  app?: { name: string; url: string }
}

/** Makes Zerion list `rows` for `safe`; call it before anything asks the gateway for the Safe's portfolio */
export async function seedZerionPortfolio(safe: SeededSafe, rows: ZerionRow[]): Promise<void> {
  await registerZerionPositions(safe.context.env, safe.address, rows)
}
