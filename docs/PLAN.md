# MUSEA
## Donde el arte encuentra su gente.

**Plan de desarrollo y aprendizaje dirigido por Oscar Contreras Quintero**  
Versión 1.2 · 23 de diciembre de 2026 · Stellar Hacks: Full Orbit  
Fecha límite comunicada: 29 de diciembre de 2026 (comprobar hora y zona en DoraHacks).

Este documento es una guía para Oscar y un protocolo operativo para Codex. No es una orden para implementar todo de una vez. La prioridad es aprender construyendo un producto verificable. Oscar conserva el control del repositorio y de todas las operaciones de red que cambien estado.

## 1. Producto y alcance

Musea es una comunidad para descubrir arte digital y apoyar económicamente a sus creadores. El artista publica obras y recibe aportaciones; el seguidor descubre, apoya y puede mostrar voluntariamente su reconocimiento; el coleccionista puede adquirir una obra tokenizada y exhibirla sin borrar la autoría original.

### Decisiones del producto
- Feed público de obras recientes, galería y perfil de artista.
- Aportaciones directas por obra: Musea no cobra una comisión propia sobre esas aportaciones. La comisión de red se muestra aparte.
- Ranking de donadores voluntario, rangos, cantidad de artistas distintos apoyados y mayor aportación; cada métrica pública requiere consentimiento. Una persona puede tener varias wallets: no se promete identidad humana única.
- Compras de NFT y aportaciones voluntarias al sitio como modelo de ingresos. La comisión de venta no está fijada: 3% solo para ensayos configurables, no tarifa comercial aprobada.
- El NFT identifica el token y su titular, no transfiere automáticamente derechos de autor. Mantener creador original inmutable y titular cambiante.
- Las encuestas de artistas y donadores y el registro de beta existen. Al 20 de diciembre no había respuestas; no afirmar demanda validada ni fabricar evidencia.

### Alcance y prioridades

| Prioridad | Entregable | Definición de listo |
|---|---|---|
| P0 | Feed, perfiles, publicación | Dos cuentas de prueba, obras con autor, carga local o fixture autorizado, navegación pública y persistencia |
| P0 | Wallet y sesión | Conexión Testnet y prueba de control de cuenta, separación de permisos, no claves privadas en aplicación |
| P0 | Donación | Pago real de XLM de prueba, verificación independiente en servidor, recibo y hash |
| P0 | Reconocimiento | Ranking y estadísticas calculadas solo desde pagos verificados; privacidad y exclusiones |
| P0 | Reproducibilidad | README, tests, demo desde clon limpio y PostgreSQL vacío mediante migraciones y datos de prueba, evidencia Testnet |
| P1 | NFT primario | Acuñar, vender a precio fijo, liquidar pago/comisión y transferir titularidad en la misma operación atómica; mostrar atribución |
| P2 | Futuro | Marketplace completo, reventa/regalías, chat, notificaciones, búsqueda avanzada, stablecoins, conversión fiat, mainnet, moderación a escala |

**Regla de corte:** no empezar el contrato NFT hasta pasar las pruebas de P0. Si P1 no queda funcional y probado el 26 de diciembre, se documenta como trabajo futuro; no simular ventas ni titularidad on-chain. No usar mainnet.

## 2. Arquitectura acordada y alcance por bloque

Se recomienda un monorepo pequeño, íntegramente TypeScript salvo el contrato Rust de P1. La elección busca transparencia y aprendizaje, no maximizar cantidad de herramientas.

| Capa | Tecnología propuesta | Razón |
|---|---|---|
| Web | Vite + React + TypeScript + CSS sencillo | Aprender componentes, rutas, formularios y estado sin ocultarlos detrás de un framework grande |
| API | Node.js LTS compatible + Express + TypeScript | Entender HTTP, middleware, validación y permisos explícitos |
| Datos | PostgreSQL desde la primera persistencia (bloque 1), SQL nativo parametrizado, migraciones SQL versionadas y node-postgres (`pg`), sin ORM | Aprender administración, diseño relacional, índices y transacciones concurrentes |
| Blockchain | @stellar/stellar-sdk, Stellar Testnet, pagos clásicos nativos XLM | Un pago por donación; no se necesita contrato para transferir XLM |
| Wallet | Extensión Varial, SDK oficial vigente, adaptador local | La wallet firma; Musea nunca custodia las llaves |
| Pruebas | Vitest y pruebas HTTP de integración; Rust cargo test para P1 | Separar reglas puras, API y cadena |
| NFT P1 | Rust + Soroban + implementación NFT revisada/versionada | Aprender autorización, estado de contrato, transferencias y pagos atómicos |

Codex debe consultar versiones compatibles, registrar números exactos y guardar el lockfile. No instalar automáticamente paquetes globales ni usar versiones inventadas. Validar los comandos con fuentes oficiales. Si se propone Stellar Scaffold, explicar qué automatiza y pedir aprobación antes de reemplazar la estructura anterior. Se prefiere un scaffolding mínimo para estudiar cada pieza.

### Estructura objetivo (evoluciona por bloque)

