# Microdonaciones directas de Musea

Este bloque permite enviar XLM de prueba a una obra publicada por otro perfil. Stellar Testnet es pública y puede reiniciarse. Los fondos no tienen valor real. La atribución de la obra depende de Musea. La cadena acredita la transferencia entre cuentas.

## Prueba personal D01

1. Con PostgreSQL iniciado y las dependencias actualizadas, ejecuta `bash scripts/pg.sh start`, `npm run db:migrate` y `MUSEA_WEB_PORT=5175 MUSEA_API_PORT=3302 npm run dev`. Abre http://localhost:5175. Si ya está en marcha, utiliza la instancia existente.
2. Usa una cuenta clásica sencilla de Testnet distinta a la del artista. Comprueba que tenga XLM de prueba disponibles. Inicia sesión y crea el perfil del pagador si aún falta. El mensaje SEP-53 solo acredita la identidad.
3. Abre la ficha de una obra ajena fuera de la demo. Introduce 0.1 XLM. Pulsa **Preparar donación**. Comprueba la dirección completa del destinatario contra la wallet del artista por separado. Comprueba origen, Testnet, importe, comisión máxima, límite temporal y memo.
4. Pulsa **Firmar en Varial**. Verifica los mismos términos en la extensión. Debe haber un único Payment nativo sin otra operación ni destinatario. Si algo difiere, cancela. La comisión de red es adicional. Musea recibe cero.
5. Tras firmar, decide personalmente si autorizas el envío en el diálogo de Musea. Una transferencia incluida con éxito es irreversible. No compartas claves, XDR firmado, cookies ni tokens.
6. Si sigue pendiente, recarga la misma ficha y pulsa **Consultar estado sin reenviar**. Después de confirmar pulsa **Consultar recibo** y compara sus datos con el enlace de Horizon Testnet. Comprueba successful, hash, source_account, ledger, created_at, fee_charged, memo_type, memo y operation_count. Abre el enlace de operaciones del JSON para validar from, to, asset_type native y amount. El memo binario puede mostrarse en Base64 en Horizon y hexadecimal en Musea. El hash identifica la transacción, mientras que el memo vincula su contexto con la obra.
7. Para aportar evidencia basta el hash público, que permite consultar las cuentas e importe. Un pago manual independiente de aprendizaje no cuenta como donación Musea.

## De la cantidad al recibo

[Importes](../apps/api/src/money.ts) convierte el texto en BigInt. Por ejemplo, 0.1000001 XLM equivale a 1000001 stroops. Se rechazan entradas con exponente, coma, signo, espacios, más de siete decimales o fuera del intervalo. Los importes y secuencias viajan como texto JSON. PostgreSQL usa bigint.

[API privada](../apps/api/src/donations.ts) aplica la sesión de Varial del bloque 2. Todas las rutas parten de /api/donation-intents.

- POST en la colección recibe artworkId y amount en XLM. Obtiene perfiles, claves públicas y obra desde PostgreSQL. La consulta descarta demos, borradores y autodonación detectable. Múltiples perfiles de una misma persona no se pueden identificar por dirección.
- GET con ?artworkId=… recupera solo una intención activa, ready o pending. El índice parcial garantiza que exista como máximo una por pagador y obra. Si todas están cerradas devuelve null. GET /:id conserva la consulta privada de la intención concreta. El comprobante individual se lee por /api/receipts/:id.
- POST /:id/cancel descarta una preparación antes de conceder el envío. POST /:id/reserve pasa de ready a pending una sola vez tras autorizar. Ambos reciben el hash previsto.
- POST /:id/confirm recibe el hash y permite consultar repetidamente. El backend obtiene la evidencia desde el nodo fijado en código. Nunca acepta participantes, XDR ni una declaración de éxito como prueba del cliente.

[Verificador](../apps/api/src/stellar.ts) comprueba la frase de red, las cuentas, la reserva mínima según entradas y patrocinios, las obligaciones de venta y la comisión base. Estos datos pueden cambiar antes de incluirse la transacción. El pagador asume la tarifa. Incluso una transacción fallida incluida en ledger puede consumir secuencia y comisión.

[Constructor web](../apps/web/src/payment.ts) reproduce la huella calculada en el servidor. El SDK incrementa la secuencia previa en uno. minTime y maxTime corresponden a los segundos Unix almacenados con 300 segundos de diferencia. El memo contiene 32 bytes aleatorios y no identifica al artista por sí solo. La frase de red separa la firma de otras redes. La extensión firma el XDR. Musea comprueba la firma del pagador con el SDK y revalida la selección de Varial antes de transmitir. El navegador conserva el sobre solo en memoria.

