import React from 'react'
import { Text, XStack, YStack } from 'tamagui'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { ConfirmationSheet } from '@/src/components/ConfirmationSheet'
import { SafeButton } from '@/src/components/SafeButton'
import { Logo } from '@/src/components/Logo'

interface ExternalRecipientSheetProps {
  address: string
  name?: string
  chainName: string
  chainLogoUri?: string | null
  onConfirm: () => void
  onDismiss: () => void
}

// Spelled out so a screen reader reads every character the user has to check.
const spellOut = (value: string): string => value.split('').join(' ')

export function ExternalRecipientSheet({
  address,
  name,
  chainName,
  chainLogoUri,
  onConfirm,
  onDismiss,
}: ExternalRecipientSheetProps) {
  const fullAddress = checksumAddress(address)

  return (
    <ConfirmationSheet
      testID="external-recipient-sheet"
      iconName="alert-triangle"
      badgeThemeName="badge_warning"
      title="Confirm recipient"
      message="This address came from a QR code or a link. Check the full address and the network before you continue."
      onDismiss={onDismiss}
    >
      {(dismiss) => (
        <YStack gap="$4" width="100%">
          <YStack gap="$2" backgroundColor="$backgroundSkeleton" borderRadius="$3" padding="$4">
            <Text color="$colorSecondary">Recipient</Text>
            {name ? (
              <Text fontWeight={600} color="$color" testID="external-recipient-name">
                {name}
              </Text>
            ) : null}
            <Text
              fontSize="$5"
              color="$color"
              selectable
              testID="external-recipient-address"
              accessibilityLabel={`Recipient address ${spellOut(fullAddress)}`}
            >
              {fullAddress}
            </Text>
          </YStack>

          <XStack alignItems="center" justifyContent="space-between" paddingHorizontal="$1">
            <Text color="$colorSecondary">Network</Text>
            <XStack alignItems="center" gap="$2" accessible accessibilityLabel={`Network ${chainName}`}>
              <Logo logoUri={chainLogoUri} size="$6" />
              <Text fontSize="$4" color="$color" testID="external-recipient-network">
                {chainName}
              </Text>
            </XStack>
          </XStack>

          <XStack gap="$3" width="100%">
            <SafeButton flex={1} secondary onPress={dismiss} testID="external-recipient-back">
              Back
            </SafeButton>
            <SafeButton
              flex={1}
              onPress={() => {
                dismiss()
                onConfirm()
              }}
              testID="external-recipient-confirm"
            >
              Confirm
            </SafeButton>
          </XStack>
        </YStack>
      )}
    </ConfirmationSheet>
  )
}
