import { useMutation } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, Text, TextInput, View } from 'react-native'
import { SendIcon } from '@/components/icons'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import {
  AddressDiff,
  AddressInput,
  Button,
  Card,
  CheckRow,
  ErrorText,
  Field,
  Pill,
  Screen,
  when,
} from '@/components/ui'
import { colors, mono, ui } from '@/constants/theme'
import { useApi } from '@/features/api/use-api'
import { matchContact, useContacts } from '@/features/contacts/use-contacts'
import { useSeekerBadges } from '@/features/seeker/use-seeker-badges'
import { isSolanaAddress, short } from '@/utils/lookalike'

export default function ContactsScreen() {
  const params = useLocalSearchParams<{ address?: string }>()
  const { account } = useSeekerWallet()
  const { api, cluster } = useApi()
  const { contacts, add, addMany, remove } = useContacts()
  const { badges } = useSeekerBadges(contacts.map((c) => c.address))
  const [name, setName] = useState('')
  const [address, setAddress] = useState(params.address ?? '')
  const typed = address.trim()
  const valid = isSolanaAddress(typed)
  const { exact, twin } = valid ? matchContact(contacts, typed) : { exact: null, twin: null }

  const importHistory = useMutation({
    mutationFn: async () => {
      const scan = await api.scan(account!.address, { cluster })
      const poisoned = new Set(scan.poison.map((p) => p.from))
      const list = scan.payees
        .filter((p) => !poisoned.has(p.address))
        .map((p) => ({
          name: `Paid ${p.sentCount}x, last ${when(p.lastSent)}`,
          address: p.address,
          source: 'history' as const,
        }))
      await addMany(list)
      return list.length
    },
  })

  const save = async () => {
    const entry = { name: name.trim() || short(typed), address: typed, source: 'manual' as const }
    if (twin) {
      Alert.alert(
        'This looks like a fake',
        `It shares its start and end with ${twin.name}. Saving it would make a poisoning attack easier. Save it anyway?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save anyway', style: 'destructive', onPress: () => void add(entry) },
        ],
      )
      return
    }
    await add(entry)
    setName('')
    setAddress('')
  }

  return (
    <Screen>
      <Text style={ui.muted}>
        Contacts live only on this phone. Every send is compared against them, so a lookalike of someone you pay gets
        caught even without a network connection. Contacts who own a Seeker get a badge from their Seeker Genesis Token,
        which a copycat address can’t have.
      </Text>

      <Card>
        <Text style={ui.h2}>Add a contact</Text>
        <Field label="Name">
          <TextInput
            placeholder="e.g. Gate.io deposit"
            placeholderTextColor={colors.muted}
            style={ui.input}
            value={name}
            onChangeText={setName}
            testID="contact-name"
          />
        </Field>
        <Field label="Address">
          <AddressInput value={address} onChangeText={setAddress} testID="contact-address" />
        </Field>
        {exact ? <Text style={{ color: colors.muted }}>Already saved as {exact.name}.</Text> : null}
        {twin ? (
          <CheckRow level="block" title={`Looks like ${twin.name}`} detail="Check where you copied this from.">
            <AddressDiff entered={typed} trusted={twin.address} />
          </CheckRow>
        ) : null}
        <Button title="Save contact" disabled={!valid || !!exact} onPress={() => void save()} testID="contact-save" />
      </Card>

      {account ? (
        <Card>
          <Text style={ui.h2}>Start from your history</Text>
          <Text style={ui.muted}>
            Adds every address you have actually paid. Addresses that only sent you dust are left out.
          </Text>
          <Button
            kind="ghost"
            title="Import people I've paid"
            loading={importHistory.isPending}
            onPress={() => importHistory.mutate()}
          />
          {importHistory.data !== undefined ? (
            <Text style={ui.muted}>
              {importHistory.data === 0
                ? 'No payments found in your recent history.'
                : `Found ${importHistory.data} payees.`}
            </Text>
          ) : null}
          {importHistory.error ? <ErrorText error={importHistory.error} /> : null}
        </Card>
      ) : null}

      <Text style={ui.label}>{contacts.length} saved</Text>
      {contacts.map((c) => (
        <Pressable
          key={c.address}
          onLongPress={() =>
            Alert.alert('Remove contact?', c.name, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: () => void remove(c.address) },
            ])
          }
          style={[ui.card, ui.row]}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={ui.body}>{c.name}</Text>
            <Text style={{ color: colors.muted, fontFamily: mono, fontSize: 12 }}>{short(c.address, 6)}</Text>
          </View>
          {badges[c.address] ? <Pill text={`Seeker #${badges[c.address]!.member}`} tone="pass" /> : null}
          {c.source === 'history' ? <Pill text="From history" /> : null}
          <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/send', params: { to: c.address } })}>
            <SendIcon size={22} color={colors.accent} />
          </Pressable>
        </Pressable>
      ))}
      {contacts.length ? (
        <Text style={[ui.muted, { textAlign: 'center' }]}>Long-press a contact to remove it.</Text>
      ) : null}
    </Screen>
  )
}
