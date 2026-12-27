# Configuración del bloque 0

Esta guía acompaña a los siete archivos JSON escritos para Musea y al lockfile de npm. Para comprobar una opción, abre el archivo enlazado y busca su nombre. Los comandos se ejecutan desde la raíz salvo indicación expresa.

## [package.json de la raíz](../package.json)

Es el manifiesto que coordina los dos paquetes. npm busca aquí los comandos que se invocan desde la raíz.

- `name` identifica la raíz como `musea`. Cada aplicación tiene su propio nombre bajo el ámbito `@musea`.
- `version: "0.0.0"` identifica la etapa inicial de los tres paquetes. No indica la versión de Node.
- `private: true` impide publicar esos paquetes en npm. La visibilidad de GitHub se controla aparte.
- `workspaces` enumera `apps/web` y `apps/api`. npm lee sus manifiestos, resuelve dependencias y enlaza los paquetes locales.
- `engines.node` admite versiones desde 26.14.0 hasta antes de la 27. `engines.npm` admite desde 11.21.3 hasta antes de la 12. El prefijo `^` permite estas actualizaciones dentro de cada versión mayor. Son los rangos declarados. El entorno comprobado figura en el README.
- `devDependencies` fija TypeScript 6.0.3 para comprobar ambos proyectos y Vitest 5.1.2 para ejecutar las pruebas. Los valores sin prefijo fijan la versión directa.

### Cómo seguir un comando de scripts

Cada propiedad dentro de `scripts` asocia un nombre a un comando. npm añade los ejecutables locales al entorno de ese comando. Por ejemplo, al ejecutar `npm run dev`:

1. `npm run build:api` delega en el paquete `@musea/api` para producir JavaScript.
2. El operador `&&` exige que la compilación termine con código cero.
3. `node scripts/dev.mjs` inicia y supervisa la API compilada y Vite. El script comparte la terminal y coordina el cierre.

Los demás nombres permiten trabajar por separado.

| Nombre en la raíz | Responsabilidad |
|---|---|
| `test` | `vitest run` ejecuta una pasada y devuelve el resultado. No deja un observador activo. |
| `typecheck` | `--workspaces` ejecuta la comprobación de cada paquete. Si ambas pasan, `tsc -p tsconfig.tests.json` comprueba pruebas y configuración de Vite. |
| `build` | Ejecuta el script de compilación de cada workspace. Cada paquete escribe en su propio `dist/`. |
| `musea` | `node -e` evalúa la expresión de presentación. Las comillas escapadas permiten incluirla dentro de la cadena JSON. |
| `ts:version` | `tsc --version` informa de la versión que npm encuentra localmente. |
| `dev:web`, `typecheck:web`, `build:web`, `preview:web` | Seleccionan con `--workspace=@musea/web` el script indicado antes de los dos puntos. |
| `dev:api`, `typecheck:api`, `build:api` | Delegan en `@musea/api`. Permiten probar Express con Vite apagado. |

## [apps/web/package.json](../apps/web/package.json)

El paquete `@musea/web` usa `type: "module"` para módulos ECMAScript. Comparte el significado de `version` y `private` con la raíz.

- `scripts.dev` inicia Vite. `typecheck` selecciona explícitamente el tsconfig web mediante `--project`.
- `scripts.build` comprueba los tipos antes de generar el sitio. `preview` sirve localmente la compilación existente. El despliegue deberá proporcionar su propia ruta hacia la API.
- `dependencies.react` y `react-dom` 19.3.1 gestionan los componentes y su montaje en el documento.
- `devDependencies.vite` 8.4.5 sirve y compila la web. `@vitejs/plugin-react` 6.3.1 habilita la integración de React. `@types/react` 19.3.4 y `@types/react-dom` 19.3.0 describen sus interfaces al compilador.

## [apps/api/package.json](../apps/api/package.json)

El paquete `@musea/api` también declara `type: "module"`. Node interpreta el JavaScript generado como módulos ECMAScript.

- `scripts.dev` compila y ejecuta `dist/server.js`. Requiere reiniciar al modificar el servidor.
- `scripts.typecheck` impone `--noEmit` para analizar sin escribir. `scripts.build` invoca `tsc` con la configuración local que sí emite archivos.
- `dependencies.express` 5.3.0 registra rutas HTTP. `devDependencies` incluye `@types/express` 5.0.6 y `@types/node` 26.6.12 para describir el servidor y las API de Node.

## [tsconfig.base.json](../tsconfig.base.json)

`compilerOptions` reúne las opciones que heredan los proyectos. El compilador superpone las opciones locales a las de la base.

| Campo | Efecto |
|---|---|
| `target` | ES2023 fija el nivel de sintaxis de salida de TypeScript. Vite controla su propia compilación web. |
| `strict` | Activa comprobaciones como el rechazo de parámetros implícitamente `any` y el tratamiento explícito de `null`. |
| `noUncheckedIndexedAccess` | Al acceder por índice, contempla `undefined` cuando la existencia del elemento no está garantizada. |
| `exactOptionalPropertyTypes` | Una propiedad opcional puede faltar. Asignarle `undefined` exige que el tipo lo permita. |
| `forceConsistentCasingInFileNames` | Comprueba la coherencia de mayúsculas en las rutas. La entrada web importa `./app` porque el archivo es `app.tsx`. |
| `noEmit` | Deja el proyecto en modo de comprobación por defecto. La API modifica esta opción para generar JavaScript. |

## [apps/web/tsconfig.json](../apps/web/tsconfig.json)

