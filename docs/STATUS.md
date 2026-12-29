# Estado de Musea

Última revisión del 28 de diciembre de 2026. Consulta los criterios de salida en el [plan](PLAN.md).

| Bloque | Estado | Evidencia y límites |
|---|---|---|
| 0 · Fundamentos y entorno | Aprobado | Oscar aprobó el bloque 0 el 23 de diciembre de 2026. Pasaron tipos, compilación y pruebas HTTP. |
| 1 · Persistencia, perfiles y feed | Aprobado | Oscar aprobó el bloque 1. |
| 2 · Wallet e identidad | Aprobado | Oscar verificó inicio de sesión con Varial, perfil, publicación, edición, persistencia y cierre. |
| 3 · Micropago y recibo | Aprobado | Oscar aprobó definitivamente el bloque 3. |
| 4 · Ranking y reconocimiento | Aprobado | Oscar aprobó P0 y conservó v0.1.0. |
| 5 · NFT y venta atómica | Aprobado | Venta N01 verificada con artista y tesorería en la misma cuenta. N02 local. |
| 6 · Integración y entrega | Cerrado para el hackathon | Versión v1.0.0-hackathon preparada. Excepción temporal de seguridad aprobada. Publicación y entrega externa pendientes. |

## Comprobaciones de la subtarea 0.1

- Antes de crear los documentos, `git status --short -uall` mostró únicamente `?? docs/PLAN.md`. La rama local `main` aún no tenía commits.
- Entorno observado en WSL2 con Ubuntu 24.04.5 LTS, Git 2.43.0, Node.js 26.14.0, npm 11.21.3 y Codex CLI 0.179.0.
- Al cerrar 0.1 aún no había workspace ni aplicaciones.

## Comprobaciones de la subtarea 0.2

- Node.js 26.14.0 y npm 11.21.3 en WSL2. npm reconoció ambos workspaces e instaló TypeScript 6.0.3 localmente. Git excluye las dependencias y la caché.
- El compilador aceptó un ejemplo en memoria y rechazó cuatro casos previstos con las reglas compartidas. La simulación de `npm ci` sin conexión pasó. Falta reproducir la instalación desde un clon limpio.
- Oscar escribió los scripts `musea` y `ts:version`. Ambos devolvieron los resultados esperados.

## Subtarea 0.3 aprobada

- Las seis dependencias directas del frontend se instalaron con scripts de instalación desactivados. `npm ls --all` y la simulación de instalación sin conexión pasaron. Se comprobaron los ejecutables locales de Vite y TypeScript, la carga de la configuración de Vite y los dos scripts de Oscar.
- Oscar implementó `apps/web/src/app.tsx`. Pasaron tipos, compilación, renderizado estático y comprobaciones HTTP de desarrollo y vista previa. Codex no comprobó el navegador de Windows.

## Subtarea 0.4 aprobada

Oscar corrigió el JSON. La prueba directa obtuvo 200, application/json y `{"status":"ok"}`. También pasó el 404.

## Verificación de las subtareas 0.5–0.7

- Pasaron tres pruebas Vitest, tipos, compilación, árbol npm, simulación de instalación sin conexión y scripts de Oscar.
- El proceso preexistente en 3000 devolvió `"OK"` a través del proxy. Falló el contrato por las mayúsculas. Se dejó activo. Reiniciar la instancia antigua o usar el puerto alternativo del README.
- Arranque conjunto verificado en 3300 y 5173. Ambas rutas devolvieron 200 y el JSON exacto. Los dos servidores de prueba liberaron sus puertos al interrumpirlos.
- Oscar implementó la consulta en `apps/web/src/app.tsx`. Pasaron `npm run typecheck`, `npm run build` y las tres pruebas de Vitest. Una simulación en memoria con hooks y red simulados comprobó carga, éxito, estado incorrecto, HTTP 503, JSON inválido y error de red.
- Oscar añadió limpieza del efecto y roles accesibles. La simulación confirmó que ni un éxito ni un error tardíos reemplazan el resultado vigente. Se repitieron tipos, compilación y las tres pruebas HTTP con éxito. Oscar confirmó el funcionamiento manual.

## Revisión documental del bloque 0

Se comentaron los fuentes y se documentaron los JSON en Markdown. La comparación de los siete módulos TypeScript, TSX y JavaScript produjo JavaScript idéntico al omitir comentarios. Los JSON y el lockfile conservaron su contenido. Pasaron la comprobación de tipos, la compilación web en memoria y las tres pruebas de Vitest. Oscar autorizó la [implementación del bloque 1](BLOQUE_1.md).

## Bloque 1 · 23 de diciembre de 2026

