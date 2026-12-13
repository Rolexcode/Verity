import { useLocalSearchParams } from 'expo-router'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { useApi } from '@/features/api/use-api'
import type { Cluster } from '@/sdk'
import { isSolanaAddress } from '@/utils/lookalike'

export function useTarget() {
  const params = useLocalSearchParams<{ owner?: string; cluster?: string }>()
  const { account } = useSeekerWallet()
  const { api, cluster: walletCluster } = useApi()
  const watched = params.owner && isSolanaAddress(params.owner) ? params.owner : null
  const owner = watched ?? account?.address ?? null
  const cluster: Cluster = watched ? (params.cluster === 'devnet' ? 'devnet' : 'mainnet') : walletCluster
  return { api, owner, cluster, watching: !!watched }
}
