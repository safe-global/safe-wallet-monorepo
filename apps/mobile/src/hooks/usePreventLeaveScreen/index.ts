import { usePreventRemove } from 'expo-router/react-navigation'
import { Alert } from 'react-native'

export const usePreventLeaveScreen = (preventRemove: boolean) => {
  usePreventRemove(preventRemove, ({ repeat }) => {
    Alert.alert('Discard changes?', 'You have unsaved changes. Discard them and leave the screen?', [
      {
        text: "Don't leave",
        style: 'cancel',
        onPress: () => null,
      },
      {
        text: 'Discard',
        style: 'destructive',
        // repeat() turns the prevention off before it sends the blocked action again.
        onPress: repeat,
      },
    ])
  })
}