```text
musea/
├── AGENTS.md                    # reglas persistentes para Codex
├── README.md                    # ejecución, alcance, evidencia real
├── docs/
│   ├── PLAN.md                  # copia de este documento
│   ├── DECISIONS.md             # decisiones y justificación
│   ├── LEARNING_LOG.md           # Oscar escribe su aprendizaje
│   ├── STATUS.md                # bloque aprobado, pruebas, pendientes
│   └── EVIDENCE.md              # hashes, red, pasos para verificar
├── apps/
│   ├── web/                     # React
│   └── api/                     # Express, validación, persistencia
├── packages/
│   └── domain/                  # importes, reglas y tipos compartidos
├── db/
│   ├── migrations/
│   └── seed/                    # datos ficticios autorizados
├── contracts/                   # crear solo si se aprueba P1
├── .env.example                 # solo valores públicos o placeholders
├── .gitignore
├── package.json
└── package-lock.json
```

No crear archivos vacíos por adelantado. Cada carpeta nace cuando tenga una función. Mantener una sola orden documentada para arrancar frontend y API (objetivo: npm run dev) y otra para pruebas (npm test). Vite proxy en desarrollo y mismo origen cuando sea viable para sesiones. No asumir que la extensión instalada en Windows está disponible dentro de WSL.

### Separación de responsabilidades
- **Web:** muestra datos, solicita firma, indica estados y permite cancelar. Nunca decide que un pago fue exitoso.
- **API:** verifica sesión, permisos, cantidades, consultas a Stellar, persistencia y ranking.
- **PostgreSQL:** conserva los datos sociales y la asociación entre obras y pagos. Solo la API accede desde la aplicación mediante `pg`. Las credenciales quedan fuera del navegador y del repositorio.
- **Stellar:** fuente de verdad para operación firmada, importe, origen, destino y resultado. La red no almacena archivos de arte.
- **Wallet:** controla las claves y confirma explícitamente las firmas.

## 3. Contrato de trabajo con Codex

### Reglas vigentes de AGENTS.md
1. Trabajar en español y en un único bloque por cada autorización de Oscar. No implementar etapas futuras.
2. Antes de editar: mostrar archivos que se tocarán, objetivo, flujo de datos, alternativas, pruebas y una pregunta de comprensión. Esperar aprobación explícita.
3. Documentar cada archivo, función e instrucción en español según AGENTS.md. Explicar SQL y Stellar en detalle. Documentar JSON en Markdown sin editar dependencias, archivos generados ni lockfiles para comentarlos.
4. Codex implementa y verifica todo el código del bloque autorizado. Oscar revisa el trabajo sin ejercicios de programación obligatorios. Las autorizaciones de operaciones sensibles siguen siendo independientes.
5. Después de editar: mostrar resumen del diff por archivo, comandos reales ejecutados y su salida relevante, pruebas pasadas/fallidas/no ejecutadas, riesgos, tarea manual y preguntas de comprensión. Nunca declarar una prueba pasada sin haberla ejecutado.
6. No hacer git commit, push, merge, reset destructivo, despliegues, creación de claves, fondos de prueba, envío de transacciones, ni modificaciones fuera del repo sin permiso específico. Leer y trabajar en la copia local sí está permitido cuando se aprueba el bloque. No cambiar reglas de permisos de Codex ni instalar herramientas globales sin aprobación.
7. No leer, imprimir, copiar ni solicitar frases semilla, claves privadas, credenciales o archivos secretos. No subirlos a Git. Las firmas ocurren en Varial mediante Oscar.
8. No modificar tests para ocultar fallos. No indicar que datos simulados o fixtures son transacciones reales. No enviar dinero real. No loguear cookies, tokens de sesión o material sensible.
9. Si cambian requisitos, versiones, arquitectura o costo/tiempo, detenerse y registrar la propuesta en docs/DECISIONS.md después de aprobación. No avanzar por entusiasmo.
10. Actualizar STATUS y EVIDENCE solo con lo efectivamente hecho. Oscar conserva su LEARNING_LOG y aprueba cada bloque.

### Rutina obligatoria de cada sesión

**ANTES de instruir a Codex**
- [ ] Revisar el objetivo de la fase y estudiar 15–30 minutos los conceptos indicados.
- [ ] Ejecutar personalmente pwd, git status --short y git log -1 --oneline (este último puede fallar si aún no hay commits).
- [ ] Revisar cambios pendientes; no mezclar trabajo anterior sin identificarlo.
- [ ] Leer los criterios de aceptación, intentar predecir cómo probarlos y anotar una duda.
- [ ] Dar a Codex solo el prompt del bloque autorizado.

**DURANTE**
- [ ] Leer la propuesta de archivos y responsabilidades; pedir explicación de lo que no entiendas.
- [ ] Aprobar expresamente una subtarea, varias agrupadas o un bloque completo. Mantener los permisos específicos de la sección 3.
- [ ] Revisar las explicaciones del código y los resultados de las pruebas.
- [ ] Si te atoras: reproducir el error, leer su texto, aislar causa, pedir una pista, intentar corrección y luego pedir revisión.

