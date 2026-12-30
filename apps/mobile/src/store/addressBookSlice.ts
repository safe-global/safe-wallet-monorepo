import type { PayloadAction } from '@reduxjs/toolkit'
import { createSelector, createSlice } from '@reduxjs/toolkit'
import type { AddressInfo } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'

import type { RootState } from '.'

export type Contact = Omit<AddressInfo, 'name'> & {
  name: string
  chainIds: string[]
}

interface AddressBookState {
  contacts: Record<string, Contact>
  selectedContact: Contact | null
}

const initialState: AddressBookState = {
  contacts: {},
  selectedContact: null,
}

export const addressBookSlice = createSlice({
  name: 'addressBook',
  initialState,
  reducers: {
    addContact: (state, action: PayloadAction<Contact>) => {
      const contact = action.payload
      state.contacts[contact.value] = contact
    },

    removeContact: (state, action: PayloadAction<string>) => {
      const addressValue = action.payload
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete state.contacts[addressValue]

      if (state.selectedContact?.value === addressValue) {
        state.selectedContact = null
      }
    },

    selectContact: (state, action: PayloadAction<string | null>) => {
      const addressValue = action.payload
      state.selectedContact = addressValue ? state.contacts[addressValue] || null : null
    },

    updateContact: (state, action: PayloadAction<Contact>) => {
      const contact = action.payload
      if (state.contacts[contact.value]) {
        state.contacts[contact.value] = {
          ...state.contacts[contact.value],
          ...contact,
        }

        if (state.selectedContact?.value === contact.value) {
          state.selectedContact = state.contacts[contact.value]
        }
      }
    },

    upsertContact: (state, action: PayloadAction<Contact>) => {
      const contact = action.payload
      state.contacts[contact.value] = contact
    },

    mergeContactChainIds: (state, action: PayloadAction<{ value: string; chainIds: string[] }>) => {
      const { value, chainIds } = action.payload
      const existing = state.contacts[value]
      if (!existing) {
        return
      }

      // If currently "all networks", don't restrict
      if (existing.chainIds.length === 0) {
        return
      }

      const merged = [...new Set([...existing.chainIds, ...chainIds])]
      existing.chainIds = merged
    },

    addContacts: (state, action: PayloadAction<Contact[]>) => {
      action.payload.forEach((contact) => {
        state.contacts[contact.value] = contact
      })
    },
  },
})

export const {
  addContact,
  removeContact,
  selectContact,
  updateContact,
  addContacts,
  upsertContact,
  mergeContactChainIds,
} = addressBookSlice.actions

export const selectAddressBookState = (state: RootState) => state.addressBook

export const selectAllContacts = createSelector(selectAddressBookState, (addressBook) => {
  if (!addressBook || !addressBook.contacts) {
    return []
  }
  return Object.values(addressBook.contacts)
})

export const selectContactByAddress = (address: string) =>
  createSelector(selectAddressBookState, (addressBook): Contact | null => addressBook.contacts[address] || null)

// A contact saved without networks applies to every network.
export const isContactOnChain = (contact: Contact, chainId: string | undefined): boolean =>
  contact.chainIds.length === 0 || (!!chainId && contact.chainIds.includes(chainId))

export const selectContactOnChain = (address: string, chainId: string) =>
  createSelector(selectAddressBookState, (addressBook): Contact | null => {
    const contact = addressBook.contacts[address]
    return contact && isContactOnChain(contact, chainId) ? contact : null
  })

export const selectContactOnActiveSafeChain = (address: string) =>
  createSelector(
    [selectAddressBookState, (state: RootState) => state.activeSafe?.chainId],
    (addressBook, chainId): Contact | null => {
      const contact = addressBook.contacts[address]
      return contact && isContactOnChain(contact, chainId) ? contact : null
    },
  )

export const selectTotalContactCount = (state: RootState) => Object.keys(state.addressBook.contacts).length

export default addressBookSlice.reducer
