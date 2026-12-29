# Decisiones de Musea

Oscar aprobó la arquitectura inicial el 20 de diciembre de 2026. El [estado](STATUS.md) indica qué se ha implementado. La [especificación](PLAN.md) conserva el alcance completo.

## Desarrollo local

| Decisión | Motivo y consecuencia |
|---|---|
| Un repositorio con npm Workspaces | Permite revisar juntos los cambios de web y API, mantener paquetes separados y compartir un único lockfile. |
| WSL2 y Node.js 26.14.0 como punto de partida | Aprovechamos el entorno existente. La compatibilidad se revisa al incorporar cada dependencia. |
| TypeScript estricto y configuración manual mínima | Facilita estudiar cada archivo y detectar errores de tipos. La API también deberá validar los datos recibidos en ejecución. |
| React, Vite y CSS sencillo | React organiza componentes, Vite sirve y compila la web y CSS controla la presentación. |
| Node.js con Express | Permite estudiar rutas HTTP, validación y permisos de forma explícita. |
| Vitest y pruebas HTTP | Permiten verificar la respuesta del servidor independientemente de lo que muestre el navegador. |

## 21 de diciembre de 2026 · Workspace y TypeScript

En la raíz, `engines` declara Node.js `^26.14.0` y npm `^11.21.3`. Partimos de las versiones comprobadas y admitimos actualizaciones menores y de parche dentro de cada versión mayor. Son rangos de soporte propuestos, con avisos de npm por defecto. Antes de agregar dependencias revisaremos sus requisitos y probaremos la combinación local.

Los paquetes privados `@musea/web` y `@musea/api` usarán módulos ECMAScript. Comparten TypeScript 6.0.3 como dependencia de desarrollo exacta, un lockfile raíz y la caché local excluida mediante `--cache .npm-cache`.

La base compartida usa ES2023, comprueba mayúsculas en rutas y evita emitir JavaScript. Además de `strict`, activamos `noUncheckedIndexedAccess` para detectar accesos que podrían devolver `undefined` y `exactOptionalPropertyTypes` para distinguir una propiedad ausente de una asignación explícita de `undefined`.

## 22 de diciembre de 2026 · Entrada del frontend

El paquete web declara React y React DOM 19.3.1. Para desarrollo utiliza Vite 8.4.5, @vitejs/plugin-react 6.3.1, @types/react 19.3.4 y @types/react-dom 19.3.0. Conservamos los rangos de Node y npm y el compilador compartido TypeScript 6.0.3.

Vite usa el puerto 5173 con `strictPort` para detectar conflictos sin cambiar la URL silenciosamente. El proyecto web hereda las reglas estrictas, añade DOM y JSX y comprueba los tipos de `src` antes de compilar. El punto de entrada monta React en `#root` y deja el contenido visual a `App`.

## 22 de diciembre de 2026 · API local

Express 5.3.0 con @types/express 5.0.6 y @types/node 26.6.12. NodeNext permite compilar módulos ESM en dist con TypeScript 6.0.3. El import de ./app.js apunta al archivo compilado. Separar las rutas de la escucha local en 127.0.0.1:3000 permite importar la aplicación sin abrir un puerto. El arranque informa de errores antes de anunciar disponibilidad.

## 23 de diciembre de 2026 · Integración local y pruebas

Vite reenvía /api/ a 127.0.0.1:3000 conservando la ruta. La variable opcional MUSEA_API_PORT permite seleccionar otro puerto local para ambos procesos. El lanzador de Node cierra los dos si se interrumpe o termina uno. Los comandos separados permiten simular una caída.

Vitest 5.1.2 utiliza Vite 8.4.5 ya instalado y Node 26.14.0. Las pruebas HTTP usan Express real y puertos temporales para evitar depender de procesos externos. Oscar mantiene la implementación de la consulta en React.

## 21 de diciembre de 2026 · PostgreSQL desde el bloque 1

