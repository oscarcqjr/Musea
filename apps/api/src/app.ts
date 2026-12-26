// Construye una aplicación de solo lectura que puede usar un pool de pruebas aislado.
// Importar la fábrica y comprobar la firma del manejador de errores.
import express, { type ErrorRequestHandler } from "express";
// La aplicación no necesita privilegios de administración.
import type { Pool } from "pg";
// Construir un pool sin conectar hasta la primera consulta.
import { database } from "./db/connection.js";
// Agrupar rutas de obras y artistas.
import { catalog } from "./catalog.js";
// Conectar autenticación y escrituras al rol independiente.
import { identity } from "./auth.js";

/** Recibe el fallo, petición, respuesta y siguiente paso. Responde sin exponer SQL ni credenciales. */
const errors: ErrorRequestHandler = (error, _req, res, _next) => {
  // Los errores de red y PostgreSQL incluyen códigos estables.
  const code = String(error?.code ?? "");
  // Rechazar cargas y JSON inválidos sin copiar el contenido recibido.
  if (code.startsWith("LIMIT_") || error?.status===413) { res.sendStatus(413); return; }
  // Diferenciar sintaxis inválida de un fallo interno.
  if (error?.status===400 || error?.message==="Unexpected end of form") { res.sendStatus(400); return; }
  // Diferenciar indisponibilidad de un defecto interno.
  const unavailable = /^(08|57P0|53|ECONN|ENOENT|ENOTDIR|EPIPE|ETIMEDOUT)/.test(code) || /timeout|connection terminated/i.test(error?.message ?? "");
  // Solo publicar mensajes controlados.
  res.status(unavailable ? 503 : 500).json({ error: unavailable ? "Catálogo no disponible" : "Error interno" });
};

/** Recibe el pool de lectura y el de escritura opcional y devuelve Express configurado sin iniciar la escucha. */
export function createApp(pool: Pool, writer?: Pool) {
  // Las pruebas pueden crear instancias independientes.
  const app = express();
  /** GET sin parámetros de negocio. Envía el contrato de salud del proceso y retorna void. */
  app.get("/api/health", (_request, response) => {
    // La salud del proceso no depende de la base de datos.
    response.status(200).json({ status: "ok" });
  });
  // Montar solo métodos de lectura de datos públicos.
  // Las instancias de lectura aislada no tienen pool de escritura.
  if (writer) app.use("/api",identity(writer));
  app.use("/api", catalog(pool));
  // Los cuatro parámetros hacen que Express reconozca este middleware.
  app.use(errors);
  // El llamador decide el puerto.
  return app;
}

// Vitest nunca debe tomar el pool de desarrollo.
export const reader = database(process.env.VITEST ? "test" : "dev", "reader");
// Rol restringido para las operaciones autenticadas.
export const member = database(process.env.VITEST ? "test" : "dev", "member");
// La API normal incluye siempre las rutas protegidas.
export const app = createApp(reader,member);
