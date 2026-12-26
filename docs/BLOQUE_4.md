# Mecenas de Musea

Esta sección explica cómo se generan los reconocimientos en Stellar Testnet y qué información puede compartir cada persona. Las insignias son ilustraciones sin valor financiero. No se crean activos ni se solicita la firma de pagos.

## Recorrido personal

1. Abre **Mecenas de Musea** desde la cabecera. Alterna Histórico y Mes actual · UTC. Si nadie participa, la clasificación queda vacía y la guía de rangos permanece disponible.
2. Inicia sesión y abre **Mi perfil y galería**. En la vista privada verás el acumulado, las donaciones del mes, la mayor aportación individual y el número de artistas distintos. El progreso indica el porcentaje recorrido entre el mínimo del nivel actual y el próximo, además de los XLM que faltan.
3. Abre **Privacidad del reconocimiento**. Todas las casillas empiezan desmarcadas. Guardar la selección es voluntario. Participar implica hacer públicos el nombre, el enlace al perfil y los puestos de ambas clasificaciones para los periodos en que existan pagos. No publica automáticamente el importe exacto.
4. Las otras cuatro opciones permiten publicar los totales histórico y mensual, la cantidad de artistas, el máximo individual y la insignia histórica. Cada permiso funciona independientemente de participar. El rango permite inferir un intervalo de importes y los puestos permiten comparar aportaciones. El desempate puede revelar diferencias en la cantidad de artistas. La página nunca entrega el progreso privado a visitantes.
5. Si decides compartir, abre el perfil en una ventana privada sin conexión de wallet. Comprueba lo visible, retira los permisos que quieras y recarga la otra ventana. La siguiente consulta reflejará la revocación. No es posible retirar información que otra persona ya haya copiado ni ocultar el historial público de Stellar.

## De los recibos a las posiciones

La [migración 007](../db/migrations/007_recognition.sql) crea tres vistas de lectura. Cada consulta refleja el estado actual sin contadores persistidos ni una tarea de reinicio mensual.

1. verified_support exige una fila en donations con la misma intención y hash, estado confirmado, red TESTNET y coincidencia de obra, autor, pagador y wallets. La inclusión en la red se verifica en el [bloque 3](BLOQUE_3.md). El ranking reutiliza esa evidencia local, sin volver a transmitir operaciones ni depender de que Horizon retenga el historial indefinidamente. Se excluyen demos y autodonaciones detectables. Las firmas no permiten determinar si una persona controla varias wallets ni detectar toda coordinación entre usuarios.
2. support_stats agrupa por pagador. SUM(amount) conserva aportaciones de igual valor con hashes distintos. Usar SUM(DISTINCT amount) eliminaría pagos válidos. COUNT(DISTINCT creator_id) cuenta a un artista una sola vez incluso si se apoyan varias obras. MAX(amount) devuelve el mayor pago individual. Las cifras no incluyen comisiones. La unicidad de intención y hash impide duplicar un recibo.
3. El filtro mensual usa confirmed_at del ledger en el intervalo desde el primer instante del mes UTC, incluido, hasta el primer instante del siguiente, excluido. No depende de la zona horaria del navegador ni de la fecha en que se consultó el pago.
4. support_positions filtra por consentimiento antes de ejecutar row_number. Ordena por total descendente, artistas distintos del mismo periodo en orden descendente y UUID ascendente. Quien no donó durante el mes no tiene puesto mensual. No hay posiciones ficticias ni saltos debidos a perfiles ocultos. Una clasificación puede variar entre consultas paginadas si cambia la actividad o el consentimiento.

## Configuración ajustable

La lista levels de [recognition.ts](../apps/api/src/recognition.ts) concentra los códigos, nombres y mínimos inclusivos en stroops. Un XLM equivale a diez millones de stroops. Los mínimos de Testnet aprobados son Boceto 0.1, Acuarela 1, Óleo 5, Escultura 10, Renacimiento 25 y Gran Mecenas 100 XLM. Deben ser positivos y estrictamente crecientes. Al modificar los mínimos, revisa las pruebas, compila y reinicia la API. No hace falta cambiar recibos o recalcular filas almacenadas.

Sin aportaciones se muestra **Sin rango**. Al llegar al último nivel no se calcula una meta inexistente. El rango siempre depende del acumulado histórico. El servidor calcula diferencias y porcentajes mediante BigInt y convierte los importes en cadenas decimales. Las [insignias SVG originales](../apps/web/src/Badge.tsx) se dibujan localmente a partir del código de rango, sin descargar imágenes externas.

## API y privacidad

- GET /api/leaderboard?period=historical o monthly devuelve hasta veinte participantes voluntarios y la guía de niveles. El parámetro after permite continuar desde el último puesto.
- GET /api/users/:id/recognition devuelve únicamente identidad pública y campos autorizados. Los valores privados se omiten del JSON. Para compartir solo la insignia, la API deriva el nivel sin incluir los stroops ni el progreso.
- GET /api/me/stats exige una sesión vigente y devuelve estadísticas propias, preferencias, meta y progreso. La identidad se obtiene de la sesión. No acepta elegir titular mediante un UUID.
- PATCH /api/me/stats recibe exactamente cinco booleanos llamados ranking, totals, artists, biggest y badge. Exige el origen autorizado, la cabecera de Musea, sesión y cuenta válida en Testnet. El servidor inserta o actualiza únicamente la fila del titular. La ausencia de una fila se interpreta como cinco permisos desactivados.

Las respuestas indican no-store para reducir la exposición tras revocar. El rol reader del catálogo no tiene acceso a las vistas privadas. Las pruebas [R01 y R02](../tests/recognition.ts) crean registros sintéticos solo en musea_test y los retiran al terminar. Las [pruebas de umbrales](../tests/levels.test.ts) comprueban cada límite y el valor inmediatamente anterior.
