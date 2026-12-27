// Supervisa Vite y la API compilada durante npm run dev. Si uno termina, cierra el otro.
// spawn inicia procesos y permite observar sus eventos sin bloquear al supervisor.
import { spawn } from "node:child_process";
// createRequire ofrece resolución de paquetes relativa a otro archivo desde un módulo ESM.
import { createRequire } from "node:module";
// dirname obtiene la carpeta de una ruta y join ensambla segmentos según la plataforma.
import { dirname, join } from "node:path";

// Leer únicamente la configuración pública local del mercado opcional.
import { existsSync, readFileSync } from "node:fs";
// Interpretar el formato de variables sin ejecutar órdenes de shell.
import { parseEnv } from "node:util";

// Mantener la configuración fuera de Vite y de las pruebas automatizadas.
const marketFile = new URL("../.env.nft.local", import.meta.url);
// Heredar el entorno del proceso que lanzó npm run dev.
const apiEnv = { ...process.env };
// Los clones sin configuración conservan el modo P0.
if (process.env.MUSEA_DEMO !== "1" && existsSync(marketFile)) {
  // Los cuatro identificadores se corresponden con una misma instancia aprobada.
  const local = parseEnv(readFileSync(marketFile, "utf8"));
  // Solo admitir estos campos para no alterar la conexión SQL, el origen ni el ejecutable.
  for (const key of ["MUSEA_NFT_CONTRACT", "MUSEA_NFT_WASM_SHA256", "MUSEA_NFT_ADMIN", "MUSEA_NFT_TREASURY"]) {
    // No mezclar accidentalmente instancias de distintas configuraciones.
    if (!local[key] || (apiEnv[key] !== undefined && apiEnv[key] !== local[key])) {
      // Informar del campo sin imprimir datos locales.
      throw Error("Configuración NFT ausente o contradictoria en " + key);
    }
    // La API verificará los datos nuevamente contra Testnet antes de habilitar acciones.
    apiEnv[key] = local[key];
  }
}

// Resolver Vite desde el paquete que lo declara también funciona si npm lo instala allí.
// import.meta.url sitúa el manifiesto web respecto a este script, independientemente del directorio actual.
const web = createRequire(new URL("../apps/web/package.json", import.meta.url));
// Resuelve el manifiesto de Vite y localiza su ejecutable dentro del paquete instalado.
const vite = join(dirname(web.resolve("vite/package.json")), "bin/vite.js");
// Guardar solo procesos ya iniciados para poder cancelar incluso antes de abrir Vite.
const children = new Set();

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
  for (const child of children) {
    // Si aún no hay salida ni señal de terminación, kill solicita el cierre con SIGTERM.
    if (child.exitCode === null && !child.signalCode) child.kill();
  }
}

/** Registra un proceso hijo recién creado, propaga errores y salidas al grupo y devuelve el mismo proceso. */
function supervise(child) {
  // Registrar antes de escuchar eventos para incluir al hijo en cualquier cierre.
  children.add(child);
  /** El evento error entrega un Error del proceso. El manejador informa del fallo, inicia el cierre y devuelve void. */
  child.once("error", (error) => {
    // Muestra el motivo de arranque o comunicación fallidos.
    console.error(error.message);
    // Indica al supervisor que el fallo debe producir una salida distinta de cero.
    stop(1);
  });
  /** Al recibir código y señal de salida, devuelve void tras pedir el cierre. Ctrl+C cuenta como salida normal y ?? cubre códigos nulos. */
  child.once("exit", (code, signal) => stop(signal === "SIGINT" ? 0 : code ?? 1));
  // Permitir que el supervisor escuche además el aviso específico de la API.
  return child;
}
/** Al recibir SIGINT del terminal ignora los argumentos, pide un cierre normal y devuelve void. */
process.once("SIGINT", () => stop(0));
/** Al recibir SIGTERM ignora los argumentos, solicita la misma limpieza y devuelve void. */
process.once("SIGTERM", () => stop(0));
// Abrir un canal IPC privado con la API para distinguir su aviso de cualquier otro servidor del puerto.
const api = supervise(spawn(process.execPath, ["apps/api/dist/server.js"], {
  // Conservar los tres canales de terminal y añadir la comunicación entre procesos Node.
  stdio: ["inherit", "inherit", "inherit", "ipc"],
  // Solo la API recibe la configuración validada del mercado.
  env: apiEnv,
// Cerrar opciones, creación y registro del proceso de Express.
}));
/** Recibe la señal del hijo y arranca Vite una sola vez si sigue activo. No devuelve valor. */
api.once("message", (message) => {
  // Ignorar avisos tardíos durante un cierre y rechazar señales inesperadas.
  if (stopping || message !== "listening") return stop(1);
  // Cerrar el canal tras el aviso para que Express pueda finalizar normalmente.
  api.disconnect();
  // Usar el directorio web para localizar index.html y su configuración de Vite.
  supervise(spawn(process.execPath, [vite], { cwd: "apps/web", stdio: "inherit" }));
// Terminar el manejador de arranque coordinado.
});
