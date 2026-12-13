import { SOL, type AccountKind, type Transfer } from "./solana.js";
import type { CanonicalToken, Rates, TokenMarket } from "./coingecko.js";

export const DUST_USD = 0.01;
const STABLE_SYMBOLS = /^(USDC|USDT|PYUSD|USD₮|USDC\.E|USDT\.E)$/i;

export function sharedEnds(a: string, b: string) {
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  return { pre, suf };
}

export function isLookalike(a: string, b: string) {
  if (a === b) return false;
  const { pre, suf } = sharedEnds(a, b);
  return pre >= 3 && suf >= 3 && pre + suf >= 7;
}

export interface TokenView {
  mint: string;
  symbol: string;
  priceUsd: number | null;
  real: boolean;
  fakeStable: boolean;
  onCoinGecko: boolean;
}

export function viewToken(mint: string, markets: Map<string, TokenMarket>, canonical: CanonicalToken[], rates: Rates): TokenView {
  if (mint === SOL) {
    return { mint, symbol: "SOL", priceUsd: rates.solUsd, real: true, fakeStable: false, onCoinGecko: true };
  }
  const canon = canonical.find((c) => c.mint === mint);
  const m = markets.get(mint);
  const symbol = canon?.symbol ?? m?.symbol ?? "Unknown token";
  const claimsStable = !!m?.symbol && STABLE_SYMBOLS.test(m.symbol.trim());
  return {
    mint,
    symbol,
    priceUsd: canon ? (m?.priceUsd ?? 1) : (m?.priceUsd ?? null),
    real: !!canon || !!m?.coinId,
    fakeStable: !canon && claimsStable,
    onCoinGecko: !!canon || !!m,
  };
}

export interface Counterparty {
  address: string;
  sentCount: number;
  receivedCount: number;
  lastSent: number | null;
  biggestSentUsd: number;
}

export interface PoisonEvent {
  signature: string;
  time: number | null;
  from: string;
  imitates: string | null;
  token: TokenView;
  amount: number;
  valueUsd: number | null;
  reasons: string[];
}

export interface Profile {
  owner: string;
  counterparties: Map<string, Counterparty>;
  poison: PoisonEvent[];
  transfersRead: number;
}

const usd = (amount: number, t: TokenView) => (t.priceUsd === null ? null : amount * t.priceUsd);

export function buildProfile(
  owner: string,
  transfers: Transfer[],
  markets: Map<string, TokenMarket>,
  canonical: CanonicalToken[],
  rates: Rates,
): Profile {
  const counterparties = new Map<string, Counterparty>();
  const touch = (address: string) => {
    let c = counterparties.get(address);
    if (!c) {
      c = { address, sentCount: 0, receivedCount: 0, lastSent: null, biggestSentUsd: 0 };
      counterparties.set(address, c);
    }
    return c;
  };

  const incoming: Transfer[] = [];
  for (const t of transfers) {
    if (t.from === t.to) continue;
    const token = viewToken(t.mint, markets, canonical, rates);
    const value = usd(t.amount, token);
    if (t.from === owner && t.amount > 0 && token.real && (value ?? 0) >= DUST_USD) {
      const c = touch(t.to);
      c.sentCount++;
      c.lastSent = Math.max(c.lastSent ?? 0, t.time ?? 0) || null;
      c.biggestSentUsd = Math.max(c.biggestSentUsd, value ?? 0);
    } else if (t.to === owner) {
      incoming.push(t);
    }
  }

  const poison: PoisonEvent[] = [];
  const paid = [...counterparties.values()].filter((c) => c.sentCount > 0).map((c) => c.address);

  for (const t of incoming) {
    const token = viewToken(t.mint, markets, canonical, rates);
    const value = usd(t.amount, token);
    const reasons: string[] = [];
    const imitates = paid.find((p) => isLookalike(p, t.from)) ?? null;
    if (imitates) reasons.push("lookalike");
    if (token.fakeStable) reasons.push("fake-stablecoin");
    const dust = t.amount === 0 || (value !== null && value < DUST_USD) || (!token.real && value === null);
    if (dust && !counterparties.get(t.from)?.sentCount) reasons.push("dust");
    const isPoison = !!imitates || token.fakeStable;
    if (isPoison) {
      poison.push({
        signature: t.signature,
        time: t.time,
        from: t.from,
        imitates,
        token,
        amount: t.amount,
        valueUsd: value,
        reasons,
      });
    } else {
      touch(t.from).receivedCount++;
    }
  }

  poison.sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
  return { owner, counterparties, poison, transfersRead: transfers.length };
}

export type Level = "pass" | "caution" | "block";

export interface CheckResult {
  id: "recipient-kind" | "lookalike" | "planted" | "history" | "seeker" | "token" | "amount";
  level: Level;
  title: string;
  detail: string;
  compare?: { entered: string; trusted: string; pre: number; suf: number };
}

export interface SendCheck {
  verdict: Level;
  checks: CheckResult[];
  valueUsd: number | null;
  valueNgn: number | null;
  token: TokenView;
}

const fmtDate = (t: number | null) =>
  t ? new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "an unknown date";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function findTwin(profile: Profile, recipient: string): Counterparty | undefined {
  return [...profile.counterparties.values()].find((c) => c.sentCount > 0 && isLookalike(c.address, recipient));
}

export interface SeekerFacts {
  recipient: { member: number } | null;
  twin: { member: number } | null;
}

