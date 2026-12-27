// Prepara una sola invocación Testnet. Separa simulación, firma y envío voluntario.
// Tipos y XDR oficiales.
import {Address,Contract,Keypair,Networks,Transaction,TransactionBuilder,nativeToScVal} from "@stellar/stellar-sdk/base";
// Simulación de recursos y consulta de resultados.
import {Server,Api,assembleTransaction} from "@stellar/stellar-sdk/rpc";
// La clave sigue en Varial.
import {signTransaction} from "@stellar/varial-sdk";
// Revalidar antes y después del diálogo.
import {checkWallet} from "./varial";
// Lista cerrada de funciones invocables.
export type Action="attest"|"mint"|"list"|"cancel"|"buy";
// Configuración contrastada por la API.
export type Market={enabled:true;contract:string;admin:string;treasury:string;rate:number;ledger:number;owner:string|null;
  // Copia obligatoria para preparar transacciones.
  copy:{token:number;id:string;metadata:string;artist:string;author:string};hash:string;
  // Stroops como texto exacto.
  piece:null|{minted:boolean;closed:boolean;revision:number;price:string;bps:number}};
// Sin selección dinámica de red.
export const network=new Server("https://soroban-testnet.stellar.org",{timeout:15000});
/** Recibe XLM en notación decimal y devuelve stroops dentro del rango clásico o rechaza. */
export function price(text:string){
  // Evitar exponentes y redondeos.
  if(!/^\d{1,12}(\.\d{1,7})?$/.test(text)) throw Error("Usa hasta siete decimales.");
  // Completar fracción a escala fija.
  const [whole,part=""]=text.split(".");
  // Nunca pasar por coma flotante.
  const amount=BigInt(whole!+part.padEnd(7,"0"));
  // Igual que el contrato.
  if(amount<1n||amount>9223372036854775807n) throw Error("Precio fuera de rango.");
  // Unidad mínima.
  return amount;
}
/** Recibe stroops y puntos básicos. Devuelve comisión truncada y resto íntegro para el artista. */
export function split(amount:bigint,bps:number){
  // Reproducir la división entera de Rust.
  const fee=amount*BigInt(bps)/10000n;
  // No restar la tarifa de red al vendedor.
  return {fee,net:amount-fee};
}
/** Convierte identificador, revisión o tarifa al entero del ABI. */
const u32=(n:number)=>nativeToScVal(n,{type:"u32"});
/** Recibe hexadecimal sin separadores y devuelve bytes Soroban. */
function bytes(hex:string){
  // Cada par representa un octeto.
  return nativeToScVal(Uint8Array.from(hex.match(/../g)!,pair=>parseInt(pair,16)));
}
/** Recibe estado, acción, firmante y precio. Devuelve la única operación autorizable. */
export function invocation(m:Market,action:Action,wallet:string,amount:bigint){
  // Fijar destino y pieza.
  const c=new Contract(m.contract),id=u32(m.copy.token);
  // Asociar UUID y creador sin memo.
  if(action==="attest") return c.call(action,id,bytes(m.copy.id.replaceAll("-","")),new Address(m.copy.artist).toScVal(),bytes(m.hash));
  // Exigir exactamente la copia revisada.
  if(action==="mint") return c.call(action,id,bytes(m.hash));
  // Las demás acciones requieren registro previo.
  const p=m.piece!;
  // Evitar cancelar otra versión.
  if(action==="cancel") return c.call(action,id,u32(p.revision));
  // ABI del activo nativo.
  const value=nativeToScVal(amount,{type:"i128"});
  // Congelar tarifa vigente.
  if(action==="list") return c.call(action,id,value,u32(m.rate),u32(p.revision));
  // Sin sustituciones.
  if(action!=="buy"||amount!==BigInt(p.price)) throw Error("Oferta distinta.");
  // El comprador autoriza ambos pagos internos.
  return c.call(action,id,new Address(wallet).toScVal(),value,u32(p.bps),u32(p.revision));
}
/** Recibe términos visibles. Devuelve transacción sin firma con coste máximo o rechaza simulación insegura. */
export async function simulate(m:Market,action:Action,wallet:string,amount:bigint){
  // Exigir Testnet activa.
  await checkWallet(wallet);
  // Segunda barrera.
  if((await network.getNetwork()).passphrase!==Networks.TESTNET) throw Error("Red incorrecta.");
  // Secuencia reciente de la cuenta clásica.
  const source=await network.getAccount(wallet);
  // Tarifa base por una operación.
  const raw=new TransactionBuilder(source,{fee:"100",networkPassphrase:Networks.TESTNET})
    // Tres minutos para revisión.
    .addOperation(invocation(m,action,wallet,amount)).setTimeout(180).build();
  // Sin firma ni envío.
  const sim=await network.simulateTransaction(raw);
  // No autorizar restauraciones implícitas adicionales.
  if(!Api.isSimulationSuccess(sim)||Api.isSimulationRestore(sim)||!sim.result) throw Error("Simulación rechazada.");
  // Incluir recursos y árbol de autorización.
  // Solo la cuenta de origen puede autorizar. No solicitar firmas de terceros o permisos delegados.
  if(!sim.result.auth.length||sim.result.auth.some(entry=>entry.credentials.type!=="sorobanCredentialsSourceAccount")) throw Error("Autorización externa inesperada.");
  const tx=assembleTransaction(raw,sim).build();
  // Exponer importes antes del consentimiento.
  return {tx,action,amount,resource:sim.minResourceFee};
}
/** Recibe sobre y devuelve hash de la red, sin incluir firmas. */
export const fingerprint=(tx:Transaction)=>Array.from(tx.hash(),b=>b.toString(16).padStart(2,"0")).join("");
/** Pide firma personal del sobre revisado y devuelve transacción verificada en memoria o rechaza. */
export async function signNFT(tx:Transaction,wallet:string){
  // Detectar cambios de cuenta.
  await checkWallet(wallet);
  // Evitar firmar propuestas caducadas.
  if(tx.networkPassphrase!==Networks.TESTNET||Number(tx.timeBounds?.maxTime)*1000<=Date.now()) throw Error("Revisa la red y vigencia.");
  // Único diálogo solicitado.
  const result=await signTransaction(tx.toXDR(),{address:wallet,networkPassphrase:Networks.TESTNET});
  // Verificar contexto al volver.
  await checkWallet(wallet);
  // No enviar al cancelar.
  if(result.error||result.signerAddress!==wallet||!result.signedTxXdr) throw Error("Firma rechazada.");
  // Leer el sobre con la misma red.
  const signed=TransactionBuilder.fromXDR(result.signedTxXdr,Networks.TESTNET);
  // Nunca confiar solo en la extensión.
  if(!(signed instanceof Transaction)||fingerprint(signed)!==fingerprint(tx)||signed.signatures.length!==1||!Keypair.fromPublicKey(wallet).verify(tx.hash(),signed.signatures[0]!.signature)) throw Error("Firma o contenido inesperados.");
  // El envío requiere otro clic.
  return signed;
}
