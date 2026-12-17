import type React from 'react'
import { useCallback, useRef } from 'react'
import { BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { SafeFontIcon } from '../SafeFontIcon'
import { BottomSheetModal } from '@gorhom/bottom-sheet'
import { getVariable, Text, View, useTheme, H4, YStack } from 'tamagui'
import { BackdropComponent, BackgroundComponent } from '@/src/components/Dropdown/sheetComponents'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Badge } from '@/src/components/Badge'
import { Linking, Platform } from 'react-native'
import { FullWindowOverlay } from 'react-native-screens'

export const InfoSheet = ({
  info,
  title,
  displayIcon = true,
  link,
  children,
}: {
  info: string
  title?: string
  displayIcon?: boolean
  link?: { text: string; url: string }
  children?: string | React.ReactElement
}) => {
  const bottomSheetModalRef = useRef<BottomSheetModal>(null)
  const insets = useSafeAreaInsets()
  const theme = useTheme()

  // callbacks
  const handlePresentModalPress = useCallback(() => {
    bottomSheetModalRef.current?.present()
  }, [])

  const renderBackdrop = useCallback(() => <BackdropComponent shouldNavigateBack={false} />, [])

  return (
    <>
      <View onPress={handlePresentModalPress}>
        {!children && <SafeFontIcon name="info" size={16} color="$colorSecondary" />}
        {children}
      </View>

      <BottomSheetModal
        // @ts-expect-error - FullWindowOverlay is not typed
        containerComponent={Platform.OS === 'ios' ? FullWindowOverlay : undefined}
        ref={bottomSheetModalRef}
        backgroundComponent={BackgroundComponent}
        backdropComponent={renderBackdrop}
        topInset={insets.top}
        enableDynamicSizing
        handleIndicatorStyle={{ backgroundColor: getVariable(theme.borderMain) }}
        accessible={false}
      >
        <BottomSheetScrollView contentContainerStyle={{ paddingBottom: insets.bottom }}>
          <YStack gap="$4" padding="$4" alignItems="center" justifyContent="center">
            {displayIcon && (
              <Badge
                themeName="badge_background"
                circleSize="$10"
                content={<SafeFontIcon name="info" size={24} color="$color" />}
              />
            )}
            <View gap="$2" alignItems="center">
              {title && <H4 fontWeight="600">{title}</H4>}
              <Text textAlign="center">{info}</Text>
              {link && (
                <Text textAlign="center" color="$primary" onPress={() => Linking.openURL(link.url)}>
                  {link.text}
                </Text>
              )}
            </View>
          </YStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </>
  )
}
