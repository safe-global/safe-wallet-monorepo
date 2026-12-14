import React from 'react'
import { getVariable, useTheme, View } from 'tamagui'
import type { ViewProps } from 'react-native'
import { CircleSnail, type CircleSnailPropTypes } from 'react-native-progress'

// react-native-progress extends `ViewProperties`, which the React Native Strict TypeScript API removed,
// so its prop types no longer include the View props that CircleSnail passes through.
type LoaderProps = CircleSnailPropTypes &
  Omit<ViewProps, 'children'> & {
    size?: number
    color?: string
  }

export function Loader({ size = 64, color = '#12FF80', ...rest }: LoaderProps) {
  const theme = useTheme()
  const resolved = color?.startsWith('$') ? theme[color]?.get() || getVariable(color, 'color') : color

  return (
    <View justifyContent="center" alignItems="center">
      <CircleSnail size={size} color={resolved} {...rest} />
    </View>
  )
}
