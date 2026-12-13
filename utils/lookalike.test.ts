import { describe, expect, it } from 'vitest'
import { isLookalike, isSolanaAddress, sharedEnds } from './lookalike'

const GATE = '8SnDMnwnkKdKNtiL5Tq1Zxaf86Wig9oSNjKkW2cMGNKH'
const FAKE = '8SnDSTuTzYmBs69W39iaoGyGVjHjeuRjgegH7BEMGNKH'
const CRYPTOCOM = 'HJ7fn4kcgekayxSSD5gEMp6d8tzgDQ4WoBvJsfsBrYEz'
const CRYPTOCOM_FAKE = 'HJ7f9habMFyy1H8ZMMoQzHQ4vC48Z3ZPkTpawsfBrYEz'

describe('lookalike', () => {
  it('catches the two documented poisoning pairs', () => {
    expect(sharedEnds(GATE, FAKE)).toEqual({ pre: 4, suf: 5 })
    expect(isLookalike(GATE, FAKE)).toBe(true)
    expect(isLookalike(CRYPTOCOM, CRYPTOCOM_FAKE)).toBe(true)
  })
  it('leaves unrelated and identical addresses alone', () => {
    expect(isLookalike(GATE, CRYPTOCOM)).toBe(false)
    expect(isLookalike(GATE, GATE)).toBe(false)
  })
  it('validates base58 addresses', () => {
    expect(isSolanaAddress(GATE)).toBe(true)
    expect(isSolanaAddress('0xabc')).toBe(false)
  })
})
