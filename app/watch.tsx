import { router } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { AddressInput, Button, Card, Field, Screen } from '@/components/ui'
import { CASES } from '@/constants/app-config'
import { colors, ui } from '@/constants/theme'
import { isSolanaAddress } from '@/utils/lookalike'

export default function WatchScreen() {
  const [address, setAddress] = useState('')
  const owner = address.trim()
  const open = (path: '/inbox' | '/tokens', o: string) =>
    router.push({ pathname: path, params: { owner: o, cluster: 'mainnet' } })

  return (
    <Screen>
      <Text style={ui.muted}>
        Read-only, on mainnet. No wallet needed. Useful for checking a family member’s or a client’s wallet.
      </Text>
      <Card>
        <Field label="Any Solana address">
          <AddressInput value={address} onChangeText={setAddress} testID="watch-address" />
        </Field>
        <View style={[ui.row]}>
          <View style={{ flex: 1 }}>
            <Button title="Poison inbox" disabled={!isSolanaAddress(owner)} onPress={() => open('/inbox', owner)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              kind="ghost"
              title="Token check"
              disabled={!isSolanaAddress(owner)}
              onPress={() => open('/tokens', owner)}
              testID="watch-tokens"
            />
          </View>
        </View>
      </Card>

      <Text style={ui.label}>Real cases</Text>
      {CASES.map((c) => (
        <Card key={c.id}>
          <Text style={ui.h2}>{c.title}</Text>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>Lost {c.lost}</Text>
          <Text style={ui.muted}>{c.story}</Text>
          <Button
            kind="ghost"
            title="See what we would have caught"
            onPress={() => open('/inbox', c.owner)}
            testID={`case-${c.id}`}
          />
        </Card>
      ))}
    </Screen>
  )
}
