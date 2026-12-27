# Mercado primario de Musea en Stellar Testnet

Esta guía permite reproducir la verificación local y distinguirla de una venta en red. P0 funciona sin configurar el mercado. La etiqueta v0.1.0 conserva el MVP anterior.

## Entorno reproducible

Se comprobaron [Rust](https://rust-lang.org/tools/install/), la [preparación de Soroban](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup) y [Stellar CLI 30.1.0](https://github.com/stellar/stellar-cli/releases/tag/v30.1.0). En este WSL se instalaron Rust y Cargo 1.101.0, la biblioteca estándar para wasm32v1-none y Stellar CLI 30.1.0 en la caché ignorada .npm-cache/soroban. Se contrastaron las huellas de los archivos con los manifiestos oficiales. El entorno necesitó además enlazador y cabeceras de GCC 13 y libc locales. Para consultar el PDF se extrajo pypdf en la misma caché. No se cambió el PATH global.

En un clon sin caché, preparar esas versiones, un enlazador C y el objetivo wasm32v1-none. Con permiso de instalación, ejecutar `cargo fetch --locked --manifest-path contracts/musea/Cargo.toml` una vez. Cargo.lock fija soroban-sdk 26.1.1 y stellar-tokens 0.7.3. La CLI ensambla la especificación del Wasm. Una compilación aislada con cargo build no sustituye ese paso. El código web y la API reutilizan @stellar/stellar-sdk 17.5.0 y la integración existente de Varial.

Desde la raíz, con PostgreSQL local iniciado y las dependencias de P0 disponibles, ejecutar estas comprobaciones.

```bash
npm run typecheck
npm run build
node apps/api/dist/db/cli.js migrate dev
npm test
bash scripts/check-soroban.sh
```

El último script usa la caché sin descargas de Cargo. La CLI avisó de la búsqueda predeterminada de .env en directorios superiores. No colocar credenciales allí. No se necesita una identidad para compilar. El artefacto local quedó en `.npm-cache/soroban/target/wasm32v1-none/release/musea.wasm`.

## Límites de la revisión de seguridad

Se usó [stellar-tokens 0.7.3](https://docs.rs/stellar-tokens/0.7.3/stellar_tokens/non_fungible/index.html) de OpenZeppelin. El [informe del 6 de abril de 2026](https://github.com/OpenZeppelin/stellar-contracts/blob/main/audits/Stellar%20Contracts%20Library%20v0.7.0%20Audit.pdf) corresponde a la candidata 0.7.0. Revisa cambios entre 82f9711 y 239a2a7 y registra correcciones en d55dd37. El alcance NFT incluye mod.rs, storage.rs y partes de enumerable y votes. Musea usa Base, sin esas extensiones.

Contrastamos los archivos instalados mod.rs, storage.rs y overrides.rs de non_fungible con [d55dd37](https://github.com/OpenZeppelin/stellar-contracts/tree/d55dd37/packages/tokens/src/non_fungible). Coincidieron byte por byte. El listado de alcance no menciona overrides.rs. Esa comparación no acredita una auditoría integral de 0.7.3, sus dependencias, el Wasm, el contrato de Musea ni la integración con Varial. La lógica de venta es propia y requiere revisión independiente antes de contemplar otro uso.

La interfaz exportada, inspeccionada con Stellar CLI, coincide en las once operaciones del [borrador SEP-50](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0050.md). Utiliza u32 para saldos e identificadores. Incluye balance, owner_of, transfer, transfer_from, approve, approve_for_all, get_approved, is_approved_for_all, name, symbol y token_uri. El mercado añade constructor, attest, mint, list, cancel, buy, view y set_rate. Esto verifica la superficie del ABI. Quedan pendientes la interoperabilidad en Testnet y la validación con clientes externos.

## Cómo se conserva la autoría

1. En la ficha, el creador autenticado decide si publica una copia irreversible. La API vuelve a unir sesión vigente, creador y publicación. La migración 008 conserva el JSON UTF-8 exacto y el WebP. El nombre, la dirección, el título, la descripción y la imagen fijados serán públicos aunque después se edite la ficha. Se excluyen demos y borradores. El identificador de token procede de una columna identity, puede tener huecos y queda reservado antes de acuñar.
2. El administrador comprueba la copia y su autor y autoriza attest en la misma ficha. El contrato no puede consultar PostgreSQL. Esta certificación vincula UUID, token, artista, URI y SHA-256 e impide que cualquier tercero se adjudique una obra desde otra interfaz. El administrador es una autoridad de confianza al certificar. Un error puede bloquear la obra de forma irreversible. Revisar la huella, el UUID y la dirección antes de aprobar. El contrato genera la URI canónica a partir de los 32 bytes y la API contrasta el resultado con la copia.
3. El artista debe autorizar mint para esa huella. Ningún cambio posterior de dueño permite volver a acuñar el UUID en este contrato. token_uri identifica el contenido mediante urn:sha256. La copia se consulta con GET /api/nft/{uuid}/metadata y /image. El hash del JSON cubre también el hash del WebP. La compra no cede derechos de autor.
4. Los permisos SQL y el disparador impiden actualizar y borrar la copia mediante DML ordinario. La disponibilidad depende de copias de seguridad y de la administración de PostgreSQL. La cadena preserva la huella, sin almacenar la imagen ni garantizar su disponibilidad. Conservar también las identidades y la secuencia al restaurar. No reiniciar el índice contra un contrato con emisiones anteriores.

## Venta y comprobación de titularidad

La única red aceptada es Testnet. Se contrastó su frase con getNetwork. El constructor compara el identificador de red y fija el contrato nativo de XLM derivado con Asset.native().contractId(Networks.TESTNET), `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`. No existe argumento de activo en buy. El comprador paga desde su cuenta mediante el [Stellar Asset Contract](https://developers.stellar.org/docs/tokens/stellar-asset-contract). Musea no custodia el precio.

El artista titular firma list. La tasa inicial es 300 puntos básicos. El administrador puede firmar set_rate entre 0 y 1000 mediante el contrato y solo para ofertas futuras. Cancelar incrementa la revisión. También la incrementan las transferencias directas y delegadas. El primer cambio efectivo de dueño cierra para siempre la venta primaria aunque el NFT vuelva al autor. Las transferencias externas pueden ser gratuitas. No hay reventas ni regalías en Musea.

En buy se exige autorización del comprador, propietario actual correcto, revisión, precio y tasa exactos. La comisión es la división entera de precio en stroops por 10 000 tras multiplicar por los puntos básicos. Con 10 001 stroops al 3 %, corresponden 300 a tesorería y 9701 al artista. Una fracción inferior a un stroop queda a favor del artista. Se cierra la oferta, se ejecutan los pagos y se transfiere la pieza en la misma invocación. El evento Sale refleja el reparto. Una excepción revierte el estado comercial, aunque la red puede cobrar por una transacción fallida y consumir secuencia. No se insertan donaciones ni se altera el ranking.

Estudiar rollback_nft en contracts/musea/src/tests.rs. La prueba fuerza el saldo NFT del comprador al máximo u32 exclusivamente en el host de laboratorio. Al incrementar ese saldo falla la transferencia final, después de los pagos. Se vuelven a consultar los tres saldos XLM, el titular y la oferta con su revisión original. rollback_second_payment cubre el fallo anterior cuando alcanza para el neto pero falta un stroop para la comisión. Los ensayos positivos usan autorizaciones simuladas y un SAC local. El ensayo negativo retira las autorizaciones. No hay fondos ni firmas reales en esas pruebas.

La API contrasta la red y la huella del código desplegado con la configuración del operador. Simula view por RPC para leer owner_of junto a la oferta. La colección recorre candidatos locales en páginas de seis, compara cada titular con la dirección del perfil y excluye obras propias. Puede incluir adquisiciones por transferencia gratuita. Cada lectura corresponde a un ledger concreto, sin instantánea global entre páginas. El coste de recorrer todas las copias crece con la colección. RPC es una dependencia de confianza. Si falla, se bloquea el mercado. Los datos persistentes pueden archivarse y requerir restauración autorizada. El contrato extiende TTL al guardar la pieza. Los reinicios periódicos de Testnet pueden borrar la historia.

## Procedimiento de activación para otro entorno

Oscar eligió dos cuentas clásicas distintas. Verificar el Wasm y los argumentos del constructor antes de cada firma personal. Registrar el identificador público, la huella y las transacciones en EVIDENCE.md. Configurar en la API MUSEA_NFT_CONTRACT con el identificador C… y MUSEA_NFT_WASM_SHA256 con los 64 caracteres hexadecimales del artefacto aprobado. Sin ID ni huella el mercado queda inactivo. Para activarlo también se requieren MUSEA_NFT_ADMIN y MUSEA_NFT_TREASURY con las direcciones públicas completas aprobadas por Oscar, en ese orden. La API rechaza discrepancias al consultar view(0).

Tras reiniciar Musea, comprobar con perfiles separados la certificación, acuñación, listado, cancelación, nuevo listado y compra. Cada participante revisa la cuenta de origen, el contrato, los términos y el límite de red antes de firmar en Varial. La simulación obtiene recursos y secuencia. La propuesta vence a los 180 segundos y no requiere memo. La firma se verifica localmente y se pide un clic adicional para enviar. La huella se guarda antes del intento. Consultar resultado tras recargar y contrastar titular, saldos y evento por RPC. Si RPC devuelve NOT_FOUND, no repetir el pago a ciegas. El historial RPC es limitado y una huella antigua puede requerir reconciliación manual. Finalizar verificando atribución, colección y ranking sin variaciones por la compra.

## Revisión previa al despliegue · 26 de diciembre de 2026

Registro histórico del primer Wasm, sustituido por la revisión indicada al final. Los dos hallazgos siguientes se corrigieron antes de solicitar despliegue.

- **Separación de roles, prioridad alta.** El constructor (líneas 128–143) valida la red pero acepta dos direcciones iguales o direcciones de contrato. La API exige cuentas clásicas pero no comprueba que sean distintas ni que sean las previstas. Los roles no se pueden rotar. Un error de copiado puede concentrar ambos permisos económicos, bloquear la operación o dirigir comisiones a otra cuenta. Corrección aprobada y aplicada para exigir dos cuentas clásicas distintas al construir y contrastar ambas direcciones con las aprobadas en el servidor antes de habilitar la interfaz. Probar duplicación, tipo incorrecto y configuración invertida.
- **Vinculación de contenido, prioridad media.** attest (165–178) comprueba 75 bytes de URI, sin comprobar que sean el prefijo y la huella correctos. La API rechaza discrepancias, pero el UUID ya queda reservado irreversiblemente. Corrección aprobada y aplicada para derivar la URI del digest en Rust, eliminar ese argumento del cliente y probar la correspondencia exacta. Una nueva compilación requerirá una nueva huella aprobada.
- **Autorizaciones.** Solo administración certifica y cambia tasas. El artista certificado autoriza mint con la huella y firma list y cancel como titular. El comprador autoriza buy y los pagos internos. La certificación sigue requiriendo revisión humana independiente de creador, UUID y contenido. Una administración comprometida podría reservar obras aún libres para otro artista. No puede cambiar el creador de las ya certificadas. Una cuenta común entre artista y administración eliminaría la separación práctica de esas dos firmas. Usar perfiles de prueba separados.
- **Titularidad.** buy verifica owner_of y la revisión exacta antes de pagar. Base::update vuelve a verificar el titular y limpia la aprobación individual. transfer y transfer_from invalidan el precio y al cambiar de dueño cierran la oferta primaria. Un permiso de operador puede permitir transferencias gratuitas fuera del mercado. El 3 % solo se aplica a buy. No conceder aprobaciones generales para vender.
- **Importes y atomicidad.** Para todo precio entero entre 1 y el máximo i64, el producto por hasta 1000 puntos básicos cabe en i128. El neto es positivo y su suma con la comisión coincide con el precio. Al 3 %, de 1 a 33 stroops la comisión es cero por truncamiento. El cambio de tasa no afecta ofertas anteriores. El artista no puede comprar su propia obra y la tesorería tampoco puede comprarla. Si la tesorería fuese artista ambos abonos llegarían a la misma dirección. Reservarla para recepción de comisiones. Los ocho ensayos locales iniciales pasaron al repetir el script, incluidos ambos fallos de liquidación. La [atomicidad de Stellar](https://developers.stellar.org/docs/learn/fundamentals/transactions/operations-and-transactions) no garantiza recuperar las [tarifas de red](https://developers.stellar.org/docs/learn/fundamentals/fees-resource-limits-metering). Quedan pendientes pruebas con firmas reales y el SAC nativo.

### Preparación sin operaciones de red

1. Usar dos perfiles de navegador aislados y una [wallet nueva de Varial](https://help.varialwallet.com/article/debwabbw3h-get-started-with-freighter) por perfil, con recuperaciones independientes y guardadas fuera del proyecto. No importar wallets de uso real. Identificarlas como Musea Administración y Musea Tesorería. Seleccionar Testnet en ambas. Las direcciones G no identifican la red.
2. Registrar por separado solo las direcciones públicas completas. Verificar dos veces la correspondencia de cada rol. Administración necesitará un perfil en Musea para certificar desde la interfaz. Tesorería solo recibirá XLM. La dirección pública no demuestra el control de la cuenta.
3. Antes de financiar, acordar autorización específica. Una vez activadas ambas cuentas, verificar por lectura de Horizon Testnet su existencia, firma única y saldo. Confirmar qué cuenta pagará los recursos. Propuesta: administración como origen y tesorería únicamente como destino.
4. Tras corregir y repetir pruebas, revisar hash de Wasm, red, cuenta de origen, tarifas máximas y orden de argumentos del constructor (admin, treasury). Separar la carga de Wasm de la creación de instancia. Solicitar autorización y firma personal para cada operación. Verificar el resultado de la primera antes de preparar la segunda. Nunca usar una clave privada en terminal.
5. Antes de habilitar la API, comprobar de forma independiente el ID de instancia, hash de código, red, ambas cuentas en su orden, SAC y tasa de 300 puntos básicos mediante view(0). La huella del código por sí sola no identifica los parámetros de la instancia.

## Revisión corregida y criterio de salida

La compilación desplegada tiene 18 940 bytes y SHA-256 `2f0bd24e822d79bb11b6df54dcc22802c05263cbabd6880c26500381149fe1e7`. Descartar cualquier propuesta o sobre anterior. El constructor recibe primero administración y después tesorería. Comprueba que ambas representaciones canónicas sean cuentas G distintas. Una dirección G no demuestra por sí misma existencia, saldo ni control exclusivo de una cuenta. Comprobar los firmantes otra vez justo antes de firmar.

attest recibe únicamente id, work, artist y digest. Para cada byte del digest, content_uri escribe dos dígitos hexadecimales en minúsculas, conservando los ceros iniciales. La URI ocupa 75 bytes. El artista sigue autorizando el digest al acuñar. La certificación debe cotejar la copia original con el creador porque el contrato no puede consultar PostgreSQL.

Antes de reservar se recalcula la huella de la publicación. La API comprueba los campos obligatorios, la referencia al WebP y, cuando existe certificación, el resumen de los bytes UTF-8 frente al contrato. Sin despliegue solo puede verificarse la coherencia local. Con el mercado activo un fallo de RPC impide servir los recursos verificados y devuelve 503. Un recurso inexistente responde 404. La URI no resuelve por sí sola el contenido ni lo replica. Conservar respaldos del índice y los bytes.

El ensayo rates recorre las 1001 tasas posibles con cinco precios por tasa. Comprueba conservación, neto positivo, máximo del 10 % y los extremos de i64. Las pruebas nativas usan un activo local y sustituyen en memoria el receptor tras comprobar el constructor para evitar una línea de confianza del activo emitido. Queda por comprobar en Testnet la recepción real del XLM nativo por la tesorería clásica.

## Mercado local activo en Testnet

La [instancia verificada](EVIDENCE.md#instancia-confirmada-en-stellar-testnet) se carga al iniciar desde la raíz con `npm run dev`. El supervisor lee .env.nft.local, excluido de Git, y entrega a la API solo las cuatro variables NFT descritas antes. No se necesitan claves privadas. Si falta el archivo y tampoco se proporcionan las variables, permanece el modo P0. Si el archivo está incompleto o contradice el entorno, se interrumpe el arranque para evitar mezclar despliegues. Reiniciar tras cualquier cambio.

Para comprobar la integración sin escribir en cadena, abrir una publicación real en http://localhost:5173 y comprobar el panel «NFT · Stellar Testnet». Las obras de demostración quedan excluidas. El propietario autenticado puede ver la opción de fijar copia. Esa acción es irreversible en PostgreSQL y publica su dirección y metadatos. Reservarla para la obra seleccionada. Las operaciones posteriores de certificación, acuñación, oferta, cancelación y compra requieren revisión y firma personal separadas.

## Cierre y límites para la demostración

El mercado está activo en la instalación local. La [revisión N01](EVIDENCE.md#n01--revisión-económica-del-nft-1-en-testnet) comprobó la venta a precio fijo, el cálculo de la comisión y el cambio de titular. La tesorería también vendió la obra. Usar esta distinción al explicar los dos abonos al jurado.

La sección «Mi colección» muestra la copia original y el ledger consultado, incluso para visitantes sin sesión. «Obras creadas» conserva las publicaciones del autor. La colección depende del índice local, del WebP y del JSON guardados en PostgreSQL. Un clon vacío no contiene esas copias. Nunca conectar una base recién inicializada al contrato activo para acuñar sin reconciliar primero sus identificadores. Las cuentas de prueba, el índice y los respaldos no se incluyen en Git. Un reinicio de Testnet puede invalidar contratos y referencias históricas.
