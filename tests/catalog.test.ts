// Verifica el contrato con PostgreSQL real en musea_test. Nunca usa el destino de desarrollo.
// Esperar el arranque real del servidor HTTP.
import { once } from "node:events";
// Preparar un directorio desechable para simular errores de migración.
import { mkdir, mkdtemp, cp, rm, writeFile } from "node:fs/promises";
// Convertir rutas temporales en URL compatibles con el ejecutor.
import { pathToFileURL } from "node:url";
// Registrar casos, limpieza y variables temporales.
import { afterAll, beforeAll, expect, test, vi } from "vitest";
// Comprobar que el clúster rechaza un rol del otro entorno.
import { Client, Pool } from "pg";
// Resolver el socket privado del usuario de WSL.
import { homedir } from "node:os";
// Probar las mismas rutas que utiliza la web.
import { createApp } from "../apps/api/src/app";
// Seleccionar siempre la base de pruebas.
import { database } from "../apps/api/src/db/connection";
// Reutilizar el ejecutor real.
import { migrate } from "../apps/api/src/db/migrate";
// Usar las mismas muestras que en desarrollo.
import { seed } from "../apps/api/src/db/seed";

// Solo este rol administra el historial.
const owner = database("test", "owner");
// Cargar sin permiso de borrado.
const loader = database("test", "seed");
// La API no necesita acceso a tablas privadas.
const reader = database("test", "reader");
// El sistema elige un puerto libre local.
const server = createApp(reader).listen(0, "127.0.0.1");
// Guardar el origen real después del evento listening.
let origin: string;
// Primer perfil de la demo.
const artist = "10000000-0000-4000-8000-000000000001";
// Tercer perfil sin publicaciones.
const empty = "10000000-0000-4000-8000-000000000003";
// UUID válido sin fila.
const missing = "00000000-0000-4000-8000-000000000000";

/** Sin argumentos. Verifica destino antes de escribir y resuelve al dejar la demo inicializada. */
beforeAll(async () => {
  // Esperar la apertura incluso en equipos lentos.
  if (!server.listening) await once(server, "listening");
  // Inspeccionar el puerto asignado.
  const address = server.address();
  // Descartar sockets no TCP.
  if (!address || typeof address === "string") throw new Error("Puerto local ausente");
  // Construir todas las solicitudes contra esta instancia.
  origin = "http://127.0.0.1:" + address.port;
  // Comprobar los tres roles antes de la primera migración.
  for (const pool of [owner, loader, reader]) {
    // Leer el nombre de la sesión real.
    const db = await pool.query("SELECT current_database() AS name");
    // Interrumpir si el servidor informa de otro destino.
    expect(db.rows[0].name).toBe("musea_test");
  }
  // Aplicar solo cambios pendientes.
  await migrate(owner);
  // Cargar los ejemplos de forma explícita.
  await seed(loader);
});

/** Sin argumentos. Resuelve cuando ya no quedan puertos ni conexiones del grupo. */
afterAll(async () => {
  // Terminar la escucha HTTP.
  await server[Symbol.asyncDispose]();
  // Liberar los tres pools.
  await Promise.all([reader.end(), loader.end(), owner.end()]);
});

/** Recibe una ruta relativa y devuelve el JSON solo si se obtuvo HTTP 200. */
async function get(path: string) {
  // Probar Express a través de HTTP real.
  const response = await fetch(origin + "/api/" + path);
  // Una lista vacía sigue siendo válida.
  expect(response.status).toBe(200);
  // El llamador comprueba el contenido concreto.
  return response.json();
}

/** Sin parámetros. Verifica el bloqueo y la cantidad de filas. Resuelve tras dos ejecuciones. */
test("las migraciones concurrentes y la demo son repetibles", async () => {
  // Competir por el mismo bloqueo transaccional.
  await Promise.all([migrate(owner), migrate(owner)]);
  // Repetir la carga sin duplicados.
  await seed(loader);
  // Contar sin multiplicar filas mediante joins.
  const result = await owner.query("SELECT (SELECT count(*) FROM schema_migrations) AS changes, (SELECT count(*) FROM artworks) AS works, (SELECT count(*) FROM users) AS profiles");
  // pg entrega COUNT bigint como cadena.
  expect(result.rows[0]).toEqual({ changes: "7", works: "6", profiles: "3" });
});

