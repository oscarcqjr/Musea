# Musea · License scope and third-party notices

The [MIT license](LICENSE) covers Musea's original software, including the application, stylesheets, scripts, tests, SQL, configuration, original smart contract code and accompanying software documentation. Keep the copyright and permission notice with copies or substantial portions. Third-party material retains its own terms, including where it appears inside a source file.

## Visual material

- No license to artwork, uploaded content, names, logos or other brand assets is granted by the software license. This includes the inline Ionic column mark, demo compositions, badge illustrations, decorative SVGs and the AI-generated cover. See [visual credits](docs/JARDIN.md). Obtain any necessary permissions separately. NFT ownership does not itself confer copyright.
- The four local font families remain under the [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/). Keep the WOFF2 files with their original notices for [Cinzel](apps/web/public/jardin/fonts/cinzel-OFL.txt), [Cormorant Garamond](apps/web/public/jardin/fonts/cormorantgaramond-OFL.txt), [Inter](apps/web/public/jardin/fonts/inter-OFL.txt) and [Lora](apps/web/public/jardin/fonts/lora-OFL.txt). Do not sell fonts on their own. Respect reserved font names, including Lora, when modifying fonts. The OFL does not require the app to adopt the OFL.

## Scope of the dependency review

The [inventory](docs/LICENSE_INVENTORY.md) covers package declarations in the two lockfiles, including development and platform-specific packages. The repository distributes source and references dependencies that users install separately. It does not track node_modules, Cargo sources, compiled browser bundles, libvips binaries, PostgreSQL binaries or contract Wasm. No reviewed declaration requires replacing MIT for Musea's own source in this distribution.

The inventory is not a substitute for the underlying licenses. It does not identify every component embedded in prebuilt packages. For each separate distribution, including browser assets served to users, native packages, containers and Wasm, examine what is actually included and supply the required licenses, copyright notices, attribution and any required source or relinking materials with that distribution. Do not assume this source review clears a compiled artifact or an earlier deployment.

## Redistribution checklist

- **MIT, ISC and BSD family.** Follow each component's notice, disclaimer and endorsement terms. React, React DOM, Express, pg, Vite, Vitest and OpenZeppelin stellar-tokens are examples under MIT. Preserve separate notices for embedded components.
- **[Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).** Include the license, retain applicable attribution and NOTICE text and mark modified upstream files. This applies to components such as the Stellar and Varial SDKs, Soroban SDK, Sharp and TypeScript. Preserve the Stellar SDK LICENSE including the base58 MIT notice and Varial's NOTICE.md including embedded library credits. Keep any applicable LLVM exceptions and [Unicode notices](https://www.unicode.org/license.txt).
- **[MPL 2.0](https://www.mozilla.org/en-US/MPL/2.0/FAQ/).** Lightning CSS and its platform packages use file-level copyleft. If distributing covered executables, make the corresponding covered source available under MPL and tell recipients where to obtain it. Using the compiler does not by itself place Musea's CSS under MPL.
- **[LGPL 3.0 or later](https://spdx.org/licenses/LGPL-3.0-or-later.html).** Sharp's native libvips packages have separate terms. If bundling the library or a combined work, review LGPL sections 4–5 and incorporated GPL requirements. Preserve notices and license texts, supply required source, allow modification and reverse engineering for debugging those changes, and support suitable library replacement or relinking as applicable. Inspect the platform package's README and versions.json for additional codec and library licenses. Windows and Wasm variants can combine several licenses.
- **Multiple licenses.** Follow every applicable term joined by AND. For OR choose a permitted alternative and document it when distributing. In particular, unicode-ident also requires Unicode-3.0. A dependency's alternative license does not change Musea's own grant.

This review applies to the source snapshot described in the inventory. Recheck after changes to dependencies, assets or packaging. The immutable v1.0.0-hackathon tag did not include the root MIT license.
