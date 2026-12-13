export function sharedEnds(a: string, b: string) {
  let pre = 0
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++
  let suf = 0
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++
  return { pre, suf }
}

export function isLookalike(a: string, b: string) {
  if (a === b) return false
  const { pre, suf } = sharedEnds(a, b)
  return pre >= 3 && suf >= 3 && pre + suf >= 7
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
export const isSolanaAddress = (s: string) => BASE58.test(s.trim())

export const short = (a: string, n = 4) => (a.length > n * 2 + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a)
