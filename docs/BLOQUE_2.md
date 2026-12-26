# Identidad y publicaciones en Testnet

Musea usa [Varial](https://docs.varialwallet.com/) para firmar mensajes [SEP-53](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md). La firma acredita control de una clave. Una consulta separada comprueba la autoridad de esa clave en la cuenta clásica. La firma no mueve fondos. No intervienen activo, destino de pago, comisión, secuencia, memo ni envío de transacciones.

## Recorrido personal

1. Sigue el [arranque del README](../README.md). Usa localhost con el puerto indicado al iniciar Vite. El origen autorizado es http://localhost seguido del puerto MUSEA_WEB_PORT o 5173. Si se configura MUSEA_ORIGIN debe ser un origen exacto, sin ruta ni barra final. Usa HTTPS fuera del desarrollo local. Las cookies de localhost se comparten entre puertos. Evita ejecutar aplicaciones locales no confiables al mismo tiempo.
2. Selecciona en Varial una cuenta G existente en Testnet, con clave maestra de peso uno, sin otros firmantes y con umbrales cero o uno. Conectar y cancelar debe conservar el catálogo sin iniciar sesión.
3. Repite la conexión. Compara las seis líneas completas de la confirmación con Varial antes de autorizar. Deben indicar «Musea | Iniciar sesión», origen local, «Test SDF Network ; September 2015», dirección completa, 64 dígitos hexadecimales y vencimiento UTC. Cancela si aparece una transacción. Nunca compartas claves, firmas o cookies.
4. Crea un perfil y publica una imagen propia JPEG, PNG o WebP. Máximo 5 MiB, 4096 píxeles por lado y 12 millones de píxeles. Confirma derechos, comprueba la ficha y edita sus textos. Recarga la galería y verifica que persisten. La edición conserva el archivo original recodificado.
5. Cambia de cuenta en Testnet y vuelve a la pestaña. Comprueba el cierre. Tras entrar como otro titular, la ficha ajena debe carecer del formulario de edición. Cierra sesión y recarga.

## Cómo se acredita la identidad

[Wallet.tsx](../apps/web/src/Wallet.tsx) solicita permiso de lectura y compara red y cuenta antes y después de la firma. [auth.ts](../apps/api/src/auth.ts) crea un desafío de cinco minutos para POST /api/auth/challenge. El nonce público y la cookie privada del navegador son independientes. Otro navegador no puede canjear solo el mensaje y su firma.

El texto usa UTF-8, separadores LF y ningún salto final. El SDK aplica el prefijo SEP-53 y SHA-256, luego verifica Ed25519 con la clave pública. POST /api/auth/verify toma únicamente nonce y firma Base64. El servidor recupera el mensaje almacenado. El [primer vector oficial](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md#test-cases) usa «Hello, World!». La prueba en tests/security.ts verifica el original y rechaza alterar el último signo o la clave.

El UPDATE de intentos admite tres reservas por desafío. El límite adicional de 15 solicitudes por minuto e IP se comparte entre creación y verificación. El contador de IP está en memoria por proceso y Vite puede agrupar clientes bajo una misma IP. Las escrituras editoriales admiten 20 solicitudes por minuto e IP. Estas cuotas corresponden a una instancia local.

[testnet.ts](../apps/api/src/testnet.ts) comprueba la frase de red de Horizon Testnet y lee la cuenta por HTTPS antes de crear la sesión y al solicitar una escritura. Esta consulta revela la dirección pública a Horizon. Se deniegan cuentas inexistentes, multifirma o delegadas. Una caída externa bloquea las escrituras. El servidor no puede observar directamente la selección de la extensión. React comprueba cambios al recuperar el foco, cada diez segundos y antes de guardar. Si la pestaña está cerrada o sin conexión, la revocación puede demorarse hasta recuperar contacto o caducar.

La sentencia DELETE RETURNING consume el desafío y alimenta el INSERT de sesión. PostgreSQL revierte ambos cambios ante un error. Cada token aleatorio de 32 bytes queda solo en una cookie HttpOnly y SameSite Strict, Secure en HTTPS. PostgreSQL conserva SHA-256 del token. Caduca a los 30 minutos. POST /api/auth/logout elimina la sesión y el intento pendiente. Una petición posterior de desafío limpia filas vencidas. La caducidad se exige aunque todavía existan filas.

## Autorización

GET /api/me devuelve identidad y perfil propios. PATCH /api/me recibe name y bio. POST /api/artworks acepta multipart con image, title, description, altText y rights igual a true. PATCH /api/artworks/:id acepta solo los tres textos. Se requiere X-Musea y origen exacto en escrituras. X-Wallet detecta discrepancias, nunca elige titular. Los permisos dependen de la sesión, del perfil persistido y de la condición de propietario del UPDATE. La segunda consulta de sesión con FOR SHARE coordina escrituras con el cierre tras procesar la carga. La publicación y la imagen WebP se insertan juntas.

La migración 004 necesita el rol member que crea bash scripts/pg.sh start. La aplicación reserva reader para vistas públicas. Los códigos 401, 403, 413, 415, 429 y 503 indican respectivamente sesión o prueba inválida, autorización denegada, exceso de tamaño, contenido incompatible, cuota agotada e indisponibilidad.
