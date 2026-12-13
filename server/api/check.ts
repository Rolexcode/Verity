import { checkSend } from "../lib/checks.js";
import { coingeckoAttribution, getTokenMarkets } from "../lib/coingecko.js";
import { fail, json, loadContext } from "../lib/profile.js";
import { getAccountKind, isSolanaAddress, parseCluster, SOL } from "../lib/solana.js";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const owner = q.get("owner")?.trim() ?? "";
  const recipient = q.get("recipient")?.trim() ?? "";
  const mint = q.get("mint")?.trim() || SOL;
  const amount = Number(q.get("amount") ?? "0");
  const cluster = parseCluster(q.get("cluster"));
  if (!isSolanaAddress(owner)) return json({ error: "owner must be a Solana address" }, 400);
  if (!isSolanaAddress(recipient))
    return json({ error: "That isn't a Solana address. Check for a missing or extra character." }, 400);
  if (mint !== SOL && !isSolanaAddress(mint)) return json({ error: "mint must be a Solana address or SOL" }, 400);
  if (!Number.isFinite(amount) || amount < 0) return json({ error: "amount must be a positive number" }, 400);
  try {
    const [ctx, recipientKind] = await Promise.all([
      loadContext(owner, { extraMints: [mint], cluster }),
      getAccountKind(recipient, cluster),
    ]);
    const recipientMarket =
      recipientKind === "token-mint" && cluster === "mainnet"
        ? ((await getTokenMarkets([recipient]).catch(() => null))?.get(recipient) ?? null)
        : null;
    const result = checkSend({ ...ctx, recipient, recipientKind, recipientMarket, mint, amount });
    return json({
      owner,
      recipient,
      recipientKind,
      mint,
      amount,
      cluster,
      priceDataOk: ctx.priceDataOk,
      ...result,
      attribution: coingeckoAttribution,
    });
  } catch (e) {
    return fail(e);
  }
}
