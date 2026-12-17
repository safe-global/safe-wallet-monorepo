import React from 'react'
import { Pressable } from 'react-native'
import { View, Text } from 'tamagui'
import { SafeFontIcon } from '../SafeFontIcon'

interface RiskAcknowledgmentCheckboxProps {
  checked: boolean
  onToggle: (checked: boolean) => void
  label: string
  testID?: string
}

export const RiskAcknowledgmentCheckbox = ({ checked, onToggle, label, testID }: RiskAcknowledgmentCheckboxProps) => {
  return (
    <Pressable onPress={() => onToggle(!checked)} testID={testID}>
      <View flexDirection="row" alignItems="center" gap="$3" paddingVertical="$2">
        <View
          width={20}
          height={20}
          borderWidth={2}
          borderColor={checked ? '$primary' : '$colorBackdrop'}
          backgroundColor={checked ? '$primary' : 'transparent'}
          borderRadius={2}
          alignItems="center"
          justifyContent="center"
        >
          {checked && <SafeFontIcon name="check" size={12} color="#FFFFFF" />}
        </View>
        <Text fontSize="$4" color="$color" flex={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  )
}
