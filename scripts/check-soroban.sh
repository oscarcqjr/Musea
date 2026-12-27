#!/usr/bin/env bash
# Verifica el contrato sin claves, sin descargar paquetes y sin enviar operaciones.
# Interrumpir ante errores de compilación, rutas o variables obligatorias.
set -euo pipefail
# Resolver el repositorio desde la ubicación del script.
cd "$(dirname "$0")/.."
# Reutilizar el entorno aislado de WSL cuando exista.
cache="$PWD/.npm-cache/soroban"
# Un clon limpio también puede utilizar las herramientas del PATH y la caché estándar.
if [[ -x "$cache/tool/bin/cargo" && -x "$cache/stellar" ]]; then
  # Dar prioridad al compilador y al enlazador locales exclusivamente durante esta verificación.
  # El adaptador de GCC utiliza S para resolver las rutas del enlazador aislado.
  export S="$cache"
  export PATH="$cache/tool/bin:$cache:$PATH"
  # No escribir artefactos en el código fuente.
  export CARGO_HOME="$cache/cargo" CARGO_TARGET_DIR="$cache/target"
  # Permitir al compilador C local resolver sus bibliotecas auxiliares.
  export LD_LIBRARY_PATH="$cache/sys/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi
# Aislar el manifiesto del proyecto npm.
cd contracts/musea
# Mantener la ejecución reproducible aun sin acceso a la red.
export CARGO_NET_OFFLINE=true CARGO_BUILD_JOBS=3
# Mostrar versiones para comparar con la documentación.
rustc --version
# Comprobar el gestor de dependencias.
cargo --version
# Identificar la versión del ensamblador de contratos.
stellar --version
# Ejecutar en el host de prueba sin modificar Cargo.lock.
cargo test --lib --locked
# Generar el artefacto de contrato con la CLI oficial, sin desplegar.
stellar contract build --locked
# Identificar los bytes a revisar antes de solicitar la autorización de despliegue.
sha256sum "${CARGO_TARGET_DIR:-target}/wasm32v1-none/release/musea.wasm"
