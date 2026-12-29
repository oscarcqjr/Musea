# Musea · Inventario de licencias

Revisión del 28 de diciembre de 2026 para el código fuente de Musea. Véase el [alcance y los avisos de terceros](../THIRD_PARTY.md). Se incluyen herramientas, dependencias transitivas y variantes de plataforma. Una entrada no demuestra que el componente se incluya en el producto compilado.

Se revisaron 235 entradas externas del [lockfile npm](../package-lock.json). En busboy 1.6.0 y streamsearch 1.1.0 se comprobó el texto MIT de sus archivos LICENSE porque faltaba el campo de licencia. Se excluyen los paquetes propios y enlaces de workspaces.

Para las 218 entradas externas de [Cargo.lock](../contracts/musea/Cargo.lock) se usaron 190 manifiestos locales y los metadatos de 28 versiones en crates.io. Se contrastaron los SHA-256 de los paquetes locales o las huellas del registro con el lockfile. Se conserva la notación original, también la barra de las antiguas expresiones duales. No se ha verificado cada archivo de terceros ni se han auditado sus binarios.

## npm

### 0BSD · 1

`tslib@2.9.1`.

### Apache-2.0 · 19

`@img/sharp-darwin-arm64@0.35.6`, `@img/sharp-darwin-x64@0.35.6`, `@img/sharp-freebsd-wasm32@0.35.6`, `@img/sharp-linux-arm64@0.35.6`, `@img/sharp-linux-arm@0.35.6`, `@img/sharp-linux-ppc64@0.35.6`.

`@img/sharp-linux-riscv64@0.35.6`, `@img/sharp-linux-s390x@0.35.6`, `@img/sharp-linux-x64@0.35.6`, `@img/sharp-linuxmusl-arm64@0.35.6`, `@img/sharp-linuxmusl-x64@0.35.6`, `@img/sharp-webcontainers-wasm32@0.35.6`.

`@stellar/js-xdr@5.0.0`, `@stellar/stellar-sdk@17.5.0`, `@stellar/varial-sdk@7.0.0`, `detect-libc@2.1.2`, `expect-type@1.4.0`, `sharp@0.35.6`.

`typescript@6.0.3`.

### Apache-2.0 AND LGPL-3.0-or-later · 3

`@img/sharp-win32-arm64@0.35.6`, `@img/sharp-win32-ia32@0.35.6`, `@img/sharp-win32-x64@0.35.6`.

### Apache-2.0 AND LGPL-3.0-or-later AND MIT · 1

`@img/sharp-wasm32@0.35.6`.

### BSD-3-Clause · 4

`ieee754@1.2.1`, `qs@6.17.2`, `smol-toml@1.9.1`, `source-map-js@1.3.0`.

### ISC · 9

`inherits@2.0.4`, `once@1.4.0`, `pg-int8@1.0.1`, `picocolors@1.1.1`, `semver@7.8.4`, `semver@7.8.6`.

`setprototypeof@1.2.0`, `split2@4.2.0`, `wrappy@1.0.2`.

### LGPL-3.0-or-later · 10

`@img/sharp-libvips-darwin-arm64@1.3.5`, `@img/sharp-libvips-darwin-x64@1.3.5`, `@img/sharp-libvips-linux-arm64@1.3.5`, `@img/sharp-libvips-linux-arm@1.3.5`, `@img/sharp-libvips-linux-ppc64@1.3.5`, `@img/sharp-libvips-linux-riscv64@1.3.5`.

`@img/sharp-libvips-linux-s390x@1.3.5`, `@img/sharp-libvips-linux-x64@1.3.5`, `@img/sharp-libvips-linuxmusl-arm64@1.3.5`, `@img/sharp-libvips-linuxmusl-x64@1.3.5`.

### MIT · 176

`@emnapi/runtime@1.11.3`, `@exodus/bytes@1.16.0`, `@img/colour@1.1.0`, `@jridgewell/resolve-uri@3.1.3`, `@jridgewell/sourcemap-codec@1.6.0`, `@jridgewell/trace-mapping@0.3.31`.

