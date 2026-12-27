// Adaptador de solo lectura. Verificar código, red y estado actual por RPC en lugar de confiar en PostgreSQL.
// Huellas SHA-256 de los bytes exactos.
import {createHash} from "node:crypto";
// Usar tipos oficiales para XDR y direcciones.
import {Account,Asset,Contract,Networks,TransactionBuilder,nativeToScVal,scValToNative,StrKey} from "@stellar/stellar-sdk/base";
// Simular una lectura sin solicitar firma, saldo ni envío.
import {Api,Server} from "@stellar/stellar-sdk/rpc";
// Datos inmutables de una sola obra.
export type Copy={id:string;token:number;artist:string;author:string;metadata:string};
/** Recibe bytes o UTF-8 y devuelve huella hexadecimal para contrastar integridad. */
export const digest=(data:string|Uint8Array)=>createHash("sha256").update(data).digest("hex");
// Único servicio autorizado. Sin parámetros de red del navegador.
export const rpc=new Server("https://soroban-testnet.stellar.org",{timeout:10000});
/** Sin argumentos. Devuelve contrato aprobado o null sin configuración. Rechaza código o red no verificables. */
export async function verifiedContract() {
  // Configuración pública del despliegue que debe aprobar Oscar.
  const id=process.env.MUSEA_NFT_CONTRACT,expected=process.env.MUSEA_NFT_WASM_SHA256;
  // Mantener P0 operativo antes del despliegue.
  if(!id && !expected) return null;
  // Exigir ambas variables y rechazar cuentas o huellas mal formadas.
  if(!id || !StrKey.isValidContract(id) || !expected || !/^[0-9a-f]{64}$/.test(expected)) throw Error("Configuración NFT incompleta");
  // No leer ni firmar en otra red.
  if((await rpc.getNetwork()).passphrase!==Networks.TESTNET) throw Error("Red inválida");
  // Detectar un contrato cambiado antes de confiar en sus lecturas.
  if(digest(await rpc.getContractWasmByContractId(id))!==expected) throw Error("Wasm no aprobado");
  // Una instancia del mismo Wasm puede tener otras cuentas. Comprobarlas antes de admitir reservas.
  const contract=new Contract(id);
  // El token cero está reservado para la lectura de configuración.
  await inspectNFT(contract);
  // Solo entregar un cliente con los roles contrastados.
  return contract;
}
/** Contrasta el resultado decodificado de Soroban con la copia local. Rechaza diferencias y devuelve valores JSON exactos. */
export function decodeView(state:any,copy?:Copy) {
  // Solo XLM nativo y cuentas clásicas.
  if(state.asset!==Asset.native().contractId(Networks.TESTNET) || !StrKey.isValidEd25519PublicKey(state.admin) || !StrKey.isValidEd25519PublicKey(state.treasury)) throw Error("Configuración NFT no admitida");
  // Nunca aceptar dos roles con el mismo destino.
  if(state.admin===state.treasury) throw Error("Roles coincidentes");
  // Una obra solo puede resolver a una pieza y la tasa máxima es del diez por ciento.
  if(!Array.isArray(state.piece) || state.piece.length>1 || !Number.isInteger(state.rate) || state.rate<0 || state.rate>1000) throw Error("Estado inesperado");
  // El contrato consulta Base::owner_of en la misma invocación.
  const piece=state.piece[0],owner=state.owner??null;
  // Nunca derivar el destino de la comisión del formulario.
  const config={admin:state.admin as string,treasury:state.treasury as string,rate:state.rate as number};
  // Autorización aún no registrada.
  if(!piece && !owner) return {...config,owner:null,piece:null};
  // Proteger atribución.
  if(!piece || !copy || piece.artist!==copy.artist || Buffer.from(piece.work).toString("hex")!==copy.id.replaceAll("-","")) throw Error("Obra o artista distintos");
  // Recalcular sobre el texto original de PostgreSQL.
  const hash=digest(copy.metadata);
  // No mostrar estados incompatibles con los enteros y las banderas del contrato.
  if(typeof piece.closed!=="boolean"||!Number.isSafeInteger(piece.revision)||piece.revision<0||piece.revision>4294967295||!Number.isInteger(piece.bps)||piece.bps<0||piece.bps>1000) throw Error("Condiciones inválidas");
  // No confiar en una URI arbitraria.
  if(Buffer.from(piece.digest).toString("hex")!==hash || piece.uri!=="urn:sha256:"+hash) throw Error("Metadatos alterados");
  // Bloquear ofertas obsoletas.
  if(piece.minted!==!!owner || (owner!==null && typeof owner!=="string") || typeof piece.price!=="bigint" || piece.price<0n || piece.price>9223372036854775807n || (piece.price>0n && !piece.minted) || (piece.price>0n && (owner!==piece.artist || piece.closed))) throw Error("Titular u oferta incoherente");
  // Solo campos de negocio, sin dar autoridad al cliente.
  return {...config,owner:owner as string|null,piece:{minted:piece.minted as boolean,closed:piece.closed as boolean,price:String(piece.price),revision:piece.revision as number,bps:piece.bps as number}};
}
/** Contrasta ambos roles con la configuración pública local. Lanza error ante inversión o ausencia. */
export function checkRoles(state:{admin:string;treasury:string}){
  // Estas direcciones se determinan antes del despliegue, nunca desde el formulario.
  if(state.admin!==process.env.MUSEA_NFT_ADMIN||state.treasury!==process.env.MUSEA_NFT_TREASURY) throw Error("Roles NFT inesperados");
}
/** Recibe contrato verificado y copia opcional. Devuelve la lectura de un ledger de Testnet o rechaza si hay que restaurar datos. */
export async function inspectNFT(contract:Contract,copy?:Copy) {
  // Origen público sintético de consulta sin autorización, nunca firma ni envía.
  const source=new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF","0");
  // XDR de simulación, no una orden de compra.
  const tx=new TransactionBuilder(source,{fee:"100",networkPassphrase:Networks.TESTNET})
    // El ID cero sirve para leer solo configuración.
    .addOperation(contract.call("view",nativeToScVal(copy?.token??0,{type:"u32"}))).setTimeout(60).build();
  // Una sola lectura obtiene metadatos, titularidad y oferta coherentes.
  const simulation=await rpc.simulateTransaction(tx);
  // Nunca restaurar entradas ni pagar costes automáticamente.
  if(!Api.isSimulationSuccess(simulation) || Api.isSimulationRestore(simulation) || !simulation.result) throw Error("Lectura NFT no disponible");
  // Incluir altura de lectura para distinguir una consulta de una prueba de finalidad.
  const state=decodeView(scValToNative(simulation.result.retval),copy);
  // Revalidar incluso tras una lectura anterior correcta.
  checkRoles(state);
  // Adjuntar el ledger que observó el nodo.
  return {...state,ledger:simulation.latestLedger};
}
