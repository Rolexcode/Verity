import Clipboard from '@react-native-clipboard/clipboard'
import { PropsWithChildren, ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { LevelIcon, PasteIcon } from '@/components/icons'
import { colors, levelColor, mono, ui } from '@/constants/theme'
import { sharedEnds } from '@/utils/lookalike'

export function Screen({ children, edges = ['bottom'] }: PropsWithChildren<{ edges?: ('top' | 'bottom')[] }>) {
  return (
    <SafeAreaView style={ui.screen} edges={edges}>
      <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[ui.card, style]}>{children}</View>
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  testID,
}: {
  title: string
  onPress: () => void
  kind?: 'primary' | 'ghost' | 'danger'
  disabled?: boolean
  loading?: boolean
  testID?: string
}) {
  const bg = kind === 'primary' ? colors.accent : kind === 'danger' ? colors.danger : 'transparent'
  const fg = kind === 'primary' ? colors.accentInk : kind === 'danger' ? '#2B0707' : colors.text
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: bg,
        borderColor: kind === 'ghost' ? colors.line : bg,
        borderRadius: 12,
        borderWidth: 1,
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        paddingVertical: 13,
      })}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={{ color: fg, fontSize: 15, fontWeight: '700' }}>{title}</Text>
      )}
    </Pressable>
  )
}

export function AddressInput({
  value,
  onChangeText,
  ...rest
}: TextInputProps & { value: string; onChangeText: (v: string) => void }) {
  return (
    <View style={{ justifyContent: 'center' }}>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Solana address"
        placeholderTextColor={colors.muted}
        style={[ui.input, { fontFamily: mono, fontSize: 13, paddingRight: 44 }]}
        value={value}
        onChangeText={onChangeText}
        {...rest}
      />
      <Pressable
        accessibilityLabel="Paste address"
        hitSlop={10}
        onPress={async () => onChangeText((await Clipboard.getString()).trim())}
        style={{ position: 'absolute', right: 12 }}
      >
        <PasteIcon />
      </Pressable>
    </View>
  )
}

export function Field({ label, children }: PropsWithChildren<{ label: string }>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={ui.label}>{label}</Text>
      {children}
    </View>
  )
}

export function Pill({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'pass' | 'caution' | 'block' }) {
  const c = tone === 'muted' ? colors.muted : levelColor[tone]
  return (
    <View style={{ borderColor: c, borderRadius: 99, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ color: c, fontSize: 11, fontWeight: '700' }}>{text}</Text>
    </View>
  )
}

export function AddressDiff({ entered, trusted }: { entered: string; trusted: string }) {
  const { pre, suf } = sharedEnds(trusted, entered)
  const line = (a: string, label: string, tone: string) => (
    <View style={{ gap: 2 }}>
      <Text style={ui.label}>{label}</Text>
      <Text style={{ fontFamily: mono, fontSize: 13, color: colors.muted }}>
        <Text style={{ color: colors.text }}>{a.slice(0, pre)}</Text>
        <Text style={{ color: tone, fontWeight: '700' }}>{a.slice(pre, a.length - suf)}</Text>
        <Text style={{ color: colors.text }}>{a.slice(a.length - suf)}</Text>
      </Text>
    </View>
  )
  return (
    <View style={{ gap: 8, backgroundColor: colors.raised, borderRadius: 10, padding: 10 }}>
      {line(trusted, 'The address you paid before', colors.pass)}
      {line(entered, 'The address you are about to pay', colors.danger)}
      <Text style={ui.muted}>
        Same first {pre} and last {suf} characters. The middle is where they differ.
      </Text>
    </View>
  )
}

export function CheckRow({
  level,
  title,
  detail,
  children,
}: PropsWithChildren<{ level: 'pass' | 'caution' | 'block'; title: string; detail: string }>) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ paddingTop: 1 }}>
        <LevelIcon level={level} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[ui.body, { fontWeight: '700' }]}>{title}</Text>
        <Text style={ui.muted}>{detail}</Text>
        {children}
      </View>
    </View>
  )
}

export function Loading({ text }: { text: string }) {
  return (
    <View style={[ui.row, { paddingVertical: 12 }]}>
      <ActivityIndicator color={colors.accent} />
      <Text style={ui.muted}>{text}</Text>
    </View>
  )
}

export function ErrorText({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error)
  return <Text style={{ color: colors.danger, fontSize: 13 }}>{message}</Text>
}

export function Attribution({ note }: { note?: ReactNode }) {
  return (
    <Text style={[ui.muted, { fontSize: 11, textAlign: 'center' }]}>
      Price and token data by CoinGecko{note ? ' · ' : ''}
      {note}
    </Text>
  )
}

export const money = {
  usd: (v: number | null | undefined) =>
    v === null || v === undefined ? '—' : `$${v.toLocaleString('en-US', { maximumFractionDigits: v < 1 ? 4 : 2 })}`,
  ngn: (v: number | null | undefined) =>
    v === null || v === undefined ? '—' : `₦${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
}

export const when = (t: number | null) =>
  t
    ? new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'unknown date'