`@noble/ed25519@3.3.0`, `@noble/hashes@2.5.1`, `@oxc-project/types@0.163.0`, `@rolldown/binding-android-arm-eabi@1.5.1`, `@rolldown/binding-android-arm64@1.5.1`, `@rolldown/binding-darwin-arm64@1.5.1`.

`@rolldown/binding-darwin-x64@1.5.1`, `@rolldown/binding-freebsd-x64@1.5.1`, `@rolldown/binding-linux-arm-gnueabihf@1.5.1`, `@rolldown/binding-linux-arm64-gnu@1.5.1`, `@rolldown/binding-linux-arm64-musl@1.5.1`, `@rolldown/binding-linux-ppc64-gnu@1.5.1`.

`@rolldown/binding-linux-s390x-gnu@1.5.1`, `@rolldown/binding-linux-x64-gnu@1.5.1`, `@rolldown/binding-linux-x64-musl@1.5.1`, `@rolldown/binding-openharmony-arm64@1.5.1`, `@rolldown/binding-wasm32-wasi@1.5.1`, `@rolldown/binding-win32-arm64-msvc@1.5.1`.

`@rolldown/binding-win32-x64-msvc@1.5.1`, `@rolldown/pluginutils@1.1.2`, `@types/body-parser@2.2.0`, `@types/chai@5.2.3`, `@types/connect@3.4.38`, `@types/deep-eql@4.0.2`.

`@types/estree@1.0.11`, `@types/express-serve-static-core@5.1.5`, `@types/express@5.0.6`, `@types/http-errors@2.0.5`, `@types/json-schema@7.0.15`, `@types/multer@2.3.0`.

`@types/node@26.6.12`, `@types/pg@8.23.1`, `@types/qs@6.15.1`, `@types/range-parser@1.2.7`, `@types/react-dom@19.3.0`, `@types/react@19.3.4`.

`@types/send@1.2.1`, `@types/serve-static@2.2.0`, `@vitejs/plugin-react@6.3.1`, `@vitest/mocker@5.1.2`, `@vitest/spy@5.1.2`, `accepts@2.0.0`.

`agent-base@6.0.2`, `append-field@1.0.0`, `assertion-error@2.0.1`, `asynckit@0.4.0`, `axios@1.20.0`, `base64-js@1.5.1`.

`bignumber.js@11.1.5`, `body-parser@2.4.0`, `buffer@6.0.3`, `busboy@1.6.0`, `bytes@3.1.2`, `call-bind-apply-helpers@1.0.2`.

`call-bound@1.0.4`, `chai@6.3.0`, `combined-stream@1.0.8`, `commander@14.0.3`, `content-disposition@2.0.1`, `content-type@2.1.0`.

`cookie-signature@1.2.2`, `cookie@0.7.2`, `csstype@3.2.4`, `debug@4.4.3`, `delayed-stream@1.0.0`, `depd@2.0.0`.

`dunder-proto@1.0.1`, `ee-first@1.1.1`, `encodeurl@2.0.3`, `es-define-property@1.0.1`, `es-errors@1.3.0`, `es-module-lexer@2.3.2`.

`es-object-atoms@1.1.2`, `es-set-tostringtag@2.1.0`, `escape-html@1.0.3`, `estree-walker@3.0.3`, `etag@1.8.1`, `eventsource-parser@3.1.1`.

`eventsource@4.1.1`, `express-rate-limit@8.7.6`, `express@5.3.0`, `fdir@6.5.0`, `feaxios@0.0.23`, `finalhandler@2.1.1`.

`follow-redirects@1.16.3`, `form-data@4.0.7`, `forwarded@0.2.0`, `fresh@2.0.0`, `fsevents@2.3.3`, `function-bind@1.1.2`.

`get-intrinsic@1.3.0`, `get-proto@1.0.1`, `gopd@1.2.0`, `has-symbols@1.1.0`, `has-tostringtag@1.0.2`, `hasown@2.0.4`.

