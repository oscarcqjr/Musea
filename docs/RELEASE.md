# Musea · v1.0.0-hackathon

This local Stellar Testnet release candidate builds on v0.2.0. The release identifier refers to the planned Git tag. The private npm package and Rust crate versions remain unchanged.

## What judges can verify

The Garden of the Muses redesign preserves the artist and collector workflows. The release adds a separate demo database, coordinated server startup and an English [judge walkthrough](JUDGES.md). The clean demo includes three fictional profiles and six original works. It contains no real user records, payments or NFT snapshots.

Follow the [one-time setup](../README.md#run-the-local-demo) on Ubuntu 24.04 x86-64. Run `npm run demo` and open http://localhost:5173/. Run the following from a second terminal in the repository root.

```bash
curl -fsS http://localhost:5173/api/health
curl -fsS http://localhost:5173/api/artworks
npm run demo -- test
npm run typecheck
npm run build
```

Stop the app with Ctrl+C, then run `npm run demo -- stop`. After publication, compare the output of `git rev-parse HEAD` and `git rev-parse 'v1.0.0-hackathon^{commit}'` in a clean checkout of the tag. Both should identify the same commit.

## Evidence and boundaries

- [Clean local rehearsal](EVIDENCE.md#instalación-limpia-con-caché) used cached npm and Ubuntu packages, fresh PostgreSQL data and eight migrations per database. Two starts, browser navigation, 44 Vitest tests, type checks and production build passed. The subsequent [port regression check](EVIDENCE.md#puertos-alternativos-de-la-demo) passed all 45 tests, type checks and build. Remote downloads and other systems remain unverified.
- [Contract checks](JUDGES.md#optional-local-contract-verification) passed 13 local host tests. The rebuilt Wasm matched SHA-256 `2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7`.
- [Recorded NFT 1 purchase](JUDGES.md#verify-the-recorded-sale) reached Testnet ledger 6465007. The seller and treasury shared a destination. Use the read-only verification instructions while RPC history is available. Neither the clean demo nor the automated tests repeat the sale.
- [Donation evidence](EVIDENCE.md#bloque-3--verificación-de-pagos-existentes-y-recibos) uses abbreviated references for privacy. A clean checkout cannot independently identify those payments or recover private receipts.
- [Open security findings](DEPENDENCIES.md) cover three advisories across four packages. Acceptance is limited to this hackathon. Mainnet remains blocked. No independent security audit of Musea is claimed.
- The [visual guide](JARDIN.md) records artwork origins and font attribution. The v1.0.0-hackathon tag predates the root MIT license. Consult the license files of the revision you use. GitHub publication and hackathon submission require separate owner actions.