**DESPUÉS**
- [ ] Ejecutar git status --short, git diff --stat y git diff. Abrir también los archivos nuevos sin seguimiento (git diff no los muestra).
- [ ] Ejecutar los comandos de pruebas y compilación del bloque en tu propia terminal WSL. Reproducir al menos un caso exitoso y uno fallido.
- [ ] Explicar con tus palabras el flujo de datos, una decisión y un riesgo. Si no puedes, repasar con Codex antes de seguir.
- [ ] Registrar en LEARNING_LOG lo que escribiste, el error que resolviste y lo que no entiendes aún.
- [ ] Revisar que STATUS y EVIDENCE correspondan a hechos. Inspeccionar que los archivos a versionar no contengan secretos ni archivos privados.
- [ ] Solo después: hacer tú git add con rutas revisadas, git diff --cached, git commit si procede. Push solo cuando tú lo decidas.
- [ ] Cerrar con: «Apruebo [bloque]» o «No apruebo; corregir [problema]». No aprobar con fallos abiertos que afecten seguridad o criterios de salida.

No es necesario que Oscar memorice cada API. Sí debe poder explicar qué entra, qué sale, quién puede ejecutar una acción y cómo se verifica.

## 4. Antes del primer prompt: tu preparación

1. Crear en GitHub un repositorio llamado musea (si ya existe, usarlo, no crear otro). Seleccionar visibilidad pública para la entrega; evitar datos personales en el README. Considerar licencia MIT, confirmar que es tu decisión. No añadir imágenes de terceros sin permiso.
2. En Windows abrir WSL2 Ubuntu. Usar la carpeta Linux, no /mnt/c, para evitar problemas de permisos/rendimiento. Si el repo es nuevo:
   ```bash
   mkdir -p ~/projects
   cd ~/projects
   git clone https://github.com/TU-USUARIO/musea.git
   cd musea
   pwd
   git status --short
   ```
   Reemplaza TU-USUARIO por tu cuenta real. Si el repositorio ya está clonado, solo navega a él. Un clon vacío puede advertir que está vacío.
3. Descarga este archivo y colócalo en docs/PLAN.md. Por ejemplo, desde WSL:
   ```bash
   mkdir -p docs
   cp "/mnt/c/Users/TU_USUARIO/Downloads/MUSEA_PLAN_DESARROLLO.md" docs/PLAN.md
   ```
   Ajustar ruta real de descarga; no copiar en el repo equivocado.
4. Abre el proyecto con VS Code + WSL (code . si está disponible). En terminal verifica:
   ```bash
   pwd
   git --version
   node --version
   npm --version
   which node
   codex --version
   ```
   Si falla un comando, informa a Codex cuál, sin instalar nada todavía. En Latido ya tenías Node y WSL; no asumo que sus versiones actuales sean compatibles. Para P1 verificar rustc, cargo y stellar CLI cuando se llegue a ese bloque.
5. Instala Varial únicamente desde su sitio o tienda oficial, si no lo tienes. Crear cuentas de prueba nuevas y separar completamente de wallets reales. En fases de Stellar usar Testnet y fondos sin valor real. No pegas semillas ni claves privadas en chat o repositorio.
6. Abre Codex desde la raíz del repositorio con tu método habitual (CLI o VS Code) y envía el prompt inicial.

## 5. Prompt histórico de inicio del bloque 0 (ya completado)

```text
Vamos a desarrollar Musea — Donde el arte encuentra su gente.
Soy Oscar, estudiante de ingeniería. Esta vez quiero aprender, no que construyas
toda la aplicación por mí. Lee docs/PLAN.md completo: es la especificación y
el protocolo de trabajo. Confirma que entendiste las reglas de aprobación.

INICIA ÚNICAMENTE BLOQUE 0, revisión de solo lectura.
Inspecciona pwd, git status, estructura y herramientas que ya tengo.
No edites archivos, no instales dependencias, no hagas commits/push,
no despliegues, no crees cuentas ni firmes/envíes transacciones.

Explícame la arquitectura propuesta en términos sencillos, qué versiones de
herramientas debo verificar, las decisiones que faltan y el plan de archivos
mínimo para este primer bloque. Proponme cómo aprender cada componente y un
ejercicio que yo pueda escribir. Indica qué documentación oficial consultaste.
Después espera mi aprobación específica.
```

## 6. Roadmap por bloques

### Bloque 0 — Fundamentos y entorno (20 dic)
**Aprender:** Git, repositorio, Node/npm, paquetes vs scripts, qué hace un frontend, API y base de datos. Leer la arquitectura arriba.

**Codex (después de la inspección y tu aprobación):** preparar AGENTS.md con las reglas del plan; README inicial, .gitignore, docs/DECISIONS.md, STATUS.md y esqueleto de workspace. Crear una web mínima y una API con /api/health, scripts para correrlas, comprobación de tipos y primera prueba. No añadir Stellar aún.

**Oscar implementó:** el título Musea y su lema en el componente inicial, el cuerpo JSON de /api/health y la consulta desde React con fetch, async y await. Explica por qué ver el frontend no prueba que la API esté viva.

**Verificación:** arranca frontend/API, abre el navegador Windows en localhost, usa curl con la URL que Codex haya documentado; detén la API y comprueba el fallo. Ejecuta scripts realmente existentes para test, typecheck y build. Revisar configuración y lockfile.

