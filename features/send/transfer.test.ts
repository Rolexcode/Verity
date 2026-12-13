import { describe, expect, it } from 'vitest'
import { Address } from '@solana/kit'
import { associatedTokenAccount, solTransfer, toBaseUnits } from './transfer'

describe('transfer building', () => {
  it('converts typed amounts to base units without float error', () => {
    expect(toBaseUnits('0.1', 9)).toBe(100_000_000n)
    expect(toBaseUnits('12.5', 6)).toBe(12_500_000n)
    expect(() => toBaseUnits('1.1234567', 6)).toThrow()
  })
  it('encodes a system transfer as instruction 2 with lamports', () => {
    const ix = solTransfer(
      '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU' as Address,
      '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM' as Address,
      5n,
    )
    expect(Array.from(ix.data ?? [])).toEqual([2, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0])
  })
  it('derives the known USDC account for a wallet', async () => {
    const ata = await associatedTokenAccount(
      '5tCdfzYn6Tcxeuo26K6Ggs4twaR3eJZ9hegNMpX9RUr7' as Address,
      'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB' as Address,
    )
    expect(ata).toBe('BmgwFmPA4wC3P4nmg4Td6G6iykv8A3gD3d6kbdzppjzL')
  })
})
