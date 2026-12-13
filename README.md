# Doublecheck

Doublecheck checks a Solana recipient before you send, on the Seeker and any Android phone with a Mobile Wallet Adapter wallet.

Address poisoning works by planting a lookalike address in a wallet's history, often with a dust transfer or a fake USDT token, so that the victim copies it on the next payment. Doublecheck reads the sender's own payment history, prices every token with CoinGecko, and stops the send when the recipient imitates someone they have paid, planted itself with a fake or worthless token, or the amount is far out of line.

Work in progress for the Long Tail hackathon (CoinGecko API x Superteam), Seeker Mobile Apps track.

## Layout

- `app/`, `components/`, `features/`: the Expo app (Solana Mobile Expo Kit).
- `server/`: the checking API, deployed on Vercel, so the CoinGecko key never ships in the APK.
- `.github/workflows/android.yml`: builds the release APK, publishes it as the `latest` release, and runs the wallet flow on an emulator.

## Build locally

```bash
npm install
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
```
