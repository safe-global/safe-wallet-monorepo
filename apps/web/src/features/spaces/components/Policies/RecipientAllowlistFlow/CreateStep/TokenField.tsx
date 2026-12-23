import { useMemo, useState, type ReactElement } from 'react'
import { isAddress } from 'ethers'
import { checksumAddress, sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import TokenIcon from '@/components/common/TokenIcon'
import PickerGroupHeader from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/PickerGroupHeader'
import SearchPicker, {
  type SearchPickerGroup,
  type SearchPickerItem,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SearchPicker'
import SelectableChip from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SelectableChip'
import SpendingLimitTokenMark from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SpendingLimitTokenMark'
import {
  NO_TOKENS_FOUND_TEXT,
  TOKEN_ICON_SIZE,
  TOKEN_LOOKUP_ERROR_TEXT,
  UNTRUSTED_TOKEN_WARNING,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/TokenSelector/constants'
import {
  NOT_ERC20_TOKEN_TEXT,
  OTHER_TOKENS_GROUP_LABEL,
  SPENDING_LIMIT_TOKENS_GROUP_LABEL,
  TOKEN_ALREADY_ADDED_TEXT,
  TOKENS_SEARCH_PLACEHOLDER,
  UNKNOWN_TOKEN_DETAIL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import useCustomTokenLookup from '@/components/common/TokenSelector/useCustomTokenLookup'
import { findTokenOption, tokenOptionLabel, type TokenOption } from '@/utils/tokenOptions'
import type { HeldTokenAddresses } from '../hooks/useHeldTokenAddresses'
import type { SpendingLimitTokensResult } from '../hooks/useSpendingLimitTokens'
import type { AllowlistToken } from '../types'
import { toAllowlistTokens } from '../utils/allowlistDisplay'

type TokenFieldProps = {
  token?: AllowlistToken
  /** `undefined` when the picked token is taken out, so the card offers the search again. */
  onChange: (token: AllowlistToken | undefined) => void
  heldTokens: HeldTokenAddresses
  /** Their tokens are suggested first and marked, since the allowlist blocks a spending limit on a token it leaves out. */
  spendingLimits: SpendingLimitTokensResult
  /** The tokens of the other cards, which this one does not offer again. */
  excluded: readonly string[]
  disabled: boolean
}

const toAllowlistToken = (option: TokenOption): AllowlistToken => ({
  address: option.address,
  symbol: tokenOptionLabel(option),
  logoUri: option.logoUri,
})

const tokenIcon = ({ symbol, logoUri }: AllowlistToken): ReactElement => (
  <TokenIcon logoUri={logoUri} tokenSymbol={symbol} size={TOKEN_ICON_SIZE} />
)

/** The name beside the symbol, unless it repeats it or already is the label. */
const tokenName = ({ symbol, name }: TokenOption): string | undefined => (symbol && name !== symbol ? name : undefined)

const tokenDetail = (option: TokenOption): Pick<SearchPickerItem, 'detail' | 'isDetailAddress'> => {
  if (option.untrusted) {
    return { detail: UNTRUSTED_TOKEN_WARNING }
  }
  if (!option.symbol && !option.name) {
    return { detail: UNKNOWN_TOKEN_DETAIL }
  }
  if (sameAddress(option.address, ZERO_ADDRESS)) {
    return {}
  }
  return { detail: checksumAddress(option.address), isDetailAddress: true }
}

/** A pasted address CGW knows as no token; the allowlist only needs its address. */
const toUnknownTokenOption = (address: string): TokenOption => ({
  address,
  symbol: '',
  name: '',
  decimals: 0,
  group: 'custom',
})

const isListed = (tokens: readonly { address: string }[], address: string): boolean =>
  tokens.some((token) => sameAddress(token.address, address))

const includesAddress = (addresses: readonly string[], address: string): boolean =>
  addresses.some((listed) => sameAddress(listed, address))

const toPickerItem = (option: TokenOption, isInSpendingLimit = false): SearchPickerItem => {
  const token = toAllowlistToken(option)
  return {
    id: option.address.toLowerCase(),
    label: token.symbol,
    labelDetail: tokenName(option),
    labelSuffix: isInSpendingLimit ? <SpendingLimitTokenMark /> : undefined,
    ...tokenDetail(option),
    searchText: `${option.name} ${option.address}`,
    icon: tokenIcon(token),
  }
}

/** A card's token: spending limit tokens first, then the Safe's others and the popular ones, or a pasted ERC-20. */
const TokenField = ({
  token,
  onChange,
  heldTokens,
  spendingLimits,
  excluded,
  disabled,
}: TokenFieldProps): ReactElement => {
  const { options: allOptions, isLoading, isPopularLoading } = heldTokens
  const [query, setQuery] = useState('')
  const trimmed = query.trim()
  const isTakenAddress = isAddress(trimmed) && includesAddress(excluded, trimmed)
  const lookup = useCustomTokenLookup(isTakenAddress ? '' : query, allOptions)
  const pastedOption =
    lookup.option ?? (lookup.address && lookup.isNotFound ? toUnknownTokenOption(lookup.address) : undefined)

  const isInSpendingLimit = (address: string) => isListed(spendingLimits.tokens, address)

  const options = useMemo(
    () => allOptions.filter(({ address }) => !includesAddress(excluded, address)),
    [allOptions, excluded],
  )

  const groups = useMemo<SearchPickerGroup[]>(() => {
    const inSpendingLimits = options.filter(({ address }) => isListed(spendingLimits.tokens, address))
    const others = options.filter((option) => !inSpendingLimits.includes(option))
    if (inSpendingLimits.length === 0) {
      return [{ id: 'tokens', items: others.map((option) => toPickerItem(option)) }]
    }

    return [
      {
        id: 'spending-limits',
        header: <PickerGroupHeader label={SPENDING_LIMIT_TOKENS_GROUP_LABEL} count={inSpendingLimits.length} />,
        items: inSpendingLimits.map((option) => toPickerItem(option, true)),
      },
      {
        id: 'tokens',
        header: <PickerGroupHeader label={OTHER_TOKENS_GROUP_LABEL} count={others.length} />,
        items: others.map((option) => toPickerItem(option)),
      },
    ]
  }, [options, spendingLimits.tokens])

  if (token) {
    const [shown] = toAllowlistTokens([token.address], allOptions, [token])
    return (
      <div className="flex flex-wrap gap-2">
        <SelectableChip
          selected
          onToggle={() => onChange(undefined)}
          aria-label={`Allow ${shown.symbol}`}
          icon={tokenIcon(shown)}
          label={shown.symbol}
          labelSuffix={isInSpendingLimit(shown.address) ? <SpendingLimitTokenMark /> : undefined}
        />
      </div>
    )
  }

  const pick = ({ id }: SearchPickerItem) => {
    const option = findTokenOption(pastedOption ? [...options, pastedOption] : options, id)
    if (option) {
      onChange(toAllowlistToken(option))
    }
  }

  const emptyLabel = isTakenAddress
    ? TOKEN_ALREADY_ADDED_TEXT
    : lookup.address
      ? NOT_ERC20_TOKEN_TEXT
      : NO_TOKENS_FOUND_TEXT

  return (
    <SearchPicker
      placeholder={TOKENS_SEARCH_PLACEHOLDER}
      groups={groups}
      selected={[]}
      onToggle={pick}
      multiple={false}
      query={query}
      onQueryChange={setQuery}
      emptyLabel={emptyLabel}
      extraItem={pastedOption && toPickerItem(pastedOption, isInSpendingLimit(pastedOption.address))}
      notice={lookup.isError ? { text: TOKEN_LOOKUP_ERROR_TEXT, onRetry: lookup.refetch } : undefined}
      isLoading={isLoading || isPopularLoading || lookup.isLoading}
      disabled={disabled}
      data-testid="allowlist-token-search"
    />
  )
}

export default TokenField