/** Sin parámetros. Usa copias locales y comprueba que el servidor no conserva DDL parcial. */
test("un cambio retroactivo se rechaza y un lote fallido se revierte", async () => {
  // La carpeta efímera queda fuera del control de versiones.
  await mkdir(".npm-cache", { recursive: true });
  // Generar un nombre nuevo por ejecución para no borrar archivos ajenos.
  const dir = await mkdtemp(".npm-cache/migraciones-");
  // La barra permite resolver archivos hijos.
  const folder = pathToFileURL(dir + "/");
  try {
    // Conservar las huellas previas para comprobar el prefijo.
    await cp("db/migrations", dir, { recursive: true });
    // Provocar división por cero tras crear una tabla.
    await writeFile(dir + "/008_failure.sql", "CREATE TABLE rollback_probe(id int); SELECT 1/0;");
    // Comprobar la causa exacta.
    await expect(migrate(owner, folder)).rejects.toMatchObject({ code: "22012" });
    // La tabla debe desaparecer con ROLLBACK.
    expect((await owner.query("SELECT to_regclass('rollback_probe') AS probe")).rows[0].probe).toBeNull();
    // Alterar solo la copia del primer archivo.
    await writeFile(dir + "/001_catalog.sql", "SELECT 1;");
    // Impedir la modificación silenciosa del historial.
    await expect(migrate(owner, folder)).rejects.toThrow("Migración alterada");
  } finally {
    // Eliminar exclusivamente la carpeta temporal creada para este caso.
    await rm(dir, { recursive: true });
  }
});

/** Sin parámetros. Resuelve tras comprobar ACL, autenticación y guardas de entorno. */
test("lector sin escritura, sin acceso privado ni conexión cruzada", async () => {
  // La condición falsa evita borrar incluso ante permisos erróneos.
  await expect(reader.query("DELETE FROM artworks WHERE false")).rejects.toMatchObject({ code: "42501" });
  // La vista es el único acceso.
  await expect(reader.query("SELECT * FROM users LIMIT 0")).rejects.toMatchObject({ code: "42501" });
  // Intentar usar un rol de desarrollo solo contra pruebas.
  const client = new Client({ host: process.env.MUSEA_PG_SOCKET ?? homedir() + "/.local/share/musea/socket", port: 5432, user: "musea_dev_reader", database: "musea_test" });
  try {
    // El servidor debe rechazar la combinación.
    await expect(client.connect()).rejects.toMatchObject({ code: "28000" });
  } finally {
    // Cerrar incluso cuando la configuración falle.
    await client.end();
  }
  // Simular una mala configuración sin abrir ninguna sesión.
  vi.stubEnv("MUSEA_TEST_DB", "musea_dev");
  try {
    // La función sin argumentos debe fallar antes de crear el pool.
    expect(() => database("test", "owner")).toThrow("Base incompatible");
  } finally {
    // Restaurar el entorno del proceso de pruebas.
    vi.unstubAllEnvs();
  }
});

/** Sin parámetros. Resuelve tras validar restricciones en una transacción descartable. */
test("se aplican claves foráneas, derechos y visibilidad de borradores", async () => {
  // Tres parámetros cambian solo identidad, autor y estado.
  const sql = "INSERT INTO artworks (id,creator_id,title,description,alt_text,image_key,image_sha256,state) VALUES ($1,$2,'X','','X','eco',repeat('0',64),$3)";
  // Un autor inexistente viola la FK.
  await expect(loader.query(sql, [missing, missing, "draft"])).rejects.toMatchObject({ code: "23503" });
  // Publicar sin derechos ni fecha viola CHECK.
  await expect(loader.query(sql, [missing, artist, "published"])).rejects.toMatchObject({ code: "23514" });
  // La vista debe ocultar incluso una fila visible para la sesión que la crea.
  const client = await owner.connect();
  try {
    // Mantener el borrador temporal dentro del caso.
    await client.query("BEGIN");
    // El borrador sí admite una fecha nula.
    await client.query(sql, [missing, artist, "draft"]);
    // La misma vista protege listado y detalle.
    expect((await client.query("SELECT id FROM public_artworks WHERE id=$1", [missing])).rowCount).toBe(0);
  } finally {
    // No dejar la fila temporal.
    await client.query("ROLLBACK");
    // Devolver la sesión de prueba.
    client.release();
  }
});

