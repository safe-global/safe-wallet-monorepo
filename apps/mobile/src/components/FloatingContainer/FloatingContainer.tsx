import { Layout } from '@/src/store/constants'
import type { FC } from 'react'
import type React from 'react'
import { useMemo } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { KeyboardAvoidingViewProps, ViewStyle } from 'react-native'
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native'

interface FloatingContainerProps {
  children: React.ReactNode
  noOffset?: boolean
  sticky?: boolean
  keyboardAvoidEnabled?: boolean
  onLayout?: KeyboardAvoidingViewProps['onLayout']
  testID?: string
  style?: ViewStyle
}

export const FloatingContainer: FC<FloatingContainerProps> = ({
  children,
  noOffset,
  sticky,
  keyboardAvoidEnabled,
  onLayout,
  testID,
  style,
}: FloatingContainerProps) => {
  const bottomInset = useSafeAreaInsets().bottom
  const deviceBottom = Layout.isSmallDevice ? 10 : 20

  const bottomPadding = useMemo(() => {
    return Math.max(bottomInset, deviceBottom)
  }, [bottomInset])

  const keyboardVerticalOffset = useMemo(() => {
    return noOffset ? 0 : Platform.select({ ios: 40, default: 0 })
  }, [noOffset])

  return (
    <KeyboardAvoidingView
      testID={testID}
      behavior={sticky ? 'height' : 'position'}
      keyboardVerticalOffset={keyboardVerticalOffset}
      enabled={keyboardAvoidEnabled}
      style={[styles.floatingContainer, { paddingBottom: bottomPadding }]}
      onLayout={onLayout}
    >
      <View style={[styles.childContainer, style]}>{children}</View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    bottom: -40,
    width: '100%',
    zIndex: 1,
  },
  childContainer: {
    flexDirection: 'column',
    justifyContent: 'space-between',
    flexGrow: 1,
  },
})
