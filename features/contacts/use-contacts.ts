import AsyncStorage from '@react-native-async-storage/async-storage'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isLookalike } from '@/utils/lookalike'

export interface Contact {
  name: string
  address: string
  addedAt: number
  source: 'manual' | 'history'
}

const KEY = 'contacts:v1'
const queryKey = ['contacts']

async function load(): Promise<Contact[]> {
  const raw = await AsyncStorage.getItem(KEY)
  return raw ? (JSON.parse(raw) as Contact[]) : []
}

export function matchContact(contacts: Contact[], address: string) {
  const exact = contacts.find((c) => c.address === address) ?? null
  const twin = exact ? null : (contacts.find((c) => isLookalike(c.address, address)) ?? null)
  return { exact, twin }
}

export function useContacts() {
  const client = useQueryClient()
  const query = useQuery({ queryKey, queryFn: load })

  const save = useMutation({
    mutationFn: async (next: Contact[]) => {
      await AsyncStorage.setItem(KEY, JSON.stringify(next))
      return next
    },
    onSuccess: (next) => client.setQueryData(queryKey, next),
  })

  const contacts = query.data ?? []

  return {
    contacts,
    isLoading: query.isLoading,
    add: (c: Omit<Contact, 'addedAt'>) =>
      save.mutateAsync([...contacts.filter((x) => x.address !== c.address), { ...c, addedAt: Date.now() }]),
    addMany: (list: Omit<Contact, 'addedAt'>[]) => {
      const known = new Set(contacts.map((c) => c.address))
      const fresh = list.filter((c) => !known.has(c.address)).map((c) => ({ ...c, addedAt: Date.now() }))
      return save.mutateAsync([...contacts, ...fresh])
    },
    remove: (address: string) => save.mutateAsync(contacts.filter((c) => c.address !== address)),
  }
}