/** Sin argumentos. Compara los enlaces obtenidos con el orden esperado, incluidos microsegundos. */
test("el cursor conserva los empates incluso con páginas de una obra", async () => {
  // Cada primera fila de una pareja queda separada de su empate.
  let path = "artworks?limit=1";
  // Ordenar primero por fecha y después por UUID descendente.
  for (const suffix of [2, 1, 4, 3, 6, 5]) {
    // Obtener solo la página solicitada.
    const { items, nextCursor } = await get(path);
    // No exponer la fila adicional.
    expect(items).toHaveLength(1);
    // Detectar duplicados y omisiones.
    expect(items[0].id).toBe("20000000-0000-4000-8000-00000000000" + suffix);
    // Comprobar precisión temporal real.
    expect(items[0].publishedAt).toContain(".123456Z");
    // La última página no debe invitar a continuar.
    if (suffix === 5) expect(nextCursor).toBeNull();
    // Usar el marcador sin reconstruir los datos de orden.
    path = "artworks?limit=1&cursor=" + nextCursor;
  }
});

/** Sin argumentos. Recorre las relaciones públicas y resuelve si coinciden. */
test("perfil, galería, detalle y lista vacía", async () => {
  // Leer la primera identidad pública.
  const profile = await get("users/" + artist);
  // Filtrar por la misma identidad.
  const { items } = await get("artworks?creatorId=" + artist);
  // Cada artista con obras tiene tres muestras.
  expect(items).toHaveLength(3);
  // Cada obra debe pertenecer a ese artista.
  for (const item of items) expect(item.creator.id).toBe(profile.id);
  // El detalle conserva atribución y textos.
  expect(await get("artworks/" + items[0].id)).toEqual(items[0]);
  // Un perfil sin obras no provoca un error.
  expect(await get("artworks?creatorId=" + empty)).toEqual({ items: [], nextCursor: null });
});

/** Sin argumentos. Comprueba los fallos públicos y devuelve una promesa sin valor. */
test("rechaza filtros inválidos, recursos inexistentes y escrituras públicas", async () => {
  // Incluir una cadena que no es un UUID.
  for (const query of ["limit=0", "limit=49", "limit=1&limit=2", "cursor=!", "creatorId=1%27%20OR%201=1"]) {
    // El servidor rechaza el parámetro antes del SQL.
    expect((await fetch(origin + "/api/artworks?" + query)).status).toBe(400);
  }
  // Verificar ambas familias de recursos.
  for (const path of ["users", "artworks"]) {
    // Un UUID ausente produce 404.
    expect((await fetch(origin + "/api/" + path + "/" + missing)).status).toBe(404);
    // Ninguna ruta permite modificación anónima.
    for (const method of ["POST", "PATCH", "DELETE"]) {
      // Elegir colección o detalle.
      const url = origin + "/api/" + path + (method === "POST" ? "" : "/" + artist);
      // Express responde ruta inexistente.
      expect((await fetch(url, { method })).status).toBe(404);
    }
  }
});

