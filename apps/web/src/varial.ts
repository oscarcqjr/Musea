// Adaptador de lectura y firma. Conectar permite conocer la dirección, nunca demuestra su control.
// Usar la interfaz oficial de la extensión.
import { signMessage, getNetwork, getAddress, requestAccess, isConnected } from "@stellar/varial-sdk";
// Identificador exacto de Stellar Testnet.
export const testnet = "Test SDF Network ; September 2015";
/** Recibe una dirección ya validada y devuelve su resumen para etiquetas, nunca para confirmaciones. */
export function shortAddress(address: string) {
  // Conservar ambos extremos visibles.
  return address.slice(0,6)+"…"+address.slice(-6);
}
/** Compara dirección esperada y red actual. Termina sin valor o lanza un error si cambia el contexto. */
export async function checkWallet(expected: string) {
  // Consultar red activa en lugar de confiar en su nombre visible.
  const network = await getNetwork();
  // Bloquear cualquier otra red.
  if (network.error || network.networkPassphrase !== testnet) throw new Error("Selecciona Stellar Testnet en Varial.");
  // Leer la cuenta autorizada en este sitio.
  const account = await getAddress();
  // Evitar actuar con datos de una cuenta anterior.
  if (account.error || account.address !== expected) throw new Error("La cuenta cambió. Vuelve a conectar.");
}
/** Sin argumentos. Solicita acceso por iniciativa del usuario y devuelve la dirección pública de Testnet. */
export async function connectWallet() {
  // Detectar si la extensión responde.
  const extension = await isConnected();
  // El feed no requiere extensión.
  if (!extension.isConnected || extension.error) throw new Error("Instala o desbloquea Varial para conectar.");
  // La persona decide si comparte la dirección.
  const access = await requestAccess();
  // El servidor debe comprobar el checksum y los firmantes.
  if (access.error || !/^G[A-Z2-7]{55}$/.test(access.address)) throw new Error("Se requiere una cuenta clásica autorizada.");
  // Confirmar dirección y red después del diálogo.
  await checkWallet(access.address);
  // No emitir ni guardar una sesión desde el navegador.
  return access.address;
}

/** Recibe la dirección y el mensaje revisado. Entrega firma Base64 o rechaza cancelaciones y cambios de contexto. */
export async function sign(address:string,message:string) {
  // Verificar la selección antes de abrir la ventana de Varial.
  await checkWallet(address);
  // Firmar únicamente el mensaje literal en Testnet. No hay transacción, importe, comisión ni envío.
  const result=await signMessage(message,{address,networkPassphrase:testnet});
  // Exigir coincidencia del firmante incluso si la extensión cambió de cuenta durante el diálogo.
  if(result.error || !result.signedMessage || result.signerAddress!==address) throw Error("Firma cancelada o cuenta distinta.");
  // Bloquear un cambio posterior a la autorización.
  await checkWallet(address);
  // El SDK admite Base64 o una secuencia de bytes según la versión de la extensión.
  const raw=result.signedMessage;
  // No persistir ni registrar la firma.
  return typeof raw==="string" ? raw : btoa(String.fromCharCode(...raw));
}
