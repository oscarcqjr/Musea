# Musea · The Garden of the Muses

Discover digital artists, support an individual work with test XLM, and collect a primary edition while keeping the artist credited. Musea is a local hackathon prototype for **Stellar Testnet only**. The interface is in Spanish. [Guía en español](README.es.md) · [Judge walkthrough and evidence](docs/JUDGES.md)

**v1.0.0-hackathon** · [Release scope and verification](docs/RELEASE.md) · [Dependency risk acceptance](docs/DEPENDENCIES.md)

## Run the local demo

Use a **non-root** account on Ubuntu 24.04 x86-64 (tested under WSL2). Keep the checkout in the Linux filesystem, outside /mnt/c. Use Node **26.14.0** and npm **11.21.3** as the reference pair. The manifests accept later compatible releases within those major versions. Check both versions before installing. Windows PowerShell, macOS and ARM are outside the verified setup.

From the repository root, with internet access, Bash, curl, GNU tools, dpkg-deb and current Ubuntu apt indexes, run once:

```bash
node -v
npm -v
export npm_config_cache="$PWD/.npm-cache"
npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund
bash scripts/install-pg.sh
```

Use the committed lockfile. Keep optional native packages for Sharp and Vite. The [npm ci command](https://docs.npmjs.com/cli/v11/commands/npm-ci/) replaces node_modules. Use a fresh checkout. The PostgreSQL helper verifies package hashes against apt metadata and extracts PostgreSQL 16 under ~/.local/share/musea/pgsql without sudo. The exact patch follows the Ubuntu index. The reference installation used 16.16.

**Every launch, including the first**

```bash
npm run demo
```

Open [localhost:5173](http://localhost:5173/) after Vite prints the URL. No wallet, account, environment file, database password, Rust installation or contract deployment is required for the public tour.

The launcher starts a private Unix-socket cluster, compiles the API, checks and applies SQL migrations, inserts missing samples and starts Express and Vite. It keeps data in ~/.local/share/musea/demo across restarts and checkouts under the same OS account. For a genuinely empty run use a fresh Linux user. The default developer cluster remains separate. Ctrl+C stops both application servers. Stop the demo database separately with `npm run demo -- stop` after tests.

### If port 3000 or 5173 is busy

The launcher checks Express (127.0.0.1) and Vite (localhost) before starting PostgreSQL, compiling or migrating. If either address is already in use, it reports the conflict and exits. Existing processes stay running. To start a second instance, choose two distinct free ports and run:

```bash
MUSEA_API_PORT=3397 MUSEA_WEB_PORT=5197 npm run demo
```

Open [localhost:5197](http://localhost:5197/) and replace 5173 with 5197 in every browser link and curl command below and in the judge guide. Vite forwards /api to 3397. The variables apply only to this launch. Keep localhost for wallet origin checks and use a separate browser profile for a second instance because cookies share the hostname across ports.

Check listeners with `ss -ltn`. Use decimal ports 1–65535 without leading zeros. The examples are suggestions. Another process can take a port between this check and startup. If that happens, choose another pair and retry. The test and stop commands skip the port check.

## Check the result

From a second shell in the same checkout:

```bash
curl -fsS http://localhost:5173/api/health
curl -fsS http://localhost:5173/api/artworks
npm run demo -- test
npm run typecheck
npm run build
```

Expect an ok status and six demo works on first launch. The catalog query checks persistence. The health endpoint only confirms the API process. The test command runs Vitest against the separate musea_test database in the demo cluster. Use the [judge guide](docs/JUDGES.md) for expected screens, contract tests, security findings, limitations and transaction verification.

## Troubleshooting

- **Package unavailable or checksum mismatch** — refresh Ubuntu package indexes with your system administrator, then retry the helper. Never bypass the checksum. Missing system libraries can be diagnosed with `ldd ~/.local/share/musea/pgsql/usr/lib/postgresql/16/bin/postgres`. The helper expects Ubuntu system libraries and does not update existing installations.
- **Database unavailable** — check `MUSEA_DEMO=1 bash scripts/pg.sh status` and inspect ~/.local/share/musea/demo/postgres.log locally. Keep the home path short for Unix sockets. Leave MUSEA_DEV_DB and MUSEA_TEST_DB unset. Preserve existing data and migration files on checksum errors.
- **Missing native package** — check architecture and npm settings, then repeat the documented install in a clean checkout. Avoid copying dependencies across operating systems.

## Code and scope

React and Vite in [apps/web](apps/web) proxy /api to [Express](apps/api/src). PostgreSQL stores profiles, images, private receipts and immutable NFT snapshots. [SQL migrations](db/migrations) and [demo seed](db/seed) are versioned. Varial signs locally. The API verifies Testnet payments independently. The [Soroban contract](contracts/musea) settles primary sales atomically.

The [technical notes](docs/CONFIGURACION.md), [visual credits](docs/JARDIN.md), [decisions](docs/DECISIONS.md) and [evidence log](docs/EVIDENCE.md) are in Spanish. Font licenses ship with the [local font files](apps/web/public/jardin/fonts). Keep this development setup on localhost.

## License

Musea's original code and associated software documentation are licensed under the [MIT License](LICENSE). Third-party packages and fonts retain their own licenses. Artwork, user content, logos and branding are outside this grant. See [scope and third-party notices](THIRD_PARTY.md) and the [dependency inventory](docs/LICENSE_INVENTORY.md). The earlier v1.0.0-hackathon tag predates this license file.