/** Sin argumentos. Comprueba el 503 con un socket inexistente y verifica que la salud del proceso sigue operativa. */
test("una base inaccesible no expone información privada", async () => {
  // Crear un pool independiente que nunca apunta a una base de desarrollo.
  const offline = new Pool({ host: "/dev/null/sin-socket", database: "musea_test", user: "musea_test_reader" });
  // Inyectarlo en una copia de la aplicación local.
  const isolated = createApp(offline).listen(0, "127.0.0.1");
  try {
    // Esperar al puerto asignado antes de emitir peticiones.
    await once(isolated, "listening");
    // Obtener la dirección local de esta copia.
    const address = isolated.address();
    // Solo una dirección TCP permite acceder con fetch.
    if (!address || typeof address === "string") throw new Error("Sin puerto TCP");
    // Usar un origen distinto al de las pruebas con PostgreSQL.
    const base = "http://127.0.0.1:" + address.port;
    // El listado necesita una conexión válida.
    const response = await fetch(base + "/api/artworks");
    // Distinguir una indisponibilidad del servidor de una galería sin obras.
    expect(response.status).toBe(503);
    // La ruta del socket y el mensaje interno no deben viajar al cliente.
    expect(await response.json()).toEqual({ error: "Catálogo no disponible" });
    // La comprobación de salud sigue midiendo el proceso de Express.
    expect((await fetch(base + "/api/health")).status).toBe(200);
  } finally {
    // Cerrar tanto el puerto temporal como los recursos del cliente.
    await isolated[Symbol.asyncDispose]();
    await offline.end();
  }
});
// Comprobar las consultas de autoría dentro de una transacción aislada, sin autenticar usuarios.
// Usar el SQL real de producción.
import { saveProfile, publish, edit } from "../apps/api/src/ownership";
// Generar un WebP local sin datos de usuario.
import sharp from "sharp";
/** Sin parámetros. Verifica autorizaciones SQL y revierte todas las filas de prueba. */
test("solo el titular puede editar y la demo permanece intacta", async () => {
  // Mantener una única transacción en musea_test.
  const db = await owner.connect();
  try {
    // Evitar que el catálogo vea los datos temporales.
    await db.query("BEGIN");
    // Identificadores sintéticos para SQL, sin claves ni firmas.
    const a = "G"+"A".repeat(55), b = "G"+"B".repeat(55);
    // Textos válidos.
    const fields = {title:"Luz",description:"",altText:"Blanco"};
    // Imagen estática.
    const bytes = await sharp({create:{width:2,height:2,channels:3,background:"white"}}).webp().toBuffer();
    // No existe perfil.
    expect(await publish(db,a,fields,bytes,true)).toBeUndefined();
    // Alta de perfil.
    const profile = await saveProfile(db,a,"Uno","");
    // Comprobar inserción.
    expect(profile).toBeTruthy();
    // Editar conserva identidad.
    expect(await saveProfile(db,a,"Dos","")).toBe(profile);
    // Segundo propietario independiente.
    await saveProfile(db,b,"Otro","");
    // Faltan derechos.
    expect(await publish(db,a,fields,bytes,false)).toBeUndefined();
    // Publicación permitida.
    const id = await publish(db,a,fields,bytes,true);
    // Verificar alta efectiva.
    expect(id).toBeTruthy();
    // Denegar obra ajena.
    expect(await edit(db,b,id!,fields)).toBe(false);
    // Denegar demo.
    expect(await edit(db,a,"20000000-0000-4000-8000-000000000001",fields)).toBe(false);
    // Autor legítimo.
    expect(await edit(db,a,id!,{...fields,title:"Sol"})).toBe(true);
    // Comprobar visibilidad y persistencia conjunta.
    const result = await db.query("SELECT title,webp FROM public_images JOIN public_artworks USING(id) WHERE id=$1",[id]);
    // Confirmar contenido.
    expect(result.rows).toEqual([{title:"Sol",webp:bytes}]);
  } finally {
    // No dejar datos de prueba.
    await db.query("ROLLBACK");
    // Devolver conexión.
    db.release();
  }
});

// Ejecutar tras las migraciones y el catálogo para mantener aislados los recuentos de demostración.
import {security} from "./security";
// La función importada verifica y limpia el escenario HTTP completo.
test("SEP-53, consumo atómico, permisos HTTP y sesiones",security,20000);

// Ejecutar después de la preparación de musea_test y sin mezclar datos con otras pruebas.
import {recognitionTest} from "./recognition";
// La función importada prueba las vistas y permisos HTTP con dos pagadores y dos artistas.
test("R01 y R02 · importes, UTC, desempate, consentimiento y privacidad",recognitionTest,20000);