- `extends` sube dos niveles hasta la base. `include: ["src"]` selecciona el código web y el compilador sigue sus importaciones.
- `lib` declara ES2023, las interfaces del navegador con DOM y sus colecciones iterables con DOM.Iterable.
- `module: "ESNext"` mantiene módulos modernos. `moduleResolution: "Bundler"` resuelve imports como `./app` al estilo del empaquetador.
- `jsx: "react-jsx"` habilita la transformación automática de JSX. `types: ["vite/client"]` incorpora las declaraciones ambientales de Vite, incluidas las importaciones CSS.

## [apps/api/tsconfig.json](../apps/api/tsconfig.json)

- `extends` hereda la base y `include` selecciona `src`. `module: "NodeNext"` sigue las reglas de Node y el tipo de módulo del paquete. Por eso la ruta de importación termina en `.js` aun cuando el origen sea TypeScript.
- `lib: ["ES2023"]` y `types: ["node"]` seleccionan el lenguaje y los tipos del entorno del servidor.
- `rootDir` toma `src` como raíz del código y `outDir` reproduce su estructura en `dist`.
- `noEmit: false` permite generar JavaScript y `noEmitOnError: true` evita generar una nueva salida ante errores. El operador `&&` impide iniciar una compilación anterior tras un fallo.

## [tsconfig.tests.json](../tsconfig.tests.json)

`extends` hereda directamente la base de la raíz. `include` incorpora `tests` y `apps/web/vite.config.ts`. Los módulos ESNext y la resolución Bundler siguen el entorno transformado por Vitest. `types: ["node"]` aporta tipos para los servidores locales. Hereda `noEmit` porque las pruebas se ejecutan mediante Vitest.

## [package-lock.json](../package-lock.json)

npm genera este archivo. Las entradas de `packages` describen la raíz, los workspaces y sus dependencias transitivas. `link` indica un enlace local. Para paquetes descargados, `resolved` indica la fuente e `integrity` permite comprobar el contenido. El formato se identifica mediante `lockfileVersion`. Mantén el lockfile junto a los manifiestos para que `npm ci` pueda detectar incoherencias y reproducir la resolución registrada.

## Cambios del bloque 1

El [manifiesto raíz](../package.json) añade `db:migrate` y `db:seed`. Ambos compilan primero la API. El segundo comando unido con `&&` ejecuta el módulo cli.js compilado y selecciona la operación. El entorno predeterminado es dev. El argumento adicional `-- test` dirige la operación a la base de prueba. La suite de Vitest ya prepara esa base por sí misma.

El [manifiesto del servidor](../apps/api/package.json) declara `dependencies.pg` 8.23.1 como driver de ejecución y `devDependencies.@types/pg` 8.23.1 para las firmas del cliente y el pool. npm registró sus versiones transitivas en el lockfile. La [plantilla de entorno](../.env.example) y la [guía del clúster](POSTGRES.md) documentan los valores de conexión.

## Dependencias del bloque 2

En apps/web/package.json, @stellar/varial-sdk 7.0.0 conecta la extensión. El SDK usa Buffer en sus declaraciones. apps/web/tsconfig.json incluye tipos de Node para interpretarlas, sin añadir Node al navegador. src/varial-error.d.ts reproduce la interfaz pública FreighterApiError del alias interno que el paquete no resuelve. Revisar al cambiar de versión.

En apps/api/package.json, @stellar/stellar-sdk 17.5.0 aporta validación de direcciones y mensajes. El submódulo base evita cargar clientes HTTP innecesarios. sharp 0.35.6 procesa píxeles. multer 2.5.0 limita formularios multipart y @types/multer 2.3.0 define sus tipos. express-rate-limit 8.7.6 queda para las rutas de autenticación pendientes. El lockfile fija la resolución.

El campo `include` de tsconfig.tests.json añade apps/web/src/varial-error.d.ts para comprobar el adaptador con el mismo contrato de tipos de Varial que utiliza la web. La opción MUSEA_ORIGIN del servidor se explica en la [guía de identidad](BLOQUE_2.md).

## Dependencias del bloque 3

apps/web/package.json incorpora @stellar/stellar-sdk 17.5.0 en dependencies. npm comparte la misma versión exacta con apps/api. El paquete exige Node 22.12.0 o superior y admite la versión 26.14.0 del proyecto. El lockfile refleja la declaración del workspace. Vite carga el módulo de donación bajo demanda. La red y el servidor de consulta se fijan en el código, sin una variable para seleccionar Mainnet.

## Arranque de la demostración

La propiedad `scripts.demo` del package.json raíz invoca Bash. Sin argumentos, scripts/demo.sh selecciona MUSEA_DEMO=1 y fija MUSEA_PG_SOCKET para que scripts/pg.sh, las migraciones y la API compartan el mismo socket. El clúster de ~/.local/share/musea/demo reutiliza los ejecutables de PostgreSQL 16. Sus bases musea_dev y musea_test tienen los mismos nombres que las de desarrollo, pero archivos de datos y sockets independientes. Con `npm run demo -- test` npm reenvía test al script y Vitest prepara su propia base. Con `npm run demo -- stop` detiene ese clúster. El modo normal de desarrollo conserva `npm run dev`.

Express comunica la apertura del puerto al supervisor mediante IPC. El supervisor inicia entonces Vite. Esta señal confirma la escucha HTTP. Para verificar también el catálogo se consulta /api/artworks. Vite restringe el acceso directo a archivos al directorio web y a node_modules compartido. Las rutas privadas del repositorio quedan fuera de la lista permitida.
