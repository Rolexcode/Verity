import { useMutation } from '@tanstack/react-query'
import { Linking, Text } from 'react-native'
import { Attribution, Button, Card, ErrorText, Screen } from '@/components/ui'
import { ApiUrl, Brand } from '@/constants/brand'
import { CASES } from '@/constants/app-config'
import { colors, mono, ui } from '@/constants/theme'
import { useApi } from '@/features/api/use-api'

const code = (s: string) => (
  <Text
    style={{
      backgroundColor: colors.raised,
      borderRadius: 8,
      color: colors.text,
      fontFamily: mono,
      fontSize: 12,
      padding: 10,
    }}
  >
    {s}
  </Text>
)

const sample = {
  owner: CASES[0].owner,
  recipient: '8SnDZhqoNqi92noyYCtbAhJP1XpJGspbsVu2PUMpUNKH',
  mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  amount: 30749.8,
}

export default function DevelopersScreen() {
  const { api } = useApi()
  const tryIt = useMutation({ mutationFn: () => api.checkSend({ ...sample, cluster: 'mainnet' }) })

  return (
    <Screen>
      <Text style={ui.body}>
        Every check in this app is one HTTP call. A wallet, exchange withdrawal page or payments app can run it right
        before the user signs.
      </Text>
      <Card>
        <Text style={ui.h2}>Endpoints</Text>
        {code(
          `GET /api/check?owner&recipient&amount&mint&cluster\nGET /api/scan?owner&cluster&before\nGET /api/tokens?owner&cluster`,
        )}
        <Text style={ui.muted}>Base URL: {ApiUrl}</Text>
      </Card>
      <Card>
        <Text style={ui.h2}>TypeScript client</Text>
        {code(
          `import { createSafeSendClient } from './sdk'\n\nconst api = createSafeSendClient({ baseUrl })\nconst r = await api.checkSend({ owner, recipient, amount, mint })\nif (r.verdict === 'block') stopTheSend(r.checks)`,
        )}
        <Text style={ui.muted}>This app uses the same client.</Text>
      </Card>
      <Card>
        <Text style={ui.h2}>Try it on a real attack</Text>
        <Text style={ui.muted}>Checks the Gate.io victim’s wallet against a lookalike that sent it dust.</Text>
        <Button title="Run the check" loading={tryIt.isPending} onPress={() => tryIt.mutate()} />
        {tryIt.data
          ? code(
              JSON.stringify(
                { verdict: tryIt.data.verdict, checks: tryIt.data.checks.map((c) => `${c.level}: ${c.title}`) },
                null,
                2,
              ),
            )
          : null}
        {tryIt.error ? <ErrorText error={tryIt.error} /> : null}
      </Card>
      <Button kind="ghost" title="Source code on GitHub" onPress={() => void Linking.openURL(Brand.repo)} />
      <Attribution />
    </Screen>
  )
}
