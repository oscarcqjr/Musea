// Configuración de rangos, proyecciones públicas y estadísticas exclusivas del titular.
// Usar el guardia de autenticación de Musea.
import express,{Router,type RequestHandler} from "express";
// El rol member accede a agregados, nunca el lector anónimo.
import type {Pool} from "pg";
// Mantener la precisión exacta en las respuestas.
import {xlm} from "./money.js";
// Única configuración de umbrales en stroops. Mantener el orden ascendente.
export const levels=[
  // 0.1 XLM.
  {id:"boceto",name:"Boceto",minimum:1_000_000n},
  // 1 XLM.
  {id:"acuarela",name:"Acuarela",minimum:10_000_000n},
  // 5 XLM.
  {id:"oleo",name:"Óleo",minimum:50_000_000n},
  // 10 XLM.
  {id:"escultura",name:"Escultura",minimum:100_000_000n},
  // 25 XLM.
  {id:"renacimiento",name:"Renacimiento",minimum:250_000_000n},
  // 100 XLM.
  {id:"mecenas",name:"Gran Mecenas",minimum:1_000_000_000n},
] as const;
// Exigir mínimos positivos y crecientes al cargar la configuración para evitar tramos inválidos.
if(levels.some((level,index)=>level.minimum<=(levels[index-1]?.minimum??0n))) throw Error("Revisa el orden de los umbrales de Musea.");
// Solo estos permisos booleanos pueden editarse.
const fields=["ranking","totals","artists","biggest","badge"] as const;
/** Convierte stroops en texto XLM sin ceros decimales sobrantes ni redondeos. */
function format(value:bigint) {
  // xlm siempre incluye siete decimales.
  return xlm(value).replace(/0+$/,"").replace(/\.$/,"");
}
// Exponer reglas generales sin datos de un donador.
const guide=levels.map(level=>({id:level.id,name:level.name,minimum:format(level.minimum)}));
/** Recibe el acumulado en stroops. Devuelve rango, siguiente meta, importe restante y porcentaje entero privado. */
export function progress(total:bigint) {
  // El índice negativo representa ausencia de rango.
  const current=levels.findLastIndex(level=>total>=level.minimum);
  // El último nivel no necesita otra meta.
  const next=levels[current+1];
  // Medir únicamente el tramo entre dos insignias.
  const start=levels[current]?.minimum??0n;
  // No asignar una insignia a quien no ha donado.
  return {badge:guide[current]??null,next:guide[current+1]??null,
    // Restar cantidades exactas.
    remaining:next?format(next.minimum-total):"0",
    // Convertir solo el porcentaje acotado a 0–100.
    percent:next?Number(100n*(total-start)/(next.minimum-start)):100};
}
// Los valores no autorizados llegan nulos.
type PublicRow={id:string;name:string;total:string|null;monthly:string|null;artists:number|null;biggest:string|null;basis:string|null;historical:string|null;monthplace:string|null};
/** Proyecta los campos autorizados. Nunca serializa la base privada de cálculo del rango. */
function visible(row:PublicRow) {
  // La identidad del perfil ya es pública.
  return {id:row.id,name:row.name,
    // Mostrar totales solo con permiso expreso.
    ...(row.total!==null?{total:format(BigInt(row.total)),monthly:format(BigInt(row.monthly!))}:{}),
    // No deducirlo desde el ranking.
    ...(row.artists!==null?{artists:row.artists}:{}),
    // Máximo individual independiente.
    ...(row.biggest!==null?{biggest:format(BigInt(row.biggest))}:{}),
    // Nunca devolver progreso ajeno.
    ...(row.basis!==null?{badge:progress(BigInt(row.basis)).badge}:{}),
    // Solo voluntarios con aportaciones.
    ...(row.historical!==null?{historical:row.historical,monthplace:row.monthplace}:{})};
}
const projection=`
  -- Usar CASE para no seleccionar cifras privadas para la respuesta pública.
  SELECT u.id,u.display_name AS name,
    CASE WHEN p.totals THEN coalesce(s.total,0) END AS total,
    CASE WHEN p.totals THEN coalesce(s.monthly,0) END AS monthly,
    CASE WHEN p.artists THEN coalesce(s.artists,0) END AS artists,
    CASE WHEN p.biggest THEN coalesce(s.biggest,0) END AS biggest,
    -- Este dato interno se transforma únicamente en insignia.
    CASE WHEN p.badge THEN coalesce(s.total,0) END AS basis,
    r.historical,r.monthly AS monthplace
  FROM users u
  -- Las uniones externas conservan a quien aún no tiene pagos ni preferencias.
  LEFT JOIN recognition_preferences p ON p.user_id=u.id
  LEFT JOIN support_stats s ON s.payer_id=u.id
  LEFT JOIN support_positions r ON r.payer_id=u.id
  WHERE NOT u.is_demo`;
