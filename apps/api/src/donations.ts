// API privada de pagos. Solo lee Testnet y persiste evidencias, nunca recibe XDR firmado.
// Identificadores impredecibles independientes.
import {randomBytes,randomUUID} from "node:crypto";
// Exigir el guardia de sesión en toda la familia de rutas.
import express,{Router,type RequestHandler} from "express";
// Acotar consultas externas.
import {rateLimit} from "express-rate-limit";
// El rol member no puede borrar recibos.
import type {Pool} from "pg";
// Validar la cantidad en el servidor.
import {stroops,xlm} from "./money.js";
// Separar el dominio de red del transporte HTTP.
import {build,fingerprint,PaymentError,quote,reconcile,type Evidence,type Intent} from "./stellar.js";
// Validar rutas antes de convertir a uuid en SQL.
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const projection=`
  -- Exponer solo datos de la intención de la sesión. Los bigint se mantienen como texto.
  SELECT i.id,i.artwork_id AS artwork,i.payer,i.recipient,i.amount,i.fee,i.seq,
    -- El memo viaja como hex y las fechas como segundos Unix.
    encode(i.memo,'hex') AS memo,i.started,i.expires,i.hash,i.state,
    -- La ausencia de recibo conserva la intención mediante LEFT JOIN.
    d.ledger,d.confirmed_at AS date,d.fee_paid AS charged
  FROM donation_intents i LEFT JOIN donations d ON d.intent_id=i.id
  -- El primer parámetro es una huella de sesión validada, nunca la dirección enviada.
  JOIN sessions s ON s.wallet=i.payer WHERE s.digest=$1 AND s.expires>clock_timestamp()`;
