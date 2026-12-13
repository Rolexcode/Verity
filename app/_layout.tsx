import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { colors } from '@/constants/theme'

export default function RootLayout() {
  return (
    <AppProviders>
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="send" options={{ title: 'Send safely' }} />
        <Stack.Screen name="contacts" options={{ title: 'Trusted contacts' }} />
        <Stack.Screen name="inbox" options={{ title: 'Poison inbox' }} />
        <Stack.Screen name="tokens" options={{ title: 'Token check' }} />
        <Stack.Screen name="watch" options={{ title: 'Watch a wallet' }} />
        <Stack.Screen name="developers" options={{ title: 'For developers' }} />
      </Stack>
      <StatusBar style="light" />
    </AppProviders>
  )
}
