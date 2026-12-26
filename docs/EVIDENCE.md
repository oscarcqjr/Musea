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