Oscar eligió PostgreSQL en sustitución de la propuesta inicial de SQLite. Todavía no hay datos que trasladar. Usaremos el mismo motor en desarrollo y pruebas para aprender a administrar roles, diseñar relaciones y observar cómo se comportan las consultas y transacciones concurrentes con datos crecientes.

La API Express usará node-postgres (`pg`) sin ORM. Escribiremos SQL nativo, separaremos los valores de las consultas con parámetros y versionaremos las migraciones SQL. Esto permite estudiar directamente las consultas y nos hace responsables de gestionar conexiones, migraciones y transacciones.

El título y el creador de una obra tienen estructura común y deben poder consultarse y restringirse. Conservaremos estos datos en columnas relacionales. Evaluaremos JSONB cuando distintas técnicas artísticas requieran metadatos variables y validados.

El coste adicional es administrar un servicio, credenciales y bases aisladas. En el bloque 1 documentaremos cómo reconstruir una demo desde una base vacía y probarla sin datos privados. Versiones, instalación y configuración quedan pendientes hasta entonces.

## Límites de las etapas posteriores

- Varial permitirá al usuario autorizar firmas. La API verificará los pagos de XLM consultando Stellar Testnet de forma independiente antes de contabilizarlos.
- El contrato NFT en Rust y Soroban es opcional y queda sujeto a las condiciones de P0 y a otra autorización.

## Documentación

Oscar movió el plan a `docs/PLAN.md`. Esa es la única copia del plan en el repositorio. Las decisiones futuras se registrarán con fecha, motivo y consecuencias tras su aprobación.

## 23 de diciembre de 2026 · Aprendizaje mediante código documentado

Oscar aprobó el bloque 0. A partir de ahora Codex implementa los bloques autorizados completos, con explicaciones en el código y en la documentación complementaria. La revisión de Oscar y los permisos específicos siguen vigentes. No se reservan ejercicios obligatorios.

## 23 de diciembre de 2026 · Persistencia y catálogo

Ubuntu 24.04 requería contraseña para sudo. Para mantener la instalación nativa y evitar solicitar credenciales se extrajeron paquetes de Ubuntu validados contra el índice de apt en el espacio privado de Oscar. PostgreSQL 16.16 se gestiona con pg_ctl. Las conexiones se limitan al socket Unix del usuario. La [guía del servicio](POSTGRES.md) detalla privilegios y mantenimiento.

La API usa pg y @types/pg 8.23.1 con TypeScript existente. La consulta paginada conserva microsegundos y desempata por UUID. Las vistas mantienen ocultos borradores y columnas internas. No se añadió JSONB porque las seis composiciones comparten una estructura suficiente. Se reconsiderará al incorporar metadatos variables.

Las vistas React usan enlaces HTML, sin enrutador adicional. Se añadió MUSEA_WEB_PORT opcional para convivir con otros servidores locales. Los SVG son composiciones propias del proyecto y se sirven únicamente como contenido de demostración.

## Bloque 2 en curso

Solo se admite la red Testnet, con una cuenta G existente en Horizon, firmante único Ed25519 igual a la clave maestra, peso 1 y umbrales de 0 o 1. Conocer la dirección pública no concede autoridad. La elegibilidad debe volver a comprobarse antes de escribir.

Los bytes WebP se almacenan en PostgreSQL local junto con la obra para publicar o revertir ambos en una sentencia. La vista public_images restringe la lectura a publicaciones visibles. La URL usa el UUID generado por el servidor. El límite es de 5 MiB antes y después de convertir, 4096 por lado y 12 millones de píxeles. Revisar el coste de almacenamiento y copias de seguridad antes de escalar.

### Ensayo previo a la autenticación

Ejecutar `node scripts/varial-probe.mjs` y abrir http://localhost:5182 con [Varial](https://docs.varialwallet.com/) en Testnet. Revisar personalmente las cinco líneas antes de firmar. Cancelar ante una transacción o cualquier diferencia. El ensayo no emite sesiones ni comprueba la autoridad sobre cuentas multifirma.

