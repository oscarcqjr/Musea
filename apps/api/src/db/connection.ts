// Centraliza la conexión local sin contraseñas y evita seleccionar accidentalmente otra base.
// La ubicación por defecto depende del usuario de WSL.
import { homedir } from "node:os";
// Unir segmentos sin depender del directorio de ejecución.
import { join } from "node:path";
// Reutilizar conexiones y limitar su número por proceso.
import { Pool } from "pg";

// Solo hay dos entornos posibles.
export type Environment = "dev" | "test";

/** Recibe entorno y tarea, devuelve un pool limitado y rechaza bases ajenas antes de conectar. */
export function database(env: Environment, task: "owner" | "seed" | "reader" | "member") {
  // El rol y la base se calculan a partir del mismo entorno.
  const name = "musea_" + env;
  // Nunca usar desarrollo como alternativa si falta la variable de pruebas.
  const configured = env === "test" ? process.env.MUSEA_TEST_DB : process.env.MUSEA_DEV_DB;
  // Una confusión de bases debe detener la operación.
  if (configured !== undefined && configured !== name) throw new Error("Base incompatible con el entorno");
  // El directorio del socket es configurable.
  const host = process.env.MUSEA_PG_SOCKET ?? join(homedir(), ".local/share/musea/socket");
  // Impedir conexiones TCP accidentales.
  if (!host.startsWith("/")) throw new Error("Se requiere un socket local");
  // Cada tarea usa credenciales de sistema mediante peer.
  const pool = new Pool({
    // El número identifica el archivo del socket.
    host, port: 5432, database: name, user: name + "_" + task,
    // Acotar espera y recursos de clientes inactivos.
    max: 5, connectionTimeoutMillis: 2500, idleTimeoutMillis: 10000,
    // PostgreSQL cancela consultas bloqueadas o excesivamente largas.
    statement_timeout: 8000,
  });
  /** Sin usar el error privado, avisa de la desconexión y retorna void. */
  pool.on("error", () => console.error("Se perdió una conexión inactiva."));
  // El consumidor debe llamar a end al terminar.
  return pool;
}
