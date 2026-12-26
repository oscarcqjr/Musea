// Construcción y envío exclusivamente desde el navegador. El servidor conserva solo la huella del pago.
// Usar la codificación y las verificaciones oficiales.
import {Account,Asset,Keypair,Memo,Networks,Operation,Transaction,TransactionBuilder} from "@stellar/stellar-sdk/base";
// Pedir la firma en la extensión sin recibir la clave privada.
import {signTransaction} from "@stellar/varial-sdk";
// Revalidar cuenta y red alrededor de la autorización.
import {checkWallet,testnet} from "./varial";
// Contrato privado del propietario.
export type Payment={
  // Vincular la operación al intento.
  id:string;artwork:string;state:string;hash:string;memo:string;
  // Identidades, secuencia y límites Unix.
  payer:string;recipient:string;seq:string;started:string;expires:string;
  // Valores exactos y representación decimal.
  amount:string;xlm:string;fee:string;feeXlm:string;
  // Evidencia solo cuando la API confirmó.
  ledger:string|null;date:string|null;charged:string|null;
};
/** Recibe stroops enteros como texto y devuelve XLM legible sin redondear. */
export function decimal(n:string) {
  // Nunca convertir un importe a Number.
  const value=BigInt(n);
  // Separar siete posiciones.
  return String(value/10000000n)+"."+String(value%10000000n).padStart(7,"0");
}
/** Recibe transacción y devuelve su huella Testnet en hexadecimal, sin depender de Buffer en el navegador. */
function hash(tx:Transaction) {
  // Cada byte ocupa dos dígitos.
  return Array.from(tx.hash(),byte=>byte.toString(16).padStart(2,"0")).join("");
}
/** Recibe intención de la API. Devuelve Payment clásico sin firmar o rechaza discrepancias antes del diálogo. */
export function prepare(t:Payment) {
  // Comprobar rango y red fija.
  if(testnet!==Networks.TESTNET || t.payer===t.recipient || BigInt(t.amount)<1000000n || BigInt(t.amount)>1000000000n) throw Error("Cuenta o importe inválido.");
  // Los valores mostrados deben coincidir con los firmados.
  if(t.xlm!==decimal(t.amount) || t.feeXlm!==decimal(t.fee) || BigInt(t.fee)<1n || BigInt(t.fee)>10000n) throw Error("Importe o tarifa incoherente.");
  // No ampliar una ventana en el cliente.
  if(Number(t.expires)-Number(t.started)!==300 || Number(t.expires)*1000<=Date.now()) throw Error("Intención vencida. Descártala antes de preparar otra.");
  // El builder consume la secuencia siguiente.
  const account=new Account(t.payer,String(BigInt(t.seq)-1n));
  // La frase de red aísla la firma de Mainnet.
  const tx=new TransactionBuilder(account,{networkPassphrase:Networks.TESTNET,fee:t.fee})
    // Exactamente los cinco minutos persistidos.
    .setTimebounds(Number(t.started),Number(t.expires))
    // Vincular el pago a esta intención sin incluir títulos ni datos personales.
    .addMemo(Memo.hash(t.memo))
    // Una transferencia XLM directa. Nada para Musea.
    .addOperation(Operation.payment({asset:Asset.native(),destination:t.recipient,amount:t.xlm}))
    // Serializar con el SDK.
    .build();
  // No firmar si el navegador y la API difieren.
  if(hash(tx)!==t.hash) throw Error("El pago no coincide con la intención.");
  return tx;
}
/** Tras un clic explícito pide la firma y devuelve XDR verificado solo en memoria. No envía a la red. */
export async function authorize(t:Payment) {
  // Recalcular términos antes de abrir la extensión.
  const tx=prepare(t);
  // Impedir firmas con otra cuenta o red.
  await checkWallet(t.payer);
  // Solo el usuario puede autorizar el mensaje de transacción.
  const signed=await signTransaction(tx.toXDR(),{address:t.payer,networkPassphrase:Networks.TESTNET});
  // No emitir en caso de rechazo.
  if(signed.error || !signed.signedTxXdr || signed.signerAddress!==t.payer) throw Error("Firma cancelada o cuenta distinta. No se envió el pago.");
  // Detectar cambios durante el diálogo.
  await checkWallet(t.payer);
  // Inspeccionar el sobre que se va a enviar.
  const result=TransactionBuilder.fromXDR(signed.signedTxXdr,Networks.TESTNET);
  // Rechazar mutaciones, fee-bump y firmas adicionales.
  if(!(result instanceof Transaction) || hash(result)!==t.hash || result.signatures.length!==1) throw Error("Varial devolvió una transacción distinta.");
  // Comprobar autorización del cuerpo exacto.
  if(!Keypair.fromPublicKey(t.payer).verify(tx.hash(),result.signatures[0]!.signature)) throw Error("La firma no acredita este pago Testnet.");
  // Nunca guardar en disco, cookies o logs.
  return signed.signedTxXdr;
}
/** Recibe únicamente el sobre revisado y autorizado. Realiza un POST sin reenvío y devuelve información provisional. */
export async function submit(xdr:string) {
  // Sin cookies, otros destinos ni reintentos automáticos.
  const response=await fetch("https://horizon-testnet.stellar.org/transactions",{method:"POST",body:new URLSearchParams({tx:xdr}),redirect:"error",signal:AbortSignal.timeout(15000),credentials:"omit"});
  // Solo el backend puede darlo por confirmado.
  if(response.ok) return "Envío recibido por Horizon.";
  // No exponer el XDR de error de Horizon.
  const codes=(await response.json()).extras?.result_codes;
  // Otro pago pudo consumir la secuencia.
  if(codes?.transaction==="tx_bad_seq") return "Secuencia en conflicto. Comprueba el estado antes de repetir.";
  // El saldo pudo cambiar tras la preparación.
  if(codes?.transaction==="tx_insufficient_balance" || codes?.operations?.includes("op_underfunded")) return "Saldo insuficiente tras reservas y comisión.";
  // No modificar ni volver a firmar automáticamente.
  if(codes?.transaction==="tx_insufficient_fee") return "La tarifa ya no es suficiente.";
  // Mantener el hash aunque la respuesta sea ambigua.
  return "Envío sin confirmar. Consulta el estado.";
}
