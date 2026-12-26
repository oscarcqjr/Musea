// Supervisa Vite y la API compilada durante npm run dev. Si uno termina, cierra el otro.
// spawn inicia procesos y permite observar sus eventos sin bloquear al supervisor.
import { spawn } from "node:child_process";
// createRequire ofrece resolución de paquetes relativa a otro archivo desde un módulo ESM.
import { createRequire } from "node:module";
// dirname obtiene la carpeta de una ruta y join ensambla segmentos según la plataforma.
import { dirname, join } from "node:path";

// Resolver Vite desde el paquete que lo declara también funciona si npm lo instala allí.
// import.meta.url sitúa el manifiesto web respecto a este script, independientemente del directorio actual.
const web = createRequire(new URL("../apps/web/package.json", import.meta.url));
// Resuelve el manifiesto de Vite y localiza su ejecutable dentro del paquete instalado.
const vite = join(dirname(web.resolve("vite/package.json")), "bin/vite.js");
// Reutiliza el Node actual y conecta la entrada y salida de la API a la terminal compartida.
const apiServer = spawn(process.execPath, ["apps/api/dist/server.js"], { stdio: "inherit" });
// cwd ejecuta Vite en apps/web para que encuentre su configuración y su index.html.
const webServer = spawn(process.execPath, [vite], { cwd: "apps/web", stdio: "inherit" });

// La bandera coordina señales y eventos de salida que pueden llegar casi simultáneamente.
let stopping = false;
/** Cierra una sola vez ambos procesos. @param {number} code Código final del supervisor. @returns {void} El cierre continúa por eventos. */
function stop(code) {
  // Un segundo aviso de cierre conserva la primera causa de salida.
  if (stopping) return;
  // Marca el cierre antes de enviar señales que podrían provocar nuevos eventos.
  stopping = true;
  // Node terminará con este código cuando no queden procesos o eventos pendientes.
  process.exitCode = code;
  // for…of visita cada proceso iniciado por este supervisor.
  for (const child of [apiServer, webServer]) {
    // Si aún no hay salida ni señal de terminación, kill solicita el cierre con SIGTERM.
    if (child.exitCode === null && !child.signalCode) child.kill();
  }
}

// El mismo par de manejadores se registra una sola vez por hijo.
for (const child of [apiServer, webServer]) {
  /** El evento error entrega un Error del proceso. El manejador informa del fallo, inicia el cierre y devuelve void. */
  child.once("error", (error) => {
    // Muestra el motivo de arranque o comunicación fallidos.
    console.error(error.message);
    // Indica al supervisor que el fallo debe producir una salida distinta de cero.
    stop(1);
  });
  /** Al recibir código y señal de salida, devuelve void tras pedir el cierre. Ctrl+C cuenta como salida normal y ?? cubre códigos nulos. */
  child.once("exit", (code, signal) => stop(signal === "SIGINT" ? 0 : code ?? 1));
}
/** Al recibir SIGINT del terminal ignora los argumentos, pide un cierre normal y devuelve void. */
process.once("SIGINT", () => stop(0));
/** Al recibir SIGTERM ignora los argumentos, solicita la misma limpieza y devuelve void. */
process.once("SIGTERM", () => stop(0));
