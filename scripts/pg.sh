#!/usr/bin/env bash
# Gestiona exclusivamente el clúster nativo privado de Musea. Argumento: acción de servicio.
# Evitar continuar con variables sin definir o fallos de PostgreSQL.
set -euo pipefail
# Mantener privados los directorios y registros.
umask 077
# Aislar los binarios, datos y sockets del resto de instalaciones.
base="$HOME/.local/share/musea"
# Buscar bibliotecas de Ubuntu de la arquitectura local.
export LD_LIBRARY_PATH="$base/pgsql/usr/lib/$(uname -m)-linux-gnu"
# Preferir el cliente y servidor de la misma distribución.
export PATH="$base/pgsql/usr/lib/postgresql/16/bin:$PATH"
# El lanzador de jueces comparte únicamente binarios y separa datos, registros y socket.
if [[ "${MUSEA_DEMO:-}" == 1 ]]; then
  # Este subdirectorio fijo evita redirigir el servicio a una ruta arbitraria.
  base="$base/demo"
# Cerrar la selección antes de calcular las rutas de PostgreSQL.
fi
# pg_ctl toma el directorio de datos de PGDATA.
export PGDATA="$base/data16"
# psql usa un socket Unix privado, nunca un puerto TCP remoto.
export PGHOST="$base/socket" PGPORT=5432 PGUSER=musea_admin PGDATABASE=postgres
# Elegir explícitamente la acción para no iniciar un servicio por accidente.
case "${1:-}" in
  start)
    # Crear el directorio de sockets con permisos restringidos.
    mkdir -p "$PGHOST"
    # Inicializar solo si no existe un clúster anterior.
    if [[ ! -f "$PGDATA/PG_VERSION" ]]; then
      # Crear catálogos UTF-8. Autenticar localmente por identidad del sistema.
      initdb -U musea_admin --locale=C.UTF-8 --auth-local=peer --auth-host=reject
      # Limitar el servidor a su socket local y desactivar JIT para evitar depender de LLVM.
      printf "\nlisten_addresses = ''\nunix_socket_directories = '%s'\njit = off\n" "$PGHOST" >> "$PGDATA/postgresql.conf"
      # El mapa del administrador solo permite al propietario local gestionar este clúster.
      printf 'musea %s musea_admin\n' "$(id -un)" > "$PGDATA/pg_ident.conf"
      # Sin otra regla coincidente PostgreSQL rechaza cualquier identidad distinta.
      printf 'local all musea_admin peer map=musea\n' > "$PGDATA/pg_hba.conf"
      # Un rol de desarrollo no puede autenticarse en pruebas, ni a la inversa.
      for env in dev test; do
        # La migración, la carga de ejemplos y la lectura tienen permisos distintos.
        for task in owner seed reader; do
          # Construir nombres a partir de los literales locales.
          role="musea_${env}_$task"
          # Autorizar al usuario de WSL mediante peer y restringir la pareja base/rol.
          printf 'musea %s %s\n' "$(id -un)" "$role" >> "$PGDATA/pg_ident.conf"
          printf 'local musea_%s %s peer map=musea\n' "$env" "$role" >> "$PGDATA/pg_hba.conf"
        done
      done
    fi
    # Esperar a que el proceso acepte conexiones antes de provisionar.
    # Añadir acceso local de escritura en instalaciones existentes y nuevas.
    for env in dev test; do
      # Asociar cada rol solo a su propia base y usuario local.
      role="musea_${env}_member"
      # No duplicar reglas cuando se reinicia el servicio.
      grep -Fxq "musea $(id -un) $role" "$PGDATA/pg_ident.conf" || printf 'musea %s %s\n' "$(id -un)" "$role" >> "$PGDATA/pg_ident.conf"
      # Mantener autenticación peer sin contraseñas ni TCP.
      grep -Fxq "local musea_$env $role peer map=musea" "$PGDATA/pg_hba.conf" || printf 'local musea_%s %s peer map=musea\n' "$env" "$role" >> "$PGDATA/pg_hba.conf"
    done
    pg_ctl status >/dev/null || pg_ctl -w -l "$base/postgres.log" start
    # Crear solo los roles y las bases ausentes mediante psql.
    # Aplicar las reglas sin cortar conexiones existentes.
    pg_ctl reload
    psql -X -v ON_ERROR_STOP=1 -f "$(dirname "$0")/../db/bootstrap.sql"
    ;;
  stop|status)
    # Delegar la parada ordenada o consulta del estado al controlador nativo.
    pg_ctl "$1"
    ;;
  psql)
    # Eliminar la acción para reenviar al cliente únicamente los argumentos posteriores.
    shift
    # Por defecto abrir desarrollo con permisos de lectura.
    exec psql -X -U musea_dev_reader -d musea_dev "$@"
    ;;
  *)
    # Explicar las acciones válidas y devolver un error de uso.
    echo 'Uso: bash scripts/pg.sh start|stop|status|psql' >&2
    exit 2
    ;;
esac
