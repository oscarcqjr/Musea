# Evidencias de Musea

Este registro distingue los resultados observados, las pruebas aisladas y las comprobaciones personales pendientes. No contiene firmas ni identificadores de sesión.

## Bloque 2 · 25 de diciembre de 2026

- Oscar informó que el ensayo local de interoperabilidad con Varial en Testnet mostró «SEP-53 verificado». El ensayo exige aceptar el texto original y rechazar el modificado. Ese mensaje no inicia sesión.
- Node obtuvo HTTP 200 de la raíz de Horizon Testnet con la frase de red esperada. No se enviaron transacciones Stellar.
- npm run typecheck y npm run build finalizaron correctamente. npm test completó 20 pruebas en cinco archivos. El vector público SEP-53 se verificó con el SDK oficial. Los dobles de Varial cubren cancelación y cambios de contexto. No firman ni autentican.
- En musea_test se comprobaron las migraciones, límites de intentos, protección de origen, pruebas inválidas, expiración y concurrencia. Dos consumos simultáneos del mismo reto mediante la función SQL produjeron un solo éxito. El escenario de autorización HTTP introduce una sesión de prueba directamente en la base y controla la respuesta de elegibilidad. Verifica creación de perfil, publicación y recuperación del WebP, edición propia, denegación ajena, revocación y cierre. No demuestra un inicio real por Varial.
- Chromium sin extensión mostró cuatro imágenes en la primera página. Por el proxy de Vite en localhost:5175 respondió 200 al desafío, 204 al cierre y 401 a la publicación anónima.
- Falta completar el [recorrido integrado](BLOQUE_2.md) con la extensión personal. No se ha comprobado el despliegue HTTPS ni un flujo de producción.

Oscar confirmó personalmente el recorrido integrado del bloque 2 con Varial, creación de perfil, publicación, edición, persistencia y cierre de sesión. Aprobó el bloque.

## Bloque 3 · 25 de diciembre de 2026

- npm ls comprobó la misma versión 17.5.0 del SDK en ambos workspaces. Pasaron npm run typecheck, npm run build y npm test con 29 pruebas de siete archivos. El bundle de donación se carga por separado.
- Se consultó el último ledger de Horizon Testnet en modo lectura. En esa consulta la tarifa base era 100 stroops y la reserva base 5000000. Cada preparación vuelve a consultarlas.
- Los casos aislados cubrieron importes exactos, cancelación de Varial, red distinta, operación adicional, activo emitido, origen, destino, memo, tarifa, secuencia y caducidad. El sobre de prueba de inspect contiene relleno estructural sin firma válida. No se transmitió.
- En musea_test la prueba HTTP utilizó perfiles y sesión sintéticos, con cotización y reconciliación sustituidas por dobles. Dos solicitudes concurrentes obtuvieron una sola intención activa, una única reserva de envío y un recibo persistido tras dos confirmaciones. También se comprobaron denegación de acceso ajeno, autodonación, hash incorrecto, cancelación, timeout y recuperación.
- Chromium ejecutó el constructor del frontend local y reprodujo el hash calculado por Node con una operación y cero firmas. El proxy rechazó la consulta privada sin sesión con 401.
- D01 pendiente. No se ha firmado ni enviado una transacción real desde esta implementación durante estas verificaciones. Falta comprobar un recibo con el hash de un pago personal en Testnet.

## Bloque 3 · verificación de pagos existentes y recibos

Oscar confirmó personalmente la recepción del importe. La lectura de musea_dev identificó tres hashes diferentes de 1000000 stroops cada uno. Para cada hash se ejecutó reconcile contra Horizon Testnet sin transmitir ninguna operación. El verificador cotejó sobre XDR, fuente, destino, activo nativo, cantidad, secuencia, memo, time bounds, operación única, éxito y tarifa. Ledger, cierre y comisión coincidieron con la base, con una fila por hash. Cada comisión fue de 100 stroops. Referencias públicas abreviadas para no publicar aquí enlaces personales completos.