- Instalación nativa privada en WSL sin sudo, PostgreSQL y psql 16.16. Servicio local por socket iniciado. Sin unidad de sistema ni arranque automático. Dos bases creadas vacías con tres roles independientes por base.
- Dos migraciones y carga repetidas en ambas bases. Tres perfiles ficticios, seis SVG originales. Las seis obras, el orden y la atribución se conservaron al detener y volver a iniciar el clúster. Sin base, catálogo 503 y salud 200. EXPLAIN eligió el índice artworks_feed en la consulta de orden probada.
- Pasaron tipos, compilación, resolución npm y simulación de npm ci sin conexión. Vitest pasó 11/11 con pruebas reales de permisos, integridad, migración concurrente, detección de ediciones, reversión, paginación, visibilidad, errores HTTP y recuperación del proxy. Se corrigió un comentario inválido en SQL.
- Arranque conjunto comprobado en 3301 y 5174. Consulta directa y reenviada idénticas. Tras corregir el cierre doble del pool, Ctrl+C liberó ambos puertos correctamente.
- Comprobación puntual con Chromium 158.0.8127.0 y Playwright Core 1.66.1 desde la caché ignorada. El navegador cargó seis imágenes y seis títulos distintos tras paginar. Se probaron Tab al enlace de inicio, ficha, recarga, perfil, atrás y adelante, vista de 360 px sin desbordamiento horizontal, perfil vacío, 404 y reintento tras detener y recuperar Express. Sin errores JS no controlados. No se probó lector de pantalla ni dispositivo físico.
- Las pruebas de este bloque no constituyen una reproducción completa del proyecto en otra máquina. Pendiente de la entrega del bloque 6. No se habilitaron escrituras públicas ni se inició el bloque 2.

## Bloque 2 · avance parcial

Migración 003 aplicada en musea_test y musea_dev. Pasaron 17 pruebas con Vitest, incluidas reglas de cuenta sobre datos sintéticos, restricciones de imagen y edición de obras en SQL con rollback. Las pruebas SQL usan el rol de mantenimiento de pruebas y no demuestran autorización HTTP. Esta primera comprobación precedió a la firma de interoperabilidad.

## Bloque 2 · 25 de diciembre de 2026

Oscar confirmó «SEP-53 verificado» en el ensayo aislado con Varial Testnet. Se aplicó 004_identity en desarrollo y pruebas. Se implementaron sesiones, formularios de perfil y publicación, edición de textos y autorización de propietario. Pasaron tipos, compilación y 20 pruebas en cinco archivos. [Evidencia y límites](EVIDENCE.md). Pendiente el recorrido integrado con firma personal, publicación en desarrollo y aprobación de Oscar. No se inició el bloque 3.

## Bloque 3 · pendiente de prueba personal

Migración 005 aplicada a desarrollo y pruebas. Implementados preparación, consentimiento de firma y envío separados, recuperación tras recarga, verificación de Testnet y recibo único. Pasaron tipos, compilación y 29 pruebas. Ver [evidencia](EVIDENCE.md) y [recorrido D01](BLOQUE_3.md). Falta comprobar la operación personal, cotejar Horizon y verificar un único registro en desarrollo antes de cerrar el bloque.

## Bloque 3 · ampliación de comprobantes

D01 comprobado en tres pagos existentes sin reenvío. Migración 006 aplicada en desarrollo y pruebas. Historial, recibos, impresión y mensaje privado implementados. Pasaron la suite de 29 pruebas, tipos, compilación y generación de PDF en Chromium con un comprobante ficticio. Pendiente la revisión personal de Oscar. El bloque 4 no se ha iniciado.

## Bloque 3 · correcciones de historial

Pago de 10 XLM verificado en modo lectura y elegible para el mensaje del donador. Se separaron la recuperación de intenciones activas y el historial, con acceso privado a mensajes desde ambos sentidos. Pasaron las regresiones HTTP y de navegador indicadas en EVIDENCE.md. Pendiente la revisión personal de Oscar.

## Bloque 4 · reconocimiento

Se aplicó la migración 007 a desarrollo y pruebas. Se comprobaron los rankings, seis insignias, progreso, estado inicial y preferencias privadas por defecto. Pasaron las 37 pruebas, tipos, compilación y comprobación pública de navegador. El alcance de P0 queda congelado para revisión. No se inició el bloque 5.

## Segunda revisión de seguridad del bloque 5