`http-errors@2.0.1`, `https-proxy-agent@5.0.1`, `iconv-lite@0.7.3`, `ip-address@10.7.8`, `ipaddr.js@1.9.1`, `is-promise@4.0.0`.

`is-retry-allowed@3.0.0`, `magic-string@1.5.3`, `math-intrinsics@1.1.0`, `media-typer@0.3.0`, `media-typer@1.1.1`, `merge-descriptors@2.0.0`.

`mime-db@1.52.0`, `mime-db@1.52.0`, `mime-db@1.54.0`, `mime-types@2.1.35`, `mime-types@2.1.35`, `mime-types@3.0.2`.

`ms@2.1.3`, `multer@2.5.0`, `nanoid@3.3.20`, `napi-windows-process-start-time@0.1.0`, `negotiator@1.1.0`, `object-inspect@1.14.0`.

`obug@3.0.0`, `on-finished@2.4.2`, `parseurl@1.3.3`, `path-to-regexp@8.4.2`, `pg-cloudflare@1.4.1`, `pg-connection-string@2.14.1`.

`pg-pool@3.14.0`, `pg-protocol@1.16.1`, `pg-types@2.2.0`, `pg@8.23.1`, `pgpass@1.0.5`, `picomatch@4.0.7`.

`postcss@8.5.35`, `postgres-array@2.0.0`, `postgres-bytea@1.0.1`, `postgres-date@1.0.7`, `postgres-interval@1.2.0`, `proxy-addr@2.0.8`.

`proxy-from-env@2.1.0`, `range-parser@1.3.0`, `raw-body@3.0.2`, `react-dom@19.3.1`, `react@19.3.1`, `rolldown@1.5.1`.

`router@2.3.0`, `safer-buffer@2.1.2`, `scheduler@0.28.0`, `send@1.2.1`, `serve-static@2.2.1`, `side-channel-list@1.0.1`.

`side-channel-map@1.0.1`, `side-channel-weakmap@1.0.2`, `side-channel@1.1.1`, `statuses@2.0.2`, `std-env@4.3.0`, `streamsearch@1.1.0`.

`tinybench@6.2.6`, `tinyexec@1.6.0`, `tinyglobby@0.2.17`, `toidentifier@1.0.1`, `type-is@1.6.18`, `type-is@2.1.0`.

`uint8array-extras@1.6.0`, `undici-types@8.9.0`, `unpipe@1.0.0`, `vary@1.1.2`, `vite@8.4.5`, `vitest@5.1.2`.

`why-is-node-running@3.2.1`, `xtend@4.0.2`.

### MPL-2.0 · 12

`lightningcss-android-arm64@1.33.0`, `lightningcss-darwin-arm64@1.33.0`, `lightningcss-darwin-x64@1.33.0`, `lightningcss-freebsd-x64@1.33.0`, `lightningcss-linux-arm-gnueabihf@1.33.0`, `lightningcss-linux-arm64-gnu@1.33.0`.

`lightningcss-linux-arm64-musl@1.33.0`, `lightningcss-linux-x64-gnu@1.33.0`, `lightningcss-linux-x64-musl@1.33.0`, `lightningcss-win32-arm64-msvc@1.33.0`, `lightningcss-win32-x64-msvc@1.33.0`, `lightningcss@1.33.0`.

## Cargo

### (MIT OR Apache-2.0) AND Unicode-3.0 · 1

`unicode-ident@1.0.27`.

### Apache-2.0 · 17

`bytes-lit@0.0.5`, `crate-git-revision@0.0.6`, `escape-bytes@0.1.1`, `indexmap-nostd@0.4.0`, `soroban-builtin-sdk-macros@26.1.4`, `soroban-env-common@26.1.4`.

`soroban-env-guest@26.1.4`, `soroban-env-host@26.1.4`, `soroban-env-macros@26.1.4`, `soroban-ledger-snapshot@26.1.1`, `soroban-sdk-macros@26.1.1`, `soroban-sdk@26.1.1`.

