# PostgreSQL y la galería de Musea

Guía de operación local del bloque 1. Todas las rutas y los comandos parten de la raíz del repositorio en WSL2. El [README](../README.md) contiene la secuencia completa de instalación.

## Servicio privado de usuario

PostgreSQL y psql son binarios nativos de Ubuntu, versión comprobada 16.16 (paquetes 16.16-0ubuntu0.24.04.1 en Ubuntu 24.04 x86_64). El entorno exigía contraseña para sudo. [install-pg.sh](../scripts/install-pg.sh) usa los metadatos de apt de Ubuntu y verifica cada archivo descargado por SHA-256 antes de extraerlo con dpkg-deb. Se extraen también libpq5 y libxslt1.1. Depende de los índices de apt actualizados y las demás bibliotecas del sistema. Si la descarga no está disponible o la huella difiere, detén la instalación y revisa los índices de Ubuntu. No omitas la verificación.

La distribución privada no altera el PostgreSQL global, el PATH permanente ni systemd. No recibe actualizaciones automáticas de apt. Al actualizar, revisa la versión de seguridad disponible, prepara una copia de respaldo fuera de Git y planifica el cambio de binarios con el clúster detenido. El instalador conserva una distribución ya existente. No apuntes un servidor de otra versión mayor al mismo directorio.

Ubicación de los recursos bajo `~/.local/share/musea/`:

- `pgsql/` contiene los binarios y bibliotecas de la distribución privada.
- `data16/` conserva bases y configuración. `socket/` permite la comunicación local. Ambos quedan fuera del repositorio.
- `postgres.log` conserva el diagnóstico privado del servidor. No lo compartas ni lo incluyas en Git.

El controlador [pg.sh](../scripts/pg.sh) administra el proceso con pg_ctl y prepara las rutas de bibliotecas de psql durante cada llamada. Por eso funciona incluso cuando el comando global psql no existe.

```bash
bash scripts/pg.sh start
bash scripts/pg.sh status
bash scripts/pg.sh psql --version
bash scripts/pg.sh psql -c 'SELECT current_database(), current_user'
bash scripts/pg.sh psql -c 'SELECT id, display_name FROM public_profiles'
```

La primera apertura ejecuta initdb con UTF-8, configura el socket sin escucha TCP, inicia PostgreSQL y ejecuta [bootstrap.sql](../db/bootstrap.sql). Las siguientes llamadas a start reutilizan los datos y revisan los permisos. El apagado se solicita con `bash scripts/pg.sh stop`. Afecta a ambas bases privadas. Reinicia con start después de apagar WSL. No se habilitó un servicio de arranque automático.

## Entorno y fronteras de permisos

Los procesos leen las variables exportadas en la terminal. Para usar los valores originales no es necesario crear un archivo privado. [La plantilla](../.env.example) es una referencia, no se carga automáticamente. Un ejemplo de configuración explícita:

```bash
export MUSEA_DEV_DB=musea_dev
export MUSEA_TEST_DB=musea_test
export MUSEA_PG_SOCKET="$HOME/.local/share/musea/socket"
export MUSEA_API_PORT=3301
export MUSEA_WEB_PORT=5174
```

El nombre de la base es una comprobación de seguridad. La aplicación rechaza intercambiar las bases mediante variables. El valor de socket debe ser absoluto y referirse al clúster privado. El 5432 identifica el archivo de socket de PostgreSQL, sin abrir un puerto TCP.

El servidor usa peer para comprobar la identidad del sistema operativo. La cuenta local de WSL está autorizada mediante un mapa para administrar su instalación. Las reglas de acceso permiten a cada rol de trabajo conectarse solo a su base. Una identidad administrativa independiente, musea_admin, provisiona el clúster.

| Rol por entorno | Acceso concedido |
|---|---|
| owner | Propiedad de la base y de los objetos de migración. |
| seed | Inserción y lectura de tablas del catálogo para la demo. Sin actualización o borrado. |
| reader | Lectura de public_profiles, public_artworks y public_images. Sin acceso directo a las tablas. |
| member | Sesiones y desafíos, creación de perfiles y obras, actualización de campos editoriales. Sin administración del esquema. |

La separación protege de cruces accidentales entre entornos y restringe las operaciones de cada sesión. El usuario del sistema propietario del clúster sigue teniendo capacidad administrativa. Este modelo sirve para una estación de desarrollo de confianza. En producción las identidades del sistema y las credenciales de administración tendrían que aislarse de la aplicación.

## Migraciones, muestras y consultas

