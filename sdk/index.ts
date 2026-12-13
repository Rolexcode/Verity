export type Cluster = 'mainnet' | 'devnet'
export type Level = 'pass' | 'caution' | 'block'

export interface TokenView {
  mint: string
  symbol: string
  priceUsd: number | null
  real: boolean
  fakeStable: boolean
  onCoinGecko: boolean
}

export interface CheckResult {
  id: 'recipient-kind' | 'lookalike' | 'planted' | 'history' | 'seeker' | 'token' | 'amount'
  level: Level
  title: string
  detail: string
  compare?: { entered: string; trusted: string; pre: number; suf: number }
}

export interface Rates {
  solUsd: number | null
  usdNgn: number | null
}

export interface SeekerBadge {
  member: number
  mint: string
}

export interface SendCheck {
  owner: string
  recipient: string
  recipientKind: 'wallet' | 'token-mint' | 'token-account' | 'program' | 'unused' | 'other'
  mint: string
  amount: number
  cluster: Cluster
  priceDataOk: boolean
  recipientSeeker: SeekerBadge | null
  verdict: Level
  checks: CheckResult[]
  valueUsd: number | null
  valueNgn: number | null
  token: TokenView
  attribution: string
}

export interface Payee {
  address: string
  sentCount: number
  receivedCount: number
  lastSent: number | null
  biggestSentUsd: number
}

export interface PoisonEvent {
  signature: string
  time: number | null
  from: string
  imitates: string | null
  token: TokenView
  amount: number
  valueUsd: number | null
  reasons: string[]
}

export interface Scan {
  owner: string
  cluster: Cluster
  transfersRead: number
  nextBefore: string | null
  priceDataOk: boolean
  payees: Payee[]
  poison: PoisonEvent[]
  rates: Rates
  attribution: string
}

export interface TokenHolding {
  account: string
  mint: string
  amount: number
  decimals: number
  program: 'token' | 'token-2022'
  token: TokenView
  status: 'verified' | 'fake' | 'unlisted' | 'unknown'
  valueUsd: number | null
  empty: boolean
}

export interface Tokens {
  owner: string
  cluster: Cluster
  priceDataOk: boolean
  sol: { amount: number; valueUsd: number | null }
  tokens: TokenHolding[]
  totals: {
    verifiedUsd: number
    verifiedNgn: number | null
    fakeCount: number
    closableCount: number
    reclaimableSol: number
  }
  rates: Rates
  attribution: string
}

export interface CheckSendInput {
  owner: string
  recipient: string
  amount: number
  mint?: string
  cluster?: Cluster
}

export function createSafeSendClient({ baseUrl, fetch: f = fetch }: { baseUrl: string; fetch?: typeof fetch }) {
  const root = baseUrl.replace(/\/+$/, '')

  async function get<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
    const res = await f(`${root}/api/${path}?${q}`)
    const body = (await res.json().catch(() => ({}))) as T & { error?: string }
    if (!res.ok) throw new Error(body.error ?? `Request failed with ${res.status}`)
    return body
  }

  return {
    checkSend: ({ owner, recipient, amount, mint = 'SOL', cluster = 'mainnet' }: CheckSendInput) =>
      get<SendCheck>('check', { owner, recipient, amount, mint, cluster }),
    scan: (owner: string, { cluster = 'mainnet', before }: { cluster?: Cluster; before?: string } = {}) =>
      get<Scan>('scan', { owner, cluster, before }),
    tokens: (owner: string, { cluster = 'mainnet' }: { cluster?: Cluster } = {}) =>
      get<Tokens>('tokens', { owner, cluster }),
    seekerBadges: (addresses: string[]) =>
      get<{ results: Record<string, SeekerBadge | null> }>('seeker', { addresses: addresses.join(',') }).then(
        (r) => r.results,
      ),
  }
}

export type SafeSendClient = ReturnType<typeof createSafeSendClient>