/** Recibe pool restringido y middleware de identidad. Devuelve rutas públicas y del titular separadas. */
export function recognition(pool:Pool,protect:RequestHandler) {
  // Montar dentro de /api sin cambiar el contrato del catálogo.
  const router=Router();
  // Impedir reutilizar respuestas tras revocar consentimiento.
  const fresh:RequestHandler=(_req,res,next)=>{res.set("Cache-Control","no-store");next();};
  /** Recibe periodo y última posición. Devuelve hasta veinte participantes visibles y los umbrales. */
  router.get("/leaderboard",fresh,async(req,res)=>{
    // Por defecto usar toda la historia.
    const {period="historical",after="0"}=req.query;
    // Rechazar valores arbitrarios.
    if((period!=="historical" && period!=="monthly") || typeof after!=="string" || !/^(0|[1-9]\d{0,8})$/.test(after)) return res.sendStatus(400);
    // Concatenar solo identificadores constantes de la lista cerrada.
    const position=period==="monthly"?"r.monthly":"r.historical";
    // Excluir puestos nulos y detectar páginas adicionales.
    const {rows}=await pool.query<PublicRow>(projection+" AND "+position+" > $1 ORDER BY "+position+" LIMIT 21",[after]);
    // Filtrar antes de serializar.
    const items=rows.slice(0,20).map(visible);
    // El cursor representa la última posición entregada.
    const last=items.at(-1);
    // No incluir participantes invisibles en el recuento.
    return res.json({items,levels:guide,next:rows.length>20?(period==="monthly"?last?.monthplace:last?.historical):null});
  });
  /** Recibe UUID público y devuelve únicamente las métricas consentidas, incluso para visitantes anónimos. */
  router.get("/users/:id/recognition",fresh,async(req,res)=>{
    // Evitar conversiones inválidas.
    if(typeof req.params.id!=="string" || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(req.params.id)) return res.sendStatus(400);
    // Consultar el perfil solicitado sin usar identidad del visitante.
    const {rows:[row]}=await pool.query<PublicRow>(projection+" AND u.id=$1",[req.params.id]);
    // No revelar preferencias privadas.
    return row?res.json(visible(row)):res.sendStatus(404);
  });
  /** Sin UUID externo. Devuelve métricas y controles privados solo de la sesión. */
  router.get("/me/stats",fresh,protect,async(_req,res)=>{
    const {rows:[row]}=await pool.query(`
      -- Un perfil nuevo comienza desde cero, sin posición.
      SELECT u.id,coalesce(s.total,0) AS total,coalesce(s.monthly,0) AS monthly,
        coalesce(s.biggest,0) AS biggest,coalesce(s.artists,0) AS artists,
        r.historical,r.monthly AS monthplace,p.ranking,p.totals,p.artists AS share_artists,p.biggest AS share_biggest,p.badge
      FROM sessions auth JOIN users u ON u.wallet=auth.wallet
      LEFT JOIN support_stats s ON s.payer_id=u.id
      LEFT JOIN support_positions r ON r.payer_id=u.id
      LEFT JOIN recognition_preferences p ON p.user_id=u.id
      -- Validar nuevamente la vigencia dentro de la lectura.
      WHERE auth.digest=$1 AND auth.expires>clock_timestamp() AND NOT u.is_demo`,[res.locals.hash]);
    // Hace falta un perfil vinculado.
    if(!row) return res.sendStatus(404);
    // PostgreSQL entrega numeric como texto exacto.
    const total=BigInt(row.total);
    // Mostrar cifras completas solo al dueño.
    return res.json({id:row.id,total:format(total),monthly:format(BigInt(row.monthly)),biggest:format(BigInt(row.biggest)),artists:row.artists,
      // El rango no se reinicia al cambiar el mes.
      historical:row.historical,monthplace:row.monthplace,...progress(total),
      // Sin fila previa, todo queda oculto.
      preferences:{ranking:!!row.ranking,totals:!!row.totals,artists:!!row.share_artists,biggest:!!row.share_biggest,badge:!!row.badge}});
  });
  /** Recibe las cinco preferencias explícitas. Cambia solo las de la sesión y devuelve 204 al persistir. */
  router.patch("/me/stats",fresh,protect,express.json({limit:"1kb"}),async(req,res)=>{
    // No aceptar wallets, identificadores ni cantidades.
    const body=req.body;
    // No interpretar cadenas como consentimiento.
    if(!body || Object.keys(body).length!==fields.length || !fields.every(key=>typeof body[key]==="boolean")) return res.sendStatus(400);
    const result=await pool.query(`
      -- Vincular la inserción exclusivamente a la identidad autenticada.
      INSERT INTO recognition_preferences(user_id,ranking,totals,artists,biggest,badge)
      SELECT u.id,$2,$3,$4,$5,$6 FROM sessions auth JOIN users u ON u.wallet=auth.wallet
      WHERE auth.digest=$1 AND auth.expires>clock_timestamp() AND NOT u.is_demo
      -- La clave única serializa dos cambios simultáneos sin duplicar perfiles.
      ON CONFLICT(user_id) DO UPDATE SET ranking=excluded.ranking,totals=excluded.totals,
        artists=excluded.artists,biggest=excluded.biggest,badge=excluded.badge`,
      // Mantener el orden fijo de parámetros.
      [res.locals.hash,...fields.map(key=>body[key])]);
    // No informar éxito si no había perfil.
    return res.sendStatus(result.rowCount?204:404);
  });
  return router;
}
