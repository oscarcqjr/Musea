#!/usr/bin/env bash
# Instala binarios nativos del catálogo de Ubuntu 24.04 bajo la cuenta de WSL, sin sudo.
# Detener cualquier etapa fallida, incluso dentro de una tubería.
set -euo pipefail
# Los archivos nuevos solo deben ser accesibles por su propietario.
umask 077
# Este árbol contiene exclusivamente la distribución privada para Musea.
dest="$HOME/.local/share/musea/pgsql"
# Evitar mezclar una nueva extracción con una distribución terminada.
if [[ -e "$dest/usr/lib/postgresql/16/bin/postgres" ]]; then
  # No actualizar un servidor en uso.
  echo "PostgreSQL ya instalado. Usa bash scripts/pg.sh status."
  exit 0
fi
# Guardar descargas fuera del repositorio.
mkdir -p "$dest/packages"
# El servidor se extrae al final para poder reintentar descargas interrumpidas.
for package in libxslt1.1 libpq5 postgresql-client-16 postgresql-16; do
  # Obtener la versión candidata de los índices locales de apt.
  version=$(LC_ALL=C apt-cache policy "$package" | awk '/Candidate:/ {print $2}')
  # Seleccionar el registro exacto con la ruta y el resumen del paquete.
  meta=$(apt-cache show "$package=$version")
  # Leer únicamente la primera coincidencia de cada campo del catálogo.
  path=$(awk '/^Filename:/ {print $2;exit}' <<<"$meta")
  hash=$(awk '/^SHA256:/ {print $2;exit}' <<<"$meta")
  # Construir una ruta local a partir del nombre fijo.
  deb="$dest/packages/$package.deb"
  # Descargar desde el archivo de Ubuntu y rechazar respuestas HTTP fallidas.
  curl -qfsSL --retry 2 "https://archive.ubuntu.com/ubuntu/$path" -o "$deb"
  # Comparar con la huella del índice de apt antes de extraer.
  printf '%s  %s\n' "$hash" "$deb" | sha256sum -c -
  # Extraer sin ejecutar scripts del gestor de paquetes ni cambiar el sistema.
  dpkg-deb -x "$deb" "$dest"
done