- Ledger 6445853, 2026-12-26 02:42:05 UTC, f7dccb7b…c8af200.
- Ledger 6445860, 2026-12-26 02:42:40 UTC, 767fa40e…2f4f9a5d.
- Ledger 6445864, 2026-12-26 02:43:00 UTC, f67593f5…7e77ffd1.

Los tres comprobantes quedan bajo el umbral individual para mensajes. No se generó otra donación. Las pruebas de mensajes usaron musea_test y respuestas hipotéticas del verificador. Se comprobó acceso con una segunda sesión, listados de ambos participantes, acceso rechazado a terceros y anónimos, intento pendiente, umbral menos un stroop, umbral exacto y superior, 500 caracteres Unicode, rechazo de 501, texto literal y exclusión de envíos concurrentes. Las pruebas se ejecutan dentro del escenario HTTP de catálogo. La suite completa pasó 29 pruebas en siete archivos tras corregir un comentario SQL inválido. También pasaron npm run typecheck y npm run build.

En Chromium se montó la vista individual aislada con datos ficticios. Tras ajustar la espera de la prueba y la importación de React DOM, se generó un PDF en memoria de 24167 bytes. El navegador mostró la cadena con etiquetas como texto literal sin crear imágenes. En modo impresión mostró el recibo y ocultó mensaje y botones. No se usó una wallet ni se leyó un mensaje personal para esta prueba.

## Regresión de recibos y mensajes del bloque 3

Una consulta de solo lectura encontró un único recibo de 100000000 stroops, sin mensaje. Horizon Testnet confirmó el pago con hash terminado en 74d42b01, ledger 6446071, cierre 2026-12-26 03:00:15 UTC y cargo de 100 stroops. La verificación independiente coincidió con PostgreSQL. No se retransmitió la operación ni se escribió un mensaje en desarrollo.

La consulta por obra antes devolvía el último pago histórico incluso sin intención activa. La corrección se probó en musea_test con confirmaciones sucesivas, recuperación de pending, retorno a null y un recibo anterior de exactamente 10 XLM todavía apto para escribir. El historial distingue mensajes existentes sin descargar su texto. Pasaron 29 pruebas de Vitest, tipos y compilación. Chromium comprobó con datos aislados el formulario inicial, el aviso tras reconciliar, la acción para escribir, la vista previa del artista y el escape de etiquetas. No se utilizó la sesión personal.

## Bloque 4 · reconocimiento

Pasaron npm run typecheck, npm run build y npm test con 37 pruebas en ocho archivos. El primer ensayo de R01 omitía una descripción obligatoria. Se corrigió la muestra sin alterar el esquema. Las pruebas incluyeron umbrales individuales, estado inicial, mes UTC, varias obras de un creador, importes repetidos, pagos pendientes, máximo, desempates por diversidad y UUID, paginación, control de titular y retirada de consentimiento. Los dos pagadores y dos creadores del escenario son exclusivos de musea_test y se retiran al finalizar.

En musea_dev se comprobó en modo de lectura la igualdad de total, máximo, artistas distintos y total del mes entre support_stats y una segunda agregación de los recibos verificados. No se publicaron importes ni se cambiaron preferencias personales. Chromium cargó /mecenas en localhost:5175, mostró las seis ilustraciones, permitió seleccionar el periodo mensual y no produjo desbordamiento horizontal a 360 píxeles de ancho. La clasificación pública estaba vacía y GET /api/me/stats sin cookie con X-Musea devolvió 401. La interacción personal con Varial y los permisos reales queda a criterio de Oscar.

## Bloque 5 · 26 de diciembre de 2026

