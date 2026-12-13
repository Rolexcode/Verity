import { buildProfile, type Profile } from "./checks.js";
import {
  getCanonicalStables,
  getRates,
  getTokenMarkets,
  type CanonicalToken,
  type Rates,
  type TokenMarket,
} from "./coingecko.js";
import { getTransferPage, SOL, type Cluster } from "./solana.js";

export interface Context {
  profile: Profile;
  markets: Map<string, TokenMarket>;
  canonical: CanonicalToken[];
  rates: Rates;
  nextBefore: string | null;
  priceDataOk: boolean;
}

const cache = new Map<string, { at: number; ctx: Context }>();

export async function loadContext(
  owner: string,
  { extraMints = [], before, cluster = "mainnet" }: { extraMints?: string[]; before?: string; cluster?: Cluster } = {},
): Promise<Context> {
  const key = `${cluster}:${owner}:${before ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60_000) {
    const missing = extraMints.filter((m) => m !== SOL && !hit.ctx.markets.has(m));
    if (missing.length && cluster === "mainnet") {
      const more = await getTokenMarkets(missing).catch(() => new Map<string, TokenMarket>());
      for (const [k, v] of more) hit.ctx.markets.set(k, v);
    }
    return hit.ctx;
  }
  const [page, canonical, rates] = await Promise.all([
    getTransferPage(owner, { before, cluster }),
    getCanonicalStables(cluster),
    getRates().catch(() => ({ solUsd: null, usdNgn: null })),
  ]);
  const transfers = page.transfers;
  const mints = [...new Set([...transfers.map((t) => t.mint), ...extraMints])].filter((m) => m !== SOL);
  let priceDataOk = rates.solUsd !== null;
  const markets =
    mints.length && cluster === "mainnet"
      ? await getTokenMarkets(mints).catch(() => {
          priceDataOk = false;
          return new Map<string, TokenMarket>();
        })
      : new Map<string, TokenMarket>();
  const profile = buildProfile(owner, transfers, markets, canonical, rates);
  const ctx = { profile, markets, canonical, rates, nextBefore: page.nextBefore, priceDataOk };
  cache.set(key, { at: Date.now(), ctx });
  return ctx;
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
  });
}

export function fail(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const status = /CoinGecko 4(01|29)/.test(message) ? 503 : 502;
  return json({ error: message }, status);
}
