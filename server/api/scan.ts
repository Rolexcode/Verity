import { coingeckoAttribution } from "../lib/coingecko.js";
import { fail, json, loadContext } from "../lib/profile.js";
import { isSolanaAddress, parseCluster } from "../lib/solana.js";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const owner = q.get("owner")?.trim() ?? "";
  const before = q.get("before")?.trim() || undefined;
  const cluster = parseCluster(q.get("cluster"));
  if (!isSolanaAddress(owner)) return json({ error: "owner must be a Solana address" }, 400);
  if (before && !/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(before))
    return json({ error: "before must be a transaction signature" }, 400);
  try {
    const { profile, rates, nextBefore, priceDataOk } = await loadContext(owner, { before, cluster });
    const payees = [...profile.counterparties.values()]
      .filter((c) => c.sentCount > 0)
      .sort((a, b) => (b.lastSent ?? 0) - (a.lastSent ?? 0));
    return json({
      owner,
      cluster,
      transfersRead: profile.transfersRead,
      nextBefore,
      priceDataOk,
      payees,
      poison: profile.poison,
      rates,
      attribution: coingeckoAttribution,
    });
  } catch (e) {
    return fail(e);
  }
}
