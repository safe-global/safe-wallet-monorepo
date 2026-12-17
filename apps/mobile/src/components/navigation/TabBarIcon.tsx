import type { ColorValue } from 'react-native'
import type { IconProps } from '@/src/components/SafeFontIcon/SafeFontIcon'
import { SafeFontIcon } from '@/src/components/SafeFontIcon/SafeFontIcon'

type TabBarIconProps = Omit<IconProps, 'color'> & {
  // The tab bar passes a ColorValue; SafeFontIcon resolves only string colors and theme tokens.
  color?: ColorValue
}

export function TabBarIcon({ name, color, ...rest }: TabBarIconProps) {
  const iconColor = typeof color === 'string' ? color : undefined
  return <SafeFontIcon testID={`tab-bar-${name}-icon`} size={24} name={name} color={iconColor} {...rest} />
}
