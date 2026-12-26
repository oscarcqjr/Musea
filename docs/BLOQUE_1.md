# Bloque 1 · PostgreSQL, perfiles y publicaciones

**Propuesta aprobada el 23 de diciembre de 2026.** Se conserva como referencia del alcance original. Consulta la [implementación y guía operativa](POSTGRES.md) y el [estado verificado](STATUS.md).

## 1. Objetivo y límites

Al abrir Musea, cualquier visitante podrá recorrer las obras publicadas, entrar al perfil de un artista, explorar su galería y abrir una obra. Cada vista conservará una URL que se pueda compartir y recargar. Habrá al menos dos perfiles de demostración identificados como ficticios.

En este bloque las publicaciones se incorporarán mediante datos de demostración locales. Crear, editar o borrar desde la web requiere la sesión y la autorización del bloque 2. No habrá rutas públicas de escritura, cargas de archivos, operaciones de Stellar ni datos reales de participantes.

## 2. Entorno y permisos

**Opción recomendada.** PostgreSQL 16 nativo en Ubuntu 24.04 de WSL2, con cliente psql y el driver node-postgres. El catálogo local de apt ofrece la rama 16 y no se detectó psql. Al comenzar se revisarán los paquetes disponibles, actualizaciones y el mecanismo de arranque de WSL. La revisión actual no garantiza la versión de parche que estará disponible al instalar.

1. Confirmar si existe otro clúster y si el puerto previsto está ocupado. Respetar instalaciones y datos existentes. Si no hay systemd disponible, evaluar el arranque del clúster con las utilidades de Ubuntu. Mantener el acceso local.
2. Con permiso específico para cambios del sistema, instalar los paquetes de servidor y cliente de Ubuntu. Registrar versiones, comandos de arranque, parada y diagnóstico. No habilitar acceso remoto ni autenticación global sin contraseña.
3. Preparar bases separadas `musea_dev` y `musea_test`. Separar la identidad propietaria de las migraciones de la identidad utilizada por la API. Esta última tendrá conexión, uso del esquema y lectura solo de los datos públicos necesarios. No será superusuario, creador de roles ni propietario de tablas. La carga de demo tendrá permisos separados del servidor web.
4. Preferir conexión local por socket y autenticación del sistema si resulta compatible con la separación de roles. Si hacen falta credenciales, Oscar las configura fuera de Git. Documentar nombres y marcadores en `.env.example`. La API y las pruebas comprobarán su destino antes de actuar. No habrá valores privados en Vite, URLs impresas ni registros.
5. Consultar el registro oficial para fijar versiones compatibles de `pg` y, si son necesarios, `@types/pg`. Revisar requisitos de Node, scripts de instalación y resolución del lockfile. Instalar en `@musea/api` con caché local, versiones exactas y scripts desactivados. No incorporar un ORM.

**Alternativa.** Un contenedor aislaría el entorno y simplificaría descartar una instancia de prueba, pero requeriría otro motor y aprender su gestión. La propuesta nativa prioriza los objetivos de administración de Oscar. Si la opción nativa exige cambiar el alcance, se solicitará una decisión.

## 3. Modelo relacional

Una fila de `users` puede estar vinculada a cero o muchas filas de `artworks`. Cada obra tendrá exactamente un creador, identificado por `artworks.creator_id`. El nombre visible puede repetirse. Nunca se usará como clave de identidad.

| Entidad | Campos previstos y restricciones |
|---|---|
| `users` | `id` UUID como clave primaria, `display_name` obligatorio, `bio` acotada, `created_at` con zona horaria y marca de demostración. Reservar la vinculación de wallet y las preferencias privadas para el bloque 2 y posteriores. |
| `artworks` | `id` UUID, `creator_id` obligatorio con clave foránea y borrado restringido, título, descripción, texto alternativo, referencia local de imagen, huella del archivo, declaración de derechos, estado, fechas de creación y publicación y marca de demostración. |
| `schema_migrations` | Identificador único de la migración, suma de comprobación y momento de aplicación. La API web no necesita acceso. |

