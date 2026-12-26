// Rutas de lectura pública. Solo las vistas autorizadas exponen datos al servidor web.
// Encapsular el catálogo bajo el prefijo /api.
import { Router } from "express";
// Inyectar el pool permite probar sin usar datos de desarrollo.
import type { Pool } from "pg";
// No formar URL con nombres arbitrarios recibidos del cliente.
import { samples } from "./db/art.js";
// Cada tupla devuelve únicamente su clave de archivo autorizada.
const keys = samples.map(([key]) => key);
// Validar la forma canónica antes de convertir a PostgreSQL UUID.
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
// No reducir a milisegundos los límites de página.
const timestamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/;

/** Recibe el texto opaco y devuelve fecha UTC e identificador o null si está mal formado. */
function decode(value: unknown) {
  // Son 64 bytes ASCII codificados sin relleno.
  if (typeof value !== "string" || !/^[\w-]{86}$/.test(value)) return null;
  // Recuperar el marcador sin interpretarlo como SQL.
  const raw = Buffer.from(value, "base64url").toString("utf8");
  // Separar los dos campos ordenados.
  const [date, id] = raw.split("|");
  // Verificar formato y tipos de ambos campos.
  if (!date || !id || !timestamp.test(date) || !uuid.test(id)) return null;
  // Usar Date solo para comprobar el calendario.
  const parsed = new Date(date);
  // Rechazar fechas imposibles normalizadas por JavaScript.
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 23) !== date.slice(0, 23)) return null;
  // Exigir año válido y codificación canónica.
  if (date.startsWith("0000") || Buffer.from(raw).toString("base64url") !== value) return null;
  // Conservar todos los dígitos originales de la fecha.
  return { date, id };
}

// Columnas públicas compartidas por detalle y feed. El cliente recibe los mismos nombres.
const projection = `
  SELECT a.id, a.title, a.description, a.alt_text AS "altText", a.is_demo AS "isDemo",
         -- Separar recursos de ejemplo y WebP locales.
         CASE WHEN a.is_demo THEN '/demo/' || a.image_key || '.svg' ELSE '/api/images/' || a.id || '.webp' END AS image,
         -- Evitar la conversión automática a Date de pg, que perdería tres cifras decimales.
         to_char(a.published_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "publishedAt",
         -- Anidar solo identificador y nombre para que una tarjeta pueda enlazar al autor.
         json_build_object('id', u.id, 'name', u.display_name) AS creator
  FROM public_artworks a
  -- La clave foránea garantiza un perfil por obra, sin duplicar resultados.
  JOIN public_profiles u ON u.id = a.creator_id
  -- ANY compara la clave con cada nombre local permitido.
  WHERE ((a.is_demo AND a.image_key = ANY($1::text[])) OR EXISTS (SELECT 1 FROM public_images i WHERE i.id=a.id))`;

/** Recibe el pool lector y devuelve un router Express sin rutas públicas de escritura. */
export function catalog(pool: Pool) {
  // El router hereda el prefijo al montarlo en la aplicación.
  const router = Router();
  /** Recibe un UUID de archivo y entrega solo los bytes de una obra visible. */
  router.get("/images/:id.webp", async (req,res) => {
    // No interpretar el parámetro como ruta de disco.
    if (!uuid.test(req.params.id)) return res.sendStatus(400);
    // La vista aplica las mismas restricciones de publicación que el feed.
    const image = await pool.query("SELECT webp FROM public_images WHERE id=$1", [req.params.id]);
    // Una imagen privada y una inexistente son indistinguibles.
    if (!image.rowCount) return res.sendStatus(404);
    // Impedir que el navegador interprete los bytes como HTML.
    return res.set("X-Content-Type-Options","nosniff").type("image/webp").send(image.rows[0].webp);
  });
  /** GET de perfil. Recibe la petición con UUID y devuelve una promesa que termina al enviar JSON. */
  router.get("/users/:id", async (req, res) => {
    // El id procede de la ruta, nunca de una identidad declarada en el cuerpo.
    const id = req.params.id;
    // Rechazar antes de pedir una conexión.
    if (!uuid.test(id)) return res.status(400).json({ error: "Identificador inválido" });
    const result = await pool.query(`SELECT id, display_name AS name, bio, is_demo AS "isDemo"
      -- $1 selecciona un único UUID por clave primaria.
      FROM public_profiles WHERE id = $1`, [id]);
    // Un perfil vacío sigue siendo un perfil válido.
    if (!result.rowCount) return res.status(404).json({ error: "Artista inexistente" });
    // El cliente usa los datos públicos de esa fila.
    return res.json(result.rows[0]);
  });

  /** GET individual. Recibe el id en la ruta y resuelve con la ficha o un error HTTP. */
  router.get("/artworks/:id", async (req, res) => {
    // Leer el segmento de ruta ya decodificado.
    const id = req.params.id;
    // Evitar convertir valores arbitrarios a UUID.
    if (!uuid.test(id)) return res.status(400).json({ error: "Identificador inválido" });
    // Solo se concatena una cláusula constante. El id viaja como segundo parámetro.
    const result = await pool.query(projection + " AND a.id = $2", [keys, id]);
    // No distinguir entre obra oculta y ausente.
    if (!result.rowCount) return res.status(404).json({ error: "Obra no disponible" });
    // Una clave primaria identifica una única obra.
    return res.json(result.rows[0]);
  });

  /** GET de feed o galería. Recibe filtros de la URL y devuelve una página con cursor, o 400. */
  router.get("/artworks", async (req, res) => {
    // Aplicar el tamaño predeterminado solo si se omite.
    const { limit = "12", creatorId, cursor } = req.query;
    // null indica ausencia o formato inválido.
    const marker = decode(cursor);
    // Exigir entero positivo sin abreviaturas.
    if (typeof limit !== "string" || !/^[1-9]\d?$/.test(limit) || Number(limit) > 48
      // Un filtro repetido tampoco es una cadena.
      || (creatorId !== undefined && (typeof creatorId !== "string" || !uuid.test(creatorId)))
      // Distinguir marcador ausente de uno manipulado.
      || (cursor !== undefined && !marker)) {
      // Evitar consultas ante filtros incorrectos.
      return res.status(400).json({ error: "Parámetros de galería inválidos" });
    }
    // Convertir tras validar el intervalo.
    const size = Number(limit);
    const result = await pool.query(projection + `
      -- $2 nulo pide todas las obras. Un UUID limita los resultados a ese perfil.
      AND ($2::uuid IS NULL OR a.creator_id = $2)
      -- En orden descendente, la siguiente página contiene parejas estrictamente menores.
      AND ($3::timestamptz IS NULL OR (a.published_at, a.id) < ($3, $4::uuid))
      -- El UUID desempata fechas idénticas de forma estable.
      ORDER BY a.published_at DESC, a.id DESC
      -- La fila adicional solo indica si existe una página siguiente.
      LIMIT $5`, [keys, creatorId ?? null, marker?.date ?? null, marker?.id ?? null, size + 1]);
    // Excluir del resultado la fila de sondeo.
    const items = result.rows.slice(0, size);
    // El borde de página es la última obra visible.
    const last = items.at(-1);
    // Solo habrá marcador si quedan obras.
    const nextCursor = result.rows.length > size
      // Usar caracteres seguros en la URL.
      ? Buffer.from(last.publishedAt + "|" + last.id).toString("base64url")
      // Indicar el final, también para una lista vacía.
      : null;
    // El cliente no necesita contar todas las filas.
    return res.json({ items, nextCursor });
  });
  // Express 5 propaga los rechazos asíncronos al middleware de errores.
  return router;
}
