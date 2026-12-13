import { describe, expect, it } from "vitest";
import { buildProfile, checkSend, isLookalike, sharedEnds } from "../lib/checks.js";
import { parseTransfers, SOL, type ParsedTx, type Transfer } from "../lib/solana.js";
import type { CanonicalToken, TokenMarket } from "../lib/coingecko.js";

const OWNER = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const GATE = "8SnDMnwnkKdKNtiL5Tq1Zxaf86Wig9oSNjKkW2cMGNKH";
const FAKE = "8SnDSTuTzYmBs69W39iaoGyGVjHjeuRjgegH7BEMGNKH";
const FRIEND = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const FAKE_USDT = "FakeUsdtMint1111111111111111111111111111111";

const canonical: CanonicalToken[] = [{ coinId: "usd-coin", symbol: "USDC", name: "USDC", mint: USDC }];
const markets = new Map<string, TokenMarket>([
  [USDC, { mint: USDC, name: "USD Coin", symbol: "USDC", coinId: "usd-coin", priceUsd: 1, liquidityUsd: 1e9, volume24hUsd: 1e9 }],
  [
    FAKE_USDT,
    { mint: FAKE_USDT, name: "Tether USD", symbol: "USDT", coinId: null, priceUsd: null, liquidityUsd: 0, volume24hUsd: 0 },
  ],
]);
const rates = { solUsd: 150, usdNgn: 1500 };

const tr = (p: Partial<Transfer>): Transfer => ({
  signature: "s",
  time: 1765000000,
  mint: USDC,
  from: OWNER,
  to: GATE,
  amount: 10,
  decimals: 6,
  ...p,
});

const history: Transfer[] = [
  tr({ amount: 200 }),
  tr({ amount: 150, time: 1765100000 }),
  tr({ from: FAKE, to: OWNER, mint: FAKE_USDT, amount: 0.01, signature: "dust1", time: 1765100078 }),
  tr({ from: FRIEND, to: OWNER, mint: SOL, amount: 1, decimals: 9 }),
];

describe("lookalike matching", () => {
  it("matches a planted twin and ignores unrelated addresses", () => {
    expect(sharedEnds(GATE, FAKE)).toEqual({ pre: 4, suf: 5 });
    expect(isLookalike(GATE, FAKE)).toBe(true);
    expect(isLookalike(GATE, FRIEND)).toBe(false);
    expect(isLookalike(GATE, GATE)).toBe(false);
  });
});

describe("profile", () => {
  const profile = buildProfile(OWNER, history, markets, canonical, rates);
  it("counts real payments as payees", () => {
    expect(profile.counterparties.get(GATE)?.sentCount).toBe(2);
    expect(profile.counterparties.get(GATE)?.biggestSentUsd).toBe(200);
  });
  it("flags the lookalike dust with a fake stablecoin", () => {
    expect(profile.poison).toHaveLength(1);
    expect(profile.poison[0].imitates).toBe(GATE);
    expect(profile.poison[0].reasons).toEqual(expect.arrayContaining(["lookalike", "fake-stablecoin", "dust"]));
  });
  it("does not treat a normal incoming payment as poison", () => {
    expect(profile.counterparties.get(FRIEND)?.receivedCount).toBe(1);
  });
});

describe("send check", () => {
  const profile = buildProfile(OWNER, history, markets, canonical, rates);
  const base = {
    profile,
    recipientKind: "wallet" as const,
    recipientMarket: null,
    mint: USDC,
    amount: 100,
    markets,
    canonical,
    rates,
  };

  it("blocks the planted twin", () => {
    const r = checkSend({ ...base, recipient: FAKE });
    expect(r.verdict).toBe("block");
    expect(r.checks.map((c) => c.id)).toEqual(expect.arrayContaining(["lookalike", "planted"]));
    expect(r.valueNgn).toBe(150000);
  });
  it("passes a known payee at a normal amount", () => {
    const r = checkSend({ ...base, recipient: GATE });
    expect(r.verdict).toBe("pass");
  });
  it("blocks a decimal slip to a known payee", () => {
    const r = checkSend({ ...base, recipient: GATE, amount: 100000 });
    expect(r.verdict).toBe("block");
    expect(r.checks.find((c) => c.id === "amount")?.level).toBe("block");
  });
  it("blocks a token mint as recipient", () => {
    const r = checkSend({ ...base, recipient: USDC, recipientKind: "token-mint" });
    expect(r.checks[0].id).toBe("recipient-kind");
    expect(r.verdict).toBe("block");
  });
  it("cautions on a first payment", () => {
    const r = checkSend({ ...base, recipient: FRIEND });
    expect(r.verdict).toBe("caution");
  });
});

describe("transfer parsing", () => {
  it("reads an SPL transferChecked with owners from token balances", () => {
    const tx: ParsedTx = {
      blockTime: 1765100078,
      meta: {
        err: null,
        preTokenBalances: [
          { accountIndex: 1, mint: FAKE_USDT, owner: FAKE, uiTokenAmount: { decimals: 6 } },
          { accountIndex: 2, mint: FAKE_USDT, owner: OWNER, uiTokenAmount: { decimals: 6 } },
        ],
        postTokenBalances: [],
        innerInstructions: [],
      },
      transaction: {
        signatures: ["sig1"],
        message: {
          accountKeys: [{ pubkey: FAKE }, { pubkey: "srcAta" }, { pubkey: "dstAta" }],
          instructions: [
            {
              program: "spl-token",
              parsed: {
                type: "transferChecked",
                info: {
                  source: "srcAta",
                  destination: "dstAta",
                  mint: FAKE_USDT,
                  authority: FAKE,
                  tokenAmount: { amount: "10000", decimals: 6, uiAmount: 0.01 },
                },
              },
            },
            { program: "system", parsed: { type: "transfer", info: { source: FAKE, destination: OWNER, lamports: 1 } } },
          ],
        },
      },
    };
    const out = parseTransfers(tx);
    expect(out[0]).toMatchObject({ from: FAKE, to: OWNER, mint: FAKE_USDT, amount: 0.01 });
    expect(out[1]).toMatchObject({ mint: SOL, amount: 1e-9 });
  });
});

describe("Seeker owners", () => {
  const profile = buildProfile(OWNER, history, markets, canonical, rates);
  const base = { profile, recipientKind: "wallet" as const, recipientMarket: null, mint: USDC, amount: 100, markets, canonical, rates };

  it("marks a verified Seeker owner and blocks a copy of one", () => {
    const real = checkSend({ ...base, recipient: GATE, seeker: { recipient: { member: 4821 }, twin: null } });
    expect(real.checks.find((c) => c.id === "seeker")?.level).toBe("pass");
    expect(real.verdict).toBe("pass");
    const copy = checkSend({ ...base, recipient: FAKE, seeker: { recipient: null, twin: { member: 4821 } } });
    expect(copy.checks.find((c) => c.id === "seeker")?.level).toBe("block");
  });
});
