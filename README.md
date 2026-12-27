# Musea

*Donde el arte encuentra su gente.*

Musea es un proyecto de aprendizaje para construir una comunidad de arte digital. La meta es que los artistas publiquen sus obras y que quienes las descubran puedan apoyarles directamente. Cada persona decidirá qué reconocimientos quiere mostrar.

## Mecenas de Musea

Entra en **Mecenas de Musea** desde la cabecera para consultar los rankings de Stellar Testnet. En **Mi perfil y galería** puedes revisar tu progreso y elegir qué compartir. Todo empieza privado. Consulta la [guía del bloque 4](docs/BLOQUE_4.md).

## Probar Musea en WSL2

El catálogo público muestra seis composiciones originales y tres perfiles ficticios. Puedes abrir cada obra, visitar al artista y cargar más resultados. Puedes iniciar sesión con Varial en Stellar Testnet y publicar obras locales. Consulta la [guía de identidad y publicaciones](docs/BLOQUE_2.md). Desde el perfil puedes consultar donaciones realizadas y recibidas e imprimir comprobantes. Las [donaciones en Testnet](docs/BLOQUE_3.md) usan XLM de prueba y requieren tu firma y autorización de envío. Las obras de muestra no admiten donaciones.

Desde la raíz de un entorno ya preparado, inicia la base y la aplicación:

```bash
export npm_config_cache="$PWD/.npm-cache"
bash scripts/pg.sh start
npm run db:migrate
MUSEA_API_PORT=3301 MUSEA_WEB_PORT=5174 npm run dev
```

Abre [Musea local](http://localhost:5174). Pulsa **Ver más obras**, abre una ficha y usa el nombre del artista para recorrer su galería. Comprueba también el [perfil sin obras](http://localhost:5174/artistas/10000000-0000-4000-8000-000000000003). Ctrl+C detiene Express y Vite. PostgreSQL sigue activo hasta ejecutar `bash scripts/pg.sh stop` o apagar WSL. Después de editar el backend vuelve a iniciar la aplicación.

Los puertos alternativos evitan conflictos con instancias anteriores. Sin variables, `npm run dev` usa 3000 y 5173. El servidor de Vite reenvía las rutas que empiezan por `/api/`. En otra terminal puedes comparar:

```bash
curl -i 'http://127.0.0.1:3301/api/artworks?limit=2'
curl -i 'http://localhost:5174/api/artworks?limit=2'
curl -i http://localhost:5174/api/health
```

## Primera instalación desde un directorio limpio

Entorno comprobado en Ubuntu 24.04 WSL2 x86_64 con Node 26.14.0, npm 11.21.3 y PostgreSQL 16.16. Requiere Bash, curl, apt con índices de Ubuntu vigentes, dpkg-deb, utilidades GNU y bibliotecas del sistema. Usa tu cuenta normal. Lee primero [cómo se instala y administra el clúster privado](docs/POSTGRES.md).

```bash
export npm_config_cache="$PWD/.npm-cache"
npm ci --ignore-scripts --no-audit --no-fund
bash scripts/install-pg.sh
bash scripts/pg.sh start
npm run db:migrate
npm run db:seed
npm run dev
```

El primer arranque del servicio crea las bases vacías. La migración y la carga son pasos explícitos que puedes repetir. El clúster vive fuera del repositorio y se comparte entre copias de Musea bajo el mismo usuario de WSL. Para probar una instalación realmente vacía usa un usuario nuevo. Nunca borres el directorio de datos para actualizar el esquema.

## Verificación

Con el servicio iniciado, desde la raíz:

```bash
export npm_config_cache="$PWD/.npm-cache"
npm run typecheck
npm run build
npm test
bash scripts/pg.sh psql -c 'SELECT id, title FROM public_artworks ORDER BY published_at DESC, id DESC'
```

Vitest usa PostgreSQL real en `musea_test`, aplica las migraciones y carga sus propias muestras. Requiere un entorno de prueba dedicado. Las pruebas de salud y del proxy pueden ejecutarse por separado con `npm test -- tests/health.test.ts`. El proyecto compilado necesita un servidor que reenvíe /api/ y maneje las rutas de React fuera del entorno de desarrollo.

Para comprobar el fallo de datos, detén **solo el clúster privado** cuando nadie más esté usando esas bases y recarga. El catálogo debe mostrar un error recuperable y la salud del proceso debe seguir en 200. Arranca la base nuevamente y pulsa **Volver a intentar**.

## Guía de lectura

- [Configuración del bloque 0](docs/CONFIGURACION.md) explica los manifiestos npm, el lockfile y las opciones de TypeScript.
- [Diseño del bloque 1](docs/BLOQUE_1.md) recoge el alcance aprobado. [PostgreSQL](docs/POSTGRES.md) documenta el funcionamiento actual.

- [Plan de desarrollo](docs/PLAN.md) describe el producto, las etapas y sus criterios de aceptación.
- [Decisiones](docs/DECISIONS.md) explica la arquitectura elegida y sus motivos.
- [Bitácora de aprendizaje](docs/LEARNING_LOG.md) ofrece una plantilla para registrar ejercicios, errores y dudas.
- [Reglas de colaboración](AGENTS.md) define cómo se revisan y autorizan los cambios.

## Mercado NFT en Stellar Testnet

El [bloque 5](docs/BLOQUE_5.md) documenta herramientas, copia de metadatos, pruebas de reversión, alcance de auditoría y activación exclusiva en Testnet. Sin despliegue aprobado, el MVP sigue operativo y el mercado permanece inactivo. Para comprobar el contrato localmente con las herramientas y dependencias en caché, ejecuta `bash scripts/check-soroban.sh`.

El bloque 5 está aprobado. La instancia de prueba es `CB5IGXAZ745MVUV2A7E5WD2KWYSBRPCOSTNA2HPJXEFXVWFQXBUO6PTG`. Su activación local depende de la configuración del servidor y de las copias originales en PostgreSQL. Un clon sin configuración conserva las funciones del MVP. En un perfil, «Mi colección» muestra las adquisiciones verificadas y «Obras creadas» las publicaciones propias.

La [venta verificada del NFT 1](docs/EVIDENCE.md#n01--revisión-económica-del-nft-1-en-testnet) fue de 999 XLM de prueba. La comisión contractual fue del 3 %. El artista y la tesorería compartían dirección en ese ensayo. La compra no cuenta como donación ni transfiere derechos de autor.
