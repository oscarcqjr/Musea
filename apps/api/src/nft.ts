// Conserva originales y proyecta la titularidad de Testnet sin escribir pagos ni custodiar claves.
// Separar rutas y tratamiento de fallos.
import {Router,type RequestHandler,type ErrorRequestHandler} from "express";
// Acotar simulaciones por origen.
import {rateLimit} from "express-rate-limit";
// Usar el rol restringido.
import type {Pool} from "pg";
// Verificar código y datos remotos.
import {rpc,digest,inspectNFT,verifiedContract,type Copy} from "./nft-chain.js";
// Reconstruir el identificador del sobre para la frase oficial de Testnet.
import {Networks,Transaction,FeeBumpTransaction} from "@stellar/stellar-sdk/base";
// Rechazar identificadores ambiguos.
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
// Copiar en una sola sentencia con la sesión vigente, sin identidad tomada del cuerpo.
export const freezeSQL=`
  INSERT INTO nft_snapshots(artwork_id,artist_id,artist,metadata,image)
  -- La imagen recodificada queda vinculada por su huella y se conserva byte por byte.
  SELECT a.id,u.id,u.wallet,json_build_object('name',a.title,'description',a.description,
    'alt',a.alt_text,'artwork',a.id,'creator',u.wallet,'author',u.display_name,
    'image','urn:sha256:'||encode(sha256(a.webp),'hex'))::text,a.webp
  -- Solo el creador autenticado puede reservar la obra publicada.
  FROM sessions s JOIN users u ON u.wallet=s.wallet JOIN artworks a ON a.creator_id=u.id
  JOIN public_artworks v ON v.id=a.id
  -- $1 identifica la obra y $2 deriva de la cookie validada.
  WHERE a.id=$1 AND s.digest=$2 AND s.expires>clock_timestamp() AND NOT a.is_demo AND a.webp IS NOT NULL
    -- Rechazar bytes modificados respecto a la huella de la publicación.
    AND encode(sha256(a.webp),'hex')=a.image_sha256
  -- El índice único resuelve carreras sin sustituir la primera versión.
  ON CONFLICT(artwork_id) DO NOTHING RETURNING token_id`;