**Salida:** herramientas y arquitectura aprobadas, proyecto mínimo reproducible y pruebas pasando.

**Prompt histórico de implementación del bloque 0:**
> Apruebo solamente el bloque 0 según la propuesta revisada. Crea el workspace mínimo, archivos de proceso y un health check. Deja el título/lema y la parte del JSON para que yo los implemente. Enséñame cómo ejecutarlo y verificar cada proceso. No avances al bloque 1.

### Bloque 1 — Persistencia, perfiles y feed (21–22 dic)
**Aprender:** administración básica de PostgreSQL, roles y permisos, PK/FK, migraciones, consultas parametrizadas, diferencias GET/POST, HTTP 200/201/400/404/403, componentes y estado.

**Preparación y reproducción:** el bloque 0 y su comprobación de salud deben funcionar sin base de datos. Solo en el bloque 1, con autorización, verificar y documentar versiones compatibles del servidor PostgreSQL, cliente `psql` y driver `pg` para Node. Documentar instalación, inicio del servicio, comprobación de conexión, creación de bases separadas de desarrollo y pruebas y permisos mínimos para la API. Usar una plantilla `.env.example` con marcadores y mantener los valores reales fuera de Git.

Desde una base vacía, aplicar en orden los archivos de `db/migrations/`, registrar los ya aplicados y cargar datos ficticios de `db/seed/` de forma explícita. Documentar los comandos exactos en el README. Verificar que repetir el proceso no duplica registros ni reaplica migraciones. Ejecutar las pruebas de integración sobre PostgreSQL aislado de los datos de desarrollo. Repetir esta comprobación desde un clon limpio en el bloque 6, sin depender de respaldos privados.

**Codex:** desarrollar esquema y migraciones; seed determinista y explícitamente de demo; endpoints de lectura de perfiles/obras, feed ordenado por fecha y detalle; pantallas con estados vacío/error/carga. Añadir tests de consultas y API. Diseñar CRUD protegido, pero no publicar escrituras abiertas: creación/edición autenticadas se habilitan en bloque 2. Para imágenes locales usar fixtures originales/autorizados, o carga autenticada cuando exista sesión con límite de tamaño, validación real de formato, nombres generados y sin ejecución de archivos. No URL arbitraria que el servidor descargue.

**Codex implementa y documenta también:** componente ArtworkCard con props, tipo de obra y fecha/título; consulta SQL para recuperar obras de un artista; añade prueba de feed ordenado.

**Verificación:** ver dos perfiles/galerías, obra inexistente (404), lista vacía, persistencia tras reiniciar, móvil y teclado. Probar que las rutas de escritura aún no están abiertas.

**Salida:** feed navegable y persistente con datos de prueba identificados. Estilo visual de galería editorial, legible, sin dedicar el bloque a animaciones.

**Prompt:**
> Trabaja únicamente bloque 1. Propón la preparación reproducible de PostgreSQL, el diagrama de datos y los endpoints. Documenta la migración SQL, ArtworkCard y la consulta parametrizada con pg. No actives escritura sin autenticación. Necesito pruebas y pasos de verificación. Espera aprobación antes de instalar, configurar o editar.

### Bloque 2 — Wallet y prueba de identidad (22–23 dic)
**Aprender:** dirección pública vs clave secreta; firma; redes; autenticación vs autorización; nonce y replay attack; sesión/cookie.

**Tú antes:** crear y financiar personalmente en Testnet dos cuentas de prueba separadas (artista y seguidor) y una tercera si se usa para pruebas de múltiples artistas. Usar Stellar Lab en red de prueba; nunca copiar claves al chat. Ver la red y balances en la wallet.

**Codex:** integrar el SDK oficial vigente de Varial mediante adaptador; comprobar conexión, cuenta y red; explicar por qué getAddress no autentica. Proponer un flujo challenge-response basado en especificación oficial (p.ej. mensajes SEP-53 verificados con SDK compatible; si no existe soporte comprobable, evaluar SEP-10 con aprobación). Antes de implementar, documentar formato de bytes y verificación con un vector comprobado, sin crear criptografía propia. Challenge aleatorio, de un solo uso consumido atómicamente, límite breve de validez, vinculado a dominio/origen, acción, red y cuenta; el servidor verifica firma antes de emitir sesión. Cookies HttpOnly, SameSite, Secure en HTTPS, protección CSRF/origen, expiración y cierre de sesión, límite de intentos. Solo usar identidad de la sesión para editar su perfil, vincular wallet propia y publicar/editar sus obras. Cambiar cuenta/red invalida la sesión/bloquea acciones; el servidor sigue validando identidad. Una cuenta puede crear obras y donar, no roles excluyentes.

**Codex implementa y documenta también:** una función de presentación de dirección (abreviada sin sustituir la completa en la confirmación) y una prueba de challenge reutilizado.

**Verificación:** login correcto; cancelar firma; firma con otra cuenta; replay; expiración; cambio de red/cuenta; editar obra propia y negar edición ajena; incorrecto acceso sin sesión; ocultar secretos. Wallet no instalada: mensaje útil, feed sigue visible.

**Salida:** identidad demostrada, escrituras protegidas y publicaciones reales locales. Si la autenticación no queda segura, detenerse: no aceptar wallet declarada como identidad ni publicar una API insegura.

