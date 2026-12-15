import React, { useCallback, useState } from 'react'
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView } from 'react-native'
import { Text, View, getTokenValue } from 'tamagui'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SafeButton } from '@/src/components/SafeButton'
import { SafeFontIcon } from '@/src/components/SafeFontIcon'
import { Alert } from '@/src/components/Alert'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { RecipientInput } from './components/RecipientInput'
import { RecipientSections } from './components/RecipientSections'
import { AddToAddressBookModal } from './components/AddToAddressBookModal'
import { SuspiciousAddressComparison } from './components/SuspiciousAddressComparison'
import { KnownOtherChainWarning } from './components/KnownOtherChainWarning'
import { ExternalRecipientSheet } from './components/ExternalRecipientSheet'
import { useRecipientValidation } from './hooks/useRecipientValidation'
import { useRecipientSearch } from './hooks/useRecipientSearch'
import { useExternalRecipientParam } from './hooks/useExternalRecipientParam'
import { useAppSelector } from '@/src/store/hooks'
import { useDefinedActiveSafe } from '@/src/store/hooks/activeSafe'
import { selectChainById } from '@/src/store/chains'
import { IconName } from '@/src/types/iconTypes'

function IconRow({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: IconName
  label: string
  onPress: () => void
  testID: string
}) {
  return (
    <Pressable onPress={onPress} testID={testID}>
      <View flexDirection="row" alignItems="center" gap="$3" paddingVertical="$3" paddingRight="$3">
        <View
          width={40}
          height={40}
          borderRadius={20}
          backgroundColor="$backgroundSkeleton"
          alignItems="center"
          justifyContent="center"
        >
          <SafeFontIcon name={icon} size={24} color="$color" />
        </View>
        <Text fontSize="$5" color="$color">
          {label}
        </Text>
      </View>
    </Pressable>
  )
}

interface PendingRecipient {
  address: string
  name?: string
}

export function SelectRecipientContainer() {
  const router = useRouter()
  const { bottom } = useSafeAreaInsets()
  const { scannedAddress, scanNonce } = useLocalSearchParams<{ scannedAddress?: string; scanNonce?: string }>()
  const activeSafe = useDefinedActiveSafe()
  const chain = useAppSelector((state) => selectChainById(state, activeSafe.chainId))
  const chainName = chain?.chainName ?? 'this network'
  const [address, setAddress] = useState('')
  const [showAddContact, setShowAddContact] = useState(false)
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingRecipient>()
  const externalRecipient = useExternalRecipientParam(scannedAddress, scanNonce, setAddress)
  const { clearError: clearExternalRecipientError } = externalRecipient

  const validation = useRecipientValidation(address)
  const searchResults = useRecipientSearch(address)

  const handleAddressChange = useCallback(
    (text: string) => {
      setAddress(text)
      clearExternalRecipientError()
    },
    [clearExternalRecipientError],
  )

  const handleSelect = useCallback(
    (selectedAddress: string, name?: string) => {
      router.push({
        pathname: '/(send)/token',
        params: {
          recipientAddress: selectedAddress.trim(),
          ...(name ? { recipientName: name } : {}),
        },
      })
    },
    [router],
  )

  const proceedWithRecipient = useCallback(
    (selectedAddress: string, name?: string) => {
      if (sameAddress(selectedAddress, externalRecipient.externalAddress)) {
        setPendingConfirmation({ address: selectedAddress, name })
        return
      }
      handleSelect(selectedAddress, name)
    },
    [externalRecipient.externalAddress, handleSelect],
  )

  const handleClear = useCallback(() => {
    setAddress('')
    clearExternalRecipientError()
  }, [clearExternalRecipientError])

  const handleQrPress = useCallback(() => {
    router.push('/(send)/scan-qr')
  }, [router])

  const displayName = validation.state === 'known' ? validation.contactName : undefined

  const handleContinue = useCallback(() => {
    if (!validation.canContinue) {
      return
    }

    proceedWithRecipient(address.trim(), displayName)
  }, [address, displayName, validation.canContinue, proceedWithRecipient])

  const handleConfirmExternalRecipient = useCallback(() => {
    if (pendingConfirmation) {
      handleSelect(pendingConfirmation.address, pendingConfirmation.name)
    }
  }, [pendingConfirmation, handleSelect])

  const handleContactSaved = useCallback(() => {
    setShowAddContact(false)
  }, [])
  const isSuspicious = validation.state === 'suspicious'
  const isKnownOtherChain = validation.state === 'known-other-chain'
  const isSelected = !!displayName
  const hasAddress = validation.state !== 'empty' && validation.state !== 'typing'
  const showBrowseOptions = !isSelected && !hasAddress
  const showAddToAddressBook = !isSelected && validation.state === 'unknown'

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View flex={1}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={Keyboard.dismiss}
          contentContainerStyle={{
            paddingTop: getTokenValue('$6'),
            paddingBottom: getTokenValue('$4'),
            paddingHorizontal: getTokenValue('$4'),
          }}
        >
          {isSuspicious && validation.suspiciousMatch ? (
            <SuspiciousAddressComparison
              suspiciousAddress={address}
              knownAddress={validation.suspiciousMatch.knownAddress}
              knownName={validation.suspiciousMatch.knownName}
              onSelect={proceedWithRecipient}
            />
          ) : (
            <View gap="$2">
              {externalRecipient.error && (
                <Alert type="error" message={externalRecipient.error} testID="external-recipient-error" />
              )}

              <RecipientInput
                value={address}
                onChangeText={handleAddressChange}
                onClear={handleClear}
                validationState={validation.state}
                contactName={validation.contactName}
                selectedName={displayName}
                chainName={chainName}
              />

              {isKnownOtherChain && validation.contactAddress && (
                <KnownOtherChainWarning
                  contactAddress={validation.contactAddress}
                  chainId={activeSafe.chainId}
                  chainName={chainName}
                />
              )}

              {showAddToAddressBook && (
                <IconRow
                  icon="plus"
                  label="Add to address book"
                  onPress={() => setShowAddContact(true)}
                  testID="add-to-address-book"
                />
              )}

              {showBrowseOptions && (
                <>
                  <IconRow icon="qr-code" label="Scan QR code" onPress={handleQrPress} testID="scan-qr-button" />

                  <RecipientSections
                    safes={searchResults.safes}
                    signers={searchResults.signers}
                    addressBook={searchResults.addressBook}
                    onSelect={handleSelect}
                  />
                </>
              )}
            </View>
          )}
        </ScrollView>

        {!isSuspicious && (
          <View paddingHorizontal="$4" paddingTop="$3" paddingBottom={Math.max(bottom, getTokenValue('$4'))}>
            <SafeButton onPress={handleContinue} disabled={!validation.canContinue} testID="continue-button">
              Continue
            </SafeButton>
          </View>
        )}
      </View>

      {pendingConfirmation && (
        <ExternalRecipientSheet
          address={pendingConfirmation.address}
          name={pendingConfirmation.name}
          chainName={chainName}
          chainLogoUri={chain?.chainLogoUri}
          onConfirm={handleConfirmExternalRecipient}
          onDismiss={() => setPendingConfirmation(undefined)}
        />
      )}

      <AddToAddressBookModal
        visible={showAddContact}
        address={address}
        onClose={() => setShowAddContact(false)}
        onSaved={handleContactSaved}
      />
    </KeyboardAvoidingView>
  )
}
