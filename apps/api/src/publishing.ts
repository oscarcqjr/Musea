// Formularios autenticados. La identidad se vuelve a leer tras cualquier carga lenta.
// Separar cuerpos JSON y multipart.
import express, {Router,type RequestHandler,type Response} from "express";
// Mantener una conexión por operación.
import type {Pool,PoolClient} from "pg";
// Validar y reconstruir antes de guardar.
import {recode,upload} from "./images.js";
// Aplicar propiedad directamente en SQL.
import {saveProfile,publish,edit} from "./ownership.js";
// Acotar trabajo de recodificación por IP.
import {rateLimit} from "express-rate-limit";
/** Recibe posible texto, longitud máxima y permiso de vacío. Devuelve texto limpio o null. */
function field(value:unknown,max:number,optional=false) {
  // Impedir caracteres incompatibles con PostgreSQL.
  if(typeof value!=="string" || value.includes("\0") || /[\uD800-\uDFFF]/u.test(value)) return null;
  // Eliminar espacios exteriores.
  const text=value.trim();
  // Diferenciar vacío permitido de error.
  return text.length<=max && (optional || text) ? text : null;
}
/** Recibe campos de obra y devuelve solo textos admitidos o null. */
function texts(body:Record<string,unknown>) {
  // Aplicar límites del modelo.
  const title=field(body.title,140),description=field(body.description,2000,true),altText=field(body.altText,300);
  // Exigir accesibilidad.
  return title && altText && description!==null ? {title,description,altText} : null;
}
/** Recibe pool, respuesta y operación. Bloquea la sesión hasta confirmar o revertir la escritura. */
async function authorized(pool:Pool,res:Response,action:(db:PoolClient,wallet:string)=>Promise<unknown>) {
  // La transacción debe permanecer en una conexión.
  const db=await pool.connect();
  try {
    // Agrupar revisión y operación.
    await db.query("BEGIN");
    // Coordinar con DELETE de logout.
    const {rows:[session]}=await db.query("SELECT wallet FROM sessions WHERE digest=$1 AND expires>clock_timestamp() FOR SHARE",[res.locals.hash]);
    // El titular se obtiene exclusivamente de la sesión.
    const result=session && await action(db,session.wallet);
    // No anunciar éxito antes de persistir.
    await db.query("COMMIT");
    // La sesión pudo expirar durante la carga.
    if(!session) return res.sendStatus(401);
    // No revelar datos de terceros.
    return result ? res.json(result) : res.sendStatus(403);
  } catch(error) {
    // Deshacer cualquier efecto parcial.
    await db.query("ROLLBACK");
    // Delegar respuesta segura en Express.
    throw error;
  // Liberar siempre.
  } finally { db.release(); }
}
/** Recibe pool y guardia obligatorio. Devuelve rutas de titular y obra. */
export function publishing(pool:Pool,protect:RequestHandler) {
  // Limitar cuerpos editoriales.
  const router=Router(), json=express.json({limit:"16kb"});
  // Evitar trabajo ilimitado por cliente.
  const limit=rateLimit({windowMs:60000,limit:20});
  /** Lee la sesión y devuelve perfil propio o null si aún no existe. */
  router.get("/me",protect,(_req,res)=>authorized(pool,res,async(db,wallet)=>{
    // Solo el usuario vinculado.
    const result=await db.query("SELECT id,display_name AS name,bio FROM users WHERE wallet=$1 AND NOT is_demo",[wallet]);
    // No incluir cookies ni hashes.
    return {wallet,profile:result.rows[0]??null};
  }));
  /** Valida petición de perfil y responde con el identificador propio. */
  router.patch("/me",limit,protect,json,(req,res)=>{
    // Restringir ambos campos.
    const name=field(req.body?.name,80),bio=field(req.body?.bio,800,true);
    // Impedir asignación masiva.
    if(!name || bio===null || Object.keys(req.body).length!==2) return res.sendStatus(400);
    // Crear o editar en la misma operación.
    return authorized(pool,res,(db,wallet)=>saveProfile(db,wallet,name,bio));
  });
  /** Recibe formulario protegido y devuelve UUID tras recodificar la imagen. */
  router.post("/artworks",limit,protect,upload,async(req,res)=>{
    // Validar metadatos obligatorios.
    const data=texts(req.body??{});
    // Exigir declaración explícita y excluir campos extra.
    if(!data || !req.file || req.body.rights!=="true" || Object.keys(req.body).length!==4) return res.sendStatus(400);
    // Descartar nombre, ruta y metadatos del original.
    const image=await recode(req.file.buffer,req.file.mimetype);
    // Rechazar contenidos incompatibles.
    if(!image) return res.sendStatus(415);
    // La declaración ya se comprobó literalmente.
    return authorized(pool,res,(db,wallet)=>publish(db,wallet,data,image,true));
  });
  /** Recibe UUID y textos. Devuelve true únicamente si se modificó una obra propia. */
  router.patch("/artworks/:id",limit,protect,json,(req,res)=>{
    // Extraer campos conocidos.
    const data=texts(req.body??{}),id=req.params.id;
    // Validar UUID antes del cast SQL.
    if(!data || Object.keys(req.body).length!==3 || typeof id!=="string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return res.sendStatus(400);
    // La condición SQL exige coincidencia del creador.
    return authorized(pool,res,(db,wallet)=>edit(db,wallet,id,data));
  });
  // Todas las rutas incluyen protect.
  return router;
}
