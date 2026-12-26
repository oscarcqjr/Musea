// Operaciones internas de autoría. La wallet debe proceder únicamente de la sesión verificada.
// Generar identificadores y huellas sin recibir nombres del navegador.
import { createHash, randomUUID } from "node:crypto";
// Permitir usar una misma conexión dentro de la transacción.
import type { PoolClient } from "pg";
// Limitar la edición a campos editoriales.
type Texts = { title: string; description: string; altText: string };
/** Recibe conexión, identidad de sesión y textos validados. Devuelve el UUID del perfil creado o actualizado. */
export async function saveProfile(db: PoolClient, wallet: string, name: string, bio: string) {
  const result = await db.query(`
    -- El servidor genera el UUID y asigna la identidad comprobada.
    INSERT INTO users(id,wallet,display_name,bio) VALUES ($1,$2,$3,$4)
    -- El índice único serializa las altas simultáneas.
    ON CONFLICT(wallet) DO UPDATE SET display_name=excluded.display_name,bio=excluded.bio
    -- Nunca modificar perfiles de ejemplo.
    WHERE NOT users.is_demo RETURNING id`, [randomUUID(),wallet,name,bio]);
  // Una operación rechazada no devuelve filas.
  return result.rows[0]?.id as string | undefined;
}
/** Recibe conexión, titular, textos, WebP validado y declaración de derechos. Devuelve UUID o undefined si falta autorización. */
export async function publish(db: PoolClient, wallet: string, fields: Texts, webp: Buffer, rights: boolean) {
  // Sin consentimiento expreso no se publica.
  if (rights !== true) return undefined;
  // Un único UUID identifica la obra y su archivo público.
  const id = randomUUID();
  // La huella corresponde exactamente a los bytes servidos.
  const hash = createHash("sha256").update(webp).digest("hex");
  const result = await db.query(`
    -- Insertar obra e imagen de forma indivisible.
    INSERT INTO artworks(id,creator_id,title,description,alt_text,image_key,image_sha256,webp,rights_declared,state,published_at)
    -- Obtener el creador del perfil persistido.
    SELECT $1::uuid,id,$3,$4,$5,$1::uuid::text,$6,$7,true,'published',now()
    -- Sin perfil del titular no se genera ninguna fila.
    FROM users WHERE wallet=$2 AND NOT is_demo RETURNING id`,
    // Separar valores y SQL.
    [id,wallet,fields.title,fields.description,fields.altText,hash,webp]);
  // No inventar un ID si no se publicó.
  return result.rows[0]?.id as string | undefined;
}
/** Recibe conexión, titular, UUID y textos. Devuelve true solo si actualiza una obra propia. */
export async function edit(db: PoolClient, wallet: string, id: string, fields: Texts) {
  const result = await db.query(`
    -- No cambiar creador, derechos, fecha ni imagen.
    UPDATE artworks a SET title=$3,description=$4,alt_text=$5
    -- Comprobar propiedad dentro del propio UPDATE.
    FROM users u WHERE a.id=$1 AND a.creator_id=u.id AND u.wallet=$2
    -- Excluir demostraciones y borradores.
    AND NOT u.is_demo AND NOT a.is_demo AND a.state='published'`,
    // Parametrizar incluso el identificador.
    [id,wallet,fields.title,fields.description,fields.altText]);
  // No distinguir obra ajena de inexistente.
  return result.rowCount === 1;
}
