// Prueba de control SEP-53 y sesiones opacas. Nunca se solicita una clave privada ni se envía XDR.
// Usar aleatoriedad del sistema y huellas estándar.
import { createHash, randomBytes } from "node:crypto";
// Delegar StrKey y SEP-53 al SDK oficial.
import { Keypair, Networks, StrKey } from "@stellar/stellar-sdk/base";
// Separar protección de origen y autenticación.
import express, { Router, type Request, type RequestHandler } from "express";
// Limitar también intentos sin desafío válido.
import { rateLimit } from "express-rate-limit";
// Mantener el rol member separado del lector.
import type { Pool } from "pg";
// Comprobar autoridad actual en Horizon.
import { onTestnet } from "./testnet.js";
// Registrar únicamente las rutas protegidas.
import { publishing } from "./publishing.js";
// Mantener la autorización de pagos bajo el mismo guardia de sesión.
// El ranking tiene permisos propios separados de las donaciones.
import {recognition} from "./recognition.js";
import {receipts} from "./receipts.js";
// Separar la autoridad de Soroban de los pagos clásicos.
import {nft} from "./nft.js";
// Mantener el flujo de preparación separado de los recibos privados.
import {payments} from "./donations.js";
// Nunca derivar el origen de Host ni de cabeceras reenviadas.
export const origin = process.env.MUSEA_ORIGIN ?? "http://localhost:"+(process.env.MUSEA_WEB_PORT ?? "5173");
// HTTP solo para desarrollo local.
if (new URL(origin).origin !== origin || !/^(https:\/\/|http:\/\/localhost:\d+$)/.test(origin)) throw Error("Origen inválido");
// Evitar lectura desde JS y envío entre sitios.
const options = {httpOnly:true,sameSite:"strict",secure:origin.startsWith("https:"),path:"/api"} as const;
// Treinta minutos sin renovación.
const ttl = 30*60*1000;
/** Sin argumentos. Devuelve 256 bits independientes codificados en hexadecimal. */
function token() {
  // No usar identificadores secuenciales.
  return randomBytes(32).toString("hex");
}
/** Recibe un token y devuelve su huella para búsquedas sin guardar la cookie en claro. */
export function digest(value:string) {
  // El valor aleatorio ya tiene alta entropía.
  return createHash("sha256").update(value).digest("hex");
}
/** Recibe petición y nombre interno. Devuelve huella o null si falta el valor esperado. */
function cookie(req:Request,name:string) {
  // Buscar una coincidencia de nombre completa.
  const part = req.get("cookie")?.split(/;\s*/).find(item => item.startsWith(name+"="));
  // Separar únicamente el valor.
  const value = part?.slice(name.length+1);
  // No interpretar contenido libre.
  return value && /^[a-f0-9]{64}$/.test(value) ? digest(value) : null;
}
/** Recibe dirección y texto del servidor y firma externa. Devuelve si el SDK acredita la clave para esos bytes. */
export function validSignature(wallet:string,message:string,signature:unknown) {
  // Exigir 64 bytes en Base64.
  if (typeof signature !== "string" || !/^[A-Za-z0-9+/]{86}==$/.test(signature)) return false;
  // No transformar el mensaje UTF-8 ni sus saltos LF.
  const bytes = Buffer.from(signature,"base64");
  // El SDK añade el prefijo SEP-53 y verifica Ed25519, sin operaciones contables.
  return bytes.toString("base64") === signature && Keypair.fromPublicKey(wallet).verifyMessage(message,bytes);
}
/** Tras verificar firma y cuenta, recibe pool, nonce y huellas de navegador y sesión. Devuelve éxito solo al ganador. */
export async function consume(pool:Pool,nonce:string,browser:string,hash:string) {
  const result = await pool.query(`
    -- DELETE toma el bloqueo de fila. Una petición concurrente espera y después encuentra cero filas.
    WITH used AS (DELETE FROM challenges WHERE nonce=$1 AND browser=$2 AND origin=$3
      -- Revalidar caducidad al consumir, incluso si Horizon tardó en responder.
      AND expires>clock_timestamp() RETURNING wallet)
    -- Si falla el INSERT toda la sentencia se revierte, incluida la eliminación.
    INSERT INTO sessions(digest,wallet,expires)
    -- No hay identidad enviada por el cliente. Solo la fila consumida genera sesión.
    SELECT $4,wallet,clock_timestamp()+interval '30 minutes' FROM used`,[nonce,browser,origin,hash]);
  // Rechazar repeticiones aunque la firma siga siendo válida.
  return result.rowCount === 1;
}
/** Recibe el pool restringido y devuelve un router con protección de origen, sesión y propiedad. */
export function identity(pool:Pool) {
  // Montar en /api.
  const router = Router();
  /** Recibe petición, respuesta y continuación. Bloquea escrituras externas antes de leer cuerpos. */
  router.use((req,res,next)=>{
    // Mantener público el catálogo.
    if (req.method === "GET" && !/^\/(donation-intents|receipts)(\/|$)/i.test(req.path) && !/^\/me(\/stats)?\/?$/i.test(req.path)) return next();
    // No conservar respuestas privadas.
    res.set("Cache-Control","no-store");
    // Cabecera no simple más origen fijo, sin CORS.
    if (req.get("X-Musea") !== "1" || (req.method !== "GET" && req.get("origin") !== origin)) return res.sendStatus(403);
    // Solo continuar tras validar.
    next();
  });
  // Tope por IP antes del análisis de JSON.
  router.use(["/auth/challenge","/auth/verify"],rateLimit({windowMs:60000,limit:15,legacyHeaders:false,standardHeaders:true}),express.json({limit:"3kb"}));
  /** Recibe dirección y devuelve desafío vinculado al navegador durante cinco minutos. */
  router.post("/auth/challenge",async(req,res)=>{
    // La dirección solo propone una identidad.
    const wallet = req.body?.wallet;
    // Solo direcciones clásicas.
    if (typeof wallet !== "string" || !StrKey.isValidEd25519PublicKey(wallet)) return res.sendStatus(400);
    // Separar identificador público y cookie privada.
    const nonce = token(), browser = token();
    // Mostrar al firmante el vencimiento exacto.
    const expires = new Date(Date.now()+300000).toISOString();
    // Vincular acción, dominio, red, cuenta, aleatoriedad y tiempo.
    const message = ["Musea | Iniciar sesión",origin,Networks.TESTNET,wallet,nonce,expires].join("\n");
    // Purgar pruebas caducadas usando el índice temporal.
    await pool.query("DELETE FROM challenges WHERE expires<=now()");
    // Eliminar sesiones vencidas aunque no se reutilicen.
    await pool.query("DELETE FROM sessions WHERE expires<=now()");
    // Guardar el texto exacto y la huella del navegador.
    await pool.query("INSERT INTO challenges(nonce,browser,wallet,origin,message,expires) VALUES($1,$2,$3,$4,$5,$6)",[nonce,digest(browser),wallet,origin,message,expires]);
    // El cliente no recibe el secreto en JSON.
    return res.cookie("museaProof",browser,{...options,maxAge:300000}).json({message,nonce});
  });
  /** Recibe nonce y firma. Solo entrega cookie tras prueba válida y consumo único. */
  router.post("/auth/verify",async(req,res)=>{
    // Recuperar contexto de este navegador.
    const browser = cookie(req,"museaProof"), nonce = req.body?.nonce;
    // No aceptar pruebas sin contexto.
    if (!browser || typeof nonce !== "string" || !/^[a-f0-9]{64}$/.test(nonce)) return res.sendStatus(401);
    const {rows:[proof]} = await pool.query(`
      -- Reservar un intento bajo bloqueo de fila antes de validar la firma.
      UPDATE challenges SET attempts=attempts+1 WHERE nonce=$1 AND browser=$2 AND origin=$3
      -- Solo se entregan los datos originales si el desafío sigue vigente.
      AND attempts<3 AND expires>clock_timestamp() RETURNING wallet,message`,[nonce,browser,origin]);
    // Rechazar firma ajena, alterada o agotada.
    if (!proof || !validSignature(proof.wallet,proof.message,req.body.signature)) return res.sendStatus(401);
    // Una firma de la clave maestra no basta en multifirma.
    if (!await eligible(proof.wallet)) return res.sendStatus(403);
    // Rotar siempre al iniciar sesión.
    const session = token();
    // Solo el primer consumo tiene efecto.
    if (!await consume(pool,nonce,browser,digest(session))) return res.sendStatus(401);
    // Revocar la sesión anterior de este navegador.
    await pool.query("DELETE FROM sessions WHERE digest=$1",[cookie(req,"museaSession")]);
    // Retirar el contexto ya usado.
    res.clearCookie("museaProof",options);
    // La cookie es opaca y HttpOnly.
    return res.cookie("museaSession",session,{...options,maxAge:ttl}).sendStatus(204);
  });
  /** Con petición y respuesta revoca sesión y desafío incluso sin acceso a Horizon. */
  router.post("/auth/logout",async(req,res)=>{
    // Una copia de la cookie tampoco volverá a funcionar.
    await pool.query("DELETE FROM sessions WHERE digest=$1",[cookie(req,"museaSession")]);
    // Invalidar también el intento pendiente.
    await pool.query("DELETE FROM challenges WHERE browser=$1",[cookie(req,"museaProof")]);
    // Cierre idempotente.
    return res.clearCookie("museaSession",options).clearCookie("museaProof",options).sendStatus(204);
  });
  /** Recibe contexto HTTP. Deriva identidad del servidor o interrumpe antes de procesar la imagen. */
  const protect:RequestHandler = async(req,res,next)=>{
    // Nunca aceptar wallet del cuerpo como titular.
    const hash = cookie(req,"museaSession");
    // Denegar acceso anónimo.
    if (!hash) return res.sendStatus(401);
    // Consultar solo la sesión vigente.
    const {rows:[session]} = await pool.query("SELECT wallet FROM sessions WHERE digest=$1 AND expires>clock_timestamp()",[hash]);
    // Incluir expiración y revocación.
    if (!session) return res.sendStatus(401);
    // Comparar contexto declarado y volver a validar autoridad.
    if (req.method !== "GET" && (req.get("X-Wallet") !== session.wallet || !await eligible(session.wallet))) {
      // Revocar ante cambio comprobado.
      await pool.query("DELETE FROM sessions WHERE digest=$1",[hash]);
      return res.sendStatus(403);
    }
    // Pasar solo la referencia privada al módulo de publicación.
    res.locals.hash = hash;
    // Los permisos se volverán a evaluar tras la carga.
    next();
  };
  // Registrar escrituras sin exponer rutas alternativas.
  // Las rutas del propietario se protegen antes de consultar Horizon.
  // El perfil privado usa el mismo guardia y el ranking aplica consentimiento en SQL.
  router.use(recognition(pool,protect));
  // Montar las lecturas públicas y la preparación protegida.
  router.use("/nft",nft(pool,protect));
  router.use("/receipts",receipts(pool,protect));
  // Conservar las consultas privadas de intención del pagador.
  router.use("/donation-intents",payments(pool,protect));
  router.use(publishing(pool,protect));
  return router;
}
/** Recibe clave pública. Devuelve elegibilidad o propaga indisponibilidad sin filtrar detalles. */
async function eligible(wallet:string) {
  // Consultar exclusivamente Horizon Testnet.
  try { return await onTestnet(wallet); }
  // Fallar cerrado con 503.
  catch { throw Object.assign(new Error("Testnet no disponible"),{code:"ETIMEDOUT"}); }
}