**Prompt:**
> Bloque 2 exclusivamente. Investiga el SDK oficial actual de Varial y autenticación Stellar. Explícame y propón challenge/session, replay y permisos antes de editar. No firmes ni financies nada por mí; yo manejaré la extensión y las cuentas Testnet.

### Bloque 3 — Micropago real y recibo (23–24 dic)
**Aprender:** Stellar Classic, Payment, XDR, sequence number, fee, memo, hash, estados de envío vs confirmación y precisión monetaria.

**Tú antes:** en Testnet realiza manualmente un pequeño pago de aprendizaje desde una wallet a otra usando una interfaz oficial, comprueba origen, destino, cantidad, comisión y hash. Guarda solo información pública y etiqueta este pago como ensayo independiente (no debe contarse automáticamente como donación Musea).

**Codex:** construir primero una función de importes enteros y sus tests. El flujo de donación y verificación se especifica en la sección 7. Conectar con una API Stellar mantenida; Horizon para operaciones clásicas si está disponible y documentada o RPC con decodificación de resultado/XDR, sin mezclar semánticas de estados. Nada de custodiar claves, generar secretos ni pagar desde el servidor. Manejar cancelación, saldo insuficiente, timeouts, conflictos de secuencia y reintentos idempotentes.

**Codex implementa y documenta también:** conversión exacta string XLM → stroops (o las pruebas que la guían) con 7 decimales y rechazo de entradas inválidas. Oscar sigue manualmente una transacción y explica dónde se valida el destino.

**Verificación:** un pago de pequeña cuantía en Testnet, un pago cancelado, hash ajeno, importe/destino/memo equivocado, validación duplicada, red incorrecta. Los negativos pueden probarse mediante fixtures unitarias y respuestas de API de prueba explícitas; no fabricar efectos on-chain. Comprueba manualmente un hash exitoso en una herramienta independiente de la UI y guarda evidencia.

**Salida:** al menos un pago Musea verificado consultando la red, recibo y registro único; una donación rechazada nunca incrementa estadísticas.

**Prompt:**
> Bloque 3 únicamente: propón primero cómo construir Payment, asociar un intent a una obra y confirmar el hash independientemente. Modela dinero con enteros. Implementa la conversión y sus pruebas. Yo aprobaré cada firma Testnet. No agregues contratos ni NFT.

### Bloque 4 — Ranking y reconocimiento (24–25 dic)
**Aprender:** GROUP BY, COUNT DISTINCT, SUM/MAX, constraints de unicidad, consentimiento, diferencias entre dato privado en UI y dato público en ledger.

**Codex:** crear consultas de ranking con total confirmado, filtros de periodo y desempate determinista; métricas por seguidor (artistas distintos y mayor donación), preferencias por separado, rangos no monetizables. Proponer umbrales temporales de prueba (p.ej. 1, 5, 20 XLM Testnet acumulados para tres niveles) y confirmar con Oscar antes de fijarlos. Ranking opt-in, perfil sin métricas privadas por defecto. No incluir aportes al sitio, ventas, autodonaciones detectables ni pagos no confirmados. Señalar que múltiples wallets o pagos colusorios no pueden descartarse solo por firma.

**Codex implementa y documenta también:** consulta COUNT(DISTINCT artist_id) o función de clasificación y tres tests: montos repetidos, varias obras del mismo artista, privacidad.

**Verificación:** repetir intent/hash no suma; dos obras de un mismo artista cuentan como uno; máximo correcto; usuario que oculta no aparece en ranking ni expone sus métricas por API; cambiar preferencia surte efecto. Probar el conjunto con al menos dos seguidores/creadores de prueba (según disponibilidad, fixtures etiquetadas en tests, no mezclarlas con demo real).

**Salida:** P0 de producto funcional. Ejecutar smoke test y congelar alcance.

**Prompt:**
> Bloque 4. Deriva ranking y métricas exclusivamente de donaciones confirmadas elegibles. Enséñame SQL de agregación, reglas de privacidad y propón rangos de prueba. Implementa y explica las consultas y pruebas. No avances a NFT sin mi aprobación.

### Bloque 5 — NFT y venta atómica (25–26 dic, opcional)
**Condición de inicio:** P0 aprobado, pruebas completas, tiempo suficiente. Si el 26 no pasa pruebas, detener y documentar.

**Aprender:** Soroban, Wasm, almacenamiento persistente/TTL, contrato vs asset clásico, require_auth, eventos, token ID, transferencia vs copyright, atomicidad.

**Tú antes:** estudiar el estándar NFT de Stellar y su condición de borrador. Instalar/verificar Rust y CLI solo tras confirmar comandos compatibles. Probar un contrato mínimo local (sin desplegar) y revisar la prueba Rust documentada por Codex.

