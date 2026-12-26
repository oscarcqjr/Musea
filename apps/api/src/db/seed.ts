// Carga de demostración transaccional. Solo usa SVG originales incluidos en el proyecto.
// La huella permite contrastar los archivos.
import { createHash } from "node:crypto";
// Leer cada recurso local sin solicitar URL externas.
import { readFile } from "node:fs/promises";
// El llamador proporciona el pool del rol de carga.
import type { Pool } from "pg";
// Reutilizar la lista permitida del servidor.
import { samples } from "./art.js";

/** Recibe el pool de carga y devuelve una promesa sin valor. Cualquier fallo revierte toda la demo. */
export async function seed(pool: Pool) {
  // La misma ruta sirve desde src/db y dist/db.
  const root = new URL("../../../../", import.meta.url);
  // Agrupar los dos tipos de inserciones en una conexión.
  const client = await pool.connect();
  try {
    // Ningún visitante debe observar una carga a medias.
    await client.query("BEGIN");
    // Insertar padres antes de referencias.
    await client.query(await readFile(new URL("db/seed/profiles.sql", root), "utf8"));
    // Reutilizar la plantilla SQL sin concatenar valores.
    const sql = await readFile(new URL("db/seed/artwork.sql", root), "utf8");
    // Desestructurar cada registro en campos con nombre.
    for (const [i, [key, title, artist, alt, description]] of samples.entries()) {
      // La clave procede exclusivamente del catálogo.
      const bytes = await readFile(new URL("apps/web/public/demo/" + key + ".svg", root));
      // Registrar el contenido real sin guardar binarios en SQL.
      const hash = createHash("sha256").update(bytes).digest("hex");
      // Mantener estable el orden del catálogo para preservar enlaces.
      const id = "20000000-0000-4000-8000-" + String(i + 1).padStart(12, "0");
      // La clave foránea exige un autor previamente insertado.
      const creator = "10000000-0000-4000-8000-00000000000" + artist;
      // Parejas empatadas permiten probar la paginación exacta.
      const date = "2026-12-0" + (6 - Math.floor(i / 2)) + "T12:00:00.123456Z";
      // Los ocho valores viajan separados de la consulta.
      await client.query(sql, [id, creator, title, description, alt, key, hash, date]);
    }
    // Hacer visibles todas las filas.
    await client.query("COMMIT");
  } catch (error) {
    // Revertir también perfiles nuevos si falta un recurso.
    await client.query("ROLLBACK");
    // Señalar al ejecutor que la carga no terminó.
    throw error;
  } finally {
    // La conexión vuelve al pool incluso tras una excepción.
    client.release();
  }
}
