import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaDevnet, createSolanaMainnet, SolanaCluster } from '@wallet-ui/react-native-kit'
import { Brand } from '@/constants/brand'

export class AppConfig {
  static identity: DappIdentity = { name: Brand.name, uri: Brand.repo }
  static networks: SolanaCluster[] = [
    createSolanaDevnet({ url: 'https://api.devnet.solana.com' }),
    createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' }),
  ]
}

export const STABLES = {
  devnet: { USDC: { mint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU', decimals: 6 } },
  mainnet: { USDC: { mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', decimals: 6 } },
} as const

export const CASES = [
  {
    id: 'gate',
    title: 'Gate.io deposit, November 2025',
    owner: '5tCdfzYn6Tcxeuo26K6Ggs4twaR3eJZ9hegNMpX9RUr7',
    lost: '30,749.80 USDT',
    story:
      'This wallet paid its Gate.io deposit address regularly. A lookalike sent it tiny transfers so the fake showed up in recent history, and the next deposit was copied from there.',
  },
  {
    id: 'cryptocom',
    title: 'Crypto.com deposit, December 2025',
    owner: '9xTV94SRKfq3o5VHJYRyhTK5SWrUQLDja1eoKtHX3hLD',
    lost: '1,176.73 SOL',
    story: 'Same pattern: a lookalike of a regular exchange deposit address, planted with dust, then paid by mistake.',
  },
] as const
