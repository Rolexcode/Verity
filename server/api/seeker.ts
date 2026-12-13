import { fail, json } from "../lib/profile.js";
import { getSeekerBadges } from "../lib/seeker.js";
import { isSolanaAddress } from "../lib/solana.js";

const MAX = 25;

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("addresses") ?? "";
  const addresses = [...new Set(raw.split(",").map((a) => a.trim()).filter(Boolean))];
  if (!addresses.length) return json({ error: "Pass addresses as a comma-separated list" }, 400);
  if (addresses.length > MAX) return json({ error: `At most ${MAX} addresses per request` }, 400);
  const bad = addresses.find((a) => !isSolanaAddress(a));
  if (bad) return json({ error: `${bad} isn't a Solana address` }, 400);
  try {
    const badges = await getSeekerBadges(addresses);
    return json({ cluster: "mainnet", results: Object.fromEntries(badges) });
  } catch (e) {
    return fail(e);
  }
}
