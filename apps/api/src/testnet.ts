// Política de lectura de cuentas clásicas. Esta comprobación por sí sola no autentica.
// Delegar al SDK la identificación de red y validación de la dirección.
import { Networks, StrKey } from "@stellar/stellar-sdk/base";
// Campos de Horizon que determinan la autoridad del firmante.
type Account = {
  // Cuenta consultada.
  account_id: string;
  // Claves y peso de cada participante.
  signers: {key:string; type:string; weight:number}[];
  // Umbrales por nivel de operación.
  thresholds: {low_threshold:number; med_threshold:number; high_threshold:number};
};
/** Recibe clave pública e informe de Horizon. Exige una cuenta clásica con una sola clave maestra operativa. */
export function simple(address: string, account: Account): boolean {
  // Rechazar otros tipos de dirección y respuestas cruzadas.
  if (!StrKey.isValidEd25519PublicKey(address) || account?.account_id !== address) return false;
  // Una firma individual no acredita control de una cuenta multifirma.
  if (!Array.isArray(account.signers) || account.signers.length !== 1) return false;
  // Inspeccionar la única clave restante.
  const [master] = account.signers;
  // Excluir delegación y claves maestras desactivadas o con peso personalizado.
  if (master?.type !== "ed25519_public_key" || master.key !== address || master.weight !== 1) return false;
  // No inferir umbrales ausentes.
  const t = account.thresholds;
  // Aceptar únicamente valores alcanzables por esa clave.
  return [t?.low_threshold,t?.med_threshold,t?.high_threshold].every(n => n === 0 || n === 1);
}
/** Consulta la dirección pública en el servidor fijo. Devuelve elegibilidad o propaga indisponibilidad para bloquear acciones. */
export async function onTestnet(address: string): Promise<boolean> {
  // Validar antes de construir la ruta.
  if (!StrKey.isValidEd25519PublicKey(address)) return false;
  // Nunca aceptar un endpoint indicado por el cliente.
  const base = "https://horizon-testnet.stellar.org";
  // Evitar redirecciones y acotar el tiempo total.
  const options = {redirect:"error",signal:AbortSignal.timeout(6000)} as const;
  // Consultar identidad de red antes de enviar la dirección.
  const root = await fetch(base, options);
  // Fallar de forma cerrada si la red no coincide.
  if (!root.ok || (await root.json() as {network_passphrase:string}).network_passphrase !== Networks.TESTNET) throw new Error("Testnet no verificable");
  // Lectura pública sin XDR ni operaciones de escritura.
  const response = await fetch(base+"/accounts/"+address, options);
  // Una dirección sin cuenta en Testnet no basta.
  if (response.status === 404) return false;
  // No utilizar datos antiguos como sustituto.
  if (!response.ok) throw new Error("Horizon no disponible");
  // Inspeccionar firmantes y umbrales actuales.
  return simple(address,await response.json() as Account);
}
