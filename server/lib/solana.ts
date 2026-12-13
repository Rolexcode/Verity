export const MAINNET_RPC = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

export const DEVNET_RPC = process.env.SOLANA_DEVNET_RPC_URL || "https://api.devnet.solana.com";

export type Cluster = "mainnet" | "devnet";
export const parseCluster = (v: string | null): Cluster => (v === "devnet" ? "devnet" : "mainnet");
export const rpcUrl = (cluster: Cluster) => (cluster === "devnet" ? DEVNET_RPC : MAINNET_RPC);
const isPublic = (url: string) => /api\.(mainnet-beta|devnet)\.solana\.com/.test(url);

export const SOL = "SOL";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLaHGuxsLvwAKsGBzJbr";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isSolanaAddress = (s: string) => BASE58.test(s.trim());

export async function rpc<T>(method: string, params: unknown[], url = MAINNET_RPC): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`Solana RPC ${res.status} on ${method}`);
    const body = (await res.json()) as { result?: T; error?: { message: string } };
    if (body.error) throw new Error(`Solana RPC error on ${method}: ${body.error.message}`);
    return body.result as T;
  }
  throw new Error(`Solana RPC kept rate limiting ${method}`);
}

export interface Transfer {
  signature: string;
  time: number | null;
  mint: string;
  from: string;
  to: string;
  amount: number;
  decimals: number;
}

interface AccountKey {
  pubkey: string;
}
interface TokenBalance {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount: { decimals: number };
}
interface ParsedIx {
  program?: string;
  programId?: string;
  parsed?: { type?: string; info?: Record<string, unknown> };
}
export interface ParsedTx {
  blockTime?: number | null;
  meta?: {
    err?: unknown;
    preTokenBalances?: TokenBalance[];
    postTokenBalances?: TokenBalance[];
    innerInstructions?: Array<{ instructions: ParsedIx[] }>;
  } | null;
  transaction: {
    signatures: string[];
    message: { accountKeys: AccountKey[]; instructions: ParsedIx[] };
  };
}

export function parseTransfers(tx: ParsedTx): Transfer[] {
  if (!tx?.transaction || tx.meta?.err) return [];
  const keys = tx.transaction.message.accountKeys.map((k) => (typeof k === "string" ? k : k.pubkey));
  const tokenAccounts = new Map<string, { mint: string; owner?: string; decimals: number }>();
  for (const b of [...(tx.meta?.preTokenBalances ?? []), ...(tx.meta?.postTokenBalances ?? [])]) {
    const key = keys[b.accountIndex];
    if (!key) continue;
    const prev = tokenAccounts.get(key);
    tokenAccounts.set(key, {
      mint: b.mint,
      owner: b.owner ?? prev?.owner,
      decimals: b.uiTokenAmount.decimals,
    });
  }

  const all: ParsedIx[] = [
    ...tx.transaction.message.instructions,
    ...(tx.meta?.innerInstructions ?? []).flatMap((i) => i.instructions),
  ];
  const signature = tx.transaction.signatures[0];
  const time = tx.blockTime ?? null;
  const out: Transfer[] = [];

  for (const ix of all) {
    const type = ix.parsed?.type;
    const info = ix.parsed?.info ?? {};
    if (ix.program === "system" && (type === "transfer" || type === "transferWithSeed")) {
      const lamports = Number(info.lamports ?? 0);
      out.push({
        signature,
        time,
        mint: SOL,
        from: String(info.source),
        to: String(info.destination),
        amount: lamports / 1e9,
        decimals: 9,
      });
    } else if (
      (ix.program === "spl-token" || ix.programId === TOKEN_PROGRAM || ix.programId === TOKEN_2022_PROGRAM) &&
      (type === "transfer" || type === "transferChecked")
    ) {
      const src = tokenAccounts.get(String(info.source));
      const dst = tokenAccounts.get(String(info.destination));
      const mint = String(info.mint ?? src?.mint ?? dst?.mint ?? "");
      if (!mint) continue;
      const tokenAmount = info.tokenAmount as { uiAmount?: number | null; decimals?: number; amount?: string } | undefined;
      const decimals = tokenAmount?.decimals ?? src?.decimals ?? dst?.decimals ?? 0;
      const raw = Number(tokenAmount?.amount ?? info.amount ?? 0);
      out.push({
        signature,
        time,
        mint,
        from: src?.owner ?? String(info.authority ?? info.multisigAuthority ?? info.source),
        to: dst?.owner ?? String(info.destination),
        amount: tokenAmount?.uiAmount ?? raw / 10 ** decimals,
        decimals,
      });
    }
  }
  return out;
}

