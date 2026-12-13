const PLAN = (process.env.COINGECKO_PLAN ?? "demo").toLowerCase();
const KEY = process.env.COINGECKO_API_KEY ?? "";
const BASE_URL = PLAN === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const KEY_HEADER = PLAN === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
const MULTI_LIMIT = PLAN === "pro" ? 50 : 30;

export const STABLE_IDS = ["usd-coin", "tether", "paypal-usd"] as const;

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const cache = new Map<string, { at: number; value: unknown }>();

async function cg<T>(path: string, ttlMs = 60_000): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const headers: Record<string, string> = { accept: "application/json" };
  if (KEY) headers[KEY_HEADER] = KEY;
  const res = await fetch(`${BASE_URL}${path}`, { headers });
  if (!res.ok) throw new CoinGeckoError(`CoinGecko ${res.status} on ${path.split("?")[0]}`, res.status);
  const value = (await res.json()) as T;
  cache.set(path, { at: Date.now(), value });
  return value;
}

export interface CanonicalToken {
  coinId: string;
  symbol: string;
  name: string;
  mint: string;
}

export const DEVNET_STABLES: CanonicalToken[] = [
  { coinId: "usd-coin", symbol: "USDC", name: "USDC", mint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU" },
];

export async function getCanonicalStables(cluster: "mainnet" | "devnet" = "mainnet"): Promise<CanonicalToken[]> {
  if (cluster === "devnet") return DEVNET_STABLES;
  const out: CanonicalToken[] = [];
  for (const id of STABLE_IDS) {
    try {
      const c = await cg<{ id: string; symbol: string; name: string; platforms?: Record<string, string> }>(
        `/coins/${id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`,
        6 * 3600_000,
      );
      const mint = c.platforms?.solana;
      if (mint) out.push({ coinId: c.id, symbol: c.symbol.toUpperCase(), name: c.name, mint });
    } catch {
      continue;
    }
  }
  return out;
}

export interface TokenMarket {
  mint: string;
  name: string | null;
  symbol: string | null;
  coinId: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export async function getTokenMarkets(mints: string[]): Promise<Map<string, TokenMarket>> {
  const out = new Map<string, TokenMarket>();
  const unique = [...new Set(mints)];
  for (let i = 0; i < unique.length; i += MULTI_LIMIT) {
    const chunk = unique.slice(i, i + MULTI_LIMIT);
    const res = await cg<{
      data?: Array<{
        attributes: {
          address: string;
          name: string | null;
          symbol: string | null;
          coingecko_coin_id: string | null;
          price_usd: string | null;
          total_reserve_in_usd: string | null;
          volume_usd?: { h24?: string | null };
        };
      }>;
    }>(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`);
    for (const t of res.data ?? []) {
      const a = t.attributes;
      out.set(a.address, {
        mint: a.address,
        name: a.name,
        symbol: a.symbol,
        coinId: a.coingecko_coin_id,
        priceUsd: num(a.price_usd),
        liquidityUsd: num(a.total_reserve_in_usd),
        volume24hUsd: num(a.volume_usd?.h24),
      });
    }
  }
  return out;
}

export interface Rates {
  solUsd: number | null;
  usdNgn: number | null;
}

export async function getRates(): Promise<Rates> {
  const r = await cg<Record<string, { usd?: number; ngn?: number }>>(`/simple/price?ids=solana,tether&vs_currencies=usd,ngn`);
  const usdt = r.tether;
  return {
    solUsd: r.solana?.usd ?? null,
    usdNgn: usdt?.ngn && usdt?.usd ? usdt.ngn / usdt.usd : null,
  };
}

export const coingeckoAttribution = "Price and token data by CoinGecko";