export function checkSend(input: {
  profile: Profile;
  recipient: string;
  recipientKind: AccountKind;
  recipientMarket: TokenMarket | null;
  mint: string;
  amount: number;
  markets: Map<string, TokenMarket>;
  canonical: CanonicalToken[];
  rates: Rates;
  seeker?: SeekerFacts;
}): SendCheck {
  const { profile, recipient, recipientKind, mint, amount, rates } = input;
  const checks: CheckResult[] = [];
  const token = viewToken(mint, input.markets, input.canonical, rates);
  const valueUsd = token.priceUsd === null ? null : amount * token.priceUsd;
  const valueNgn = valueUsd !== null && rates.usdNgn ? valueUsd * rates.usdNgn : null;

  if (recipient === profile.owner) {
    checks.push({
      id: "recipient-kind",
      level: "block",
      title: "This is your own address",
      detail: "Sending to yourself only costs a fee.",
    });
  } else if (recipientKind === "token-mint") {
    const name = input.recipientMarket?.symbol ? ` (${input.recipientMarket.symbol})` : "";
    checks.push({
      id: "recipient-kind",
      level: "block",
      title: "This is a token's address, not a wallet",
      detail: `${short(recipient)} is the mint of a token${name}. Funds sent here are usually lost for good.`,
    });
  } else if (recipientKind === "program") {
    checks.push({
      id: "recipient-kind",
      level: "block",
      title: "This is a program, not a wallet",
      detail: "Programs can't receive a normal payment.",
    });
  } else if (recipientKind === "token-account") {
    checks.push({
      id: "recipient-kind",
      level: "caution",
      title: "This is a token account, not a wallet address",
      detail: "Ask the person for their main wallet address instead.",
    });
  }

  const counterparty = profile.counterparties.get(recipient);
  const twin = findTwin(profile, recipient);
  if (twin) {
    const { pre, suf } = sharedEnds(twin.address, recipient);
    checks.push({
      id: "lookalike",
      level: "block",
      title: "Lookalike of someone you've paid",
      detail: `It starts and ends like ${short(twin.address)}, which you paid ${twin.sentCount} time${twin.sentCount === 1 ? "" : "s"}, but the middle is different.`,
      compare: { entered: recipient, trusted: twin.address, pre, suf },
    });
  }

  const planted = profile.poison.find((p) => p.from === recipient);
  if (planted) {
    const what = planted.token.fakeStable
      ? `fake ${planted.token.symbol}`
      : planted.amount === 0
        ? "a zero-value transfer"
        : "a tiny transfer";
    checks.push({
      id: "planted",
      level: "block",
      title: "This address planted itself in your history",
      detail: `It sent you ${what} on ${fmtDate(planted.time)}. That's how address poisoning gets a fake address into your recent activity.`,
    });
  }

  if (!twin && !planted) {
    if (counterparty?.sentCount) {
      checks.push({
        id: "history",
        level: "pass",
        title: "You've paid this exact address before",
        detail: `${counterparty.sentCount} payment${counterparty.sentCount === 1 ? "" : "s"}, the last on ${fmtDate(counterparty.lastSent)}.`,
      });
    } else {
      checks.push({
        id: "history",
        level: "caution",
        title: "First payment to this address",
        detail: "Confirm the full address with the person through another channel before you send.",
      });
    }
  }

  const seeker = input.seeker;
  if (seeker?.recipient) {
    checks.push({
      id: "seeker",
      level: "pass",
      title: "Verified Seeker owner",
      detail: `This wallet holds Seeker Genesis Token #${seeker.recipient.member}. Each Seeker phone mints one into its own wallet, so a copycat would need a Seeker of their own to show it.`,
    });
  } else if (twin && seeker?.twin) {
    checks.push({
      id: "seeker",
      level: "block",
      title: "The real one is a Seeker owner. This one isn't",
      detail: `${short(twin.address)} holds Seeker Genesis Token #${seeker.twin.member}. The address you entered holds none.`,
    });
  }

  if (token.fakeStable) {
    checks.push({
      id: "token",
      level: "block",
      title: `This ${token.symbol} is not the real one`,
      detail: "Its mint doesn't match the one CoinGecko lists for this coin.",
    });
  } else if (!token.onCoinGecko) {
    checks.push({
      id: "token",
      level: "caution",
      title: "CoinGecko doesn't track this token",
      detail: "It has no price, so the amount can't be checked.",
    });
  } else {
    checks.push({
      id: "token",
      level: "pass",
      title: `${token.symbol} is tracked on CoinGecko`,
      detail: token.priceUsd !== null ? `$${token.priceUsd.toPrecision(4)} per ${token.symbol}.` : "No current price.",
    });
  }

  if (valueUsd !== null) {
    const biggest = counterparty?.biggestSentUsd ?? 0;
    const spike = biggest > 0 && valueUsd > biggest * 10;
    const big = valueUsd >= 1000;
    checks.push({
      id: "amount",
      level: spike ? "block" : big ? "caution" : "pass",
      title: spike ? "Far more than you've ever sent here" : big ? "Large amount" : "Amount looks normal",
      detail: spike
        ? `Your biggest payment to this address was about $${biggest.toFixed(2)}. Check the decimals.`
        : "Read the amount in plain money before you sign.",
    });
  }

  const verdict: Level = checks.some((c) => c.level === "block")
    ? "block"
    : checks.some((c) => c.level === "caution")
      ? "caution"
      : "pass";
  return { verdict, checks, valueUsd, valueNgn, token };
}
