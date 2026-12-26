// Historial y comprobantes privados. La autorización procede de la sesión en cada consulta SQL.
// Aplicar el mismo guardia que en las demás rutas privadas.
import express,{Router,type RequestHandler} from "express";
// Usar member, sin elevar privilegios.
import type {Pool} from "pg";
// Limitar accesos repetidos.
import {rateLimit} from "express-rate-limit";
// Mostrar los stroops sin conversiones flotantes.
import {xlm} from "./money.js";
// Diez XLM exactos en una única donación.
const minimum=100_000_000n;
// Validar UUID antes de enviar a PostgreSQL.
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const source=`
  -- Una intención sin evidencia comprobada no es un recibo.
  FROM donations d JOIN donation_intents i ON i.id=d.intent_id AND i.hash=d.tx_hash
  -- El participante se determina con la cookie validada y las dos direcciones históricas.
  JOIN sessions s ON s.wallet IN (i.payer,i.recipient)
  -- Exigir sesión vigente y confirmación incluso si alguien conoce el UUID.
  WHERE s.digest=$1 AND s.expires>clock_timestamp() AND i.state='confirmed'`;
const columns=`
  -- Nombres fijados al confirmar y valores monetarios en cadenas de stroops.
  SELECT i.id,i.artwork_id AS artwork,d.work_title AS title,d.donor_name AS donor,d.artist_name AS artist,
    i.amount,d.confirmed_at AS date,d.ledger,s.wallet=i.payer AS sent`;
/** Recibe conexión restringida y guardia. Devuelve vistas privadas y alta de un mensaje inmutable. */
export function receipts(pool:Pool,protect:RequestHandler) {
  // Separar historial confirmado de las intenciones pendientes.
  const router=Router();
  // Rechazar peticiones sin sesión antes de acceder a las filas.
  router.use(rateLimit({windowMs:60000,limit:90}),protect);
  /** Recibe dirección de historial y cursor opcional. Devuelve hasta 15 movimientos propios sin mensajes. */
  router.get("/",async(req,res)=>{
    // Nunca aceptar un id de usuario como criterio de titularidad.
    const {direction,cursor}=req.query;
    // Solo dos filtros admitidos.
    if(direction!=="sent" && direction!=="received") return res.sendStatus(400);
    // Formato ledger.UUID.
    const parts=typeof cursor==="string"?cursor.split("."):[];
    // Separar orden principal y desempate estable.
    const [ledger,id]=parts;
    // No convertir entradas arbitrarias a bigint o UUID.
    if(cursor!==undefined && (parts.length!==2 || !ledger || !/^[1-9]\d{0,17}$/.test(ledger) || !id || !uuid.test(id))) return res.sendStatus(400);
    const {rows}=await pool.query(columns+`,
      -- Indicar si hay un mensaje sin descargar su contenido en el historial.
      EXISTS(SELECT FROM donation_messages m WHERE m.intent_id=i.id) AS "hasMessage"
      `+source+`
      -- El sentido se calcula desde la sesión, sin confiar en nombres o direcciones del formulario.
      AND (s.wallet=i.payer)=$2
      -- Excluir la última fila ya mostrada, incluso con múltiples pagos en un mismo ledger.
      AND ($3::bigint IS NULL OR (d.ledger,i.id)<($3,$4::uuid))
      -- Pedir una fila adicional permite conocer si existe otra página.
      ORDER BY d.ledger DESC,i.id DESC LIMIT 16`,[res.locals.hash,direction==="sent",ledger??null,id??null]);
    // Anunciar la acción desde el umbral individual. POST repite la validación en SQL.
    const items=rows.slice(0,15).map(row=>({...row,xlm:xlm(BigInt(row.amount)),canWrite:row.sent && !row.hasMessage && BigInt(row.amount)>=minimum}));
    // Continuar desde el último comprobante visible.
    const last=items.at(-1);
    // No enviar el cuerpo del mensaje en el listado.
    return res.json({items,next:rows.length>15?last.ledger+"."+last.id:null});
  });
  /** Recibe UUID del pago y devuelve comprobante y mensaje solo a sus dos participantes. */
  router.get("/:id",async(req,res)=>{
    // No distinguir inexistencia y falta de acceso.
    if(!uuid.test(req.params.id)) return res.sendStatus(404);
    const {rows:[row]}=await pool.query(columns+`,
      -- Direcciones, red, cargo real e identificador público de verificación.
      i.payer,i.recipient,i.network,d.fee_paid AS charged,d.tx_hash AS hash,
      -- La clave primaria del mensaje garantiza cero o una fila solo para este recibo.
      (SELECT body FROM donation_messages WHERE intent_id=i.id) AS message
      -- Mantener el filtro de sesión en la lectura individual.
      `+source+" AND i.id=$2",[res.locals.hash,req.params.id]);
    // No filtrar participantes a terceros.
    if(!row) return res.sendStatus(404);
    // Mostrar el formulario solo si procede.
    return res.json({...row,xlm:xlm(BigInt(row.amount)),fee:xlm(BigInt(row.charged)),canWrite:row.sent && row.message===null && BigInt(row.amount)>=minimum});
  });
  /** Recibe un único texto y el UUID del recibo. Crea el mensaje o rechaza solicitudes inválidas o repetidas. */
  router.post("/:id/message",express.json({limit:"8kb"}),async(req,res)=>{
    // No aceptar remitente, destinatario ni cantidad del cliente.
    const raw=req.body?.message;
    // Contar puntos de código Unicode y excluir NUL o sustitutos aislados.
    if(typeof raw!=="string" || Object.keys(req.body).length!==1 || !raw.trim() || [...raw].length>500 || /[\u0000\uD800-\uDFFF]/u.test(raw)) return res.sendStatus(400);
    // Evitar conversiones SQL inválidas.
    if(!uuid.test(req.params.id)) return res.sendStatus(404);
    const {rows:[result]}=await pool.query(`
      -- Filtrar el único recibo elegible del donador actual. No sumar pagos de menor cuantía.
      WITH eligible AS (SELECT i.id `+source+`
        AND i.id=$2 AND s.wallet=i.payer AND i.amount>=$3::bigint),
      -- Insertar directamente desde la selección autorizada evita una comprobación separada vulnerable a carreras.
      saved AS (INSERT INTO donation_messages(intent_id,body)
        SELECT id,$4 FROM eligible
        -- La PK serializa intentos simultáneos sin sustituir el primer texto.
        ON CONFLICT(intent_id) DO NOTHING RETURNING intent_id)
      -- Sin elegibilidad responder igual a terceros, artistas y recibos no aptos.
      SELECT EXISTS(SELECT FROM eligible) AS allowed,EXISTS(SELECT FROM saved) AS created`,
      // El contenido viaja parametrizado y nunca se inserta en HTML ni en Stellar.
      [res.locals.hash,req.params.id,minimum.toString(),raw.trim()]);
    // Distinguir duplicado solo al titular autorizado.
    return res.sendStatus(!result.allowed?404:result.created?201:409);
  });
  return router;
}