// Seleccionar únicamente los datos de emisión.
const columns="artwork_id AS id,token_id AS token,artist,artist_id AS author,metadata,encode(sha256(image),'hex') AS checksum";
/** Contrasta la copia con la obra, su artista y sus bytes. Rechaza datos corruptos antes de emitir o mostrar. */
export function validateCopy(copy:Copy & {checksum:string}){
  // El JSON original se conserva textual incluso después de interpretarlo.
  const data=JSON.parse(copy.metadata);
  // Rechazar cruces de originales aunque el JSON siga siendo sintácticamente válido.
  if(data.artwork!==copy.id||data.creator!==copy.artist||data.image!=="urn:sha256:"+copy.checksum) throw Error("Copia inconsistente");
  // La galería y el lector necesitan textos válidos para presentar la atribución.
  for(const field of ["name","author","alt","description"]) if(typeof data[field]!=="string") throw Error("Metadatos incompletos");
}
/** Recibe conexión y guardia. Devuelve rutas públicas de lectura y alta protegida. */
export function nft(pool:Pool,protect:RequestHandler){
  // Aislar errores de RPC del catálogo clásico.
  const router=Router();
  // Frenar ráfagas.
  router.use(rateLimit({windowMs:60000,limit:90}));
  /** Recibe contexto HTTP y continúa sin permitir reutilizar titulares obsoletos. */
  router.use((_req,res,next)=>{
    // Proteger también imágenes.
    res.set({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
    // Delegar al controlador.
    next();
  });
  /** Recibe UUID y sesión. Devuelve 201 solo al fijar la primera copia. */
  router.post("/:id",protect,async(req,res)=>{
    // Validar antes de consultar.
    if(typeof req.params.id!=="string"||!uuid.test(req.params.id)) return res.sendStatus(400);
    // Evitar reservas sin contrato aprobado.
    if(!await verifiedContract()) return res.sendStatus(503);
    // Evitar inyección y suplantación.
    const result=await pool.query(freezeSQL,[req.params.id,res.locals.hash]);
    // Un conflicto no sobrescribe datos.
    return res.sendStatus(result.rowCount?201:409);
  });
  /** Recibe una huella pública. Muestra el resultado de Testnet sin devolver firmas ni alterar pagos. */
  router.get("/transactions/:hash",async(req,res)=>{
    // El enlace abre un documento legible, sin HTML ni scripts.
    res.type("text/plain");
    // Nunca interpolar rutas arbitrarias ni enviar un hash incompleto al nodo.
    const hash=req.params.hash.toLowerCase();
    // Exigir 32 bytes en hexadecimal.
    if(!/^[0-9a-f]{64}$/.test(hash)) return res.status(400).send("Hash inválido");
    // Comprobar la red antes de interpretar el resultado.
    if((await rpc.getNetwork()).passphrase!==Networks.TESTNET) throw Error("Red inesperada");
    // Solo lectura. No hay llamada de envío ni cambios de estado en la base.
    const result=await rpc.getTransaction(hash);
    // Un nodo puede no haber indexado aún la operación o haber agotado su historial.
    if(result.status==="NOT_FOUND") return res.send("Stellar Testnet · "+hash+"\nSin resultado en el historial disponible de RPC. Consulta Stellar Expert. No repitas el envío.");
    // El sobre de una comisión patrocinada tiene su propia huella.
    const Envelope=result.feeBump?FeeBumpTransaction:Transaction;
    // Reconstruir el hash a partir de los bytes originales de la red.
    const tx=new Envelope(result.envelopeXdr,Networks.TESTNET);
    // Impedir que una respuesta ajena se atribuya a esta transacción.
    if(result.txHash!==hash||Buffer.from(tx.hash()).toString("hex")!==hash) throw Error("Hash de Testnet diferente");
    // Identificar pagos clásicos y llamadas a contratos sin divulgar el resto del sobre.
    const actions=tx.operations.map(op=>op.type==="invokeHostFunction"?op.func.type:op.type);
    // Mostrar solo resultados públicos, sin insinuar que un pago es una compra NFT.
    return res.send(["Stellar Testnet · RPC",hash,result.status==="SUCCESS"?"Confirmada (SUCCESS)":"Fallida (FAILED)","Ledger "+result.ledger,new Date(result.createdAt*1000).toISOString(),"Operaciones · "+actions.join(", "),"Comisión · "+result.resultXdr.feeCharged+" stroops"].join("\n"));
  });
  /** Recibe perfil y cursor. Devuelve hasta seis candidatos contrastados con su propietario en cadena. */
  router.get("/collection/:id",async(req,res)=>{
    // Cursor exclusivo de token ascendente.
    const start=String(req.query.after??"0");
    // Rechazar valores no enteros.
    if(!uuid.test(req.params.id)||!/^\d{1,10}$/.test(start)) return res.sendStatus(400);
    // Validar una vez por página.
    const contract=await verifiedContract();
    // P0 disponible sin desplegar.
    if(!contract) return res.json({enabled:false,items:[]});
    // Resolver la dirección en el servidor sin divulgarla como campo de perfil.
    const {rows}=await pool.query<Copy & {wallet:string;checksum:string}>(`
      SELECT n.${columns},u.wallet FROM nft_snapshots n JOIN users u ON u.id=$1
      -- Orden estable, séptima fila de control y exclusión de la galería propia.
      WHERE u.wallet IS NOT NULL AND n.artist<>u.wallet AND token_id>$2::bigint ORDER BY token_id LIMIT 7`,[req.params.id,start]);
    /** Recibe un candidato. Devuelve ficha pública solo si el perfil sigue siendo titular. */
    const items=await Promise.all(rows.slice(0,6).map(async copy=>{
      // Consultar owner_of en tiempo de lectura.
      validateCopy(copy);
      // Contrastar los metadatos completos con la huella certificada.
      const state=await inspectNFT(contract,copy);
      // Excluir transferidos.
      if(!state.piece?.minted || state.owner!==copy.wallet) return null;
      // La ficha conserva la atribución y el contenido fijados antes de acuñar.
      const metadata=JSON.parse(copy.metadata);
      // No publicar la cuenta consultada. Cada pieza lleva la altura de su propia lectura.
      return {id:copy.id,token:copy.token,ledger:state.ledger,title:metadata.name,alt:metadata.alt,author:copy.author,name:metadata.author};
    }));
    // Continuar incluso si todos fueron descartados.
    return res.json({enabled:true,items:items.filter(Boolean),next:rows.length>6?rows[5]!.token:null});
  });
  /** Recibe obra y recurso. Entrega bytes exactos sin reserializar el JSON. */
  router.get("/:id/:file",async(req,res)=>{
    // Sin rutas de archivos arbitrarias.
    if(!uuid.test(req.params.id)||!["metadata","image"].includes(req.params.file)) return res.sendStatus(404);
    // Una sola fila pública.
    const {rows:[copy]}=await pool.query("SELECT "+columns+",image FROM nft_snapshots WHERE artwork_id=$1",[req.params.id]);
    // Aún sin copia.
    if(!copy) return res.sendStatus(404);
    // Detectar corrupción.
    validateCopy(copy);
    // Contrastar los bytes recibidos antes de entregarlos a terceros.
    if(digest(copy.image)!==copy.checksum) return res.sendStatus(503);
    // Si hay despliegue configurado, exigir también la huella del contrato para piezas certificadas.
    const contract=await verifiedContract();
    // No servir un JSON manipulado aunque conserve un enlace válido a la imagen.
    if(contract) await inspectNFT(contract,copy);
    // Preservar bytes firmados.
    return req.params.file==="image"?res.type("image/webp").send(copy.image):res.type("application/json").send(copy.metadata);
  });
  /** Recibe obra y devuelve copia, configuración y estado de cadena verificado. */
  router.get("/:id",async(req,res)=>{
    // Validar el parámetro.
    if(!uuid.test(req.params.id)) return res.sendStatus(400);
    // Fallar cerrado si el código cambia.
    const contract=await verifiedContract();
    // Sin botones de firma.
    if(!contract) return res.json({enabled:false});
    // No consultar titular local.
    const {rows:[copy]}=await pool.query<Copy & {checksum:string}>("SELECT "+columns+" FROM nft_snapshots WHERE artwork_id=$1",[req.params.id]);
    // Impedir que la interfaz proponga firmar una copia incompleta.
    if(copy) validateCopy(copy);
    // Unir por UUID, artista y huella.
    return res.json({enabled:true,contract:contract.contractId(),copy,hash:copy&&digest(copy.metadata),...await inspectNFT(contract,copy)});
  });
  /** Recibe fallo y contexto. Oculta detalles y evita respuestas parciales. */
  const unavailable:ErrorRequestHandler=(_error,_req,res,_next)=>res.sendStatus(503);
  // Aislar fallos.
  router.use(unavailable);
  // Montar bajo /api/nft.
  return router;
}
