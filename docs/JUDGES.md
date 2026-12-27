# Musea · Judge walkthrough

This guide separates what a fresh checkout can reproduce from earlier Testnet activity. Start with the [setup instructions](../README.md). No transaction is required to follow this guide.

If the [alternate port instructions](../README.md#if-port-3000-or-5173-is-busy) are used, replace 5173 in the links and commands below with the selected web port.

## Two-minute public tour

1. Open the gallery. Select **Marea interior**, follow **Alma Ríos** to her gallery, then reload. Return to the feed and use **Ver más obras**. The six original SVGs belong to three fictional profiles, including [one empty gallery](http://localhost:5173/artistas/10000000-0000-4000-8000-000000000003). Sample works cannot receive payments.
2. Open **Mecenas de Musea**. Compare the historical and UTC monthly views. Empty rankings are expected. Only confirmed donations qualify, participation is voluntary and public metrics require consent. NFT purchases never count.
3. Read the [recorded sale](#verify-the-recorded-sale) and compare the transaction with the ledger. A clean database contains no private receipts, signed sessions, real donor messages or NFT ownership records. No sample sales are inserted.

## What a signed-in demonstration requires

The following steps describe the operator's walkthrough with existing accounts. They are optional and require personal consent for every signature and submission.

- Two distinct funded, single-signer classic Stellar Testnet accounts and Varial in the browser. Never enter a secret key into Musea. Login signs a short-lived SEP-53 message. The server checks the signature and account, atomically consumes the challenge and issues a 30-minute session.
- The artist creates a profile and publishes an authorized JPEG, PNG or WebP. Uploads are limited to 5 MiB, 4096 pixels per side and 12 million pixels, then re-encoded. A second account opens that work and reviews the recipient, amount and network fee. Stop before signing for a read-only walkthrough.
- A confirmed 0.1–100 XLM direct payment has no Musea fee. The server checks Horizon before recording the receipt. Participants can reopen receipts in the profile and print them. One private message is available to the donor for each individual payment of at least 10 XLM. Earlier donation hashes are abbreviated in the [evidence log](EVIDENCE.md) for privacy. They cannot be independently replayed from the public repository. The operator can show a redacted receipt and its verification result with consent.
- The demo launcher intentionally ignores local NFT settings. The operator uses the regular development environment with its own PostgreSQL data and `npm run dev`. The ignored root file .env.nft.local holds only MUSEA_NFT_CONTRACT, MUSEA_NFT_WASM_SHA256, MUSEA_NFT_ADMIN and MUSEA_NFT_TREASURY. The last two are independently approved public addresses. Never derive trusted configuration solely from an RPC response. The [operator guide](BLOQUE_5.md) covers certification, minting and listing.
- **Mi colección** verifies current ownership from the contract for locally indexed works. **Obras creadas** retains creator attribution. Copying an ID cannot recover absent artwork bytes, metadata or local profiles. A token conveys no automatic copyright transfer. Only primary fixed-price sales are implemented.

## Verify the recorded sale

The following read-only endpoint works even with the market disabled. It needs internet access. It checks the Testnet passphrase, looks up the transaction via RPC and recomputes its hash from the envelope.

```bash
curl -fsS http://localhost:5173/api/nft/transactions/f47b75432d6aa06b336f636d068849a3ab40d449668e395525092517a29ab575
```

Look for SUCCESS, ledger 6465007 and 76,809 stroops in fees. For an independent lookup, send this read-only query from a terminal:

```bash
curl -fsS https://soroban-testnet.stellar.org -H 'Content-Type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"getTransaction","params":{"hash":"f47b75432d6aa06b336f636d068849a3ab40d449668e395525092517a29ab575"}}'
```

Compare the [purchase](https://stellar.expert/explorer/testnet/tx/f47b75432d6aa06b336f636d068849a3ab40d449668e395525092517a29ab575), [mint](https://stellar.expert/explorer/testnet/tx/3bb58513671a56455319f745aa86874de1d379cd924da66942d912e98af2b3a7) and [contract creation](https://stellar.expert/explorer/testnet/tx/e290fc1ae88812ec9d1fae14d0ce8989973cf03274454b73749cbd7c455df321). RPC retention, explorer indexing, archival and Testnet resets may limit verification. An absent record is inconclusive. Never resend a payment to obtain evidence.

- Contract `CB5IGXAZ745MVUV2A7E5WD2KWYSBRPCOSTNA2HPJXEFXVWFQXBUO6PTG`
- Wasm SHA-256 `2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7`
- NFT 1 sold for 999 test XLM. The recorded SAC transfer events split 969.03 net and 29.97 commission at 3%. The seller also controlled the treasury address and the buyer was the administrator. Both credits reached one account. Separate destinations were tested locally. The transaction status endpoint alone does not decode those economic events. See [N01](EVIDENCE.md#n01--revisión-económica-del-nft-1-en-testnet).

## Optional local contract verification

With Rust and Cargo 1.101.0, the wasm32v1-none target, a C linker and headers, and Stellar CLI 30.1.0 available, populate the Cargo cache once and run the offline checks from the root:

```bash
cargo fetch --locked --manifest-path contracts/musea/Cargo.toml
bash scripts/check-soroban.sh
```

Compare the printed digest above. These tests use a local host and cover authorization and rollback. No wallet or deployment is needed. The OpenZeppelin review covered parts of an earlier library version. The [scope comparison](BLOQUE_5.md#límites-de-la-revisión-de-seguridad) does not establish an independent audit of Musea.

## Release limitations

- Local development servers, host-based cookies, per-process rate limiting and private PostgreSQL peer authentication assume a trusted workstation. Do not expose the ports or use real funds. No production hardening, public hosting, backup service or guaranteed metadata availability is included.
- The [npm review](DEPENDENCIES.md) covers four affected packages and three advisories. The reviewed application paths did not show the required conditions. The dependencies remain flagged. No fixes have been applied.
- Test doubles exercise signing boundaries and errors. The automated suite never proves fresh wallet consent or a live sale. No adoption metrics are inferred from fixtures or operator activity.

## Reproduction check

On 27 December 2026 a temporary source snapshot without node_modules, compiled output, local configuration or database files passed the setup checks on the same Ubuntu host. The documented npm ci command ran with the additional --offline flag using existing cached downloads. It installed 184 packages and preserved the lockfile. Four cached Ubuntu packages were checked against apt SHA-256 metadata and extracted to a new private location. PostgreSQL 16.16 initialized a new cluster. Both databases recorded eight migrations. Two launches retained six works. Chromium opened an artwork, followed its artist and reloaded the gallery. All 44 Vitest tests, type checks and the production build passed.

This verifies a clean installation with cached inputs. It does not verify live package downloads, a remote clone, another OS, live wallet signatures or new transactions. The smoke test reused an existing local Chromium installation.

The optional contract check also passed all 13 host tests with cached Cargo sources and a fresh target directory. The rebuilt Wasm matched the recorded SHA-256.