[Persistencia](../db/migrations/005_donations.sql) conserva el hash antes de cualquier envío. El backend decodifica envelope_xdr, verifica el hash bajo Testnet y compara remitente efectivo, destino, importe exacto, activo nativo, secuencia, tarifa, condiciones temporales, memo, número de operaciones y éxito comunicado por Horizon. No admite fee-bump, multifirma ni origen explícito de operación. La confianza en la inclusión depende del Horizon configurado y su conexión HTTPS.

Una sentencia UPDATE RETURNING seguida de INSERT en la misma CTE registra el recibo o revierte todo. La unicidad de intención y hash evita duplicados. Una petición simultánea que pierde la carrera obtiene el mismo recibo.

## Recuperación

Una respuesta perdida del navegador puede dejar el estado pendiente aunque no se haya emitido el pago. La consulta posterior busca el hash sin retransmitir. Un 404 temprano no prueba fallo. Se espera a que el último ledger indexado supere maxTime antes de considerar vencido un hash ausente. Si Horizon está caído, el estado permanece recuperable. La ausencia tras reinicio o retirada del historial de Testnet no descarta una inclusión antigua. Comprueba primero el hash y el historial de ambas cuentas. Un desacuerdo en la evidencia requiere revisión sin prometer devolución.

Si Varial cancela, no hay envío. Ante secuencia en conflicto, saldo insuficiente o tarifa inadecuada, comprueba primero el estado. Solo prepara otro intento cuando el anterior se haya resuelto. Una nueva donación requiere volver a autorizar todo el flujo.

## Referencias oficiales

- [Operaciones y transacciones clásicas](https://developers.stellar.org/docs/learn/fundamentals/transactions/operations-and-transactions)
- [Varial](https://docs.varialwallet.com/)
- [Envío a Horizon](https://developers.stellar.org/docs/data/apis/horizon/api-reference/submit-a-transaction)
- [Consulta independiente por hash](https://developers.stellar.org/docs/data/apis/horizon/api-reference/retrieve-a-transaction)

## Historial y comprobantes privados

Después de entrar con Varial, abre **Mi perfil y galería** y elige **Realizadas** o **Recibidas**. El historial recupera comprobantes confirmados de PostgreSQL en páginas de quince. Los movimientos se ordenan por ledger descendente y UUID para desempatar. Los controles del perfil público no conceden acceso a datos privados.

En **Realizadas**, la opción **Escribir al artista** lleva al formulario del recibo apto aunque existan donaciones posteriores. En **Recibidas**, pulsa **Leer mensaje recibido** para consultar el texto privado sin salir del historial. Solo se solicita el texto al abrirlo.

El enlace permanente de cada comprobante es `/recibos/:id`, con el UUID de la intención. Puedes guardarlo y volver a entrar con la cuenta del artista o del donador. **Imprimir o guardar como PDF** abre el diálogo del navegador. Selecciona una impresora o el destino de guardado en PDF. El documento incluye las direcciones, el hash y la URL completa de Horizon. El mensaje y los controles quedan fuera de la impresión. Guarda el archivo en un lugar de confianza.

La migración 006 conserva el título, el nombre del donador y el del artista en donations. Para recibos anteriores usa las etiquetas disponibles durante la migración. Desde entonces se capturan en la misma sentencia de confirmación. Las cuentas, el importe y el hash proceden de la intención comprobada. El coste real de red procede del ledger y la comisión de Musea es cero.

### Mensaje opcional

Un pago individual confirmado de al menos 100000000 stroops (10 XLM) habilita un mensaje del donador al artista. No se acumulan pagos. El texto admite hasta 500 puntos de código Unicode. No se puede sustituir ni editar tras enviarlo. React lo muestra como texto, sin interpretar etiquetas, Markdown ni scripts. El mensaje no forma parte de la transacción ni requiere otra firma de pago.

- GET /api/receipts?direction=sent o received devuelve movimientos propios con indicadores hasMessage y canWrite, sin el texto del mensaje. El parámetro cursor permite continuar.
- GET /api/receipts/:id compara la sesión vigente con los dos participantes antes de leer el detalle. No existe enlace público al mensaje.
- POST /api/receipts/:id/message recibe solo el campo message. La sentencia SQL selecciona exclusivamente el recibo confirmado del donador que alcanza el mínimo y crea la fila en donation_messages. La clave primaria por recibo decide cualquier carrera. El intento posterior obtiene 409 y la primera versión permanece intacta.

Los datos se guardan en PostgreSQL local. La privacidad es un control de acceso de la aplicación. No hay cifrado de extremo a extremo frente al administrador de la base. No incluyas secretos.