**Codex:** evaluar implementación revisada/versionada de NFT, confirmar compatibilidad con SEP-50 y registrar exactamente qué interfaz cumple. No inventar conformidad/auditoría. Diseñar una sola venta primaria por token: creador autenticado acuña a su cuenta, registra hash y URI de metadata, precio fijo y lista; comprador autenticado paga mediante Stellar Asset Contract de XLM (identificador verificado para Testnet); repartir al vendedor y plataforma y transferir NFT dentro de una invocación que revierta por completo si falla. La función comprueba el propietario actual, estado/permiso de venta, precio esperado, activo y comisión configurada previamente. Comisión de prueba en basis points enteros (300 = 3%), redondeo documentado y sumas exactas. No permitir que admin altere creador, activo o precio de una oferta vigente arbitrariamente. Si biblioteca/permiso/SAC no pueden implementarse con seguridad, mantener P1 como diseño.

**Codex implementa y documenta también:** prueba Rust que asegura que el creador no cambia al cambiar titular; o prueba de reparto exacto y redondeo.

**Verificación:** acuñación no autorizada rechazada; precio manipulado; compra duplicada; insuficiencia de fondos; fallo en transferencia revierte ambos pagos; suma neta + comisión exacta; la colección consulta titular en cadena y distingue «Creado por» y «Coleccionado por». Probar almacenamiento/TTL y recursos si corresponde. Deploy Testnet y firma solo por Oscar con aprobación específica; registrar contract ID, transacciones y versión. No usar mainnet ni claves reales.

**Prompt:**
> P0 ha sido aprobado. Antes de editar el bloque 5, diseña y justifica NFT compatible con versiones verificadas, autorización, venta atómica y pruebas. Muéstrame la estructura de contrato y documenta una prueba Rust. No despliegues ni instales herramientas sin autorización. Si no es viable, detén P1.

### Bloque 6 — Integración, documentación y entrega (27–29 dic)
**Aprender:** reproducibilidad, test de integración, revisión de seguridad, documentación técnica y demos verificables.

**Codex:** ejecutar suite completa y compilación; revisar autorización, secretos, validaciones, uploads, persistencia, reinicio Testnet, errores y coherencia de métricas. Preparar README con quién usa Musea, cómo funciona, qué es real y qué no, instrucciones exactas desde clon limpio, env vars públicas/placeholders, red, hashes/IDs y verificación independiente. Probar instalación limpia en directorio temporal sin tocar el repo original. Incluir licencia elegida por Oscar, atribuciones y limitaciones. Preparar guion de demo breve (descubrir arte → apoyar → recibo → ranking → NFT solo si real). No hacer deploy ni push.

**Tú haces:** repetir instalación y demo como juez, confirmar cada hash en Testnet, revisar que no se muestren claves/cookies ni datos de participantes, aprobar commits/push y cualquier despliegue, completar DoraHacks personalmente y revisar reglas oficiales y hora de cierre. Probar con voluntarios si hay disponibles, sin tratar su mera inscripción como adopción. Si se graba video, mostrar Testnet y distinguir ejemplos de operaciones reales.

**Salida:** repositorio público y reproducible, evidencia verificable, limitaciones declaradas, proyecto entregado por Oscar. No afirmar que está entregado hasta verificarlo.

**Prompt:**
> Bloque 6: congela funcionalidades, no hagas refactors masivos. Audita P0/P1 ejecutado, reproduce desde clon/copia limpia, prepara README, instrucciones, evidencia y lista de límites honestos. Identifica qué debo ejecutar personalmente para desplegar y entregar; no hagas commit, push ni deploy.

## 7. Especificación técnica mínima para los pagos

Este apartado es el contrato de comportamiento que Codex debe usar en los bloques 1–4. Se permiten ajustes pequeños justificados y aprobados.

### Modelo conceptual de datos

Mantener en columnas tipadas los campos comunes, relaciones, permisos, importes, estados e identificadores de pagos. Evaluar JSONB únicamente para metadatos artísticos variables, como los parámetros de una técnica generativa. Validar su estructura y tamaño en la API antes de guardarlos.

Escribir SQL nativo sin ORM. Enviar los valores a `pg` por separado del texto SQL mediante parámetros como `$1`. Para nombres de columnas u órdenes de clasificación dinámicos, elegir entre opciones predefinidas. Ejecutar cada transacción SQL completa con el mismo cliente de `pg`, incluido el rollback ante errores.

| Entidad | Datos mínimos y restricciones |
|---|---|
| users | id, wallet pública única para MVP, nombre, bio, preferencias opt-in; rol derivado de acciones |
| artworks | id, creator_id FK, título, descripción, referencia/hash de imagen, declaración de derechos, fecha, estado |
| donation_intents | id aleatorio, artwork_id, payer_id, payer_wallet, recipient_wallet, cantidad en stroops, red, memo hash único, expiración, estado |
| donations | intent_id único, tx_hash único (una operación por transacción en P0), payer_id, creator_id, artwork_id, cantidad exacta, fecha del ledger, estado confirmado |
| sessions/challenges | identificadores no predecibles, TTL, uso único, asociación a wallet; almacenar de forma segura y evitar logs |
| NFT P1 | id de contrato/token, creator_id y owner consultable on-chain; la DB es caché, no autoridad |

No almacenar imágenes completas ni datos privados en blockchain. FK, constraints, índices y transacciones SQL comprobados. Importes no se guardan en floats: usar enteros de precisión suficiente (stroops, 1 XLM = 10^7 stroops) y cadenas en JSON cuando BigInt lo requiera, con límites conservadores y tests de desbordamiento. No asumir saldo disponible total: reserva y fee también importan.