- La etiqueta local v0.1.0 sigue apuntando a HEAD. La migración 008 se aplicó en desarrollo. Las pruebas de copias se ejecutaron dentro de transacciones revertidas en musea_test, tanto con el rol restringido como con el propietario.
- npm test completó 42 pruebas en 9 archivos. npm run typecheck, npm run build y git diff --check finalizaron correctamente.
- bash scripts/check-soroban.sh completó 8 pruebas nativas de Soroban, entre ellas el rechazo de otra red, permisos, cambio de titular directo y delegado, revisión obsoleta, compra duplicada, conservación de autoría, TTL y dos reversiones. El host usó un activo de laboratorio y autorizaciones controladas. La [guía](BLOQUE_5.md) describe los límites de estas pruebas.
- Stellar CLI produjo un Wasm de 18 257 bytes con 19 funciones exportadas y SHA-256 `ff52d975c1396a570d3703ee1ce6fddf639914914dd1a6e6007ebe459dc6f4c5`. Se inspeccionó su interfaz. No se ejecutó una venta en red.
- El proxy local devolvió enabled false sin configurar contrato y HTTP 401 al preparar una copia sin sesión. Chromium sin wallet mostró el reparto de 10 XLM en 9.7 y 0.3, y el enlace al creador en la colección, con respuestas HTTP sintéticas.
- N01 pendiente. No hubo despliegue, firma ni envío. Faltan la dirección del contrato, las verificaciones reales de titularidad, eventos, recursos y costes y el recorrido personal con Varial.

### Segunda compilación previa al despliegue

- Horizon Testnet respondió 200 para ambas cuentas distintas facilitadas por Oscar. Cada una tenía saldo y un único firmante principal de peso 1. Consulta sin firma, sin prueba de posesión.
- La base de desarrollo contenía cero copias NFT. En musea_test ambos roles recuperaron por HTTP los mismos bytes UTF-8 y WebP después de editar la publicación. Se contrastaron las huellas con PostgreSQL y se comprobó 404 ante una copia ausente. Las filas se revirtieron.
- npm test completó 43 pruebas. Pasaron npm run typecheck, npm run build y la comprobación adicional de tipos de las pruebas HTTP. El script de Soroban resolvió el enlazador local al exportar S y completó 13 pruebas nativas. Las ejecuciones repetidas devolvieron la misma huella.
- Nuevo Wasm de 18 940 bytes, SHA-256 `2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7`. WebAssembly.validate devolvió true. Se verificó la presencia del SAC nativo de Testnet y se inspeccionó la interfaz con Stellar CLI. attest tiene cuatro argumentos y el constructor conserva el orden admin, treasury. El artefacto anterior queda descartado.
- Sin operaciones de escritura en Stellar. Pendientes consentimiento para carga, instalación de instancia y ensayo N01.

## Carga del Wasm confirmada en Stellar Testnet

Oscar firmó en Varial y envió una sola operación UploadContractWasm desde administración. El panel mostró PENDING al recibir la solicitud. La consulta posterior getTransaction en https://soroban-testnet.stellar.org devolvió SUCCESS en el ledger 6464773, cerrado el 27 de diciembre de 2026 a las 04:58:45 UTC (26 de diciembre, 22:58:45 en Ciudad de México).

