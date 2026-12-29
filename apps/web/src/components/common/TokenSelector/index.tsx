import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import useChainId from '@/hooks/useChainId'
import { Field, FieldDescription, FieldLabel } from '@safe-global/views/components/ui/field'
import { InputGroupAddon } from '@safe-global/views/components/ui/input-group'
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  useComboboxAnchor,
} from '@safe-global/views/components/ui/combobox'
import TokenIcon from '@/components/common/TokenIcon'
import useSpendingLimitTokenOptions from '@/hooks/useSpendingLimitTokenOptions'
import useCustomTokenLookup from './useCustomTokenLookup'
import { useAddCustomToken } from '@/components/common/CustomTokensProvider'
import { findTokenOption, tokenOptionLabel, type TokenOption, type TokenOptionGroup } from '@/utils/tokenOptions'
import { matchesTokenQuery } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/utils/tokenSearch'
import TokenOptionRow from './TokenOptionRow'
import DisabledTokenOption from './DisabledTokenOption'
import {
  TokenGroupError,
  TokenGroupLoading,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/TokenSelector/TokenGroupState'
import {
  BALANCES_LOAD_ERROR_TEXT,
  CUSTOM_GROUP_LABEL,
  HELD_GROUP_LABEL,
  NO_TOKENS_FOUND_TEXT,
  POPULAR_GROUP_LABEL,
  POPULAR_LOAD_ERROR_TEXT,
  TOKEN_LOOKUP_ERROR_TEXT,
  TOKEN_NOT_FOUND_TEXT,
  TOKEN_FIELD_ICON_SIZE,
  TOKEN_SELECTOR_LABEL,
  TOKEN_SELECTOR_PLACEHOLDER,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/TokenSelector/constants'

export type TokenSelectorProps = {
  /** Token address; `ZERO_ADDRESS` for the native currency. */
  value?: string
  onChange: (address: string | undefined) => void
  /** Never hides `value` itself. Pass a stable reference — a new array each render recomputes the list. */
  excludeAddresses?: string[]
  /** Kept selectable whatever the lists offer, such as an existing limit's token. Pass a stable reference. */
  extraTokens?: readonly TokenOption[]
  /** Listed and searchable but not selectable; hovering one shows `disabledAddressReason`. */
  disabledAddresses?: string[]
  disabledAddressReason?: string
  disabled?: boolean
  label?: string
  placeholder?: string
  /** Marks the field invalid, as `NumberField` does. */
  error?: boolean
  /** Rendered under the field: the selected token's balance, or a validation message. */
  helperText?: ReactNode
  name?: string
  id?: string
  'data-testid'?: string
}

type TokenGroup = { value: TokenOptionGroup; items: TokenOption[] }

const GROUP_LABELS: Record<TokenOptionGroup, string> = {
  held: HELD_GROUP_LABEL,
  custom: CUSTOM_GROUP_LABEL,
  popular: POPULAR_GROUP_LABEL,
}

const GROUP_ORDER: TokenOptionGroup[] = ['held', 'custom', 'popular']

/** A `value` the current list does not know (edit flow, or a table change). Renders as its address. */
const unknownTokenOption = (address: string): TokenOption => ({
  address,
  symbol: '',
  name: '',
  decimals: 0,
  group: 'popular',
})

const isSameOption = (a: TokenOption, b: TokenOption): boolean => sameAddress(a.address, b.address)

/** An address that is not in the list is looked up on CGW; only ERC-20s the Transaction Service knows are offered. */
const TokenSelector = ({
  value,
  onChange,
  excludeAddresses,
  extraTokens,
  disabledAddresses,
  disabledAddressReason,
  disabled = false,
  label = TOKEN_SELECTOR_LABEL,
  placeholder = TOKEN_SELECTOR_PLACEHOLDER,
  error = false,
  helperText,
  name,
  id,
  'data-testid': testId = 'spending-limit-token-selector',
}: TokenSelectorProps) => {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  // Base UI anchors the popup to the <input>; anchoring to the InputGroup makes it match the visible field.
  const fieldAnchor = useComboboxAnchor()
  const { options, isLoading, isError, refetch, isPopularLoading, isPopularError, refetchPopular, identityKey } =
    useSpendingLimitTokenOptions(extraTokens)
  const chainId = useChainId()
  const addCustomToken = useAddCustomToken()
  const [query, setQuery] = useState('')
  const lookup = useCustomTokenLookup(query, options)

  const visibleOptions = useMemo(
    () =>
      [...options, ...(lookup.option ? [lookup.option] : [])].filter(
        (option) =>
          sameAddress(option.address, value) ||
          !excludeAddresses?.some((excluded) => sameAddress(excluded, option.address)),
      ),
    [options, lookup.option, excludeAddresses, value],
  )

  const groups = useMemo<TokenGroup[]>(
    () =>
      GROUP_ORDER.map((group) => ({
        value: group,
        items: visibleOptions.filter((option) => option.group === group),
      })).filter((group) => group.items.length > 0),
    [visibleOptions],
  )

  const selectedOption = useMemo<TokenOption | null>(
    () => (value ? (findTokenOption(options, value) ?? unknownTokenOption(value)) : null),
    [options, value],
  )

  const hasSafe = identityKey !== ''

  // A token picked for one Safe must not survive a switch to another. `identityKey` goes empty for a
  // render mid-navigation, which is not a Safe change.
  const previousIdentity = useRef(identityKey)
  useEffect(() => {
    if (identityKey === '') {
      return
    }
    const previous = previousIdentity.current
    previousIdentity.current = identityKey
    if (previous !== '' && previous !== identityKey && value !== undefined) {
      onChange(undefined)
    }
  }, [identityKey, value, onChange])

  return (
    /* `Field` rather than hand-rolled spacing, so this control and a `NumberField` beside it line up. */
    <Field data-invalid={error || undefined} className="w-full">
      <FieldLabel htmlFor={fieldId} className={error ? 'text-destructive' : undefined}>
        {label}
      </FieldLabel>

      <Combobox<TokenOption>
        items={groups}
        value={selectedOption}
        onValueChange={(next) => {
          if (next?.group === 'custom') {
            addCustomToken(chainId, next)
          }
          onChange(next?.address)
        }}
        onInputValueChange={setQuery}
        itemToStringLabel={tokenOptionLabel}
        itemToStringValue={(option) => option.address}
        isItemEqualToValue={isSameOption}
        filter={(item, query) => matchesTokenQuery(item, query)}
        disabled={disabled || !hasSafe}
        name={name}
        openOnInputClick
        autoHighlight
      >
        <div ref={fieldAnchor} className="w-full">
          <ComboboxInput
            id={fieldId}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            aria-label={label}
            // The field holds one token, so a paste replaces what is there instead of appending to it.
            onPaste={(event) => event.currentTarget.select()}
            disabled={disabled || !hasSafe}
            className="w-full"
            data-testid={testId}
          >
            <InputGroupAddon align="inline-start">
              {selectedOption ? (
                <TokenIcon
                  logoUri={selectedOption.logoUri}
                  tokenSymbol={tokenOptionLabel(selectedOption)}
                  size={TOKEN_FIELD_ICON_SIZE}
                />
              ) : (
                <Search className="text-muted-foreground size-4" />
              )}
            </InputGroupAddon>
          </ComboboxInput>
        </div>

        <ComboboxContent anchor={fieldAnchor}>
          {isLoading && <TokenGroupLoading label={HELD_GROUP_LABEL} data-testid="held-tokens-loading" />}
          {isError && (
            <TokenGroupError
              label={HELD_GROUP_LABEL}
              message={BALANCES_LOAD_ERROR_TEXT}
              onRetry={refetch}
              data-testid="held-tokens-error"
            />
          )}
          {lookup.isLoading && (
            <TokenGroupLoading label={CUSTOM_GROUP_LABEL} rowCount={1} data-testid="custom-token-loading" />
          )}
          {lookup.isError && (
            <TokenGroupError
              label={CUSTOM_GROUP_LABEL}
              message={TOKEN_LOOKUP_ERROR_TEXT}
              onRetry={lookup.refetch}
              data-testid="custom-token-error"
            />
          )}
          <ComboboxList>
            {(group: TokenGroup) => (
              <ComboboxGroup key={group.value} items={group.items}>
                <ComboboxLabel>{GROUP_LABELS[group.value]}</ComboboxLabel>
                <ComboboxCollection>
                  {(option: TokenOption) =>
                    disabledAddresses?.some((address) => sameAddress(address, option.address)) ? (
                      <DisabledTokenOption key={option.address} option={option} reason={disabledAddressReason} />
                    ) : (
                      <ComboboxItem key={option.address} value={option} data-testid="token-option">
                        <TokenOptionRow option={option} />
                      </ComboboxItem>
                    )
                  }
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
          {isPopularLoading && <TokenGroupLoading label={POPULAR_GROUP_LABEL} data-testid="popular-tokens-loading" />}
          {isPopularError && (
            <TokenGroupError
              label={POPULAR_GROUP_LABEL}
              message={POPULAR_LOAD_ERROR_TEXT}
              onRetry={refetchPopular}
              data-testid="popular-tokens-error"
            />
          )}
          {!isLoading && !isPopularLoading && !lookup.isLoading && !lookup.isError && (
            <ComboboxEmpty>{lookup.address ? TOKEN_NOT_FOUND_TEXT : NO_TOKENS_FOUND_TEXT}</ComboboxEmpty>
          )}
        </ComboboxContent>
      </Combobox>

      {helperText != null && (
        <FieldDescription className={error ? 'text-destructive' : undefined}>{helperText}</FieldDescription>
      )}
    </Field>
  )
}

export default TokenSelector