/** Recibe rol, huella, identificador y modo de consulta. Devuelve la intención propia o undefined. */
async function lookup(pool:Pool,session:string,id:string,byWork=false) {
  // El índice parcial garantiza como máximo una intención activa por obra y pagador. Nunca recuperar pagos cerrados por obra.
  const filter=byWork?" AND i.artwork_id=$2 AND i.state IN ('pending','ready')":" AND i.id=$2";
  // Por UUID existe como máximo una fila.
  const {rows:[row]}=await pool.query<Intent>(projection+filter,[session,id]);
  // Formato exacto para la confirmación humana.
  return row && {...row,xlm:xlm(BigInt(row.amount)),feeXlm:xlm(BigInt(row.fee))};
}
/** Recibe evidencia validada y términos privados. Confirma e inserta en una sentencia indivisible, sin duplicar recibos. */
export async function record(pool:Pool,t:Intent,e:Evidence) {
  return pool.query(`
    -- Una sola petición puede cambiar pending a confirmed. Las demás esperan y reevalúan la condición.
    WITH won AS (UPDATE donation_intents SET state='confirmed'
      -- Ambos identificadores deben corresponder a la misma intención.
      WHERE id=$1 AND hash=$2 AND state='pending' RETURNING id,hash,artwork_id,payer_id,creator_id)
    -- Cualquier violación de unicidad o FK revierte también el UPDATE anterior.
    INSERT INTO donations(intent_id,tx_hash,ledger,confirmed_at,fee_paid,work_title,donor_name,artist_name)
    -- Usar solo el cierre y la tarifa obtenidos por el servidor desde Horizon.
    SELECT w.id,w.hash,$3,$4,$5,a.title,p.display_name,c.display_name FROM won w
    -- Congelar los nombres de obra, donador y artista en la misma confirmación.
    JOIN artworks a ON a.id=w.artwork_id JOIN users p ON p.id=w.payer_id JOIN users c ON c.id=w.creator_id`,[t.id,t.hash,e.ledger,e.date,e.charged]);
}
/** Recibe el pool member y guardia común. Devuelve rutas para preparar, reservar envío y reconciliar. */
export function payments(pool:Pool,protect:RequestHandler) {
  // Montar bajo /api/donation-intents.
  const router=Router();
  // Validar sesión antes de admitir datos de pago.
  router.use(rateLimit({windowMs:60000,limit:60}),protect,express.json({limit:"2kb"}));
  /** Consulta solo una preparación o un pago pendiente al reabrir la obra. */
  router.get("/",async(req,res)=>{
    // No aceptar filtros de usuario.
    const id=req.query.artworkId;
    // Validar la obra.
    if(typeof id!=="string" || !uuid.test(id)) return res.sendStatus(400);
    // null habilita el formulario inicial incluso tras recibir comprobantes.
    return res.json(await lookup(pool,res.locals.hash,id,true)??null);
  });
  /** Consulta privada por UUID. Responde igual para un tercero y un registro inexistente. */
  router.get("/:id",async(req,res)=>{
    // Aplicar titular en la consulta.
    const row=uuid.test(req.params.id) && await lookup(pool,res.locals.hash,req.params.id);
    return row?res.json(row):res.sendStatus(404);
  });
  /** Recibe exclusivamente obra e importe XLM. Crea una intención o recupera la que sigue activa. */
  router.post("/",async(req,res)=>{
    // No confiar en importes numéricos ni wallets del cliente.
    const artwork=req.body?.artworkId,amount=stroops(req.body?.amount),session=res.locals.hash;
    // Bloquear campos extra.
    if(!amount || typeof artwork!=="string" || !uuid.test(artwork) || Object.keys(req.body).length!==2) return res.sendStatus(400);
    // Evitar dos pagos por doble clic.
    const prior=await lookup(pool,session,artwork,true);
    // Mostrar siempre los términos que ya están reservados.
    if(prior && ["pending","ready"].includes(prior.state)) return res.json(prior);
    const {rows:[parties]}=await pool.query(`
      -- Vincular el perfil del pagador y la cuenta del artista con datos locales.
      SELECT p.id AS pid,p.wallet AS payer,c.id AS cid,c.wallet AS recipient
      FROM sessions s JOIN users p ON p.wallet=s.wallet
      -- La vista pública excluye borradores y obras no publicadas.
      JOIN public_artworks a ON a.id=$2 JOIN users c ON c.id=a.creator_id
      -- Denegar muestras, titulares sin wallet y autodonaciones.
      WHERE s.digest=$1 AND s.expires>now() AND NOT a.is_demo AND NOT c.is_demo AND p.wallet<>c.wallet`,[session,artwork]);
    // No revelar información privada.
    if(!parties) return res.status(403).json({error:"Se necesitan dos perfiles distintos y una obra publicada fuera de la demo."});
    // Fijar ambos participantes antes de consultar la red.
    const {payer,recipient,pid,cid}=parties;
    // Comprobar saldo, reserva, secuencia y tarifa.
    const prices=await quote(payer,recipient,amount);
    // Una ventana nueva por intención.
    const now=Math.floor(Date.now()/1000),memo=randomBytes(32).toString("hex");
    // Cantidades en stroops y tiempos en segundos.
    const terms={payer,recipient,amount:String(amount),memo,started:String(now),expires:String(now+300),...prices};
    // Guardar el hash antes de autorizar cualquier envío.
    const hash=fingerprint(build(terms)),id=randomUUID();
    const saved=await pool.query(`
      -- Fijar todos los términos, sin aceptar un hash elegido por el destinatario o el navegador.
      INSERT INTO donation_intents(id,artwork_id,payer_id,creator_id,payer,recipient,amount,memo,seq,fee,started,expires,hash)
      -- El parámetro ocho contiene exactamente 32 bytes codificados en hexadecimal.
      SELECT $1,$2,$3,$4,$5,$6,$7,decode($8,'hex'),$9,$10,$11,$12,$13
      -- Verificar otra vez la vigencia y la publicación después de las consultas externas.
      WHERE EXISTS(SELECT FROM sessions WHERE digest=$14 AND expires>clock_timestamp())
        AND EXISTS(SELECT FROM public_artworks WHERE id=$2 AND creator_id=$4)
      -- El índice parcial decide el ganador incluso entre procesos independientes.
      ON CONFLICT (payer_id,artwork_id) WHERE state IN ('ready','pending') DO NOTHING`,
      // Valores parametrizados en orden de columnas.
      [id,artwork,pid,cid,payer,recipient,terms.amount,memo,terms.seq,terms.fee,terms.started,terms.expires,hash,session]);
    // Recuperar la fila ganadora.
    const row=await lookup(pool,session,saved.rowCount?id:artwork,!saved.rowCount);
    return row?res.json(row):res.sendStatus(409);
  });
  /** Recibe UUID, paso y hash. Solo el primer envío obtiene permiso. Confirmar es repetible. */
  router.post("/:id/:step",async(req,res)=>{
    // La huella de sesión procede del guardia.
    const {id,step}=req.params,session=res.locals.hash;
    // Ignorar identidades del cuerpo.
    const t=uuid.test(id) && await lookup(pool,session,id);
    // No filtrar intenciones ajenas.
    if(!t) return res.sendStatus(404);
    // Nunca buscar en Horizon un hash suministrado sin verificar.
    if(req.body?.hash!==t.hash || Object.keys(req.body).length!==1) return res.sendStatus(400);
    // Cancelar solo antes de conceder el envío.
    if(step==="reserve" || step==="cancel") {
      const result=await pool.query(`
        -- Cambiar el estado con bloqueo de fila. Un segundo navegador no puede obtener autorización de envío.
        UPDATE donation_intents SET state=$2 WHERE id=$1 AND state='ready'
        -- La firma debe completarse a tiempo. La cancelación se permite incluso después del vencimiento.
        AND ($2='cancelled' OR expires>extract(epoch FROM clock_timestamp()))`,[id,step==="reserve"?"pending":"cancelled"]);
      // No transmitir tras una carrera.
      if(!result.rowCount) return res.status(409).json({error:"La intención cambió o venció. Recarga para consultar el estado."});
    } else if(step==="confirm") {
      // Una confirmación repetida devuelve el recibo previo sin consultar de nuevo.
      if(t.state==="pending") {
        // Verificación independiente por hash almacenado.
        const evidence=await reconcile(t);
        // Registrar únicamente éxito exacto.
        if(typeof evidence!=="string") await record(pool,t,evidence);
        // Mantener bloqueada otra donación.
        else if(evidence==="review") return res.status(409).json({error:"El pago podría existir pero no coincide. Requiere revisión. No vuelvas a pagar."});
        // No sobrescribir una confirmación concurrente.
        else if(evidence!=="pending") await pool.query("UPDATE donation_intents SET state=$2 WHERE id=$1 AND state='pending'",[id,evidence]);
      }
    // Descartar pasos desconocidos.
    } else return res.sendStatus(404);
    // Responder con el mismo recibo a reintentos.
    return res.json(await lookup(pool,session,id));
  });
  /** Convierte errores de saldo, entrada o red en mensajes públicos sin XDR. */
  router.use((error:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
    // Error conocido y corregible.
    if(error instanceof PaymentError) return res.status(422).json({error:error.message});
    // Rechazar JSON inválido.
    if(error instanceof SyntaxError || (error as {status?:number}).status===413) return res.sendStatus(400);
    // No atribuir éxito ni fallo sin prueba.
    return res.status(503).json({error:"No se pudo comprobar el pago. Recarga y consulta su estado antes de volver a pagar."});
  });
  return router;
}