1. `npm run db:migrate` toma una conexión de propietario. El [ejecutor](../apps/api/src/db/migrate.ts) serializa los lotes mediante un bloqueo transaccional. Verifica que el historial aplicado sea un prefijo exacto de los archivos numerados, incluidas sus huellas. Ante un error se revierte el lote completo. Añade un archivo nuevo para evolucionar el modelo y conserva LF en los existentes.
2. [001_catalog.sql](../db/migrations/001_catalog.sql) impone identidad y autor mediante claves y declara las vistas. Para publicar se exige una declaración de derechos y fecha válida. La vista de obras excluye borradores y obras futuras. El detalle y la galería pasan por la misma vista, de modo que no se puede eludir la visibilidad usando un enlace directo.
3. [002_indexes.sql](../db/migrations/002_indexes.sql) ordena las obras públicas por fecha e identificador. El índice de galería usa primero creator_id para acotar un artista. El optimizador puede elegir un recorrido secuencial en colecciones pequeñas.
4. `npm run db:seed` usa el rol seed. [Los perfiles](../db/seed/profiles.sql) se insertan antes de [las obras](../db/seed/artwork.sql). El ejecutor lee archivos locales permitidos y registra sus huellas. ON CONFLICT conserva las filas ya existentes. Mantén estables las claves y las posiciones de las seis muestras. Si cambian las imágenes o las fichas se requiere planificar una actualización explícita.
5. `npm test` repite los pasos de esquema y carga exclusivamente para musea_test. La suite espera una base dedicada con datos de demostración. Usa `npm run db:migrate -- test` y `npm run db:seed -- test` si quieres reproducir manualmente esa preparación. Ningún comando trunca la base de desarrollo.

Prueba de orden desde el cliente de lectura:

```bash
bash scripts/pg.sh psql -c 'EXPLAIN SELECT id FROM public_artworks ORDER BY published_at DESC, id DESC LIMIT 4'
```

El feed general aplica el mismo orden. La API usa 12 resultados por defecto y acepta de 1 a 48. La interfaz solicita cuatro para observar dos páginas. En [catalog.ts](../apps/api/src/catalog.ts) la clave de imagen se contrasta con una lista local. El filtro opcional selecciona un creador. El cursor codifica la fecha UTC con seis decimales y el UUID del último resultado visible. PostgreSQL compara ambas columnas en una sola expresión estricta. Pasar primero por Date para construir el cursor perdería los microsegundos y podría saltar obras empatadas. Se pide una fila adicional para decidir si hay resultados pendientes. El cursor es un marcador público, no un permiso.

## Recorrido manual y origen del contenido

Las composiciones vectoriales de [demo](../apps/web/public/demo/) se dibujaron para Musea con elementos SVG básicos. No contienen scripts, fuentes externas ni enlaces remotos. El disco y el oleaje de Marea interior se construyen con círculo y curvas. Patio de las tres utiliza un arco y escalones. Órbita verde superpone elipses rotadas. Tras la sierra ordena planos de montaña. Eco de papel gira cuadrados y Juncos usa hojas elípticas. Los nombres, biografías y atribuciones del catálogo son ficticios. Ninguna obra privada se guarda en el directorio público.

- `GET /api/artworks?limit=2` devuelve items y nextCursor. Añade el cursor a la siguiente petición para avanzar.
- `GET /api/users/10000000-0000-4000-8000-000000000001` muestra el perfil de Alma Ríos. Usa el mismo id en `/api/artworks?creatorId=…` para obtener su galería.
- `GET /api/artworks/20000000-0000-4000-8000-000000000002` muestra Patio de las tres.
- La web ofrece `/`, `/artistas/:id` y `/obras/:id`. El historial y la recarga usan navegación HTML. Un enlace permanente abre su vista desde la primera página.
- Una solicitud inválida devuelve 400, un recurso no visible devuelve 404 y una interrupción de la base devuelve 503 en el catálogo. La salud de Express puede seguir devolviendo 200. Las escrituras requieren sesión y comprobación del propietario. Consulta el [bloque 2](BLOQUE_2.md).

## Verificación adicional

La navegación se probó de forma puntual en Chromium 158.0.8127.0 mediante playwright-core 1.66.1 y @sparticuz/chromium 158.0.1 aislados en la caché ignorada. Estas herramientas no son requisitos para ejecutar Musea. Para repetir manualmente abre el catálogo, prueba Tab, usa Ver más obras, recorre ficha y perfil, recarga y vuelve atrás. Repite a 360 px. Comprueba el perfil de Inés Luna, una ficha inexistente y una desconexión temporal. El README describe los comandos de desarrollo y recuperación.

## Reconocimiento

La [migración 007](../db/migrations/007_recognition.sql) añade preferencias por perfil y las vistas de actividad, estadísticas y posiciones. El rol member puede leer los agregados y gestionar preferencias sin reasignar el titular. El catálogo público no recibe acceso directo. Consulta el [recorrido SQL](BLOQUE_4.md).