El texto consta de «Musea | Prueba SEP-53 sin inicio de sesión», origen, frase de red, dirección G y 32 bytes aleatorios en hexadecimal. Se unen mediante LF sin salto final, en UTF-8. Según [SEP-53](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md), el SDK aplica internamente el prefijo `Stellar Signed Message:\n` y SHA-256 antes de verificar Ed25519. No anteponer el prefijo desde la aplicación. La representación Base64 se decodifica a 64 bytes. Keypair.verifyMessage debe aceptar el original y rechazarlo al añadir «!». El ensayo conserva solo el desafío durante un máximo de cinco minutos de validez y descarta el intento al verificarlo. No registrar firmas, cookies o claves.

Oscar confirmó el resultado «SEP-53 verificado» con Varial en Stellar Testnet. Se adoptó SEP-53 para el [flujo de sesión](BLOQUE_2.md). El mensaje del ensayo no se acepta para entrar.

## Bloque 3 · Pago directo de prueba

Oscar aprobó un pago clásico nativo de 0.1 a 100 XLM en Stellar Testnet, sin comisión de Musea. Se mantiene el SDK 17.5.0 en ambos extremos. La interfaz usa Varial para firmar y exige una segunda confirmación para enviar. El servidor consulta Horizon de forma independiente y carece de un endpoint para transmitir sobres.

El hash se calcula y guarda antes de firmar porque las firmas no forman parte de la huella de la transacción. Conservamos un intento activo por pagador y obra. Una transición condicional a pending concede permiso de envío a una sola pestaña. Una respuesta perdida puede exigir esperar al vencimiento. No se intenta recuperar el sobre firmado ni se reenvía automáticamente. Se puede consultar el estado desde otra sesión del mismo titular.

Cada intento reserva el vínculo económico inmutable de obra, perfiles y direcciones. El recibo lo referencia por intención y hash para no duplicar datos. El cierre del ledger determina la fecha. La tarifa máxima es una comisión base por la única operación y la aplicación bloquea pujas superiores a 10000 stroops. Durante congestión el pago puede no entrar. Ver [flujo y limitaciones](BLOQUE_3.md).

## Ampliación del bloque 3

Historial privado por participante con comprobantes independientes de la sesión y del nombre actual del perfil. La migración 006 añade las etiquetas al confirmar y completa las anteriores con los valores disponibles en la migración. Se utiliza impresión nativa con estilos de papel para evitar servicios externos y dependencias PDF. Por privacidad se excluye el mensaje. El mínimo de 10 XLM se evalúa sobre una sola intención confirmada mediante bigint en PostgreSQL y BigInt en la API. La clave primaria del mensaje coincide con la del recibo. Véase la [guía de comprobantes](BLOQUE_3.md).

## Separar la ficha y los comprobantes

La ficha solo recupera intenciones activas. Un pago confirmado durante la visita muestra un aviso breve con acceso al recibo. Al volver a la obra, el formulario recupera su importe inicial si no hay una intención en curso. Una preparación ready sigue disponible para revisar o descartar. Un estado pending mantiene el hash y bloquea otro envío. El historial calcula los indicadores de mensaje por recibo, independientemente de la antigüedad. El artista puede consultar el texto bajo demanda en su historial mediante la misma ruta privada del recibo.

## Bloque 4 · Reconocimiento voluntario

Oscar aprobó seis niveles históricos ajustables, sus ilustraciones y dos clasificaciones de Testnet. La posición se obtiene exclusivamente de recibos confirmados, con desempate por artistas distintos del periodo y UUID. El mes sigue el cierre del ledger en UTC. Se decidió mantener en privado los importes incluso al participar, salvo autorización adicional. Los cinco permisos se almacenan en PostgreSQL con valor predeterminado falso. La [guía del bloque 4](BLOQUE_4.md) documenta datos publicados, consultas y límites de privacidad.

