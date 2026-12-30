import { useMemo, useState, type ReactElement } from 'react'
import { checksumAddress, sameAddress } from '@safe-global/utils/utils/addresses'
import Identicon from '@safe-global/views/components/common/Identicon'
import ContactsHeader, {
  type ContactsSource,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ContactsHeader'
import SearchPicker, {
  type SearchPickerGroup,
  type SearchPickerItem,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SearchPicker'
import SelectableChip from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/SelectableChip'
import ShortAddress from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ShortAddress'
import {
  IDENTICON_SIZE,
  RECIPIENT_FALLBACK_NAME,
  RECIPIENTS_NOT_FOUND_TEXT,
  RECIPIENTS_SEARCH_PLACEHOLDER,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import useWorkspaceName from '@/components/common/AddressBookInput/useWorkspaceName'
import useNameResolver from '@/components/common/AddressInput/useNameResolver'
import { ContactSource, useMergedAddressBooks, type ExtendedContact } from '@/hooks/useAllAddressBooks'
import { useChain } from '@/hooks/useChains'
import { isDomain } from '@/services/ens'
import { spenderDisplayName } from '../../SpendingLimitFlow/Summary/describePolicy'
import type { AllowlistFormRecipient } from '../types'
import { parsePastedRecipient, toggleByAddress, validateAllowlistRecipient } from '../utils/allowlistForm'
import { useIsEditMode } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import { shortenAddress } from '@safe-global/utils/utils/formatters'

type RecipientsFieldProps = {
  recipients: AllowlistFormRecipient[]
  onChange: (recipients: AllowlistFormRecipient[]) => void
  safeAddress?: string
  chainId?: string
  /** Until the card has its token, and when the card takes no more recipients. */
  disabled?: boolean
}

const CONTACT_SOURCES: { source: ContactSource; header: ContactsSource }[] = [
  { source: ContactSource.space, header: 'workspace' },
  { source: ContactSource.local, header: 'local' },
]

const avatar = (address: string): ReactElement => <Identicon address={address} size={IDENTICON_SIZE} />

const toPickerItem = (label: string, address: string): SearchPickerItem => ({
  id: address.toLowerCase(),
  label,
  detail: checksumAddress(address),
  isDetailAddress: true,
  icon: avatar(address),
})

/** A card's recipients, then the search that adds one: from the address book on the Safe's chain, or pasted. */
const RecipientsField = ({
  recipients,
  onChange,
  safeAddress,
  chainId,
  disabled = false,
}: RecipientsFieldProps): ReactElement => {
  const isEditMode = useIsEditMode()
  const addressBook = useMergedAddressBooks(chainId)
  const workspaceName = useWorkspaceName()
  const chain = useChain(chainId ?? '')
  const chainShortName = chain?.shortName
  const [query, setQuery] = useState('')
  const ensName = safeAddress && chain && isDomain(query.trim()) ? query.trim() : ''
  const { address: ensAddress, resolverError, resolving } = useNameResolver(ensName, chain)

  const contacts = useMemo(
    () =>
      chainId && safeAddress
        ? addressBook.list.filter(
            ({ address, chainIds }) =>
              chainIds.includes(chainId) && !validateAllowlistRecipient(address, { safeAddress, existing: [] }),
          )
        : [],
    [addressBook.list, chainId, safeAddress],
  )

  const groups = useMemo<SearchPickerGroup[]>(
    () =>
      CONTACT_SOURCES.map(({ source, header }) => {
        const listed = contacts.filter((contact) => contact.source === source)
        return {
          id: source,
          header: <ContactsHeader source={header} workspaceName={workspaceName} count={listed.length} />,
          items: listed.map(({ name, address }) => toPickerItem(name, address)),
        }
      }),
    [contacts, workspaceName],
  )

  const findContact = (address: string): ExtendedContact | undefined =>
    contacts.find((contact) => sameAddress(contact.address, address))

  const resolved =
    safeAddress && ensAddress
      ? {
          address: checksumAddress(ensAddress),
          name: ensName,
          error: validateAllowlistRecipient(ensAddress, { safeAddress, existing: recipients }),
        }
      : undefined
  const pasted: { address: string; name?: string; error?: string } | undefined = safeAddress
    ? (parsePastedRecipient(query, { safeAddress, chainShortName, existing: recipients }) ?? resolved)
    : undefined
  const pastedContact = pasted && findContact(pasted.address)
  const pastedItem =
    pasted && (pastedContact || !pasted.error)
      ? toPickerItem(pastedContact?.name ?? pasted.name ?? RECIPIENT_FALLBACK_NAME, pasted.address)
      : undefined
  const pastedError = pasted?.error && !pastedContact ? pasted.error : undefined
  const noticeText = pastedError ?? (ensName ? resolverError?.message : undefined)

  const contactName = (address: string) => (chainId ? addressBook.get(address, chainId)?.name : undefined)

  const toggle = (recipient: AllowlistFormRecipient) => onChange(toggleByAddress(recipients, recipient))

  const pick = ({ id }: SearchPickerItem) => {
    const contact = findContact(id)
    const typedName = pasted && sameAddress(pasted.address, id) ? pasted.name : undefined
    toggle(
      contact
        ? { address: contact.address, name: contact.name, fromAddressBook: true }
        : { address: checksumAddress(id), name: contactName(id) ?? typedName },
    )
  }

  return (
    <>
      {recipients.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {recipients.map((recipient) => {
            const name = recipient.name || contactName(recipient.address)
            const fallbackLabel = isEditMode ? shortenAddress(recipient.address) : RECIPIENT_FALLBACK_NAME
            return (
              <SelectableChip
                key={recipient.address}
                selected
                onToggle={() => toggle(recipient)}
                aria-label={`Allow ${spenderDisplayName({ name, address: recipient.address })}`}
                icon={avatar(recipient.address)}
                label={name || fallbackLabel}
                subline={name || !isEditMode ? <ShortAddress address={recipient.address} /> : undefined}
              />
            )
          })}
        </div>
      )}

      <SearchPicker
        placeholder={RECIPIENTS_SEARCH_PLACEHOLDER}
        groups={groups}
        selected={recipients.map(({ address }) => address.toLowerCase())}
        onToggle={pick}
        query={query}
        onQueryChange={setQuery}
        emptyLabel={RECIPIENTS_NOT_FOUND_TEXT}
        extraItem={pastedItem}
        notice={noticeText ? { text: noticeText } : undefined}
        isLoading={!!ensName && resolving && !ensAddress}
        disabled={disabled || !safeAddress || !chainId}
        data-testid="allowlist-recipients-search"
      />
    </>
  )
}

export default RecipientsField
