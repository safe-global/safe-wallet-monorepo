import React from 'react'
import { View as RCView, StyleSheet } from 'react-native'
import { View } from 'tamagui'
import type { BottomSheetBackgroundProps } from '@gorhom/bottom-sheet'
import { useBottomSheet } from '@gorhom/bottom-sheet'
import { BlurView } from 'expo-blur'
import { useRouter } from 'expo-router'

const BackgroundComponent = React.memo(({ style }: BottomSheetBackgroundProps) => {
  return (
    <RCView style={style}>
      <View flex={1} backgroundColor="$backgroundSheet" borderRadius="$7"></View>
    </RCView>
  )
})

const BackdropComponent = React.memo(({ shouldNavigateBack = true }: { shouldNavigateBack?: boolean }) => {
  const { close } = useBottomSheet()
  const router = useRouter()
  const handleClose = () => {
    close()
    if (shouldNavigateBack) {
      router.back()
    }
  }

  return (
    <View
      testID="dropdown-backdrop"
      onPress={handleClose}
      position="absolute"
      top={0}
      left={0}
      width="100%"
      height="100%"
    >
      <BlurView style={styles.absolute} intensity={100} tint="dark" />
    </View>
  )
})

BackgroundComponent.displayName = 'BackgroundComponent'
BackdropComponent.displayName = 'BackdropComponent'

const styles = StyleSheet.create({
  absolute: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    width: '100%',
    height: '100%',
  },
})

export { BackgroundComponent, BackdropComponent }