### API propuesta (rutas orientativas)
- GET /api/health, GET /api/artworks, GET /api/artworks/:id, GET /api/users/:id.
- POST /api/auth/challenge, POST /api/auth/verify, POST /api/auth/logout.
- PATCH /api/me, POST /api/artworks, PATCH /api/artworks/:id. Solo sesión autenticada y titular.
- POST /api/donation-intents: inicia intención ligada a sesión, obra, cantidad y receptor resuelto por servidor.
- POST /api/donation-intents/:id/confirm: hash y verificación. Alternativamente enviar XDR firmado a API solo si se valida completamente antes de broadcast; aprobar esta variante explícitamente.
- GET /api/donation-intents/:id: estado/recibo para su propietario.
- GET /api/leaderboard, GET /api/me/stats: no filtrar métricas privadas después de responder; filtrarlas en servidor.

### Secuencia de donación (P0)
1. Usuario autenticado entra a obra y escoge importe. API comprueba obra activa, destino a partir de su creador registrado y origen de sesión; bloquea autodonación detectable si origen y destino coinciden.
2. API crea intent aleatorio, único, de duración limitada, memo hash (32 bytes, asociado a esa intención) y respuesta con datos exactos. Se documenta una ventana de validez y cómo se aplica tiempo límite de la transacción.
3. Web prepara transacción clásica de **una sola operación Payment** en Testnet, XLM nativo, fuente y destino exactos, cantidad, memo único, secuencia y fee. Presenta cuenta destino completa, cantidad, fee estimado y red. Oscar confirma firma y envío mediante la wallet/interfaz autorizada. No pedir firma ciega.
4. Cliente envía hash, no una afirmación de éxito. API consulta el endpoint Testnet configurado por servidor. Comprueba que existe, se incluyó con éxito, es una transacción admitida de una sola operación Payment XLM, origen real de la operación, fuente de transacción, destino, cantidad, memo e intervalo de validez correspondientes a intent. En P0 rechazar estructuras no soportadas (p.ej. fee-bump/multisig complejos o fuentes alternativas; documentar restricciones). No aceptar datos de red/importe/destino proporcionados por el cliente como evidencia.
5. En una transacción SQL condicional registrar donación única por intent y hash y cambiar estado. Llamadas concurrentes/repetidas dan el mismo recibo y nunca duplican contadores. El ledger de confirmación determina fecha/periodo.
6. Si red no confirma aún, mostrar pendiente; si expiró o hay fallo definitivo, mostrar explicación. Reconciliar antes de permitir un nuevo pago: no crear automáticamente un segundo pago tras timeout. Si un pago se confirma fuera de la ventana o no puede asociarse, no contar en ranking, informar que el pago podría existir y necesitar revisión; no prometer devolución automática.
7. Ranking se deriva de registros válidos y preferencias. Las donaciones al sitio, si se añade en P1/P2, serán una categoría independiente y optativa.

**Nota:** memo y hash vinculan la operación con el contexto de Musea; la cadena no demuestra por sí misma que un artista específico sea autor real. Los perfiles no hacen privada la actividad pública de Stellar.

### Matriz mínima de pruebas de aceptación

| ID | Caso | Resultado |
|---|---|---|
| A01 | Arte válido creado por sesión | Aparece asociado al creador correcto |
| A02 | Editar perfil/obra ajena o sin sesión | Denegado por API |
| A03 | Nonce reusado, expirado o firma incorrecta | No hay sesión |
| D01 | Pago Testnet realmente confirmado y coincidente | Un recibo, registro único |
| D02 | Cancelada, fallida, hash desconocido/pending | No suma |
| D03 | Destino/origen/activo/cantidad/memo incorrecto, otra red | No suma |
| D04 | Dos confirmaciones simultáneas o mismo hash para otro intent | Solo el registro válido original |
| D05 | Decimal extremo, vacío, negativo, exceso de precisión | Rechazo controlado y sin redondeo silencioso |
| D06 | Timeout/reintento de confirmación | No doble pago ni doble conteo |
| R01 | Dos obras de un artista, dos aportes | Un artista distinto, suma y máximo exactos |
| R02 | Usuario sin consentimiento | Ausente del ranking público, API no revela métricas |
| N01 opcional | Mint + compra correcta | Pago repartido y titular cambia, creador no cambia |
| N02 opcional | Compra inválida o segunda compra | No transferencia ni pago parcial |

Las pruebas con doble/mocks deben indicar su alcance. D01 requiere una transacción real de Testnet y verificación independiente; N01 requiere lo mismo si se anuncia P1.

## 8. Calendario y puntos de decisión

| Día (diciembre) | Meta | No avanzar si... |
|---|---|---|
| 20 | Bloque 0: entorno, arquitectura y base | Las herramientas no son compatibles |
| 21–22 | Bloque 1: persistencia, feed, perfiles | La UI y API no son reproducibles |
| 22–23 | Bloque 2: wallet y autenticación | No se verifica firma/permisos |
| 23–24 | Bloque 3: micropago Testnet | No hay recibo verificable o existen duplicados |
| 24–25 | Bloque 4: ranking, privacidad y P0 | Métricas incoherentes |
| 25–26 | Bloque 5: NFT solo si P0 listo | Contrato no puede probarse y verificarse |
| 27 | Congelar alcance, integración, pruebas con usuarios | No añadir funcionalidades |
| 28 | README, demo, evidencia, entrega anticipada si es posible | No ocultar mocks/limitaciones |
| 29 | Margen y entrega según hora oficial | No depender de los últimos minutos |

