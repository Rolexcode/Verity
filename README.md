# Verity

Verity is an Android app for the Solana Seeker that checks who you are about to pay before your wallet asks you to sign. It catches the copycat addresses behind address poisoning, tells you in naira and dollars how much you were about to lose, and marks the people you pay who own a Seeker, because that's something a copycat can't fake.

It also works on any Android phone with a Mobile Wallet Adapter wallet such as Phantom or Solflare.

**Try it:** [download the APK](https://github.com/Rolexcode/verity/releases/download/latest/verity.apk) · **API:** https://verity-send.vercel.app

<table>
  <tr>
    <td><img src="https://github.com/Rolexcode/verity/releases/download/screenshots/08-send-lookalike.png" width="200" alt="Send safely catching a lookalike of a saved contact"></td>
    <td><img src="https://github.com/Rolexcode/verity/releases/download/screenshots/10-send-verdict-detail.png" width="200" alt="The send blocked, with the amount at risk in naira"></td>
    <td><img src="https://github.com/Rolexcode/verity/releases/download/screenshots/04-poison-inbox.png" width="200" alt="Poison inbox on the Gate.io victim's wallet"></td>
    <td><img src="https://github.com/Rolexcode/verity/releases/download/screenshots/07b-seeker-contact.png" width="200" alt="A contact with a Seeker badge"></td>
  </tr>
  <tr>
    <td>A lookalike of a saved contact, caught before the wallet opens</td>
    <td>The send is blocked, with the amount at risk in naira</td>
    <td>Seven poisoning attempts in the Gate.io victim's history</td>
    <td>A contact who owns a Seeker gets a badge</td>
  </tr>
</table>

Screens from the emulator run in GitHub Actions, connected to Solana Mobile's fakewallet.

## The problem

Most people don't type wallet addresses. They copy them, usually from their own transaction history, and they check the first and last few characters before sending.

Address poisoning attacks that habit. The attacker generates an address that starts and ends like one you pay often, then sends you a tiny amount of SOL or a fake USDT token from it. Now the fake sits in your history right next to the real one. The next time you copy "your exchange deposit address", there is a good chance you copy theirs.

It works on careful people:

- In November 2025 a wallet that paid its Gate.io deposit address regularly sent **30,749.80 USDT** to a lookalike that had dusted it.
- In December 2025 a wallet sent **1,176.73 SOL** to a lookalike of its Crypto.com deposit address.

Both cases are in the app, so you can open the victim's wallet and see what Verity would have shown before the send. The Gate.io wallet is still being targeted: its recent history has seven more USDT dust transfers from a second lookalike.

Wallets show you the address. They don't tell you that it looks like someone else's. Checking whether a token is real is common now; checking whether the person is real, at the moment you send, is not.

## Who it's for

- **People who pay the same addresses again and again:** exchange deposits, a business partner, a freelancer paid in USDC, family abroad. Those are exactly the addresses attackers copy.
- **Wallets, exchanges and payment apps** that want to warn users before a send. Every check in the app is one API call, so it can sit in front of any send button.

## What it does

1. **Send safely.** Enter an address and an amount. Before the wallet opens, Verity compares the recipient with your contacts and your own payment history and shows the amount in dollars and naira. A send that looks like poisoning is blocked with a line like "If this is a copycat, it is waiting for your ₦42,327,047" (the Gate.io case at today's rate), and it needs a second, deliberate "Send anyway".
2. **Trusted contacts.** The addresses you really pay, saved on the phone. They can be imported from your history (leaving out anything that only ever sent you dust), and a lookalike of a contact is caught even with no internet connection.
3. **Verified Seeker owners.** Every Seeker phone mints one Seeker Genesis Token into its owner's wallet, and that token can't be moved to another person. Verity reads it for every contact and every recipient. A contact who owns a Seeker shows a "Seeker #N" badge, and if you're about to pay a lookalike of a Seeker owner, the check points out that the real one holds a Genesis Token and the address you pasted doesn't. An attacker can grind an address that looks the same, but they can't give it a Seeker.
4. **Poison inbox.** Reads your history and lists every transfer that pretends to be someone you've paid: lookalike senders, dust, and fake stablecoins. Each one is shown next to the real address with the differing characters highlighted.
5. **Token check.** Your balance counting only SOL and real tokens. Tokens that borrow a stablecoin's name without its real mint are flagged as fake, and empty token accounts that are holding rent are pointed out.
6. **Watch a wallet.** Run the inbox and token check on any address, read only. Useful for a parent's wallet, a client's treasury, or a company deposit address.
7. **For developers.** The endpoints and client used by the app, with a live check you can run against the Gate.io case.

## How the checks decide

For a send from `owner` to `recipient`, the API reads the owner's recent transfers and returns a verdict of `pass`, `caution` or `block` with the reasons:

| Check        | Blocks when                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| Lookalike    | The recipient shares its first and last characters with an address the owner has paid, but isn't that address |
| Planted      | The recipient only appears in the owner's history by sending them dust or a fake token                        |
| Token        | The token claims to be a stablecoin but its mint isn't the one CoinGecko lists for that coin on Solana        |
| Amount       | The amount is more than ten times the biggest payment ever made to this recipient (a caution from $1,000 up)  |
| Address type | The recipient is the owner's own address, a token mint or a program (a token account address gets a caution)  |
| Seeker owner | The recipient looks like an address that holds a Seeker Genesis Token, and doesn't hold one itself            |

A recipient the owner has paid before passes, and so does a recipient that holds its own Genesis Token. A first payment to a new address is called out so the user knows to check it elsewhere.

The app fails closed. The send button only appears once a check has come back, so if the API can't be reached there is nothing to sign. A block needs a second, deliberate tap, and a Seeker badge that can't be read counts as no badge, so it can never make a fake look trusted.

## How CoinGecko API is used

- **Real token mints:** `/coins/{id}` for USDC, USDT and PYUSD, reading `platforms.solana`. That is the mint the token check and the send check treat as real. Anything else using those names is a fake.
- **Token prices:** `/onchain/networks/solana/tokens/multi/{mints}` prices the SPL tokens in a wallet and in each transfer, so dust is recognised by its value and not just its size.
- **SOL and naira rates:** `/simple/price?ids=solana,tether&vs_currencies=usd,ngn` turns every amount into dollars and naira, because people judge "is this normal" in the money they think in. A blocked send says how much is at risk in naira, which lands harder than a string of characters.

The key lives on the server, never in the APK. Responses are cached on the server so one phone can't burn through the rate limit. If CoinGecko is unavailable the checks still run and the response says `priceDataOk: false`.

## How Solana Mobile is used

- **Connect and sign** with the Seeker Connect button and Mobile Wallet Adapter. Every send is checked first, then handed to the phone's own wallet to sign, so the app never holds a key. On a Seeker that's Seed Vault Wallet; on other phones it's Phantom or Solflare.
- **Transfers** of SOL and USDC are built in the app: a System Program transfer, or an idempotent associated token account create followed by `transferChecked`. The token account derivation is tested against a real mainnet account.
- **History and balances** come from Solana RPC on the server: signatures, parsed transactions and token accounts, on mainnet or devnet.
- **Seeker Genesis Tokens** are read with Solana Mobile's own `@solana-mobile/skr-genesis-token` library. It checks that a wallet holds a Token-2022 token that is a member of the Seeker Genesis group, so a token that only copies the name doesn't count. Genesis Tokens only exist on mainnet, so this check always reads mainnet, even when you send on devnet.

## Try it

### On a phone

1. Install the [APK](https://github.com/Rolexcode/verity/releases/download/latest/verity.apk). Android will ask you to allow installs from your browser.
2. Install Phantom or Solflare and switch it to **devnet**. Get free devnet SOL from https://faucet.solana.com.
3. Open Verity and tap **Connect**. The home screen shows the network; it starts on devnet.
4. In **Trusted contacts**, save `8SnDMnwnkKdKNtiL5Tq1Zxaf86Wig9oSNjKkW2cMGNKH` as "Gate.io deposit". That is the real Gate.io address from the case above.
5. In **Send safely**, paste the lookalike `8SnDSTuTzYmBs69W39iaoGyGVjHjeuRjgegH7BEMGNKH` and any amount. It is caught before you even tap Check.
6. Send a small amount of devnet SOL to an address of your own to see a passing check and a real signature.
7. In **Watch a wallet**, open the Gate.io case to see the poison inbox on the real victim's wallet.
8. To see a Seeker badge, save `D2ehKLUQApN8ZxcANjwuTJC7bk7BMJn2voofXy17tCrs` as a contact. It holds Seeker Genesis Token #20. If you connect a Seeker's own wallet, the home screen shows your badge too.

### On an emulator

The GitHub Actions workflow does this on every push: it builds the release APK, installs it next to Solana Mobile's fakewallet on an Android emulator, connects, and walks through every screen. `e2e/smoke.sh` and `e2e/demo.sh` are the scripts; the screenshots and screen recording are attached to each run.

## Add the check to your wallet or exchange

```
GET /api/check?owner=<sender>&recipient=<address>&amount=<number>&mint=<mint or SOL>&cluster=mainnet
GET /api/scan?owner=<address>&cluster=mainnet&before=<signature>
GET /api/tokens?owner=<address>&cluster=mainnet
GET /api/seeker?addresses=<address>,<address>
```

```ts
import { createSafeSendClient } from './sdk'

const api = createSafeSendClient({ baseUrl: 'https://verity-send.vercel.app' })
const result = await api.checkSend({ owner, recipient, amount, mint })

if (result.verdict === 'block') {
  // show result.checks before the user can sign
}
```

A real response, trimmed, for the Gate.io victim sending to the second lookalike:

```json
{
  "verdict": "block",
  "checks": [
    { "id": "lookalike", "level": "block", "title": "Lookalike of someone you've paid" },
    { "id": "planted", "level": "block", "title": "This address planted itself in your history" },
    { "id": "token", "level": "pass", "title": "USDT is tracked on CoinGecko" },
    { "id": "amount", "level": "caution", "title": "Large amount" }
  ]
}
```

The client in `sdk/` has no dependencies beyond `fetch`, so it drops into a React Native wallet, a browser extension or an exchange backend.

## Run it yourself

App (Expo, built from the Solana Mobile Expo Kit):

```bash
npm install
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
```

Set `EXPO_PUBLIC_API_URL` to point the app at your own API.

API (Vercel functions in `server/`):

```bash
cd server
npm install
cp .env.example .env   # add a CoinGecko Demo key
npx vercel dev
npm test
```

## Layout

- `app/`: the screens.
- `features/`: wallet, network, contacts, API hooks and the transfer builder.
- `components/`: shared UI and the SVG icons.
- `sdk/`: the TypeScript client for the API.
- `server/`: the checking API.
- `e2e/`: the emulator scripts run by `.github/workflows/android.yml`.

## What works today

- The API is live and the Gate.io case blocks: the copycat of the deposit address is flagged as a lookalike and the naira at risk is shown.
- Seeker Genesis Tokens are read on mainnet. `D2ehKLUQApN8ZxcANjwuTJC7bk7BMJn2voofXy17tCrs` comes back as Genesis Token #20; the Gate.io victim's wallet comes back with none.
- Every push builds the APK, publishes it as a release, and runs it on an Android emulator with Solana Mobile's fakewallet: connect, the send check, contacts, the inbox, the token check and the developer screen.
- SOL and USDC transfers are built in the app, with the token account derivation tested against a real mainnet account. The emulator run stops before signing, so a signed devnet send is tested on a phone.

## What it doesn't do

- It doesn't run inside the wallet's own signing screen yet. A user who sends from another app isn't checked.
- It can't catch a first payment to an attacker whose address doesn't look like anyone you've paid.
- Seeker badges only exist on mainnet, so on devnet the badge comes from a real mainnet owner's address.
- It doesn't recover money that's already gone.

## What's next

- **Shared scam reports.** When one user's inbox finds a lookalike, every wallet using the API should block it, before it reaches anyone else.
- **Exchange deposit registry.** Exchanges publish their real deposit address patterns, so a lookalike of any exchange is caught even on the first payment.
- **Alerts.** A notification the moment a lookalike dusts your wallet, instead of finding out when you open the app.
- **Seed Vault and Seeker wallet integration**, so the check runs inside the signing screen itself.
- **Pay a Seeker owner by name.** Find a Seeker owner by their .skr name and check that the name and the Genesis Token point to the same wallet, so there's no address to copy at all.
- **Clean up.** Close empty and spam token accounts in one transaction and get the rent back.
- **A browser extension and iOS**, using the same API.

## Credits

Price and token data by [CoinGecko](https://www.coingecko.com/en/api). Built with the [Solana Mobile Expo Kit](https://github.com/solana-mobile) for the Long Tail hackathon (CoinGecko API x Superteam), Seeker Mobile Apps track.
