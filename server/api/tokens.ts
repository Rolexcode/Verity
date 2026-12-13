import { viewToken } from "../lib/checks.js";
import { coingeckoAttribution, getCanonicalStables, getRates, getTokenMarkets, type TokenMarket } from "../lib/coingecko.js";
import { fail, json } from "../lib/profile.js";
import { getHoldings, isSolanaAddress, parseCluster, TOKEN_ACCOUNT_RENT_SOL } from "../lib/solana.js";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const owner = q.get("owner")?.trim() ?? "";
  const cluster = parseCluster(q.get("cluster"));
  if (!isSolanaAddress(owner)) return json({ error: "owner must be a Solana address" }, 400);
  try {
    const [holdings, canonical, rates] = await Promise.all([
      getHoldings(owner, cluster),
      getCanonicalStables(cluster),
      getRates().catch(() => ({ solUsd: null, usdNgn: null })),
    ]);
    let priceDataOk = rates.solUsd !== null;
    const mints = [...new Set(holdings.tokens.map((t) => t.mint))];
    const markets =
      mints.length && cluster === "mainnet"
        ? await getTokenMarkets(mints).catch(() => {
            priceDataOk = false;
            return new Map<string, TokenMarket>();
          })
        : new Map<string, TokenMarket>();

    const tokens = holdings.tokens
      .map((h) => {
        const token = viewToken(h.mint, markets, canonical, rates);
        const valueUsd = token.priceUsd === null ? null : h.amount * token.priceUsd;
        const status = token.fakeStable ? "fake" : token.real ? "verified" : token.onCoinGecko ? "unlisted" : "unknown";
        return { ...h, token, status, valueUsd, empty: h.amount === 0 };
      })
      .sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));

    const closable = tokens.filter((t) => t.empty);
    const solValueUsd = rates.solUsd === null ? null : holdings.sol * rates.solUsd;
    const totalUsd = tokens.reduce((s, t) => s + (t.status === "verified" ? (t.valueUsd ?? 0) : 0), solValueUsd ?? 0);

    return json({
      owner,
      cluster,
      priceDataOk,
      sol: { amount: holdings.sol, valueUsd: solValueUsd },
      tokens,
      totals: {
        verifiedUsd: totalUsd,
        verifiedNgn: rates.usdNgn ? totalUsd * rates.usdNgn : null,
        fakeCount: tokens.filter((t) => t.status === "fake").length,
        closableCount: closable.length,
        reclaimableSol: closable.length * TOKEN_ACCOUNT_RENT_SOL,
      },
      rates,
      attribution: coingeckoAttribution,
    });
  } catch (e) {
    return fail(e);
  }
}
