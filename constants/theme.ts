import { StyleSheet } from 'react-native'

export const colors = {
  bg: '#0E1B2C',
  surface: '#16273D',
  raised: '#1E3350',
  line: '#2A4263',
  text: '#EAF0F6',
  muted: '#8DA2B8',
  accent: '#3DDC97',
  accentInk: '#06281A',
  caution: '#FFB547',
  danger: '#FF6B6B',
  pass: '#3DDC97',
}

export const levelColor = { pass: colors.pass, caution: colors.caution, block: colors.danger } as const

export const mono = 'monospace'

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  h1: { color: colors.text, fontSize: 26, fontWeight: '700' },
  h2: { color: colors.text, fontSize: 17, fontWeight: '700' },
  body: { color: colors.text, fontSize: 15, lineHeight: 21 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  input: {
    backgroundColor: colors.raised,
    borderColor: colors.line,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.text,
    fontSize: 15,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
})
