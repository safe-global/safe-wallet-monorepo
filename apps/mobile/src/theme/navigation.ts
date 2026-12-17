import { getTokenValue } from 'tamagui'
import { type Theme, DarkTheme, DefaultTheme } from 'expo-router/react-navigation'
export const NavDarkTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    primary: getTokenValue('$color.primaryMainDark'),
    background: getTokenValue('$color.backgroundMainDark'),
    card: getTokenValue('$color.backgroundMainDark'),
    text: getTokenValue('$color.textPrimaryDark'),
    border: getTokenValue('$color.borderLightDark'),
    notification: getTokenValue('$color.warningBackgroundDark'),
  },
}

export const NavLightTheme: Theme = {
  ...DefaultTheme,
  dark: false,
  colors: {
    primary: getTokenValue('$color.primaryMainLight'),
    background: getTokenValue('$color.backgroundMainLight'),
    card: getTokenValue('$color.backgroundMainLight'),
    text: getTokenValue('$color.textPrimaryLight'),
    border: getTokenValue('$color.borderLightLight'),
    notification: getTokenValue('$color.warningBackgroundLight'),
  },
}