`soroban-spec-rust@26.1.1`, `soroban-spec@26.1.1`, `stellar-strkey@0.0.13`, `stellar-strkey@0.0.16`, `stellar-xdr@26.0.1`.

### Apache-2.0 / MIT · 1

`fnv@1.0.7`.

### Apache-2.0 OR MIT · 30

`autocfg@1.5.2`, `base16ct@0.2.0`, `base64ct@1.8.3`, `const-oid@0.9.6`, `crypto-bigint@0.5.5`, `ctor-proc-macro@0.0.6`.

`ctor@0.5.0`, `der@0.7.10`, `dtor-proc-macro@0.0.6`, `dtor@0.1.1`, `ecdsa@0.16.9`, `ed25519@2.2.3`.

`elliptic-curve@0.13.8`, `equivalent@1.0.3`, `indexmap@1.9.3`, `indexmap@2.15.0`, `k256@0.13.4`, `keccak@0.1.6`.

`p256@0.13.2`, `pin-project-lite@0.2.19`, `pkcs8@0.10.2`, `portable-atomic-util@0.2.8`, `portable-atomic@1.15.0`, `primeorder@0.13.6`.

`rfc6979@0.4.0`, `sec1@0.7.3`, `signature@2.2.0`, `spki@0.7.3`, `zeroize@1.9.2`, `zeroize_derive@1.5.0`.

### Apache-2.0 WITH LLVM-exception · 2

`wasmparser-nostd@0.100.2`, `wasmparser@0.116.1`.

### Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT · 1

`wasi@0.11.1+wasi-snapshot-preview1`.

### BSD-2-Clause OR Apache-2.0 OR MIT · 2

`zerocopy-derive@0.8.66`, `zerocopy@0.8.66`.

### BSD-3-Clause · 4

`curve25519-dalek@4.1.4`, `curve25519-dalek@5.1.1`, `ed25519-dalek@2.2.0`, `subtle@2.6.1`.

### MIT · 23

`darling@0.20.11`, `darling@0.24.1`, `darling_core@0.20.11`, `darling_core@0.24.1`, `darling_macro@0.20.11`, `darling_macro@0.24.1`.

`data-encoding@2.11.1`, `educe@0.6.0`, `enum-ordinalize-derive@4.4.2`, `enum-ordinalize@4.4.2`, `generic-array@0.14.9`, `libm@0.2.16`.

`schemars@0.8.22`, `schemars@0.9.0`, `schemars@1.2.3`, `slab@0.4.12`, `spin@0.9.9`, `stellar-contract-utils@0.7.3`.

`stellar-governance@0.7.3`, `stellar-tokens@0.7.3`, `strsim@0.11.1`, `tokio@1.55.0`, `zmij@1.0.23`.

### MIT OR Apache-2.0 · 107

`ahash@0.8.17`, `allocator-api2@0.2.22`, `android_system_properties@0.1.7`, `arbitrary@1.3.2`, `ark-bls12-381@0.5.0`, `ark-bn254@0.5.0`.

`ark-ec@0.5.0`, `ark-ff-asm@0.5.0`, `ark-ff-macros@0.5.0`, `ark-ff@0.5.0`, `ark-poly@0.5.0`, `ark-serialize-derive@0.5.0`.

`ark-serialize@0.5.0`, `arrayvec@0.7.9`, `base64@0.22.1`, `base64@0.23.1`, `block-buffer@0.10.4`, `block-buffer@0.12.3`.

`bumpalo@3.20.4`, `cc@1.16.0`, `cfg-if@1.0.5`, `chrono@0.4.46`, `core-foundation-sys@0.8.7`, `cpufeatures@0.2.17`.

`cpufeatures@0.3.2`, `crypto-common@0.1.6`, `crypto-common@0.2.2`, `deranged@0.5.9`, `digest@0.10.7`, `digest@0.11.3`.

`dyn-clone@1.0.20`, `either@1.19.0`, `ethnum@1.5.3`, `find-msvc-tools@0.1.18`, `futures-core@0.3.34`, `futures-task@0.3.34`.

