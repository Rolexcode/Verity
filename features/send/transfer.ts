import { Address, AccountRole, getAddressEncoder, getProgramDerivedAddress, Instruction } from '@solana/kit'

const SYSTEM_PROGRAM = '11111111111111111111111111111111' as Address
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' as Address
const ATA_PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL' as Address

const u64 = (n: bigint) => {
  const out = new Uint8Array(8)
  new DataView(out.buffer).setBigUint64(0, n, true)
  return out
}

export function toBaseUnits(amount: string, decimals: number): bigint {
  const [whole, frac = ''] = amount.trim().split('.')
  if (!/^\d+$/.test(whole || '0') || !/^\d*$/.test(frac)) throw new Error('Enter the amount as a number')
  if (frac.length > decimals) throw new Error(`This token has ${decimals} decimal places at most`)
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, '0') || '0')
}

export function solTransfer(from: Address, to: Address, lamports: bigint): Instruction {
  const data = new Uint8Array(12)
  new DataView(data.buffer).setUint32(0, 2, true)
  data.set(u64(lamports), 4)
  return {
    programAddress: SYSTEM_PROGRAM,
    accounts: [
      { address: from, role: AccountRole.WRITABLE_SIGNER },
      { address: to, role: AccountRole.WRITABLE },
    ],
    data,
  }
}

export async function associatedTokenAccount(owner: Address, mint: Address): Promise<Address> {
  const enc = getAddressEncoder()
  const [ata] = await getProgramDerivedAddress({
    programAddress: ATA_PROGRAM,
    seeds: [enc.encode(owner), enc.encode(TOKEN_PROGRAM), enc.encode(mint)],
  })
  return ata
}

export async function tokenTransfer(
  from: Address,
  to: Address,
  mint: Address,
  amount: bigint,
  decimals: number,
): Promise<Instruction[]> {
  const [source, destination] = await Promise.all([
    associatedTokenAccount(from, mint),
    associatedTokenAccount(to, mint),
  ])
  const createDestination: Instruction = {
    programAddress: ATA_PROGRAM,
    accounts: [
      { address: from, role: AccountRole.WRITABLE_SIGNER },
      { address: destination, role: AccountRole.WRITABLE },
      { address: to, role: AccountRole.READONLY },
      { address: mint, role: AccountRole.READONLY },
      { address: SYSTEM_PROGRAM, role: AccountRole.READONLY },
      { address: TOKEN_PROGRAM, role: AccountRole.READONLY },
    ],
    data: new Uint8Array([1]),
  }
  const data = new Uint8Array(10)
  data[0] = 12
  data.set(u64(amount), 1)
  data[9] = decimals
  const transferChecked: Instruction = {
    programAddress: TOKEN_PROGRAM,
    accounts: [
      { address: source, role: AccountRole.WRITABLE },
      { address: mint, role: AccountRole.READONLY },
      { address: destination, role: AccountRole.WRITABLE },
      { address: from, role: AccountRole.READONLY_SIGNER },
    ],
    data,
  }
  return [createDestination, transferChecked]
}