Oscar aprobó la separación de roles y la URI derivada. Ambas correcciones pasaron las pruebas locales. La [evidencia](EVIDENCE.md#segunda-compilación-previa-al-despliegue) identifica el nuevo Wasm. Falta autorización específica para la primera operación en Testnet. No se activó el mercado.

## Carga verificada del código en Testnet

Oscar autorizó, firmó y envió la carga. Stellar RPC confirmó SUCCESS en el ledger 6464773 y los bytes almacenados coinciden con la segunda compilación. Véase la [evidencia de la carga](EVIDENCE.md#carga-del-wasm-confirmada-en-stellar-testnet). Sigue pendiente la autorización independiente para crear la instancia. El mercado permanece inactivo.

## Instancia activa y mercado local habilitado

Se confirmó la creación y se integró el contrato con npm run dev. La [evidencia de la instancia](EVIDENCE.md#instancia-confirmada-en-stellar-testnet) recoge las comprobaciones en cadena y en navegador. La prueba con una obra certificada, acuñada y vendida mediante firmas personales sigue pendiente.

## Verificación pública de Testnet

Los recibos, el panel de donaciones y las operaciones NFT ofrecen una consulta directa mediante RPC y un enlace a Stellar Expert. El verificador GET /api/nft/transactions/{hash} reconstruye la huella en Testnet sin actualizar el estado de las operaciones. Un resultado ausente puede quedar fuera del historial disponible y no autoriza reenvíos. Se comprobó la persistencia de la copia existente al reiniciar ambos servidores. Véase [EVIDENCE.md](EVIDENCE.md#verificación-de-enlaces-y-persistencia-tras-reinicio).

## Colección del primer NFT

El NFT 1 aparece en «Mi colección» del perfil público de su titular y las obras creadas tienen una galería independiente. La [comprobación de persistencia](EVIDENCE.md#colección-pública-del-nft-1) abarca recarga, reinicio y una prueba de cierre de sesión aislada. La compra fue comunicada por Oscar. La comprobación independiente de esta revisión cubre la titularidad actual.

## Cierre del bloque 5

Oscar aprobó el bloque 5 el 27 de diciembre. La [revisión económica N01](EVIDENCE.md#n01--revisión-económica-del-nft-1-en-testnet) documenta el límite de la prueba con dos cuentas. El bloque 6 espera aprobación. Quedan pendientes la reproducción desde una copia limpia y la preparación de la entrega. La etiqueta v0.1.0 identifica el MVP anterior.

## Bloque 6 · Rediseño

Oscar aprobó la dirección artística. La [guía visual](JARDIN.md) y las [evidencias](EVIDENCE.md#bloque-6--el-jardín-de-las-musas) describen los recorridos verificados. Falta la revisión personal del diseño. La reproducción desde una copia limpia y la preparación de la entrega se mantienen pendientes.


## Bloque 6 · Ensayo de entrega

Oscar aprobó la interfaz y congeló las funcionalidades. El [README](../README.md) y la [guía para jueces](JUDGES.md) separan la muestra pública, el recorrido del operador y la evidencia anterior. Se reprodujo el arranque en una copia de trabajo con clúster nuevo. La [revisión](EVIDENCE.md#ensayo-de-entrega-local) indica qué falta comprobar. Sin cambios de versión ni publicación.


## Bloque 6 · Instalación aislada y riesgo de dependencias

La [reproducción con caché](EVIDENCE.md#instalación-limpia-con-caché) completa el ensayo previo sin reutilizar node_modules ni el clúster existente. El [análisis de dependencias](DEPENDENCIES.md) distingue tres avisos y cuatro paquetes afectados. Las condiciones de explotación no se observaron en las rutas revisadas. Los avisos siguen abiertos. No se autorizaron cambios de dependencias.

## Cierre del bloque 6 · v1.0.0-hackathon

Oscar autorizó cerrar el bloque con la interfaz y las funcionalidades congeladas y aceptó temporalmente los riesgos documentados. La [ficha de entrega](RELEASE.md) resume los resultados y límites. La preparación local no acredita la creación de la etiqueta, la publicación en GitHub ni el envío a DoraHacks. En ese momento no se había elegido una licencia de software.

## Ajuste de arranque de v1.0.0-hackathon

Se verificó [la detección temprana de puertos ocupados](EVIDENCE.md#puertos-alternativos-de-la-demo) y el arranque alternativo en 3397 y 5197. La revisión sustituye al inventario anterior con 124 archivos candidatos y 40 pendientes. No cambia el alcance funcional.

## 28 de diciembre · Licencia posterior al hackathon

Se preparó localmente [MIT](../LICENSE) para el código propio y su documentación, con [alcance separado](../THIRD_PARTY.md) para materiales de terceros y recursos visuales. La revisión de las declaraciones de dependencias está en el [inventario](LICENSE_INVENTORY.md). No se cambió la etiqueta v1.0.0-hackathon ni se publicó esta revisión.
