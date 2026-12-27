// Pruebas HTTP del contrato de salud y del proxy real, sin depender de servidores iniciados por Oscar.
// Ejecutar el lanzador real en un proceso independiente para comprobar su salida y código de error.
import { spawnSync } from "node:child_process";
// once devuelve una promesa que espera un evento concreto del servidor.
import { once } from "node:events";
// El alias httpServer distingue la fábrica HTTP de la de Vite. type evita importar Server en ejecución.
import { createServer as httpServer, type Server } from "node:http";
// La fábrica de Vite permite probar la configuración del proyecto sin ejecutar su CLI.
import { createServer as viteServer } from "vite";
// Vitest aporta preparación, limpieza, aserciones y registro de casos.
import { afterAll, beforeAll, expect, test } from "vitest";
// Importar la aplicación evita arrancar automáticamente el servidor de desarrollo.
import { app } from "../apps/api/src/app";

// El servidor compartido delega cada petición en Express y aún no escucha.
const api = httpServer(app);
/** Recibe un servidor HTTP en escucha y devuelve su origen local como texto. Lanza un error si no hay dirección TCP. */
function url(server: Server) {
  // address consulta el puerto que asignó el sistema operativo.
  const address = server.address();
  // Descarta tanto la ausencia de dirección como la ruta textual de un socket local.
  if (!address || typeof address === "string") throw new Error("Puerto no disponible");
  // La interpolación incorpora el puerto real para evitar valores fijos en las pruebas.
  return `http://127.0.0.1:${address.port}`;
}

/** Preparación sin parámetros. Devuelve una promesa que termina cuando Express admite peticiones. */
beforeAll(async () => {
  // El puerto cero pide un puerto libre limitado a la interfaz local.
  api.listen(0, "127.0.0.1");
  // await evita que una prueba consulte el servidor antes de iniciarse.
  await once(api, "listening");
});

/** Limpieza sin parámetros. La promesa se resuelve al cerrar el servidor compartido. */
afterAll(async () => {
  // El método identificado por el símbolo de liberación asíncrona cierra el servidor si sigue activo.
  if (api.listening) await api[Symbol.asyncDispose]();
});

/** Caso sin parámetros. Su promesa termina al verificar el contrato o falla en la primera discrepancia. */
test("GET /api/health responde con el JSON acordado", async () => {
  // fetch envía GET por defecto al servidor temporal y espera la respuesta.
  const response = await fetch(url(api) + "/api/health");
  // Exige éxito HTTP exacto, porque otro estado 2xx podría carecer de cuerpo.
  expect(response.status).toBe(200);
  // La expresión regular exige el tipo JSON al principio y permite parámetros como charset.
  expect(response.headers.get("content-type")).toMatch(/^application\/json\b/);
  // Compara el objeto deserializado completo, incluidas las minúsculas del estado.
  expect(await response.json()).toEqual({ status: "ok" });
});

/** Caso sin parámetros. Su promesa comprueba que una ruta desconocida produce el error esperado. */
test("una ruta desconocida devuelve 404", async () => {
  // Usa una ruta fuera del contrato para comprobar el comportamiento por defecto.
  const response = await fetch(url(api) + "/api/inexistente");
  // El 404 distingue una ruta ausente de un servidor caído.
  expect(response.status).toBe(404);
});