Los identificadores estables permitirán recargar las mismas obras en la demo. Los estados iniciales serán borrador y publicado. Una restricción exigirá fecha de publicación y derechos declarados para una obra publicada. Las consultas públicas aplicarán en el servidor el filtro de visibilidad y fecha, también en detalle y galería. Los borradores se probarán como datos internos. Una huella puede comprobar que el archivo coincide con la referencia registrada, sin acreditar autoría.

**Metadatos.** Para un atributo común que se ordena o filtra, preferir una columna tipada. Si los ejemplos requieren parámetros propios de una técnica, proponer `metadata JSONB` como objeto opcional con claves, tipos y tamaño validados. Evitar un índice JSONB hasta medir una consulta que lo necesite. No almacenar archivos binarios, permisos ni relaciones dentro del objeto.

## 4. Migraciones y consultas

En `db/migrations/` se versionarán migraciones SQL numeradas para crear las tablas y sus restricciones y luego los índices. Un pequeño ejecutor en la API leerá los archivos por orden, tomará un bloqueo para evitar que dos ejecuciones apliquen el mismo cambio y comparará el historial. Una migración aplicada que haya sido editada detendrá la ejecución. La corrección se hará en un archivo posterior.

Cada migración y su entrada de historial se confirmarán juntas usando un mismo cliente de `pg`. Ante fallo se revertirá la transacción y se liberará el cliente. Se probará este comportamiento sobre la base aislada. No habrá borrado automático de esquemas de desarrollo. La carga explícita en `db/seed/` tendrá identificadores, fechas y archivos autorizados estables. Repetirla no duplicará datos ni sobrescribirá filas ajenas a la demo.

**Lecturas previstas.** El feed unirá obras y creadores mediante la clave foránea, proyectando únicamente los campos públicos. La galería reutilizará la consulta y añadirá el filtro del creador. El detalle exigirá la misma visibilidad. Se enviarán los valores como parámetros separados del SQL y se limitará el tamaño de las páginas.

El orden descendente por la pareja `(published_at, id)` resuelve empates entre publicaciones con igual fecha. El cursor de la siguiente página conservará ambos valores con toda la precisión temporal. La consulta devolverá las filas anteriores a esa pareja en orden lexicográfico. Se pedirá una fila adicional para saber si existe otra página. Verificar que las páginas no se solapan incluso con fechas repetidas. Evaluar índices B-tree sobre esa pareja y sobre `(creator_id, published_at, id)` mediante planes de consulta, sin exigir que PostgreSQL elija un índice en una tabla pequeña.

Cada archivo SQL explicará en español las cláusulas, parámetros, cardinalidad, restricciones, índices, permisos y consecuencias de errores. Se documentará por qué una condición pertenece al servidor y cómo se refleja en los resultados.

## 5. API y flujo de datos

El navegador solicitará rutas relativas. Vite reenviará `/api/` a Express. Las rutas validarán entradas antes de llamar a la capa de consultas. La API utilizará un pool compartido con límites y tiempos de espera, liberará recursos al cerrar y expondrá respuestas JSON con datos públicos.

| Solicitud GET | Resultado previsto |
|---|---|
| `/api/health` | Conserva el contrato del bloque 0. Comprueba el proceso independientemente de PostgreSQL. |
| `/api/users/:id` | Perfil público con identificador, nombre, biografía y marca de demo. |
| `/api/artworks?limit=12&cursor=…` | Feed con lista de obras, resumen de autor y cursor siguiente o nulo. Límite predeterminado de 12 y máximo de 48. |
| `/api/artworks?creatorId=…` | Galería con las mismas reglas de orden y paginación. Un artista sin publicaciones tiene una lista vacía. |
| `/api/artworks/:id` | Obra publicada, referencia de imagen, atribución y enlace al creador. |

Los parámetros inválidos devolverán 400. Un recurso individual ausente u oculto devolverá 404. Una lectura válida sin resultados devolverá 200 con lista vacía. Una base inaccesible producirá 503 controlado en las rutas de datos. Los errores inesperados devolverán 500 sin consultas, credenciales ni trazas internas. Las solicitudes de escritura pública deben rechazarse sin alterar filas.

## 6. Web y experiencia de uso

