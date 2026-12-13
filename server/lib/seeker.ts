import { getSeekerGenesisTokens } from "@solana-mobile/skr-genesis-token";
import { address, createSolanaRpc } from "@solana/kit";
import { MAINNET_RPC } from "./solana.js";

export interface SeekerBadge {
  member: number;
  mint: string;
}

const TTL = 10 * 60_000;
const cache = new Map<string, { at: number; value: SeekerBadge | null }>();
const mainnet = createSolanaRpc(MAINNET_RPC);

// Seeker Genesis Tokens exist only on mainnet. The same key is the same wallet on every cluster,
// so a devnet send can still be checked against it.
export async function getSeekerBadge(owner: string): Promise<SeekerBadge | null> {
  const hit = cache.get(owner);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const tokens = await getSeekerGenesisTokens(mainnet, address(owner));
  const first = tokens[0];
  const value = first ? { member: Number(first.memberNumber), mint: first.mint } : null;
  cache.set(owner, { at: Date.now(), value });
  return value;
}

export async function getSeekerBadges(owners: string[]): Promise<Map<string, SeekerBadge | null>> {
  const out = new Map<string, SeekerBadge | null>();
  for (const owner of owners) {
    out.set(owner, await getSeekerBadge(owner).catch(() => null));
  }
  return out;
}
