import { Stack } from 'expo-router'

export default function TransactionsParametersLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitle: false,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="(tabs)"
        options={() => ({
          headerShown: false,
        })}
      />
    </Stack>
  )
}