/** Caso sin parámetros. Devuelve una promesa que prueba el proxy antes, durante y después de una interrupción controlada. */
test("el proxy conserva la ruta y detecta la caída y recuperación de Express", async () => {
  // Vite elige un puerto libre. Solo sustituimos el destino de la regla real.
  // Una instancia independiente permite cortar la conexión sin afectar los casos directos.
  const backend = httpServer(app);
  // Reserva otro puerto local temporal para esta instancia.
  backend.listen(0, "127.0.0.1");
  // Espera hasta que el servidor tenga asignada una dirección utilizable.
  await once(backend, "listening");
  // Conserva el destino para reiniciar el servicio en el mismo puerto.
  const target = url(backend);
  // La referencia queda disponible en finally aunque falle el arranque de Vite.
  let vite;
  // try y finally protegen los recursos incluso si falla una aserción.
  try {
    // Crea el servidor de desarrollo con las opciones específicas de esta prueba.
    vite = await viteServer({
      // Carga el proyecto web y sus reglas de proxy originales.
      root: "apps/web",
      // Evita ruido del fallo de red provocado. Vitest sigue comunicando las aserciones fallidas.
      logLevel: "silent",
      // Limita la escucha a localhost, elige puerto libre y evita abrir el navegador o un canal HMR.
      server: { host: "127.0.0.1", port: 0, hmr: false, open: false },
      // El plugin temporal adapta el destino antes de que Vite instale el proxy.
      plugins: [{
        // El nombre identifica esta adaptación en la configuración resuelta.
        name: "puerto-de-prueba",
        /** Recibe la configuración resuelta de Vite y sustituye el destino tras comprobarlo. Modifica el objeto y devuelve void. */
        configResolved(config) {
          // Obtiene la tabla de reenvío que declaró la web.
          const proxy = config.server.proxy;
          // Reproduce el puerto acordado para verificar la configuración antes de modificarla.
          const port = Number(process.env.MUSEA_API_PORT ?? 3000);
          // El acceso opcional con corchetes permite detectar una regla ausente como aserción fallida.
          expect(proxy?.["/api/"]).toBe(`http://127.0.0.1:${port}`);
          // Redirige únicamente el prefijo comprobado al servidor temporal.
          if (proxy) proxy["/api/"] = target;
        },
      }],
    });
    // Espera a que el servidor web acepte conexiones.
    await vite.listen();
    // El encadenamiento opcional toma la primera URL local y elimina la barra final para concatenar rutas.
    const web = vite.resolvedUrls?.local[0]?.replace(/\/$/, "");
    // Sin URL el resto del caso carece de un origen verificable.
    if (!web) throw new Error("Vite no publicó una URL local");
    // La petición irá al puerto de Vite para atravesar el proxy.
    const health = web + "/api/health";
    // Primero espera la respuesta y luego el JSON. Comprueba que Express recibió la ruta intacta.
    expect(await (await fetch(health)).json()).toEqual({ status: "ok" });
    // Verifica que Vite conserva el 404 en vez de responder con el HTML de la portada.
    expect((await fetch(web + "/api/inexistente")).status).toBe(404);
    // Espera a que se cierre Express antes de simular el fallo de conexión.
    await backend[Symbol.asyncDispose]();
    // Con el destino caído se espera un error del servidor en el intervalo 5xx.
    expect((await fetch(health)).status).toBeGreaterThanOrEqual(500);
    // La página de Vite debe seguir disponible aunque falle el backend.
    expect((await fetch(web)).status).toBe(200);
    // La propiedad port de URL es texto. Number permite volver a escuchar en el mismo puerto TCP.
    backend.listen(Number(new URL(target).port), "127.0.0.1");
    // Espera la recuperación antes de hacer la última consulta.
    await once(backend, "listening");
    // Comprueba que el proxy vuelve a obtener el JSON sin reiniciar Vite.
    expect(await (await fetch(health)).json()).toEqual({ status: "ok" });
  // Se ejecuta tanto al completar la prueba como al propagar una excepción.
  } finally {
    // El acceso opcional evita llamar a close si Vite nunca llegó a crearse.
    await vite?.close();
    // Evita cerrar dos veces el servidor si la prueba se interrumpió durante la caída.
    if (backend.listening) await backend[Symbol.asyncDispose]();
  }
});

/** Sin parámetros, comprueba que la demo respete un puerto ocupado sin detener al servidor de la prueba. */
test("la demo avisa antes de PostgreSQL y deja disponible al propietario del puerto", async () => {
  // Usar el puerto temporal del servidor de salud evita depender del estado de 3000 en el equipo.
  const occupied = new URL(url(api)).port;
  // Elegir un puerto web distinto para que se evalúe el conflicto real de la API.
  const web = occupied === "5197" ? "5198" : "5197";
  // Ejecutar Bash desde la raíz del proyecto. El HOME imposible impide tocar una base si falla la validación.
  const result = spawnSync("bash", ["scripts/demo.sh"], {
    // Decodificar el diagnóstico como texto para comprobar las instrucciones al operador.
    encoding: "utf8",
    // Limitar el entorno de la prueba al ejecutable local y las variables de la demo.
    env: { PATH: process.env.PATH, HOME: "/dev/null", MUSEA_API_PORT: occupied, MUSEA_WEB_PORT: web },
  // Cerrar las opciones de la invocación independiente.
  });
  // El fallo de escucha debe detener el arranque con código 1.
  expect(result.status).toBe(1);
  // Verificar la variable, el puerto y el motivo del bloqueo.
  expect(result.stderr).toContain("API (MUSEA_API_PORT) · 127.0.0.1:" + occupied + " · already in use (EADDRINUSE)");
  // El mensaje debe indicar cómo asignar también el puerto del navegador.
  expect(result.stderr).toContain("MUSEA_WEB_PORT=");
  // Confirmar que el proceso ajeno continúa respondiendo.
  expect((await fetch(url(api) + "/api/health")).status).toBe(200);
// Cerrar la prueba de protección de procesos anteriores.
});
