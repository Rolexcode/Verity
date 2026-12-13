import { useQuery } from '@tanstack/react-query'
import { useApi } from '@/features/api/use-api'
import type { SeekerBadge } from '@/sdk'

const CHUNK = 25

export function useSeekerBadges(addresses: string[]) {
  const { api } = useApi()
  const unique = [...new Set(addresses)].sort()
  const query = useQuery({
    queryKey: ['seeker-badges', unique],
    enabled: unique.length > 0,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const out: Record<string, SeekerBadge | null> = {}
      for (let i = 0; i < unique.length; i += CHUNK) {
        Object.assign(out, await api.seekerBadges(unique.slice(i, i + CHUNK)))
      }
      return out
    },
  })
  return { badges: query.data ?? {}, isLoading: query.isLoading }
}
