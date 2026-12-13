import { Address } from '@solana/kit'
import { useMutation } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, Linking, Pressable, Text, TextInput, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import {
  AddressDiff,
  AddressInput,
  Attribution,
  Button,
  Card,
  CheckRow,
  ErrorText,
  Field,
  money,
  Pill,
  Screen,
} from '@/components/ui'
import { STABLES } from '@/constants/app-config'
import { colors, levelColor, ui } from '@/constants/theme'
import { useApi } from '@/features/api/use-api'
import { matchContact, useContacts } from '@/features/contacts/use-contacts'
import { useNetwork } from '@/features/network/use-network'
import { solTransfer, toBaseUnits, tokenTransfer } from '@/features/send/transfer'
import type { Level, SendCheck } from '@/sdk'
import { isSolanaAddress, short } from '@/utils/lookalike'

type TokenChoice = 'SOL' | 'USDC'

const headline: Record<Level, string> = {
  pass: 'Looks safe to send',
  caution: 'Check this before you send',
  block: 'Do not send this',
}

export default function SendScreen() {
  const params = useLocalSearchParams<{ to?: string }>()
  const { account, sendTransactions } = useSeekerWallet()
  const { getExplorerUrl } = useNetwork()
  const { api, cluster } = useApi()
  const { contacts } = useContacts()
  const [to, setTo] = useState(params.to ?? '')
  const [amount, setAmount] = useState('')
  const [token, setToken] = useState<TokenChoice>('SOL')
  const [result, setResult] = useState<SendCheck | null>(null)
  const [signature, setSignature] = useState<string | null>(null)

  const recipient = to.trim()
  const valid = isSolanaAddress(recipient)
  const { exact, twin } = valid ? matchContact(contacts, recipient) : { exact: null, twin: null }
  const stable = STABLES[cluster].USDC
  const mint = token === 'SOL' ? 'SOL' : stable.mint

  const reset = () => {
    setResult(null)
    setSignature(null)
  }

  const check = useMutation({
    mutationFn: () => api.checkSend({ owner: account!.address, recipient, amount: Number(amount) || 0, mint, cluster }),
    onSuccess: setResult,
  })

  const send = useMutation({
    mutationFn: async () => {
      const from = account!.address
      const dest = recipient as Address
      const instructions =
        token === 'SOL'
          ? [solTransfer(from, dest, toBaseUnits(amount, 9))]
          : await tokenTransfer(
              from,
              dest,
              stable.mint as Address,
              toBaseUnits(amount, stable.decimals),
              stable.decimals,
            )
      return sendTransactions(instructions)
    },
    onSuccess: setSignature,
  })

  const verdict: Level | null = result ? (twin ? 'block' : result.verdict) : null

  const confirmSend = () => {
    if (verdict !== 'block') return send.mutate()
    Alert.alert(
      'Send anyway?',
      'We found signs this address is a fake. If you send, the money is very likely gone for good.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send anyway', style: 'destructive', onPress: () => send.mutate() },
      ],
    )
  }

  if (!account) {
    return (
      <Screen>
        <Card>
          <Text style={ui.body}>
            Connect your wallet on the home screen first. The check uses your own payment history.
          </Text>
        </Card>
      </Screen>
    )
  }

  return (
    <Screen>
      <Field label="Token">
        <View style={[ui.row]}>
          {(['SOL', 'USDC'] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => {
                setToken(t)
                reset()
              }}
              style={{
                backgroundColor: token === t ? colors.accent : colors.raised,
                borderRadius: 99,
                paddingHorizontal: 18,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: token === t ? colors.accentInk : colors.text, fontWeight: '700' }}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </Field>

      <Field label="To">
        <AddressInput
          value={to}
          onChangeText={(v) => {
            setTo(v)
            reset()
          }}
          testID="send-recipient"
        />
        {recipient && !valid ? <Text style={{ color: colors.danger }}>That isn’t a Solana address.</Text> : null}
        {exact ? <Text style={{ color: colors.pass }}>Saved contact: {exact.name}</Text> : null}
        {result?.recipientSeeker ? <Pill text={`Seeker owner #${result.recipientSeeker.member}`} tone="pass" /> : null}
        {twin ? (
          <CheckRow
            level="block"
            title={`Looks like ${twin.name}, but it isn't`}
            detail="Your saved contact has the same start and end. This is how address poisoning works."
          >
            <AddressDiff entered={recipient} trusted={twin.address} />
          </CheckRow>
        ) : null}
      </Field>

      <Field label={`Amount in ${token}`}>
        <TextInput
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={colors.muted}
          style={ui.input}
          value={amount}
          onChangeText={(v) => {
            setAmount(v)
            reset()
          }}
          testID="send-amount"
        />
      </Field>

      {!result ? (
        <Button
          title="Check this send"
          disabled={!valid || !(Number(amount) > 0)}
          loading={check.isPending}
          onPress={() => check.mutate()}
          testID="send-check"
        />
      ) : null}
      {check.error ? <ErrorText error={check.error} /> : null}

      {result && verdict ? (
        <Card style={{ borderColor: levelColor[verdict] }}>
          <Text style={[ui.h2, { color: levelColor[verdict] }]} testID="send-verdict">
            {headline[verdict]}
          </Text>
          {verdict === 'block' && result.valueNgn !== null ? (
            <Text style={[ui.body, { fontWeight: '700' }]}>
              If this is a copycat, it is waiting for your {money.ngn(result.valueNgn)}.
            </Text>
          ) : null}
          <Text style={ui.body}>
            {amount} {token}
            {result.valueUsd !== null ? ` is about ${money.usd(result.valueUsd)}` : ''}
            {result.valueNgn !== null ? ` (${money.ngn(result.valueNgn)})` : ''}
          </Text>
          <View style={{ gap: 14, marginTop: 6 }}>
            {result.checks.map((c) => (
              <CheckRow key={c.id} level={c.level} title={c.title} detail={c.detail}>
                {c.compare ? <AddressDiff entered={c.compare.entered} trusted={c.compare.trusted} /> : null}
              </CheckRow>
            ))}
          </View>
          {!result.priceDataOk ? <Text style={ui.muted}>Token prices were unavailable for this check.</Text> : null}
        </Card>
      ) : null}

      {result && !signature ? (
        <Button
          kind={verdict === 'block' ? 'danger' : 'primary'}
          title={verdict === 'block' ? 'Send anyway' : `Send ${amount} ${token}`}
          loading={send.isPending}
          onPress={confirmSend}
          testID="send-submit"
        />
      ) : null}
      {send.error ? <ErrorText error={send.error} /> : null}

      {signature ? (
        <Card style={{ borderColor: colors.pass }}>
          <Text style={[ui.h2, { color: colors.pass }]}>Sent</Text>
          <Text style={ui.muted} onPress={() => Linking.openURL(getExplorerUrl(`tx/${signature}`))}>
            {short(signature, 8)} · open in explorer
          </Text>
          {!exact && !twin ? (
            <Button
              kind="ghost"
              title={`Save ${short(recipient)} as a contact`}
              onPress={() => router.push({ pathname: '/contacts', params: { address: recipient } })}
            />
          ) : null}
        </Card>
      ) : null}

      {result ? <Attribution /> : null}
    </Screen>
  )
}
