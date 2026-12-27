# Musea dependency review · 27 December 2026

This review covers the npm lockfile, the observed Express startup and the Vite production module graph. It is a defensive assessment of published advisories. It is not a penetration test or a security certification.

## Why four packages correspond to three advisories

Run `npm audit --package-lock-only --ignore-scripts --json` and `npm ls axios semver` from the repository root. npm groups advisories by package and propagates risk to packages that require affected versions. The observed report listed four packages. Two are parents with no additional CVE in this report.

- **High** — axios 1.20.0 and its parent @stellar/stellar-sdk 17.5.0. The parent pins this exact version. Axios has one high and one moderate advisory.
- **Moderate** — semver 7.8.4 and its parent @stellar/varial-sdk 7.0.0. The parent pins this exact version. The separate semver 7.8.6 used by sharp 0.35.6 contains the published fix.

## Conditions and relevance

### Axios 1.20.0 · high · CVE-2026-139876

[GHSA-6746-99mh-37fc](https://github.com/advisories/GHSA-6746-99mh-37fc) covers releases from 1.7.6 up to 1.21.0 exclusive. An independent prototype pollution issue, the Axios fetch adapter and a real abort signal must coincide. Signal cleanup can then raise an unhandled exception and potentially terminate a Node process. The advisory does not establish arbitrary code execution by itself.

Musea uses the default Stellar RPC transport and native fetch for Horizon. The default SDK fetch client is distinct from the Axios fetch adapter. No Axios module appeared in the observed server startup or production web graph. No applicable call path was identified. The first patched release is 1.21.0, which still falls within the following advisory.

### Axios 1.20.0 · moderate · CVE-2026-144616

[GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r) affects the 1.x line before 1.22.0. In a browser, a slash-only Axios base URL combined with attacker control over the beginning of the request path can defeat the intended destination restriction. Requests and default authorization headers could reach an unintended host.

No such Axios configuration was found. The web app uses fetch for same-origin API calls. Stellar endpoints are absolute Testnet URLs selected by the application. The first 1.x release addressing both listed Axios issues is 1.22.0.

### semver 7.8.4 · moderate · CVE-2026-137201

[GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) affects the 7.x line before 7.8.6. Synchronous range parsing can consume excessive CPU when an application accepts unbounded, untrusted version ranges. Comparing individual versions does not trigger this issue.

No Musea route passes user data to a version range parser. Varial's installed source references semver in a package test that compares individual versions. The production browser build contains Varial's prebuilt entry, with no separate semver module. The observed API loaded only Sharp's patched copy. No applicable call path was identified.

## Evidence and limits

The isolated install used the committed lockfile. We inspected the SDK exports and the ESM http-client entry, recorded module URLs during import of apps/api/dist/app.js with Node module hooks, and inspected the modules of every output chunk in a second in-memory Vite build. Both graphs included the SDK fetch client. Neither resolved an installed module from the parent checkout. All 47 observed semver module URLs on the server belonged to Sharp's nested copy.

Bundled third-party code may contain inlined dependencies. The module graph is not a proof of absence across every future dynamic import, extension release or configuration. The review did not audit the wallet extension, the operating system or Cargo advisories. No exploit was attempted. Findings remain open in the lockfile.

## Temporary acceptance and mandatory remediation

The owner accepted these unresolved findings only for the local Stellar Testnet hackathon demo of v1.0.0-hackathon. Acceptance expires at the end of the hackathon and does not transfer to any subsequent release. Reassess immediately if a new exposure is found, dependencies change or the demo is made accessible beyond localhost.

**Mainnet is blocked.** Before any Mainnet release, remediate all three advisories in the resolved dependency tree, repeat the review against current advisories, retain evidence of regression tests and obtain a separate security and release decision. Closing these findings alone does not authorize another network or a production deployment.

## Proposed remediation pending owner approval

1. Prefer SDK releases that explicitly support fixed dependencies. Check release notes, browser compatibility, Varial message and transaction signing interfaces, RPC behavior and lockfile changes before adoption.
2. If upstream fixes are unavailable, consider narrowly scoped npm overrides for the two parent packages, evaluating axios 1.22.0 and semver 7.8.6 as minimum fixes for these advisories. These versions depart from vendor pins. Check current advisories and compatibility before selecting exact versions. Overrides can affect transport behavior and SDK builds even if today's code paths appear unused.
3. npm proposed downgrading Stellar SDK to 15.0.0 and offered no automatic Varial fix. Avoid the major downgrade. It risks breaking current imports, transaction handling and contract integration.
4. After approval, retest from a clean install, repeat the audit and module checks, run type checks, builds and both suites, and verify wallet interoperability under separate personal authorization. Until then, keep the demo local, use Testnet only and avoid switching to Axios or accepting untrusted version ranges.

No dependency, SDK or lockfile change was applied in this review.
