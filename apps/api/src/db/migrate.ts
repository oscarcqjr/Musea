// Aplica cambios SQL ordenados con historial inmutable y reversión automática.
// Calcular la huella del archivo completo, incluidos los comentarios.
import { createHash } from "node:crypto";
// Leer el directorio y los archivos sin bloquear el proceso.
import { readdir, readFile } from "node:fs/promises";
// Importación limitada al sistema de tipos.
import type { Pool } from "pg";

/** Recibe el pool propietario y la carpeta SQL. Devuelve una promesa sin valor y revierte el lote ante errores. */
export async function migrate(pool: Pool, folder = new URL("../../../../db/migrations/", import.meta.url)) {
  // El filtro recibe cada nombre y devuelve si cumple el formato ordenable.
  const files = (await readdir(folder)).filter(name => /^\d{3}_[a-z_]+\.sql$/.test(name)).sort();
  // Evitar anunciar éxito en una instalación incompleta.
  if (!files.length) throw new Error("Faltan migraciones");
  // Mantener una única sesión para el bloqueo y las sentencias del lote.
  const client = await pool.connect();
  try {
    // Abrir una transacción antes de modificar el historial.
    await client.query("BEGIN");
    // Serializar ejecutores de esta base hasta COMMIT o ROLLBACK.
    await client.query("SELECT pg_advisory_xact_lock(27301)");
    // Cada nombre queda asociado a una huella y una fecha únicas por entrada.
    await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
    // Leer el prefijo ya aplicado en orden de bytes.
    const { rows } = await client.query("SELECT name, checksum FROM schema_migrations ORDER BY name COLLATE \"C\"");
    // Impedir que desaparezca una migración aplicada.
    if (rows.length > files.length) throw new Error("Historial incompleto");
    // El índice permite detectar cambios en el orden.
    for (const [i, name] of files.entries()) {
      // Solo ejecutar archivos locales versionados.
      const sql = await readFile(new URL(name, folder), "utf8");
      // Comparar los bytes antes de decidir si omitir el archivo.
      const checksum = createHash("sha256").update(sql).digest("hex");
      // Comprobar las entradas previas sin reejecutarlas.
      if (i < rows.length) {
        // Rechazar ediciones retroactivas.
        if (rows[i].name !== name || rows[i].checksum !== checksum) throw new Error("Migración alterada: " + name);
        // Pasar al siguiente archivo conocido.
        continue;
      }
      // Los valores externos nunca forman parte del texto de migración.
      await client.query(sql);
      // Vincular nombre y huella como parámetros del mismo lote.
      await client.query("INSERT INTO schema_migrations(name, checksum) VALUES ($1, $2)", [name, checksum]);
    }
    // Publicar esquema e historial juntos.
    await client.query("COMMIT");
  } catch (error) {
    // Restaurar el estado anterior incluso si falló un índice.
    await client.query("ROLLBACK");
    // El llamador decidirá qué mensaje seguro mostrar.
    throw error;
  } finally {
    // Devolver siempre la sesión al pool.
    client.release();
  }
}