`futures-util@0.3.34`, `getrandom@0.2.17`, `getrandom@0.4.4`, `hash32@0.3.1`, `hashbrown@0.12.3`, `hashbrown@0.15.5`.

`hashbrown@0.17.2`, `heapless@0.8.0`, `heck@0.5.0`, `hex-literal@0.4.1`, `hex@0.4.3`, `hmac@0.12.1`.

`hybrid-array@0.4.16`, `iana-time-zone-haiku@0.1.2`, `iana-time-zone@0.1.65`, `itertools@0.13.0`, `itoa@1.0.19`, `js-sys@0.3.108`.

`libc@0.2.192`, `log@0.4.35`, `macro-string@0.1.4`, `num-bigint@0.4.8`, `num-conv@0.2.2`, `num-derive@0.4.2`.

`num-integer@0.1.47`, `num-traits@0.2.19`, `once_cell@1.21.4`, `paste@1.0.15`, `powerfmt@0.2.1`, `ppv-lite86@0.2.21`.

`prettyplease@0.2.37`, `proc-macro2@1.0.112`, `quote@1.0.47`, `rand@0.8.8`, `rand_chacha@0.3.1`, `rand_core@0.6.4`.

`ref-cast-impl@1.0.27`, `ref-cast@1.0.27`, `rustc_version@0.4.1`, `rustversion@1.0.23`, `semver@1.0.28`, `serde@1.0.230`.

`serde_core@1.0.230`, `serde_derive@1.0.230`, `serde_json@1.0.157`, `serde_with@3.25.0`, `serde_with_macros@3.25.0`, `sha2@0.10.9`.

`sha3@0.10.9`, `shlex@2.0.1`, `smallvec@1.16.7`, `stable_deref_trait@1.2.1`, `static_assertions@1.1.0`, `syn@2.0.119`.

`syn@3.0.10`, `thiserror-impl@1.0.69`, `thiserror@1.0.69`, `time-core@0.1.9`, `time-macros@0.2.32`, `time@0.3.55`.

`typenum@1.20.1`, `wasm-bindgen-macro-support@0.2.131`, `wasm-bindgen-macro@0.2.131`, `wasm-bindgen-shared@0.2.131`, `wasm-bindgen@0.2.131`, `windows-core@0.62.2`.

`windows-implement@0.60.2`, `windows-interface@0.59.3`, `windows-link@0.2.1`, `windows-result@0.4.1`, `windows-strings@0.5.1`.

### MIT OR Apache-2.0 OR BSD-1-Clause · 2

`fiat-crypto@0.2.9`, `fiat-crypto@0.3.0`.

### MIT OR Apache-2.0 OR LGPL-2.1-or-later · 1

`r-efi@7.2.0`.

### MIT/Apache-2.0 · 12

`ark-std@0.5.0`, `bs58@0.5.1`, `curve25519-dalek-derive@0.1.1`, `derive_arbitrary@1.3.2`, `downcast-rs@1.2.1`, `ff@0.13.1`.

`group@0.13.0`, `ident_case@1.0.1`, `soroban-wasmi@0.31.1-soroban.20.0.1`, `version_check@0.9.5`, `wasmi_arena@0.4.1`, `wasmi_core@0.13.0`.

### Unlicense OR MIT · 12

`byteorder@1.5.1`, `jiff-core@0.1.8`, `jiff-core@1.1.1`, `jiff-static@0.2.46`, `jiff-static@1.1.1`, `jiff-tzdb-platform@0.1.3`.

`jiff-tzdb-platform@1.0.0`, `jiff-tzdb@0.1.10`, `jiff-tzdb@1.0.0`, `jiff@0.2.46`, `jiff@1.1.1`, `memchr@2.8.4`.

### Zlib OR Apache-2.0 OR MIT · 1

`tinyvec@1.13.3`.

### Zlib OR MIT OR Apache-2.0 · 2

`cfg_eval@0.1.2`, `visibility@0.1.1`.
