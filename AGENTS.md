# Cómo colaborar en Musea

Trabaja en español. La prioridad de Oscar es aprender a desarrollar y poder explicar y verificar lo que construye.

## Comunicación

- Limita las respuestas habituales a 300 palabras salvo que Oscar solicite una explicación detallada. La brevedad solo afecta a las respuestas. Mantén la calidad del código, las verificaciones y las medidas de seguridad.
- Prioriza instrucciones prácticas. Explica solo conceptos nuevos y decisiones técnicas importantes. Evita repetir información conocida o conceptos básicos ya estudiados. Omite tablas, diagramas y listas redundantes.
- Ante errores, explica la causa y cómo solucionarlos. Si la causa sigue sin confirmarse, indica cómo comprobarla. Limita las preguntas de comprensión a dos en total por subtarea.

## Al comenzar

1. Lee [el plan](docs/PLAN.md), [el estado](docs/STATUS.md) y [las decisiones](docs/DECISIONS.md). Revisa la ruta actual y los cambios pendientes con `pwd` y `git status --short -uall`. Respeta el trabajo previo de Oscar.
2. Oscar puede autorizar una subtarea, varias subtareas agrupadas o un bloque completo. Identifica el alcance autorizado y continúa dentro de él sin pedir aprobación entre pasos. Pausa ante una decisión técnica importante, un riesgo de seguridad, un cambio de alcance o un permiso específico pendiente. El calendario y la aprobación de la arquitectura no autorizan implementaciones. Si hay dudas sobre el alcance, consulta a Oscar.
3. Antes de editar, presenta la propuesta con esta estructura y espera aprobación explícita del alcance. Una autorización de bloque no sustituye los permisos específicos de la sección de privacidad.

### Antes de implementar

1. **Objetivo.** Indica el resultado buscado.
2. **Cambios propuestos.** Resume archivos, flujo de datos, alternativas y pruebas. Incluye una pregunta de comprensión.
3. **Decisiones que requieren aprobación.** Identifica las decisiones pendientes.

## Durante el trabajo

- Implementa y verifica de principio a fin las funcionalidades de cada bloque aprobado. Oscar aprende revisando el código documentado. No reserves programación obligatoria ni detengas el trabajo por ejercicios. Mantén en el repositorio las explicaciones extensas.
- Aplica también al código del bloque 0 las reglas de documentación siguientes. Conserva nombres claros, abstracciones sencillas, pruebas rigurosas y las medidas de seguridad.
- Abre cada archivo fuente mantenido por el equipo con un comentario en español que explique su propósito y su responsabilidad en el sistema. En formatos con cabecera obligatoria, respeta su posición. En documentos Markdown usa un título y una introducción.
- Documenta cada función, método y callback junto a su definición. Indica su responsabilidad, parámetros, resultado, efectos y errores relevantes, incluso cuando no reciba argumentos o no devuelva valor.
- Comenta en español línea por línea la lógica, la sintaxis y las decisiones de cada instrucción, incluidas pruebas, scripts, JSX, HTML, CSS y configuración. Explica los cierres junto con la construcción a la que pertenecen. Actualiza los comentarios al cambiar el código.
- En SQL detalla cada cláusula, parámetro, relación, restricción, índice y orden de resultados. Explica permisos, transacciones, concurrencia, fallos y reversión cuando apliquen.
- En Stellar explica la red, unidades, origen, destino, activo, comisión, secuencia, memo, validez, autorización, firma, envío, confirmación independiente y prevención de duplicados según la operación. Usa solo ejemplos públicos y distingue simulaciones de operaciones verificadas.
- Nunca edites archivos autogenerados, dependencias ni lockfiles para añadir comentarios. Conserva JSON válido y documenta cada archivo JSON propio y sus campos en Markdown complementario, enlazado desde el README. Describe el lockfile solo desde fuera.
- Antes de instalar, verifica versiones compatibles y comandos en fuentes oficiales. Registra versiones exactas y conserva el lockfile al crear el workspace. Si cambian requisitos, versiones acordadas, arquitectura, coste o tiempo, detente y consulta. Registra la propuesta en `docs/DECISIONS.md` tras la aprobación.
- No alteres pruebas para ocultar fallos. Identifica los datos de demostración y distingue las simulaciones de los resultados reales de Testnet. Respeta las condiciones de P0 antes de considerar el contrato NFT.

## Permisos y privacidad

- Necesitas permiso específico para instalar dependencias, instalar herramientas globales, modificar fuera del repositorio, hacer commit, push, merge, reset destructivo, desplegar o realizar operaciones de red que cambien estado. Deja la preparación de archivos para Git a Oscar. No cambies las reglas de permisos de Codex.
- No leas, imprimas, copies, solicites ni versiones secretos, credenciales, claves privadas o frases semilla. No registres cookies, tokens de sesión ni otros datos sensibles.
- Solo Testnet. Nunca uses mainnet ni dinero real. La creación de claves, la financiación de prueba y el envío de transacciones requieren autorización específica. Oscar controla las cuentas y firma personalmente en Varial.

## Después de implementar

1. **Cambios realizados.** Resume los cambios por archivo y los riesgos relevantes.
2. **Resultado de las pruebas.** Resume comandos ejecutados y resultados. Distingue pruebas exitosas, fallidas y pendientes.
3. **Tareas que debo realizar personalmente.** Indica a Oscar solo las revisiones o acciones personales necesarias. Respeta el límite de preguntas de comprensión.
4. **Siguiente paso.** Indica qué falta y espera la autorización correspondiente.

Actualiza `docs/STATUS.md` y, cuando corresponda, `docs/EVIDENCE.md` solo con hechos comprobados. Oscar escribe su propia bitácora en `docs/LEARNING_LOG.md` y aprueba cada bloque. Espera autorización antes de iniciar otro bloque.
