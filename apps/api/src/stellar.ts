// Lector independiente de Horizon y constructor de la huella esperada. Nunca firma ni transmite pagos.
// SDK oficial para XDR y separación criptográfica de redes.
import {Account,Asset,Memo,Networks,Operation,Transaction,TransactionBuilder} from "@stellar/stellar-sdk/base";
// Conservar precisión decimal en ambos sentidos.
import {stroops,xlm} from "./money.js";
// Exigir control simple del origen.
import {simple} from "./testnet.js";
// Los bigint de pg llegan como cadenas.
export type Terms={payer:string;recipient:string;amount:string;memo:string;seq:string;fee:string;started:string;expires:string};
// Datos independientes del navegador.
export type Evidence={ledger:number;date:string;charged:string};
// Proyección SQL privada de una intención.
export type Intent=Terms & {id:string;hash:string;state:string;artwork:string};
// Respuesta de Horizon para un hash exacto.
type Remote={hash:string;successful:boolean;ledger:number;created_at:string;fee_charged:string;envelope_xdr:string;operation_count:number};
// Último ledger indexado y su coste base.
type Ledger={base_fee_in_stroops:number;base_reserve_in_stroops:number;closed_at:string};
// Datos para reserva y secuencia.
type AccountData=Parameters<typeof simple>[1] & {sequence:string;subentry_count:number;num_sponsoring:number;num_sponsored:number;balances:{asset_type:string;balance:string;selling_liabilities:string}[]};
// Errores públicos controlados sin incluir XDR o respuestas externas.
export class PaymentError extends Error {}
/** Recibe ruta interna y devuelve JSON de Testnet o null por 404. Propaga indisponibilidad sin cambiar el estado de pago. */
async function read<T>(path:string):Promise<T|null> {
  // Sin destinos externos del cliente ni redirecciones.
  const r=await fetch("https://horizon-testnet.stellar.org"+path,{redirect:"error",signal:AbortSignal.timeout(7000)});
  // Un hash todavía ausente no implica fracaso.
  if(r.status===404) return null;
  // No confundir saturación o error con ausencia.
  if(!r.ok) throw Error("Horizon");
  // Los campos relevantes se comprueban antes de acreditar.
  return await r.json() as T;
}
/** Sin parámetros. Rechaza toda operación si el servidor no acredita Testnet. */
async function network() {
  // Consultar identidad del servicio configurado.
  const root=await read<{network_passphrase:string}>("/");
  // No usar una red alternativa.
  if(root?.network_passphrase!==Networks.TESTNET) throw Error("Red inesperada");
}
/** Sin argumentos. Devuelve el ledger indexado más reciente o lanza un fallo recuperable. */
async function latest() {
  // Orden descendente y una sola fila.
  const list=await read<{_embedded:{records:Ledger[]}}>("/ledgers?order=desc&limit=1");
  // Identificar el cierre más reciente.
  const head=list?._embedded.records[0];
  // Nunca inferir condiciones sin evidencia.
  if(!head || !Number.isFinite(Date.parse(head.closed_at))) throw Error("Ledger ausente");
  return head;
}
/** Recibe cuenta y reserva base en stroops. Devuelve saldo nativo libre tras reservas y ofertas pendientes. */
export function remaining(account:AccountData,reserve:number) {
  // No sumar otros activos llamados XLM.
  const line=account.balances.find(b=>b.asset_type==="native");
  // Fallar de forma cerrada.
  if(!line || !Number.isSafeInteger(reserve) || reserve<=0) throw Error("Saldo desconocido");
  // Dos reservas base más entradas y patrocinios netos.
  const units=2+account.subentry_count+account.num_sponsoring-account.num_sponsored;
  /** Convierte saldos de Horizon con siete decimales, sin aplicar límites del formulario. */
  const exact=(s:string)=>{
    // No admitir coerciones a flotante.
    if(!/^\d+\.\d{7}$/.test(s)) throw Error("Saldo no canónico");
    // Los siete dígitos ya representan stroops.
    return BigInt(s.replace(".",""));
  };
  // No gastar reservas ni fondos comprometidos.
  return exact(line.balance)-exact(line.selling_liabilities)-BigInt(units)*BigInt(reserve);
}
/** Recibe participantes del servidor y stroops. Devuelve secuencia siguiente y comisión máxima por una operación. */
export async function quote(payer:string,recipient:string,amount:bigint) {
  // Confirmar Testnet antes de consultar direcciones.
  await network();
  // Obtener las dos cuentas y condiciones de red.
  const [source,target,head]=await Promise.all([read<AccountData>("/accounts/"+payer),read<AccountData>("/accounts/"+recipient),latest()]);
  // Payment no crea cuentas.
  if(!source || !simple(payer,source) || target?.account_id!==recipient) throw new PaymentError("Comprueba ambas cuentas en Testnet.");
  // Una sola operación paga una tarifa base, sin comisión de Musea.
  const fee=head.base_fee_in_stroops;
  // No subir la puja automáticamente.
  if(!Number.isSafeInteger(fee) || fee<1 || fee>10000) throw new PaymentError("Comisión fuera del límite de seguridad.");
  // Comprobación anticipada, sujeta a cambios hasta el cierre.
  if(remaining(source,head.base_reserve_in_stroops)<amount+BigInt(fee)) throw new PaymentError("Saldo disponible insuficiente tras reserva y comisión.");
  // Evitar pérdida de bits en la secuencia de 64 bits.
  return {seq:String(BigInt(source.sequence)+1n),fee:String(fee)};
}
/** Reconstruye el único cuerpo admisible para los términos dados. Devuelve una transacción sin firmar. */
export function build(t:Terms) {
  // El constructor incrementa la secuencia una vez.
  const account=new Account(t.payer,String(BigInt(t.seq)-1n));
  // Separar el hash por red y fijar el coste máximo.
  return new TransactionBuilder(account,{fee:t.fee,networkPassphrase:Networks.TESTNET})
    // Segundos Unix exactos de la intención.
    .setTimebounds(Number(t.started),Number(t.expires))
    // Usar 32 bytes codificados como 64 dígitos hexadecimales.
    .addMemo(Memo.hash(t.memo))
    // Pago directo, origen heredado, sin segunda operación.
    .addOperation(Operation.payment({asset:Asset.native(),destination:t.recipient,amount:xlm(BigInt(t.amount))}))
    // No hay firma, custodia ni envío en el backend.
    .build();
}
/** Recibe transacción del SDK y devuelve el hash hexadecimal del cuerpo ligado a su red. */
export function fingerprint(tx:Transaction) {
  // Las firmas no forman parte del hash.
  return Buffer.from(tx.hash()).toString("hex");
}
/** Contrasta la intención con el XDR recibido. Rechaza cambios de estructura y condiciones adicionales. */
export function matches(t:Intent,tx:Transaction) {
  // Inspeccionar la operación únicamente tras controlar su tipo.
  const op=tx.operations[0];
  // Verificar red, fuente, secuencia y comisión máxima.
  return tx.networkPassphrase===Networks.TESTNET && tx.source===t.payer && tx.sequence===t.seq && tx.fee===t.fee
    // El ledger debe respetar la ventana exacta.
    && tx.timeBounds?.minTime===t.started && tx.timeBounds.maxTime===t.expires
    // Prohibir instrucciones adicionales y orígenes alternativos.
    && tx.operations.length===1 && op?.type==="payment" && op.source===undefined
    // Comparar valor real sin redondeos.
    && op.destination===t.recipient && op.asset.isNative() && stroops(op.amount)===BigInt(t.amount)
    // Verificar vínculo con la obra en PostgreSQL.
    && tx.memo.type==="hash" && Buffer.from(tx.memo.value as Uint8Array).toString("hex")===t.memo
    // Excluir incluso diferencias no proyectadas por el SDK.
    && fingerprint(tx)===t.hash && fingerprint(build(t))===t.hash;
}
/** Recibe respuesta directa de Horizon. Devuelve evidencia solo si coincide y consta éxito en ledger. */
export function inspect(t:Intent,r:Remote):Evidence|"failed"|"review" {
  // Nunca aceptar la identificación por el navegador.
  if(r.hash!==t.hash) return "review";
  // Un fallo incluido puede cobrar comisión sin pagar al artista.
  if(r.successful===false) return "failed";
  // Decodificar bajo Testnet incluso si otra red usa cuentas iguales.
  const tx=TransactionBuilder.fromXDR(r.envelope_xdr,Networks.TESTNET);
  // Tomar el instante de cierre de Horizon.
  const closed=Date.parse(r.created_at)/1000;
  // Rechazar fee-bump, multifirma y contenido ajeno.
  if(r.successful!==true || r.operation_count!==1 || !(tx instanceof Transaction) || tx.signatures.length!==1 || !matches(t,tx)) return "review";
  // Un cobro fuera de ventana no puede contarse.
  if(!Number.isSafeInteger(closed) || closed<Number(t.started) || closed>Number(t.expires)) return "review";
  // Exigir evidencia completa.
  if(!Number.isSafeInteger(r.ledger) || r.ledger<=0 || !/^\d+$/.test(r.fee_charged) || BigInt(r.fee_charged)>BigInt(t.fee)) return "review";
  // Registrar la comisión cobrada, no la estimación.
  return {ledger:r.ledger,date:r.created_at,charged:r.fee_charged};
}
/** Lee únicamente el hash persistido. Devuelve evidencia o estado sin realizar un nuevo envío. */
export async function reconcile(t:Intent) {
  // Verificar el endpoint en cada reconciliación.
  await network();
  // Consultar primero el cierre indexado para evitar carreras con un 404 antiguo.
  const head=await latest();
  // Solicitar la transacción independientemente de la respuesta de envío.
  const result=await read<Remote>("/transactions/"+t.hash);
  // Confirmar incluso si el usuario vuelve después de cinco minutos.
  if(result) return inspect(t,result);
  // Solo declarar vencida una ausencia cuando el ledger ya superó maxTime.
  return Date.parse(head.closed_at)>Number(t.expires)*1000 ? "expired" as const : "pending" as const;
}