Plan de estudio por sesión: 20 min lectura + 15 min explicación de Codex + 30–60 min implementación guiada + 20–30 min revisión/pruebas + 10 min registro. Duración orientativa; adaptar a disponibilidad, sin prometer que P1 cabe en el plazo.

Mientras construyes, dedica 20–30 min diarios a reclutar artistas/seguidores de forma respetuosa, publicar encuesta con permiso y contactar artistas para una prueba de 10 minutos. Registra cuántos participan realmente, dificultades y mejoras, sin inventar números ni publicar respuestas personales.

## 9. Plantillas para mantener el control

### docs/LEARNING_LOG.md (completar tú)
- Fecha, bloque y objetivo:
- Concepto que aprendí:
- Código que escribí yo:
- Qué esperaba que ocurriera y qué ocurrió:
- Error que encontré y cómo lo diagnostiqué:
- Prueba que ejecuté y resultado:
- Qué podría explicar sin ayuda:
- Duda pendiente para Codex:

### docs/STATUS.md (actualiza Codex, aprueba Oscar)
| Bloque | Estado (pendiente/en curso/aprobado) | Evidencia/tests reales | Limitaciones |
|---|---|---|---|
| 0 | pendiente | — | — |
| 1 | pendiente | — | — |
| 2 | pendiente | — | — |
| 3 | pendiente | — | — |
| 4 | pendiente | — | — |
| 5 | opcional | — | — |
| 6 | pendiente | — | — |

### docs/EVIDENCE.md (sin claves)
- Fecha y red (Testnet):
- Caso de uso:
- Hash/contract ID real:
- Ledger/resultado y enlace verificable:
- Importe, origen y destino públicos relevantes:
- Paso de demo para reproducir:
- Resultado independiente y limitaciones (Testnet puede reiniciarse; evidencia histórica puede dejar de estar disponible):

### Preguntas de revisión antes de aprobar cualquier módulo
1. ¿Qué problema resuelve y qué datos entran/salen?
2. ¿Quién tiene permiso para modificar esos datos?
3. ¿Qué parte prueba la cadena, qué parte la API y qué parte supone la interfaz?
4. ¿Qué pasa si la operación falla, se repite o se intenta falsificar?
5. ¿Qué prueba demuestra que funciona y cuál demuestra que rechaza un caso inválido?

### Prompt para volver al trabajo en otra sesión
> Lee AGENTS.md, docs/PLAN.md, docs/STATUS.md y docs/DECISIONS.md. Inspecciona git status y cambios actuales. Resume qué está aprobado y qué falta con evidencia. No asumas tareas hechas por estar en el plan. No edites nada hasta que te autorice el siguiente bloque concreto.

## 10. Fuentes técnicas y tareas de lectura

Consultadas el 20 de diciembre de 2026. Codex debe verificar versiones y cambios antes de instalar o usar APIs; no copiar ejemplos de forma automática. El nombre Freighter cambió a Varial; algunos enlaces conservan el nombre histórico.

- Stellar Developer Docs: https://developers.stellar.org/
- PostgreSQL, tipos JSON y JSONB (revisión del 21 de diciembre): https://www.postgresql.org/docs/current/datatype-json.html
- node-postgres, consultas y transacciones (revisión del 21 de diciembre): https://node-postgres.com/features/queries y https://node-postgres.com/features/transactions
- Stellar: operaciones y transacciones (bloque 3): https://developers.stellar.org/docs/learn/fundamentals/transactions/operations-and-transactions
- Stellar: operaciones Payment (bloque 3): https://developers.stellar.org/docs/learn/fundamentals/transactions/list-of-operations
- Stellar: RPC sendTransaction y confirmación posterior (bloque 3): https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/sendTransaction
- Stellar: Lab (cuentas, fondos de prueba y comprobación): https://lab.stellar.org/
- Varial SDK: https://www.npmjs.com/package/@stellar/varial-sdk
- Documentación de Varial: https://docs.varialwallet.com/
- Integración React/Varial (bloque 2): https://developers.stellar.org/docs/build/guides/freighter/integrate-freighter-react
- Stellar Scaffold (alternativa, no obligatoria): https://developers.stellar.org/docs/tools/stellar-scaffold
- NFT, SEP-50 borrador y bibliotecas (bloque 5): https://developers.stellar.org/docs/tokens/non-fungible-tokens
- Límites de recursos de contratos (bloque 5): https://developers.stellar.org/docs/build/guides/fees/resource-limits
- Convocatoria compartida por Oscar: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail (revisar reglas completas/hora de cierre por separado).

**Primer paso real:** preparar el repositorio, copiar este documento, ejecutar las comprobaciones del apartado 4 y enviar únicamente el prompt inicial. No pedir a Codex que «implemente Musea completo».
