// Controla la prueba manual de la extensión Varial en el navegador de Oscar.
// Nombre global histórico del paquete UMD de Varial.
const sdk = window.freighterApi;
// Único identificador de red permitido.
const networkPassphrase = "Test SDF Network ; September 2015";
// Zona de anuncios accesibles.
const info = document.querySelector("#info");
// Vista previa sin HTML dinámico.
const text = document.querySelector("#message");
// Control que requiere una segunda acción explícita.
const sign = document.querySelector("#sign");
// La dirección solo vive en la pestaña.
let address;

/** Recibe ruta y objeto. Devuelve JSON local, o rechaza si el ensayo ya expiró. */
async function post(path, body) {
  // El origen queda fijado por el navegador.
  const r = await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  // No confiar en una respuesta fallida.
  if (!r.ok) throw new Error();
  // Esperar a que se lea el mensaje completo.
  return r.json();
}
/** Sin argumentos. Rechaza cualquier red o dirección distinta de la elegida. */
async function check() {
  // Consultar la extensión y no una configuración declarada en la página.
  const net = await sdk.getNetwork();
  // Volver a leer la selección antes y después de firmar.
  const account = await sdk.getAddress();
  // Impedir cambios de contexto.
  if (net.error || net.networkPassphrase !== networkPassphrase || account.error || account.address !== address) throw new Error();
}
/** Clic sin datos. Solicita acceso y presenta el texto, sin iniciar la firma. */
document.querySelector("#connect").onclick = async () => {
  // Invalidar la selección previa.
  sign.disabled = true;
  try {
    // Varial pide permiso para compartir la dirección pública.
    const access = await sdk.requestAccess();
    // Cancelar si la extensión deniega el acceso.
    if (access.error || !access.address) throw new Error();
    // Retener solo la dirección.
    address = access.address;
    // Filtrar Testnet antes de solicitar el mensaje.
    await check();
    // Mostrar texto literal al firmante.
    text.textContent = (await post("/message",{address})).message;
    // Invitar a revisar el contexto.
    info.textContent = "Comprueba la cuenta, el origen y la red.";
    // Habilitar únicamente la firma de un mensaje.
    sign.disabled = false;
  } catch {
    // Señalar el problema sin imprimir información privada.
    info.textContent = "Comprueba Varial, los permisos y la red Testnet.";
  }
};
/** Clic sin parámetros. Devuelve una promesa que finaliza tras verificar el mensaje. */
sign.onclick = async () => {
  // Evitar dos ventanas para el mismo nonce.
  sign.disabled = true;
  try {
    // Confirmar que la selección sigue siendo la original.
    await check();
    // Sin XDR, importe ni orden de envío.
    const result = await sdk.signMessage(text.textContent,{address,networkPassphrase});
    // Verificar también el firmante informado.
    if (result.error || result.signerAddress !== address || !result.signedMessage) throw new Error();
    // Detectar un cambio mientras estaba abierta la extensión.
    await check();
    // La extensión puede entregar Base64 o bytes en versiones anteriores.
    const raw = result.signedMessage;
    // Uniformar el transporte de la firma.
    const signature = typeof raw === "string" ? raw : btoa(String.fromCharCode(...raw));
    // El servidor verifica texto original y alterado.
    const {valid} = await post("/check",{signature});
    // Mostrar solo el veredicto.
    info.textContent = valid ? "SEP-53 verificado" : "Firma incompatible. No se inició sesión.";
  } catch {
    // Reiniciar siempre con otro nonce.
    info.textContent = "Firma cancelada, caducada o cuenta distinta. Vuelve a conectar.";
  }
};
