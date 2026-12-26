// Ejecuta tareas explícitas de mantenimiento sin exponerlas como rutas HTTP.
// Seleccionar el rol según la tarea.
import { database } from "./connection.js";
// Aplicar cambios versionados.
import { migrate } from "./migrate.js";
// Insertar los ejemplos solo por petición expresa.
import { seed } from "./seed.js";
// Omitir el ejecutable y la ruta del script.
const [, , action, target = "dev"] = process.argv;
// Evitar errores de destino.
if (target !== "dev" && target !== "test") throw new Error("Entorno inválido");
// Una acción desconocida no debe modificar datos.
if (action !== "migrate" && action !== "seed") throw new Error("Tarea inválida");
// El servidor web jamás usa estas funciones de mantenimiento.
const pool = database(target, action === "migrate" ? "owner" : "seed");
try {
  // Esperar a que el lote confirme sus cambios.
  await (action === "migrate" ? migrate : seed)(pool);
  // Informar del destino sin imprimir datos de conexión.
  console.log(action, target, "completado");
} catch (error) {
  // Solo mostrar el código de error.
  console.error(action, target, "falló", (error as {code?: string}).code ?? "revisa archivos e historial");
  // Permitir que una cadena de comandos se detenga ante el fallo.
  process.exitCode = 1;
} finally {
  // Cerrar las conexiones de mantenimiento.
  await pool.end();
}
