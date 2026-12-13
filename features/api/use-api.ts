import { useMemo } from 'react'
import { ApiUrl } from '@/constants/brand'
import { useNetwork } from '@/features/network/use-network'
import { createSafeSendClient, type Cluster } from '@/sdk'

const client = createSafeSendClient({ baseUrl: ApiUrl })

export function useApi() {
  const { chain } = useNetwork()
  const cluster: Cluster = chain === 'solana:mainnet' ? 'mainnet' : 'devnet'
  return useMemo(() => ({ api: client, cluster }), [cluster])
}
