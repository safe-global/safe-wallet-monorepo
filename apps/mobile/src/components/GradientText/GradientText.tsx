import type React from 'react'
import type { ViewProps } from 'react-native'
import type { TextProps } from 'tamagui'
import { Text } from 'tamagui'
import { LinearGradient } from 'expo-linear-gradient'
import MaskedViewBase from '@react-native-masked-view/masked-view'

// masked-view 0.3.2 types its class with `NativeMethods`, which React Native 0.88 removed,
// so TypeScript no longer accepts it as a JSX component. The runtime component is unchanged.
const MaskedView = MaskedViewBase as unknown as React.ComponentType<
  ViewProps & { maskElement: React.ReactElement; androidRenderingMode?: 'software' | 'hardware' }
>

interface GradientTextProps extends TextProps {
  colors: [string, string]
  locations?: [number, number]
  gradientStart?: { x: number; y: number }
  gradientEnd?: { x: number; y: number }
}

export const GradientText = ({
  children,
  colors,
  locations = [0, 1],
  gradientStart = { x: 0, y: 0 },
  gradientEnd = { x: 1, y: 0 },
  ...textProps
}: GradientTextProps) => {
  return (
    <MaskedView
      style={{ flexDirection: 'row' }}
      maskElement={
        <Text {...textProps} style={[textProps.style, { backgroundColor: 'transparent' }]}>
          {children}
        </Text>
      }
    >
      <LinearGradient colors={colors} locations={locations} start={gradientStart} end={gradientEnd} style={{ flex: 1 }}>
        <Text {...textProps} style={[textProps.style, { opacity: 0 }]}>
          {children}
        </Text>
      </LinearGradient>
    </MaskedView>
  )
}
