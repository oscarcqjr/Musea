// Arranca la API local y comunica al proceso supervisor si falla la apertura del puerto.
// NodeNext conserva la extensión .js que Node encontrará en dist tras compilar app.ts.
import { app, reader, member } from "./app.js";

// ?? usa 3000 solo si falta la variable. Number convierte el texto del entorno a número.
const port = Number(process.env.MUSEA_API_PORT ?? 3000);
// El operador de negación y los dos límites descartan fracciones, NaN y puertos fuera de 1–65535.
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  // throw interrumpe el arranque antes de enlazar un puerto inesperado.
  throw new Error("MUSEA_API_PORT debe ser un entero entre 1 y 65535.");
}
// La dirección de bucle local limita el acceso directo a la máquina de desarrollo.
const host = "127.0.0.1";

/** Express invoca este callback con un error de escucha o sin error al arrancar. Informa del resultado y retorna void. */
// listen usa el puerto y la dirección elegidos. El callback confirma cuándo termina el intento.
const server = app.listen(port, host, (error) => {
  // Si Express proporciona un error, evita anunciar una conexión que nunca se abrió.
  if (error) {
    // Envía el motivo a la salida de errores sin volcar la configuración del proceso.
    console.error("No se pudo iniciar la API:", error.message);
    // El supervisor recibe un código de fallo cuando Node termine de vaciar la salida.
    process.exitCode = 1;
    // El retorno temprano evita ejecutar el mensaje de éxito.
    return;
  }
  // Avisar solo al supervisor local tras enlazar el puerto. El arranque independiente carece de canal IPC.
  process.send?.("listening");
  // La plantilla interpola la dirección y el puerto reales para facilitar la comprobación con curl.
  console.log(`API de Musea en http://${host}:${port}`);
});

// Ctrl+C y el supervisor pueden enviar señales distintas antes de que termine el primer cierre.
let stopping = false;
/** Sin argumentos. Deja de aceptar conexiones y solicita la liberación del pool al terminar las peticiones. */
function shutdown() {
  // El pool de pg solo permite ejecutar end una vez.
  if (stopping) return;
  // Fijar la bandera antes de iniciar el cierre asíncrono.
  stopping = true;
  // La función sin parámetros devuelve la promesa que cierra las conexiones de PostgreSQL.
  server.close(() => Promise.all([reader.end(),member.end()]));
}
// Atender tanto Ctrl+C como el cierre del supervisor local.
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
