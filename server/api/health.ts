import { json } from "../lib/profile.js";
import { MAINNET_RPC } from "../lib/solana.js";

export function GET() {
  return json({
    ok: true,
    coingeckoKey: Boolean(process.env.COINGECKO_API_KEY),
    coingeckoPlan: (process.env.COINGECKO_PLAN ?? "demo").toLowerCase(),
    rpc: MAINNET_RPC.includes("api.mainnet-beta") ? "public" : "custom",
  });
}