- Transacción [628c22bc8e8f74245cc15d9299e824d8b9245ffeb5e2d655beaad27480088a4d](https://stellar.expert/explorer/testnet/tx/628c22bc8e8f74245cc15d9299e824d8b9245ffeb5e2d655beaad27480088a4d). Se recalculó el hash del sobre con la frase de Testnet y se confirmó el origen administrativo, secuencia 27684659110346758, sin fee bump.
- Comisión efectiva según feeCharged de 11 825 406 stroops (1,1825406 XLM Testnet). El máximo autorizado era 13 598 934 stroops (1,3598934 XLM Testnet).
- SHA-256 devuelto por la operación y recalculado sobre el código recuperado mediante getContractWasmByHash del SDK: `2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7`. Los 18 940 bytes coincidieron íntegramente con musea.wasm local. La lectura se hizo cuando getTransaction informó del ledger reciente 6464804.
- Esta operación almacenó el código sin crear una instancia ni ejecutar el constructor. La verificación fue de solo lectura y no se repitió el envío.

## Instancia confirmada en Stellar Testnet

Oscar firmó y envió la creación desde administración. El 27 de diciembre de 2026 a las 05:06:00 UTC (26 de diciembre a las 23:06 en Ciudad de México), la [transacción e290fc1ae88812ec9d1fae14d0ce8989973cf03274454b73749cbd7c455df321](https://stellar.expert/explorer/testnet/tx/e290fc1ae88812ec9d1fae14d0ce8989973cf03274454b73749cbd7c455df321) quedó incluida en el ledger 6464860. Stellar RPC devolvió SUCCESS. Se recalculó el hash del sobre original y se comprobó una única operación CreateContractV2, secuencia 27684659110346759. No hubo reenvío.

- Identificador devuelto y contrastado con la simulación previa: `CB5IGXAZ745MVUV2A7E5WD2KWYSBRPCOSTNA2HPJXEFXVWFQXBUO6PTG`.
- Coste efectivo de 53 655 stroops (0,0053655 XLM Testnet) frente al máximo de 65 897 stroops.
- El código recuperado por identificador de instancia coincide con SHA-256 `2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7`.
- Los argumentos del constructor y el almacenamiento corresponden a administración y tesorería en el orden aprobado. El almacenamiento indica 300 puntos básicos y SAC nativo `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, contrastado con Asset.native().contractId(Networks.TESTNET).
- La API validó view(0) en el ledger 6464877. Chromium recibió HTTP 200 mediante el proxy en localhost:5173, con el contrato correcto, ambos roles y 300 puntos básicos en el ledger 6464889. Una obra real mostró «Sin acuñar». La espera genérica de inactividad del perfil agotó 30 segundos. La comprobación directa de la respuesta de colección devolvió HTTP 200 y cero elementos.
- Pasaron 43 pruebas de Vitest, 13 de Soroban, tipos y compilación. Las lecturas reales no incluyeron firmas, certificaciones, acuñaciones ni compras. El recorrido N01 sigue pendiente.

## Verificación de enlaces y persistencia tras reinicio

RPC devolvió SUCCESS para el hash c6adcfbf…5d5573b1, ledger 6464925, 27 de diciembre de 2026 a las 05:11:25 UTC. La huella recalculada coincide. El sobre contiene un único payment clásico y el cargo fue de 100 stroops. La consulta local encontró una donación registrada con ese hash. Horizon Testnet devolvió HTTP 200, successful true y el mismo ledger y hash. No se pudo reproducir el 404 comunicado ni determinar su causa original.

Se detuvieron y reiniciaron la API y Vite mediante npm run dev. Antes y después se descargaron por HTTP la imagen WebP y los metadatos de la única copia NFT presente en desarrollo. Ambos recursos coincidieron byte por byte con PostgreSQL y la referencia de imagen del JSON coincidió con el SHA-256 del WebP. La huella conjunta, calculada como SHA-256 de la concatenación textual de las dos huellas hexadecimales en orden JSON e imagen, fue idéntica en ambas lecturas. Se verificó persistencia ante reinicio de la aplicación, no una restauración desde respaldo.

El verificador local por RPC confirmó tanto el pago como la creación del contrato (ledger 6464860). Un hash de 64 ceros produjo un aviso sin resultado y una cadena mal formada devolvió HTTP 400. Pasaron 43 pruebas, tipos y compilación. Ninguna operación se volvió a enviar.

## Colección pública del NFT 1

Oscar comunicó la compra y el cambio de titular en el ledger 6465007. Sin volver a enviar operaciones, se contrastó el propietario actual mediante view del contrato, la dirección del perfil en PostgreSQL y GET /api/nft/collection/:id. En el ledger 6465422 la pieza ya figuraba acuñada, el comprador era distinto del autor y la API devolvía la pieza. Esto verifica propiedad actual, sin atribuir a ese ledger una nueva venta.

En la primera comprobación de Chromium se observaron tres respuestas 504 de recursos de Vite y una página sin montar. No hay evidencia suficiente para atribuir a ese fallo todas las incidencias del navegador de Oscar. La vista anterior no mostraba título ni estado durante la carga y omitía el identificador del token y el ledger.

Con la colección separada de Varial y la caché de Vite aislada por puerto, Chromium sin sesión comprobó el NFT 1 al visitar el perfil y al recargarlo. Se repitió la prueba en un navegador nuevo después de reiniciar API y Vite. En ambas ejecuciones se verificaron la decodificación del WebP, título original, enlace al perfil de autoría, nombre del artista, identificador y leyenda de titularidad con ledger. La lectura independiente tras el reinicio correspondió al ledger 6465472. Tanto la colección como su imagen devolvieron HTTP 200.

La prueba automatizada independiente usa una sesión temporal de musea_test, un lector de contrato controlado y la ruta real de cierre. Verifica eliminación de la sesión en PostgreSQL, visibilidad posterior sin cookie, exclusión del creador, retirada al cambiar el titular y error 503 ante un fallo de RPC. No se cerró la sesión personal de Oscar. Pasaron 44 pruebas en 9 archivos, comprobación de tipos, compilación y git diff --check.

## N01 · Revisión económica del NFT 1 en Testnet

Revisión del 27 de diciembre de 2026 mediante consultas de solo lectura a Stellar RPC. El identificador de instancia figura en la sección de creación. Se consultaron los eventos del contrato desde el ledger 6464860 hasta antes del 6465010. Se reconstruyeron los hashes de los sobres con la frase de Testnet y se comprobaron origen, método, contrato, token y estado SUCCESS.

- [Acuñación](https://stellar.expert/explorer/testnet/tx/3bb58513671a56455319f745aa86874de1d379cd924da66942d912e98af2b3a7) en el ledger 6464997. La cuenta que acuñó fue la vendedora.
- [Compra](https://stellar.expert/explorer/testnet/tx/f47b75432d6aa06b336f636d068849a3ab40d449668e395525092517a29ab575) en el ledger 6465007, 27 de diciembre a las 05:18:15 UTC. Una invocación buy para el token 1, revisión 1 y 300 puntos básicos. Los eventos sale y transfer de la misma transacción acreditan el precio y el cambio de propietario.
- Los dos eventos transfer del SAC nativo de XLM coinciden con el reparto. Precio de 9 990 000 000 stroops (999 XLM). Comisión truncada de 299 700 000 stroops (29,97 XLM) y neto contractual de 9 690 300 000 stroops (969,03 XLM). Ambos importes suman el precio exacto.
- **Límite de la prueba.** La cuenta de artista coincidía con tesorería y la compradora con administración. Los dos abonos llegaron a la misma cuenta, que aumentó 999 XLM. La variación de saldo de la compradora durante la operación fue de −999 XLM. Los eventos de tarifa reflejaron 90 806 stroops menos 13 997 devueltos. El cargo efectivo de red fue de 76 809 stroops según feeCharged. El coste total de la compradora fue de 999,0076809 XLM. No presentar esta operación como evidencia de abonos a dos cuentas diferentes. Ese caso se verificó en el host de pruebas local. No se repitió la venta.
- La lectura posterior en el ledger 6465513 conservaba al artista original y al comprador como titular, con oferta cerrada, precio cero y revisión 2. El hash de compra no tenía registros en donations. El ranking solo consume donaciones verificadas.
- N02 se comprobó localmente mediante compra repetida y fallos de liquidación. La revisión final pasó 44 pruebas de Vitest, 13 de Soroban, tipos y compilación. El Wasm conservó la huella desplegada. No se ejecutaron nuevas operaciones de escritura en Stellar.

## Bloque 6 · El jardín de las musas

Revisión del 27 de diciembre de 2026 sobre v0.2.0. npm test pasó 44 pruebas en nueve archivos. npm run typecheck y npm run build terminaron correctamente. bash scripts/check-soroban.sh pasó las 13 pruebas del host y conservó el hash 2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7. Git no mostró cambios en la API, PostgreSQL, el contrato, los adaptadores de Varial y de pagos ni el archivo de bloqueo npm.

### Navegador público

Chromium local cargó las cuatro fuentes y el feed real a 320, 390, 768, 1024 y 1440 píxeles sin desplazamiento horizontal. Se recorrieron la paginación, los dos periodos de Mecenas, los seis medallones, los perfiles del titular y del artista, el detalle y la colección pública del NFT 1. La lectura de Testnet en el ledger 6465758 confirmó que el token estaba acuñado y que la cuenta titular correspondía a otro perfil. Se comprobaron la decodificación de imágenes y el ancho en 320, 390 y 1440 píxeles.

El primer recorrido perdió un módulo diferido de Vite. También se habían registrado avisos de claves React repetidas. Tras aislar las cachés de desarrollo, prueba y compilación, preparar las dependencias diferidas y distinguir las claves del perfil, el recorrido público se completó sin estos errores.

### Navegador aislado

Las respuestas de API, el contexto de wallet y las cotizaciones se sustituyeron por datos sintéticos solo en el navegador de laboratorio, con tráfico externo bloqueado. Se recorrieron la creación y edición de perfil, publicación y edición de obra, preparación de copia, vistas previas de acuñación, oferta y compra, preparación y descarte de una donación, preferencias de reconocimiento, colección, historial, recibo, mensaje y cierre. Se verificó el desglose de una compra de muestra de 999 XLM y el coste de red antes de firmar. No se firmó ni envió ninguna operación. La adquisición y el recibo eran estados de prueba. La sesión personal de Oscar no se utilizó.

Se corrigió un desbordamiento del progreso en móvil. Los formularios finales se comprobaron a 320, 390 y 1440 píxeles. Se probó el salto de teclado, la ruta inexistente y la exclusión de mensajes privados en el modo de impresión de Chromium. No se probó una impresora física, una nueva firma real ni otros motores de navegador. Las relaciones de contraste de color sólido sobre marfil fueron 9,62 a 1 para el marrón, 7,50 a 1 para el texto, 5,79 a 1 para el rojo y 6,95 a 1 para el azul. Estas comprobaciones no constituyen una certificación integral de accesibilidad.

## Ensayo de entrega local

Se preparó una copia temporal con los archivos de Git y los candidatos nuevos visibles, sin configuración NFT, datos de usuario ni artefactos compilados previos. Se reutilizaron node_modules y los binarios privados de PostgreSQL 16.16. Con HOME temporal se ejecutó initdb y se crearon las dos bases vacías. Este ensayo no acredita una descarga desde cero, una instalación limpia ni otro sistema operativo.

- Node 26.14.0 y npm 11.21.3. npm ls --depth=0, npm run typecheck y npm run build finalizaron correctamente. En una carpeta con solo los manifiestos y lockfile se comprobó la resolución mediante npm ci --dry-run --offline con scripts desactivados. No se instalaron paquetes. Los 235 paquetes externos del lockfile incluyen integridad y URL del registro npm. Se recalcularon las huellas de 182 archivos de la caché local. Los otros 53 no estaban instalados ni se verificaron sus bytes.
- npm run demo -- test pasó 44 pruebas de nueve archivos. bash scripts/check-soroban.sh en el entorno original pasó 13 pruebas y produjo el mismo SHA-256 del Wasm desplegado. La compilación usó la caché de Rust existente.
- El primer ensayo detectó ECONNREFUSED al consultar Vite antes de que Express estuviera listo. Tras coordinar el arranque por IPC se hicieron dos ciclos completos de npm run demo, Ctrl+C y npm run demo -- stop en 5197 y 3397. Sin ese error. Verificados salud, seis obras con sus SVG y fichas, tres perfiles, dos rankings vacíos, mercado desactivado, parámetro inválido 400 y acceso privado rechazado con 403 y 401. Chromium recorrió Marea interior, Alma Ríos y recarga en ambos ciclos. La repetición de las ocho migraciones y la carga conservó seis obras.
- La ruta pública de verificación consultó por RPC la compra N01 existente. Devolvió SUCCESS en 6465007 y 76 809 stroops. No se repitió la compra ni se volvieron a analizar los eventos económicos en esta ronda.
- Se revisaron las exclusiones y los 121 archivos candidatos. Sin coincidencias para patrones de semilla Stellar, cabecera de clave privada, tokens comunes npm y GitHub y credenciales en URL. El análisis por patrones no garantiza ausencia total de información sensible. Se revisaron origen, sesión, consumo atómico, validación de imágenes y límites de acceso. Es una revisión interna.
- npm audit --package-lock-only --ignore-scripts contabilizó dos hallazgos altos y dos moderados, incluidos los SDK afectados. [Detalle y límites](JUDGES.md#release-limitations). No se aplicó la bajada incompatible propuesta por npm ni se modificaron dependencias. Queda pendiente una revisión separada de remediación. No se ejecutó un análisis en línea de avisos de Cargo.

## Instalación limpia con caché

El 27 de diciembre se preparó otra copia temporal con los archivos candidatos dentro de .npm-cache, un HOME nuevo y sin node_modules, dist, archivos privados ni datos de PostgreSQL. Se ejecutó `npm ci --offline --include=dev --include=optional --ignore-scripts --no-audit --no-fund` con la caché local. npm instaló 184 paquetes. cmp confirmó que el lockfile coincidía byte por byte con el original. Node 26.14.0 y npm 11.21.3. Pasaron npm run typecheck y npm run build.

Se contrastaron los SHA-256 de los cuatro paquetes locales de Ubuntu con apt. El primer intento de extracción manual falló por faltar el directorio padre temporal. Tras crearlo como hace el instalador, dpkg-deb extrajo libpq5, libxslt1.1, postgresql-client-16 y postgresql-16 en el HOME temporal. Se utilizó PostgreSQL 16.16 sin reutilizar el servidor original. No se comprobó la descarga desde los servidores de Ubuntu o npm ni se usó un clon remoto.

El primer npm run demo ejecutó initdb. El arranque y reinicio completos usaron los puertos 3397 y 5197. Se comprobaron directamente ocho registros en schema_migrations tanto en musea_dev como en musea_test en ambos ciclos. npm run demo -- test pasó 44 pruebas en nueve archivos. Se verificaron salud, seis obras y sus SVG, tres perfiles, rankings vacíos, mercado inactivo, respuestas 400, 401 y 403, y la navegación en Chromium desde Marea interior hasta la galería de Alma Ríos con recarga. Se detuvieron los procesos y el clúster temporales. Se reutilizó Chromium del entorno de pruebas. No hubo firma ni envío.

La nueva consulta de npm audit confirmó dos entradas altas y dos moderadas. Las cadenas y las tres referencias únicas se documentan en [DEPENDENCIES.md](DEPENDENCIES.md). El análisis de módulos se realizó en la copia temporal. No se modificaron dependencias.

En la misma copia se ejecutó bash scripts/check-soroban.sh con herramientas locales, copia de la caché de Cargo y directorio de compilación vacío. Pasaron las 13 pruebas del host. El Wasm recompilado produjo SHA-256 2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7, idéntico al documentado para la instancia de Testnet. No se desplegó ningún artefacto.

## Revisión de la entrega v1.0.0-hackathon

El inventario local incluye 123 archivos candidatos, 38 de ellos nuevos o modificados frente a v0.2.0. Los 104 archivos que no son Markdown coinciden byte por byte con la copia de la instalación aislada. Se conservaron los lockfiles, las ocho migraciones, las muestras, los recursos gráficos y las licencias tipográficas originales. Los resultados de la instalación anterior se reutilizan por esa coincidencia. El cierre documental no implicó otro ensayo en red.

Se comprobaron nombres y patrones comunes de credenciales en el árbol propuesto y en las dos revisiones anteriores. Sin coincidencias de los patrones buscados. El análisis no garantiza ausencia de secretos. El historial conserva metadatos de autoría y correo que el propietario debe revisar antes de publicarlo. Las huellas locales para revisión previa a Git se guardan fuera del conjunto candidato. La preparación no incluye publicación.

## Puertos alternativos de la demo

Revisión posterior al inventario inicial de v1.0.0-hackathon. Se reprodujo EADDRINUSE con 3000 y 5173 ocupados. El lanzador informó de ambos y salió antes de iniciar el clúster temporal. En la copia aislada, MUSEA_API_PORT=3397 y MUSEA_WEB_PORT=5197 permitieron iniciar la demo. Un segundo intento con ese mismo par detectó las dos colisiones. Las comprobaciones directas y por proxy funcionaron. Chromium recorrió obra, perfil y recarga. Se observaron los cuatro puertos escuchando a la vez.

Pasaron npm run typecheck, npm run build y las 45 pruebas de npm run demo -- test con la demo activa. La prueba nueva utiliza un puerto efímero ocupado y confirma que el servicio original sigue respondiendo. No se modificaron dependencias ni contrato. La comprobación libera cada socket temporal, por lo que otra aplicación podría ocuparlo antes del arranque definitivo.
