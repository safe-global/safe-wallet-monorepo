import { AppRoutes } from '@/config/routes'
import { withSpaceId, withSpaceIdInUrl } from '@/hooks/useUrlSpaceId'

export type SafeHref = { pathname: string; query: { safe: string; spaceId?: string } }

type TransactionHref = SafeHref & { query: { id: string } }

/** A link to `pathname` for the Safe, in the given Workspace; undefined when the chain has no short name. */
export const buildSafeHref = (
  pathname: string,
  shortName: string | undefined,
  address: string,
  spaceId: string | null,
): SafeHref | undefined =>
  shortName ? { pathname, query: withSpaceId({ safe: `${shortName}:${address}` }, spaceId) } : undefined

/** A link to the Safe's own page of one transaction, in the given Workspace; undefined when the chain has no short name. */
export const buildTransactionHref = (
  shortName: string | undefined,
  address: string,
  safeTxHash: string,
  spaceId: string | null,
): TransactionHref | undefined => {
  const href = buildSafeHref(AppRoutes.transactions.tx, shortName, address, spaceId)

  return href && { ...href, query: { ...href.query, id: safeTxHash } }
}

/** The Safe's home as a URL string, in the given Workspace; undefined when the chain has no short name. */
export const buildSafeHomeUrl = (
  shortName: string | undefined,
  address: string,
  spaceId: string | null,
): string | undefined =>
  shortName ? withSpaceIdInUrl(`${AppRoutes.home}?safe=${shortName}:${address}`, spaceId) : undefined
