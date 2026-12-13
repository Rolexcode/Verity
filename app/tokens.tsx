import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Text, View } from 'react-native'
import { Attribution, Button, Card, ErrorText, Loading, Pill, Screen, money } from '@/components/ui'
import { colors, mono, ui } from '@/constants/theme'
import { useTarget } from '@/features/api/use-target'
import { short } from '@/utils/lookalike'

const statusTone = { verified: 'pass', fake: 'block', unlisted: 'caution', unknown: 'muted' } as const
const statusText = { verified: 'Real', fake: 'Fake', unlisted: 'No CoinGecko coin', unknown: 'Unknown' } as const

export default function TokensScreen() {
  const { api, owner, cluster, watching } = useTarget()
  const q = useQuery({
    queryKey: ['tokens', cluster, owner],
    enabled: !!owner,
    queryFn: () => api.tokens(owner!, { cluster }),
  })

  if (!owner) {
    return (
      <Screen>
        <Card>
          <Text style={ui.body}>Connect your wallet, or look up any address from Watch a wallet.</Text>
          <Button kind="ghost" title="Watch a wallet" onPress={() => router.replace('/watch')} />
        </Card>
      </Screen>
    )
  }

  const d = q.data
  return (
    <Screen>
      <Card>
        <Text style={ui.label}>{watching ? `Watching on ${cluster}` : `Your wallet on ${cluster}`}</Text>
        <Text style={{ color: colors.text, fontFamily: mono }}>{short(owner, 8)}</Text>
        {d ? (
          <>
            <Text style={ui.h1}>{money.usd(d.totals.verifiedUsd)}</Text>
            <Text style={ui.muted}>
              {money.ngn(d.totals.verifiedNgn)} in SOL and real tokens. Fake and unknown tokens are not counted.
            </Text>
          </>
        ) : null}
      </Card>

      {q.isLoading ? <Loading text="Reading token accounts…" /> : null}
      {q.error ? <ErrorText error={q.error} /> : null}

      {d && d.totals.fakeCount ? (
        <Card style={{ borderColor: colors.danger }}>
          <Text style={[ui.h2, { color: colors.danger }]}>
            {d.totals.fakeCount} fake stablecoin{d.totals.fakeCount === 1 ? '' : 's'}
          </Text>
          <Text style={ui.muted}>
            They use a real coin’s name but not its mint. Scammers send these to look like real payments.
          </Text>
        </Card>
      ) : null}

      {d ? (
        <Card>
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            <Text style={ui.body}>SOL</Text>
            <Text style={ui.body}>
              {d.sol.amount.toFixed(4)} · {money.usd(d.sol.valueUsd)}
            </Text>
          </View>
          {d.tokens.map((t) => (
            <View key={t.account} style={{ borderTopColor: colors.line, borderTopWidth: 1, gap: 4, paddingTop: 8 }}>
              <View style={[ui.row, { justifyContent: 'space-between' }]}>
                <View style={[ui.row]}>
                  <Text style={ui.body}>{t.token.symbol}</Text>
                  <Pill text={statusText[t.status]} tone={statusTone[t.status]} />
                </View>
                <Text style={ui.body}>{t.status === 'verified' ? money.usd(t.valueUsd) : '—'}</Text>
              </View>
              <Text style={[ui.muted, { fontFamily: mono, fontSize: 11 }]}>
                {t.amount} · mint {short(t.mint, 6)}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {d && d.totals.closableCount ? (
        <Card>
          <Text style={ui.h2}>
            {d.totals.closableCount} empty token account{d.totals.closableCount === 1 ? '' : 's'}
          </Text>
          <Text style={ui.muted}>
            They hold about {d.totals.reclaimableSol.toFixed(4)} SOL in rent that comes back if the accounts are closed.
          </Text>
        </Card>
      ) : null}
      {d && !d.priceDataOk ? <Text style={ui.muted}>Some token prices were unavailable.</Text> : null}
      {d ? <Attribution /> : null}
    </Screen>
  )
}
