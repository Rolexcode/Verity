import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native'
import { useQuery } from '@tanstack/react-query'
import { Href, router } from 'expo-router'
import { ComponentType } from 'react'
import { Pressable, Text, View } from 'react-native'
import { CodeIcon, CoinsIcon, ContactsIcon, EyeIcon, InboxIcon, SendIcon, ShieldIcon } from '@/components/icons'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Button, Card, Pill, Screen } from '@/components/ui'
import { Brand } from '@/constants/brand'
import { colors, mono, ui } from '@/constants/theme'
import { useNetwork } from '@/features/network/use-network'
import { useSeekerBadges } from '@/features/seeker/use-seeker-badges'
import { short } from '@/utils/lookalike'

const tiles: { title: string; note: string; href: Href; Icon: ComponentType<{ size?: number; color?: string }> }[] = [
  { title: 'Send safely', note: 'Checked before you sign', href: '/send', Icon: SendIcon },
  { title: 'Trusted contacts', note: 'People you really pay', href: '/contacts', Icon: ContactsIcon },
  { title: 'Poison inbox', note: 'Fake senders in your history', href: '/inbox', Icon: InboxIcon },
  { title: 'Token check', note: 'Real tokens vs copies', href: '/tokens', Icon: CoinsIcon },
  { title: 'Watch a wallet', note: 'Look up any address', href: '/watch', Icon: EyeIcon },
  { title: 'For developers', note: 'Add these checks to a wallet', href: '/developers', Icon: CodeIcon },
]

export default function Home() {
  const { account, connect, disconnect, client } = useSeekerWallet()
  const { selectedNetwork, networks, setSelectedNetwork } = useNetwork()
  const balance = useQuery({
    queryKey: ['balance', selectedNetwork.id, account?.address],
    enabled: !!account,
    queryFn: async () => Number((await client.rpc.getBalance(account!.address).send()).value) / 1e9,
  })
  const other = networks.find((n) => n.id !== selectedNetwork.id)
  const { badges } = useSeekerBadges(account ? [account.address] : [])
  const badge = account ? badges[account.address] : null

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={[ui.row, { marginTop: 8 }]}>
        <ShieldIcon size={34} />
        <View style={{ flex: 1 }}>
          <Text style={ui.h1}>{Brand.name}</Text>
          <Text style={ui.muted}>{Brand.tagline}</Text>
        </View>
      </View>

      <Card>
        {account ? (
          <View style={{ gap: 10 }}>
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Text style={ui.label}>Your wallet</Text>
              <Pill text={selectedNetwork.label} tone={selectedNetwork.id === 'solana:mainnet' ? 'caution' : 'pass'} />
            </View>
            <Text style={{ color: colors.text, fontFamily: mono, fontSize: 15 }}>{short(account.address, 6)}</Text>
            {badge ? (
              <Text style={{ color: colors.pass }}>
                Verified Seeker owner, Genesis Token #{badge.member}. People who save you as a contact see this badge.
              </Text>
            ) : null}
            <Text style={ui.body}>
              {balance.data === undefined ? 'Reading balance…' : `${balance.data.toFixed(4)} SOL`}
            </Text>
            <View style={[ui.row]}>
              <View style={{ flex: 1 }}>
                <Button kind="ghost" title="Disconnect" onPress={() => void disconnect()} />
              </View>
              {other ? (
                <View style={{ flex: 1 }}>
                  <Button kind="ghost" title={`Use ${other.label}`} onPress={() => setSelectedNetwork(other)} />
                </View>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={ui.body}>Connect your wallet to check sends, build your contacts and scan your history.</Text>
            <SeekerConnectButton
              enabled={!account}
              onPress={() => connect().catch(console.warn)}
              style={{ height: 56 }}
              testID="connect-with-seeker"
            />
            <Text style={ui.muted}>
              Using {selectedNetwork.label}. Switch your wallet app to the same network.
              {other ? ' ' : ''}
              {other ? (
                <Text style={{ color: colors.accent }} onPress={() => setSelectedNetwork(other)}>
                  Use {other.label} instead
                </Text>
              ) : null}
            </Text>
          </View>
        )}
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {tiles.map(({ title, note, href, Icon }) => (
          <Pressable
            key={title}
            onPress={() => router.push(href)}
            style={({ pressed }) => [
              ui.card,
              { width: '47%', flexGrow: 1, opacity: pressed ? 0.8 : 1, minHeight: 112 },
            ]}
          >
            <Icon size={26} color={colors.accent} />
            <Text style={ui.h2}>{title}</Text>
            <Text style={ui.muted}>{note}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}