- `/` mostrará una galería editorial de obras recientes con título, autor, fecha e imagen. Un botón permitirá cargar la siguiente página. La etiqueta de demo impedirá interpretar las muestras como adopción real.
- `/artistas/:id` mostrará nombre, biografía y galería. Mantener separadas la ausencia de perfil y la ausencia de publicaciones.
- `/obras/:id` mostrará la imagen, descripción, técnica si procede, fecha y atribución. Habrá navegación hacia el artista y regreso al feed.
- Reutilizar `ArtworkCard` y una capa de lectura tipada. Mostrar carga, vacío, error recuperable y contenido. Evitar que una petición anterior reemplace una vista nueva. Probar recarga de enlaces y navegación atrás y adelante.
- Utilizar HTML semántico, enlaces reales, foco visible, mensajes accesibles y tamaños adaptables. Empezar con rutas simples sin añadir un enrutador externo. Revisar imágenes en móvil, teclado y escritorio.
- Usar exclusivamente muestras locales originales o autorizadas con procedencia documentada. Mantener una lista controlada de referencias. No servir imágenes privadas de borradores desde una carpeta pública ni descargar direcciones proporcionadas por visitantes.

## 7. Archivos y secuencia de implementación

1. `apps/api/package.json`, manifiesto raíz, lockfile, `.env.example`, README y guía de configuración. Añadir configuración y conexión bajo `apps/api/src/db/`.
2. `db/migrations/`, `db/seed/` y ejecutores de migración y carga separados del servidor. Proponer scripts `db:migrate` y `db:seed`. Verificar las exclusiones de Git.
3. Consultas, validaciones y rutas bajo `apps/api/src/`. Conservar la separación entre la aplicación y su arranque para probar sin depender de un servidor existente.
4. Componentes, vistas, estilos y cliente HTTP en `apps/web/src/`, junto con los recursos locales autorizados. Documentar cada función y cada línea en español.
5. Pruebas bajo `tests/`, instrucciones reproducibles, versiones verificadas, decisiones y estado. Mantener `npm run dev`, `npm run typecheck`, `npm run build` y `npm test`. Documentar cómo distinguir las pruebas con PostgreSQL de las del bloque 0. Ninguna prueba obligatoria omitida contará como éxito.

## 8. Criterios de aceptación y entrega

- Reconstruir una base vacía, ejecutar migraciones y demo dos veces y verificar que la segunda ejecución conserva filas e historial. Forzar un fallo de migración en pruebas y comprobar la reversión.
- Probar claves foráneas, restricciones, permisos mínimos, consultas parametrizadas, paginación sin duplicados y empates. Confirmar que el usuario de ejecución no puede escribir y que la suite rechaza un destino de desarrollo.
- Mostrar dos perfiles y sus galerías. Verificar feed, detalle, artista sin obras, obra oculta o inexistente, error de red, recuperación y persistencia tras reiniciar. Probar que las escrituras abiertas siguen bloqueadas.
- Repetir la integración con proxy, tipos, compilación y pruebas. Registrar qué se comprobó automáticamente y qué se observó en el navegador. Confirmar que ningún secreto o respaldo aparece en Git.
- Entregar instrucciones desde una base vacía con versiones exactas y comandos ejecutados. La prueba completa de entrega desde clon limpio sigue en el bloque 6.

## 9. Decisiones para Oscar

Aprobar el alcance de lectura pública, PostgreSQL 16 nativo en WSL2 y el uso de SQL parametrizado con pg. El permiso para instalar paquetes del sistema y crear el servicio, roles y bases locales debe ser explícito. También se requiere permiso para instalar dependencias locales de Node. No se incluyen acceso remoto, eliminación de datos, commits, push, despliegues ni operaciones de Stellar.

## Referencias de diseño

La preparación se contrastará con la [guía de instalación de Ubuntu](https://documentation.ubuntu.com/server/how-to/databases/install-postgresql/). Para el esquema se consultaron las [restricciones de PostgreSQL 16](https://www.postgresql.org/docs/16/ddl-constraints.html) y los [índices para ordenación](https://www.postgresql.org/docs/16/indexes-ordering.html). La capa de datos seguirá las guías de node-postgres sobre [consultas parametrizadas](https://node-postgres.com/features/queries) y [transacciones](https://node-postgres.com/features/transactions).