export interface TransferPage {
  transfers: Transfer[];
  signaturesRead: number;
  nextBefore: string | null;
}

export async function getTransferPage(
  owner: string,
  {
    before,
    cluster = "mainnet",
    limit,
    budgetMs = 15_000,
  }: { before?: string; cluster?: Cluster; limit?: number; budgetMs?: number } = {},
): Promise<TransferPage> {
  const started = Date.now();
  const url = rpcUrl(cluster);
  const publicRpc = isPublic(url);
  limit ??= publicRpc ? 40 : 120;
  const sigs = await rpc<Array<{ signature: string; err: unknown }>>(
    "getSignaturesForAddress",
    [owner, { limit, commitment: "confirmed", ...(before ? { before } : {}) }],
    url,
  );
  const width = publicRpc ? 4 : 10;
  const txs: (ParsedTx | null)[] = [];
  let read = 0;
  for (; read < sigs.length && Date.now() - started < budgetMs; read += width) {
    const batch = await Promise.all(
      sigs
        .slice(read, read + width)
        .map((s) =>
          s.err
            ? Promise.resolve(null)
            : rpc<ParsedTx | null>(
                "getTransaction",
                [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }],
                url,
              ).catch(() => null),
        ),
    );
    txs.push(...batch);
  }
  read = Math.min(read, sigs.length);
  const exhausted = read === sigs.length && sigs.length < limit;
  return {
    transfers: txs.filter((t): t is ParsedTx => !!t).flatMap(parseTransfers),
    signaturesRead: read,
    nextBefore: exhausted || read === 0 ? null : sigs[read - 1].signature,
  };
}

export async function getTransfers(owner: string, cluster: Cluster = "mainnet"): Promise<Transfer[]> {
  return (await getTransferPage(owner, { cluster })).transfers;
}

export type AccountKind = "wallet" | "token-mint" | "token-account" | "program" | "unused" | "other";

export async function getAccountKind(address: string, cluster: Cluster = "mainnet"): Promise<AccountKind> {
  const res = await rpc<{
    value: null | { owner: string; executable: boolean; data: unknown };
  }>("getAccountInfo", [address, { encoding: "jsonParsed", commitment: "confirmed" }], rpcUrl(cluster));
  const v = res.value;
  if (!v) return "unused";
  if (v.executable) return "program";
  if (v.owner === "11111111111111111111111111111111") return "wallet";
  if (v.owner === TOKEN_PROGRAM || v.owner === TOKEN_2022_PROGRAM) {
    const type = (v.data as { parsed?: { type?: string } })?.parsed?.type;
    if (type === "mint") return "token-mint";
    if (type === "account") return "token-account";
  }
  return "other";
}

export interface Holding {
  account: string;
  mint: string;
  amount: number;
  decimals: number;
  program: "token" | "token-2022";
}

export const TOKEN_ACCOUNT_RENT_SOL = 0.00203928;

export async function getHoldings(owner: string, cluster: Cluster = "mainnet"): Promise<{ sol: number; tokens: Holding[] }> {
  const url = rpcUrl(cluster);
  const byProgram = (programId: string) =>
    rpc<{
      value: Array<{
        pubkey: string;
        account: {
          data: {
            parsed?: { info?: { mint: string; tokenAmount: { uiAmount: number | null; decimals: number; amount: string } } };
          };
        };
      }>;
    }>("getTokenAccountsByOwner", [owner, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }], url);
  const [balance, classic, t22] = await Promise.all([
    rpc<{ value: number }>("getBalance", [owner, { commitment: "confirmed" }], url),
    byProgram(TOKEN_PROGRAM),
    byProgram(TOKEN_2022_PROGRAM).catch(() => ({ value: [] })),
  ]);
  const tokens: Holding[] = [];
  for (const [list, program] of [
    [classic.value, "token"],
    [t22.value, "token-2022"],
  ] as const) {
    for (const a of list) {
      const info = a.account.data.parsed?.info;
      if (!info) continue;
      const { tokenAmount } = info;
      tokens.push({
        account: a.pubkey,
        mint: info.mint,
        amount: tokenAmount.uiAmount ?? Number(tokenAmount.amount) / 10 ** tokenAmount.decimals,
        decimals: tokenAmount.decimals,
        program,
      });
    }
  }
  return { sol: balance.value / 1e9, tokens };
}
