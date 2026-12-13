import { useInfiniteQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Text, View } from 'react-native'
import { AddressDiff, Attribution, Button, Card, ErrorText, Loading, Pill, Screen, money, when } from '@/components/ui'
import { colors, mono, ui } from '@/constants/theme'
import { useTarget } from '@/features/api/use-target'
import { short } from '@/utils/lookalike'

const reasonText: Record<string, string> = {
  lookalike: 'Lookalike',
  'fake-stablecoin': 'Fake stablecoin',
  dust: 'Dust',
}

export default function InboxScreen() {
  const { api, owner, cluster, watching } = useTarget()
  const scan = useInfiniteQuery({
    queryKey: ['scan', cluster, owner],
    enabled: !!owner,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.scan(owner!, { cluster, before: pageParam }),
    getNextPageParam: (last) => last.nextBefore ?? undefined,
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

  const pages = scan.data?.pages ?? []
  const poison = pages.flatMap((p) => p.poison)
  const payees = new Map(pages.flatMap((p) => p.payees).map((p) => [p.address, p]))
  const read = pages.reduce((s, p) => s + p.transfersRead, 0)

  return (
    <Screen>
      <Card>
        <Text style={ui.label}>{watching ? `Watching on ${cluster}` : `Your wallet on ${cluster}`}</Text>
        <Text style={{ color: colors.text, fontFamily: mono }}>{short(owner, 8)}</Text>
        {pages.length ? (
          <Text style={[ui.h2, { color: poison.length ? colors.danger : colors.pass }]} testID="inbox-summary">
            {poison.length
              ? `${poison.length} poisoning attempt${poison.length === 1 ? '' : 's'} in ${read} transfers`
              : `No poisoning found in ${read} transfers`}
          </Text>
        ) : null}
        {pages.length ? (
          <Text style={ui.muted}>
            {payees.size} address{payees.size === 1 ? '' : 'es'} you have paid. Anything below is pretending to be one
            of them.
          </Text>
        ) : null}
      </Card>

      {scan.isLoading ? <Loading text="Reading recent transfers…" /> : null}
      {scan.error ? <ErrorText error={scan.error} /> : null}

      {poison.map((p) => {
        const target = p.imitates ? payees.get(p.imitates) : undefined
        return (
          <Card key={p.signature} style={{ borderColor: colors.danger }}>
            <View style={[ui.row, { flexWrap: 'wrap' }]}>
              {p.reasons.map((r) => (
                <Pill key={r} text={reasonText[r] ?? r} tone="block" />
              ))}
              <Text style={[ui.muted, { marginLeft: 'auto' }]}>{when(p.time)}</Text>
            </View>
            <Text style={ui.body}>
              {short(p.from, 6)} sent {p.amount} {p.token.fakeStable ? `fake ${p.token.symbol}` : p.token.symbol}
              {p.valueUsd !== null ? ` (${money.usd(p.valueUsd)})` : ''}
            </Text>
            {p.imitates ? (
              <>
                <Text style={ui.muted}>
                  It copies an address {watching ? 'this wallet' : 'you'} paid
                  {target ? ` ${target.sentCount} times` : ''}. Never copy it from history.
                </Text>
                <AddressDiff entered={p.from} trusted={p.imitates} />
              </>
            ) : null}
          </Card>
        )
      })}

      {scan.hasNextPage ? (
        <Button
          kind="ghost"
          title="Read older history"
          loading={scan.isFetchingNextPage}
          onPress={() => void scan.fetchNextPage()}
        />
      ) : null}
      {pages.length ? <Attribution /> : null}
    </Screen>
  )
}