## 26 de diciembre de 2026 · Mercado primario

Oscar aprobó el bloque 5 en Testnet. Un contrato Soroban reúne el NFT de OpenZeppelin y la venta para poder revertir ambos pagos y el cambio de titular conjuntamente. La comisión inicial del 3 % queda congelada por oferta. La certificación administrativa vincula la obra de PostgreSQL con su creador antes de su firma de acuñación. Las ofertas usan revisiones para invalidar términos obsoletos. El índice local conserva las copias y no determina la propiedad. Los detalles, límites de confianza y versiones figuran en la [guía técnica](BLOQUE_5.md). Se mantiene la autorización independiente para cada operación en red.

### Separación y metadatos antes del despliegue

Oscar aprobó dos cuentas clásicas distintas y la derivación de la URI en el contrato. La API exige contrastar los roles públicos con referencias locales independientes del RPC. No se guardan las direcciones personales en el repositorio. El cambio del ABI de attest invalida cualquier propuesta anterior. Véase la [revisión corregida](BLOQUE_5.md#revisión-corregida-y-criterio-de-salida).

## Cierre del bloque 5 · 27 de diciembre de 2026

Oscar aprobó el bloque 5. Administración y tesorería son direcciones distintas, pero el contrato permite que administración compre y que tesorería venda. Para demostrar separación económica en otra prueba conviene reservar esas cuentas para sus funciones y usar dos cuentas adicionales para artista y coleccionista. No se cambió el contrato ni se autorizó otra operación. La [evidencia económica](EVIDENCE.md#n01--revisión-económica-del-nft-1-en-testnet) distingue las dos transferencias de los destinos efectivos.

## Bloque 6 · Identidad visual aprobada

Oscar aprobó «El jardín de las musas». Se centralizó la paleta en CSS, se sirvieron localmente las cuatro fuentes y se conservaron los motivos de rango. La cabecera de perfil reutiliza las obras recientes. No se añaden campos de personalización ni cambios en las reglas de negocio. La [guía visual](JARDIN.md) recoge las decisiones y las atribuciones.

## Bloque 6 · Congelación y entrega local

Oscar aprobó el rediseño y pidió una demostración reproducible sin ampliar las funciones. Separamos el clúster de jueces para evitar mezclar datos personales y muestras. El arranque no instala paquetes, no importa el mercado del operador y no escribe en Stellar. La guía de jueces usa verificación de solo lectura incluso sin perfiles privados. Se conservan las versiones del lockfile a la espera de revisar la compatibilidad de posibles correcciones de seguridad.

## Cierre del bloque 6 · Excepción temporal

Oscar aprobó conservar las dependencias actuales exclusivamente para el hackathon en Testnet. La excepción termina con el evento. Afecta a las versiones y condiciones documentadas en [DEPENDENCIES.md](DEPENDENCIES.md). Antes de cualquier lanzamiento en Mainnet será obligatorio mitigar los tres avisos, verificar las dependencias resueltas, repetir auditoría y regresiones y obtener aprobación independiente. La excepción no autoriza despliegues, firmas ni operaciones.

El identificador de entrega es la etiqueta Git prevista v1.0.0-hackathon. Conservamos los manifiestos privados y los lockfiles comprobados. El número interno 0.0.0 de npm y la versión del crate no indican la versión de la entrega.

## 28 de diciembre de 2026 · Alcance de MIT

Oscar solicitó preparar MIT para el código propio. El aviso usa 2026 y el nombre que figura en el plan. Debe confirmar la titularidad antes de publicar. El texto estándar de MIT se conserva separado de las condiciones de terceros. La selección cubre la distribución del código fuente propio y su documentación. Quedan fuera las obras y la marca. Se mantienen los cuatro avisos OFL y las condiciones de las dependencias. La redistribución de binarios requiere revisar los componentes efectivamente incluidos según [THIRD_PARTY.md](../THIRD_PARTY.md).
