#!/usr/bin/env bash
# Prepara una demostración local persistente con su propio clúster, sin usar las cuentas del operador.
# Detener el arranque ante el primer error para evitar un catálogo a medio preparar.
set -euo pipefail
# Resolver todas las rutas relativas desde la raíz del proyecto.
cd "$(dirname "$0")/.."
# El controlador de PostgreSQL y el supervisor reconocerán el entorno aislado.
export MUSEA_DEMO=1
# Usar exactamente el mismo socket para migraciones, carga, API y pruebas.
export MUSEA_PG_SOCKET="$HOME/.local/share/musea/demo/socket"
# Descartar referencias heredadas a la instancia de desarrollo solo en este proceso y sus hijos.
unset MUSEA_NFT_CONTRACT MUSEA_NFT_WASM_SHA256 MUSEA_NFT_ADMIN MUSEA_NFT_TREASURY
# Usar el origen local del puerto elegido y arrancar la API en la base de demostración.
unset MUSEA_ORIGIN VITEST
# Aceptar solo las acciones documentadas antes de crear archivos o iniciar servicios.
case "${1:-start}" in
  # Delegar la parada solo al clúster de demostración y devolver su estado.
  stop) exec bash scripts/pg.sh stop ;;
  # Continuar con los requisitos comunes de ambas acciones.
  start|test) ;;
  # Un argumento desconocido no debe arrancar ningún servicio.
  *) echo 'Usage: npm run demo [-- test|stop]' >&2; exit 2 ;;
# Terminar la selección de acción.
esac
# Solo el arranque necesita puertos fijos. Las pruebas usan puertos efímeros y pueden coexistir con la web.
if [[ ${1:-start} == start ]]; then
  # Con set -e, un conflicto detiene el script antes de PostgreSQL, la compilación y las migraciones.
  node scripts/demo-ports.mjs
# Continuar sin reservar los puertos ni modificar las variables elegidas por el usuario.
fi
# Exigir la instalación privada para no usar un servidor global por accidente.
if [[ ! -x "$HOME/.local/share/musea/pgsql/usr/lib/postgresql/16/bin/pg_ctl" ]]; then
  # Mostrar el paso de configuración pendiente sin instalar paquetes al arrancar.
  echo 'Run bash scripts/install-pg.sh first.' >&2
  # Finalizar con un código de error detectable desde la terminal.
  exit 1
# Cerrar la comprobación del servicio.
fi
# Verificar los ejecutables locales sin recurrir a descargas implícitas.
if [[ ! -x node_modules/.bin/tsc || ! -x node_modules/.bin/vitest ]]; then
  # Indicar la solución para una instalación vacía o sin herramientas de desarrollo.
  echo 'Run npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund first.' >&2
  # Impedir que un compilador global oculte la ausencia del local.
  exit 1
# Cerrar la comprobación de herramientas.
fi
# Esperar al socket y provisionar los roles si se trata del primer arranque.
bash scripts/pg.sh start
# La suite administra sus propios datos en musea_test sin cargar el catálogo en musea_dev.
if [[ ${1:-start} == test ]]; then
  # Propagar el resultado real de Vitest al invocador.
  exec npm test
# Continuar únicamente en el arranque interactivo.
fi
# Compilar una vez para ejecutar tanto el mantenimiento como la API.
npm run build:api
# Aplicar únicamente migraciones nuevas y verificar las huellas anteriores.
node apps/api/dist/db/cli.js migrate
# Insertar las muestras originales sin duplicar identificadores ni crear pagos.
node apps/api/dist/db/cli.js seed
# Reutilizar la gestión de señales de Express y Vite para que Ctrl+C cierre ambos.
exec node scripts/dev.mjs
