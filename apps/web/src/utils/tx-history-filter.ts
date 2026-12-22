import type {
  IncomingTransferPage,
  MultisigTransactionPage,
  ModuleTransactionPage,
  TransferTransactionItemPage,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { useMemo } from 'react'
import { useRouter } from 'next/router'
import type { ParsedUrlQuery } from 'querystring'
import { startOfDay, endOfDay, isValid } from 'date-fns'

import type { TxFilterFormState } from '@/components/transactions/TxFilterForm'
import {
  getModuleTransactions,
  getIncomingTransfers,
  getMultisigTransactions,
  getOutgoingTransfers,
} from '@/utils/transactions'
import { parsePrefixedAddress } from '@safe-global/utils/utils/addresses'
import { useSafeLinkQuery } from '@/hooks/useSafeLinkQuery'
import { useHasFeature } from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'

// Filter types using snake_case for backward compatibility with forms
// These correspond to the query parameters (excluding chainId/safeAddress) from the RTK Query API
type IncomingTxFilter = {
  trusted?: boolean
  execution_date__gte?: string
  execution_date__lte?: string
  to?: string
  value?: string
  token_address?: string
}

type MultisigTxFilter = {
  execution_date__gte?: string
  execution_date__lte?: string
  to?: string
  value?: string
  nonce?: string
  executed?: string
  transfers?: 'true'
  token_address?: string
}

type ModuleTxFilter = {
  to?: string
  module?: string
  transaction_hash?: string
}

export enum TxFilterType {
  INCOMING = 'Incoming',
  MULTISIG = 'Outgoing',
  MODULE = 'Module-based',
}

export type TxFilter = {
  type: TxFilterType
  filter: IncomingTxFilter | MultisigTxFilter | ModuleTxFilter // CGW filter
}

export const _omitNullish = (data: { [key: string]: unknown }) => {
  return Object.fromEntries(
    Object.entries(data).filter(([, value]) => {
      return value !== '' && value != null
    }),
  )
}

export const _isValidTxFilterType = (type: unknown) => {
  return !!type && Object.values(TxFilterType).includes(type as TxFilterType)
}

export const isTransfersOnlyFilter = ({ type, filter }: TxFilter): boolean => {
  return type === TxFilterType.MULTISIG && 'transfers' in filter && filter.transfers === 'true'
}

// The transfers route can't filter by amount or nonce
export const toTransfersFilter = ({ type, filter }: TxFilter): TxFilter => {
  const { value: _value, nonce: _nonce, ...rest } = filter as { value?: string; nonce?: string }
  return { type, filter: { ...rest, transfers: 'true' } }
}

export const toAddressCalledFilter = ({ type, filter }: TxFilter): TxFilter => {
  const {
    transfers: _transfers,
    token_address: _tokenAddress,
    ...rest
  } = filter as {
    transfers?: string
    token_address?: string
  }
  return { type, filter: rest }
}

const withoutChainPrefix = (address: string | undefined): string | undefined => {
  return address ? parsePrefixedAddress(address).address : undefined
}

// A hand-edited URL can carry prefixed addresses, e.g. `?to=eth:0x…`
const withoutChainPrefixes = (filter: TxFilter['filter']): TxFilter['filter'] => ({
  ...filter,
  to: withoutChainPrefix(filter.to),
  ...('token_address' in filter && { token_address: withoutChainPrefix(filter.token_address) }),
})

export const _isModuleFilter = (filter: TxFilter['filter']): filter is ModuleTxFilter => {
  return 'module' in filter
}

// The query string is user-editable, so drop a nonsense date rather than seeding the form with it
const parseFilterDate = (value: string | undefined): Date | null => {
  if (!value) {
    return null
  }
  const date = new Date(value)
  return isValid(date) ? date : null
}

// Spread TxFilter basically
type TxFilterUrlQuery = {
  type: TxFilter['type']
} & TxFilter['filter']

export const txFilter = {
  parseUrlQuery: ({ type, ...filter }: ParsedUrlQuery): TxFilter | null => {
    if (!_isValidTxFilterType(type)) {
      return null
    }

    return {
      type: type as TxFilterType,
      filter: filter as TxFilter['filter'],
    }
  },

  parseFormData: ({ type, ...formData }: TxFilterFormState): TxFilter => {
    const filter: TxFilter['filter'] = _omitNullish({
      ...formData,
      execution_date__gte: formData.execution_date__gte
        ? startOfDay(formData.execution_date__gte).toISOString()
        : undefined,
      execution_date__lte: formData.execution_date__lte
        ? endOfDay(formData.execution_date__lte).toISOString()
        : undefined,
      value: formData.value,
      transfers: formData.transfers ? 'true' : undefined,
    })

    return {
      type,
      filter,
    }
  },

  formatUrlQuery: ({ type, filter }: TxFilter): TxFilterUrlQuery => {
    return {
      type,
      ...filter,
    }
  },

  formatFormData: (txFilterData: TxFilter): Partial<TxFilterFormState> => {
    const { type, filter } = txFilterData
    const isModule = _isModuleFilter(filter)

    return {
      type,
      ...filter,
      transfers: isTransfersOnlyFilter(txFilterData),
      execution_date__gte: isModule ? null : parseFilterDate(filter.execution_date__gte),
      execution_date__lte: isModule ? null : parseFilterDate(filter.execution_date__lte),
      value: isModule ? '' : filter.value,
    }
  },
}

export const useTxFilter = (): [TxFilter | null, (filter: TxFilter | null) => void] => {
  const router = useRouter()
  const safeLinkQuery = useSafeLinkQuery()
  const filter = useMemo(() => txFilter.parseUrlQuery(router.query), [router.query])

  const setQuery = (filter: TxFilter | null) => {
    router.push({
      pathname: router.pathname,
      query: {
        ...safeLinkQuery,
        ...(filter && txFilter.formatUrlQuery(filter)),
      },
    })
  }

  return [filter, setQuery]
}

/** The URL filter, with a "Who was paid" search falling back to "Address called" on a chain without it */
export const useSupportedTxFilter = (): ReturnType<typeof useTxFilter> => {
  const [filter, setFilter] = useTxFilter()
  const hasOutgoingTransfers = useHasFeature(FEATURES.OUTGOING_TRANSFERS_FILTER)
  const supportedFilter = useMemo(
    () => (filter && !hasOutgoingTransfers && isTransfersOnlyFilter(filter) ? toAddressCalledFilter(filter) : filter),
    [filter, hasOutgoingTransfers],
  )

  return [supportedFilter, setFilter]
}

export const fetchFilteredTxHistory = async (
  chainId: string,
  safeAddress: string,
  filterData: TxFilter,
  hideUntrustedTxs: boolean,
  hideImitationTxs: boolean,
  pageUrl?: string,
): Promise<IncomingTransferPage | MultisigTransactionPage | ModuleTransactionPage | TransferTransactionItemPage> => {
  const fetchPage = () => {
    const filter = withoutChainPrefixes(filterData.filter)

    switch (filterData.type) {
      case TxFilterType.INCOMING: {
        return getIncomingTransfers(
          chainId,
          safeAddress,
          {
            trusted: hideUntrustedTxs,
            execution_date__gte: 'execution_date__gte' in filter ? filter.execution_date__gte : undefined,
            execution_date__lte: 'execution_date__lte' in filter ? filter.execution_date__lte : undefined,
            to: filter.to,
            value: 'value' in filter ? filter.value : undefined,
            token_address: 'token_address' in filter ? filter.token_address : undefined,
          },
          pageUrl,
        )
      }
      case TxFilterType.MULTISIG: {
        if (isTransfersOnlyFilter(filterData)) {
          return getOutgoingTransfers(
            chainId,
            safeAddress,
            {
              trusted: hideUntrustedTxs,
              execution_date__gte: 'execution_date__gte' in filter ? filter.execution_date__gte : undefined,
              execution_date__lte: 'execution_date__lte' in filter ? filter.execution_date__lte : undefined,
              to: filter.to,
              token_address: 'token_address' in filter ? filter.token_address : undefined,
            },
            pageUrl,
          )
        }

        return getMultisigTransactions(
          chainId,
          safeAddress,
          {
            execution_date__gte: 'execution_date__gte' in filter ? filter.execution_date__gte : undefined,
            execution_date__lte: 'execution_date__lte' in filter ? filter.execution_date__lte : undefined,
            to: filter.to,
            value: 'value' in filter ? filter.value : undefined,
            nonce: 'nonce' in filter ? filter.nonce : undefined,
            executed: 'executed' in filter ? filter.executed : 'true',
          },
          pageUrl,
        )
      }
      case TxFilterType.MODULE: {
        return getModuleTransactions(
          chainId,
          safeAddress,
          {
            to: filter.to,
            module: 'module' in filter ? filter.module : undefined,
            transaction_hash: 'transaction_hash' in filter ? filter.transaction_hash : undefined,
          },
          pageUrl,
        )
      }
      default: {
        return { results: [] }
      }
    }
  }

  return await fetchPage()
}
