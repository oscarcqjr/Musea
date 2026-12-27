// Donación directa desde la ficha. Solo una acción explícita puede firmar y otra autoriza el envío.
// Ofrecer lectura independiente del historial de Horizon.
import {Verification} from "./Verification";
// Gestionar recuperación tras recarga y bloqueo de controles.
import {useEffect,useState} from "react";
// La firma permanece en memoria hasta enviar o cancelar.
import {authorize,submit,type Payment} from "./payment";
// Comprobar cuenta y red antes de modificar el estado.
import {checkWallet} from "./varial";
/** Recibe ruta relativa, contexto y cuerpo opcional. Devuelve intención propia o null y rechaza errores. */
async function api(path:string,wallet:string,body?:object):Promise<Payment|null> {
  // No modificar nada tras cambiar la selección de Varial.
  if(body) await checkWallet(wallet);
  // Las lecturas no envían pagos.
  const r=await fetch("/api/donation-intents"+path,{method:body?"POST":"GET",
    // El servidor comprueba origen y sesión.
    headers:{"X-Musea":"1","X-Wallet":wallet,"Content-Type":"application/json"},
    // Nunca enviar XDR firmado a Musea.
    body:body?JSON.stringify(body):null,signal:AbortSignal.timeout(30000)});
  // Traducir fallos HTTP sin imprimir cuerpos arbitrarios.
  if(!r.ok) {
    // Las respuestas genéricas pueden no ser JSON.
    const info=await r.json().catch(()=>null);
    throw Error(info?.error??(r.status===400?"Usa de 0.1 a 100 XLM y hasta siete decimales.":"Revisa la sesión y recarga para consultar el estado."));
  }
  // Sin una intención abierta la ficha recibe null.
  const value=await r.json() as Payment|null;
  // No mostrar datos de otro titular.
  if(value && value.payer!==wallet) throw Error("Cambió el titular de la sesión.");
  return value;
}
// No presentar el envío como pago confirmado.
const states:Record<string,string>={ready:"Revisa antes de firmar",pending:"Pendiente de verificación",cancelled:"Cancelada sin envío",failed:"Fallida en Stellar. Puede haberse cobrado la comisión.",expired:"Vencida sin confirmación. Comprueba el hash antes de repetir."};
/** Recibe dirección activa y UUID de obra. Devuelve el formulario, el estado pendiente o el acceso al comprobante de esta visita. */
export function Donation({payer,artwork}:{payer:string;artwork:string}) {
  // Reflejar solo el último estado devuelto por la API.
  const [item,setItem]=useState<Payment|null>(null);
  // Mantener el valor escrito como cadena decimal.
  const [amount,setAmount]=useState("0.1");
  // Deshabilitar acciones hasta haber recuperado cualquier pago pendiente.
  const [busy,setBusy]=useState(true);
  // No ofrecer otro pago tras un fallo de recuperación.
  const [loaded,setLoaded]=useState(false);
  // Comunicar errores y respuestas provisionales.
  const [notice,setNotice]=useState("");
  /** Al abrir la ficha recupera el hash desde PostgreSQL. La limpieza evita aplicar respuestas tardías. */
  useEffect(()=>{
    // No transmitir nada al montar ni al recargar.
    let active=true;
    /** Al volver con el historial del navegador, descartar la instantánea y recuperar el estado persistido. */
    function restore(event:PageTransitionEvent) {
      // Una página restaurada desde la caché podría conservar un aviso de éxito ya antiguo.
      if(event.persisted) location.reload();
    }
    // Vigilar la restauración sin repetir ninguna petición de pago.
    window.addEventListener("pageshow",restore);
    // Recuperar exclusivamente las intenciones activas.
    api("?artworkId="+encodeURIComponent(artwork),payer).then(value=>{
      // Permitir continuar solo con estado conocido.
      if(active){setItem(value && ["ready","pending"].includes(value.state)?value:null);setLoaded(true);}
    // No asumir que un error significa ausencia.
    }).catch(()=>{if(active)setNotice("Recarga para recuperar el estado del pago.");})
      // Liberar controles al concluir.
      .finally(()=>{if(active)setBusy(false);});
    // Ignorar promesas de una cuenta anterior.
    return ()=>{active=false;window.removeEventListener("pageshow",restore);};
  },[artwork,payer]);
  /** Recibe tarea iniciada por el usuario. Bloquea controles y anuncia errores sin exponer la firma. */
  async function run(action:()=>Promise<void>) {
    // Evitar doble clic.
    if(busy) return;
    // Comenzar operación visible.
    setBusy(true);setNotice("");
    // Esperar el resultado remoto.
    try {await action();}
    // Conservar la intención al fallar.
    catch(error){setNotice(error instanceof Error?error.message:"Recarga para comprobar el pago.");}
    // Habilitar la consulta manual.
    finally {setBusy(false);}
  }
  /** Sin argumentos. Prepara el importe introducido sin pedir firma ni enviar dinero. */
  async function create() {
    // La API resuelve destinatario y comisión.
    const next=await api("",payer,{artworkId:artwork,amount});
    // Impedir asociación cruzada.
    if(!next || next.artwork!==artwork) throw Error("Obra inesperada.");
    // Mostrar el importe real persistido incluso si otra pestaña preparó antes.
    setItem(next);
  }
  /** Recibe intención y transición. Guarda el estado del servidor y devuelve la respuesta comprobada. */
  async function step(t:Payment,action:"confirm"|"cancel"|"reserve") {
    // Mandar solo el hash que ya conoce el servidor.
    const next=await api("/"+t.id+"/"+action,payer,{hash:t.hash});
    // No aceptar otra transacción.
    if(!next || next.hash!==t.hash || next.artwork!==artwork) throw Error("Recarga para recuperar el estado.");
    // Mantener la evidencia tras cualquier reintento.
    setItem(next);
    return next;
  }
  /** Recibe los términos visibles. Solicita firma y consentimiento de envío por separado, sin reintentos. */
  async function pay(t:Payment) {
    // No firmar pagos pendientes.
    if(t.state!=="ready" || t.artwork!==artwork || t.payer!==payer) return;
    // Primer permiso personal en Varial.
    const xdr=await authorize(t);
    // Segundo permiso explícito tras firmar.
    if(!window.confirm(["¿Enviar ahora en Stellar Testnet?",t.xlm+" XLM a "+t.recipient,"Comisión máxima "+t.feeXlm+" XLM","Hash "+t.hash].join("\n"))) {
      // Descartar sin transmitir ni conservar el sobre.
      await step(t,"cancel");
      return;
    }
    // Solo una pestaña puede pasar a pendiente.
    const reserved=await step(t,"reserve");
    // No emitir tras conflicto, expiración o respuesta perdida.
    if(reserved.state!=="pending") return;
    // Volver a comprobar la red inmediatamente antes de enviar.
    await checkWallet(payer);
    // No emitir después del límite local.
    if(Date.now()>=Number(t.expires)*1000) throw Error("Ventana vencida. Consulta el estado.");
    // Mantener el diagnóstico separado de la confirmación.
    let message:string;
    // Único punto de transmisión autorizada.
    try {message=await submit(xdr);}
    // Un timeout puede ocultar una inclusión real.
    catch {message="Respuesta de red desconocida. No repitas el envío.";}
    // Mostrar lo recibido mientras se reconcilia.
    setNotice(message);
    // Solicitar verificación independiente incluso tras timeout.
    const result=await step(t,"confirm");
    // El recibo sustituye la respuesta provisional.
    if(result.state==="confirmed") setNotice("");
  }
  // El éxito de esta visita solo enlaza al recibo privado. Al reabrir no se restaura este aviso.
  if(item?.state==="confirmed") return <section className="donation">
    {/* Anunciar la confirmación obtenida de la API. */}
    <p role="status">Donación confirmada. Gracias por apoyar al artista.</p>
    {/* Mantener el comprobante y su mensaje en la vista individual. */}
    <button type="button" onClick={()=>location.assign("/recibos/"+item.id)}>Consultar recibo</button>
  </section>;
  // Derivar controles únicamente del estado persistido.
  const ready=item?.state==="ready",pending=item?.state==="pending";
  return <section className="donation" aria-label="Donación directa">
    {/* Distinguir fondos de prueba de XLM reales. */}
    <h2>Apoyar al artista · Testnet</h2>
    {/* La comisión de red se muestra aparte. */}
    <p>Pago directo en XLM de prueba. Musea cobra 0 XLM.</p>
    {/* Mostrar solo los términos y el estado de la operación en curso. */}
    {item && <>
      {/* No depender del color para comunicar estado. */}
      <h3>{states[item.state]}</h3>
      {/* Separar pago y coste. */}
      <p><strong>{item.xlm} XLM</strong> · Comisión máxima {item.feeXlm} XLM</p>
      {/* Comparar la dirección completa en Varial. */}
      <p>Origen<br/><code>{item.payer}</code></p>
      {/* El receptor corresponde al autor en el servidor. */}
      <p>Destinatario<br/><code>{item.recipient}</code></p>
      {/* Presentar maxTime localmente. */}
      <p>Vencimiento · {new Date(Number(item.expires)*1000).toLocaleString()}</p>
      {/* Permitir inspeccionar el vínculo sin secretos. */}
      <details><summary>Obra, memo y secuencia</summary>
        {/* Información pública del contexto. */}
        <p>Obra · {item.artwork}</p><p>Memo Hash · {item.memo}</p><p>Secuencia · {item.seq}</p>
      </details>
      {/* Disponible incluso si la respuesta de envío se pierde. */}
      <p>Hash · <code>{item.hash}</code></p>
      {/* Un 404 temprano no acredita un fallo. */}
      {!ready && item.state!=="cancelled" && <Verification hash={item.hash}/>}
      {/* Solo un clic inicia el diálogo. */}
      {ready && <button disabled={busy} onClick={()=>void run(()=>pay(item))}>Firmar en Varial</button>}
      {/* Cancelar antes de reservar el envío. */}
      {ready && <button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await step(item,"cancel");})}>Descartar</button>}
      {/* Reconciliar sin firmar otra vez. */}
      {pending && <button disabled={busy} onClick={()=>void run(async()=>{await step(item,"confirm");})}>Consultar estado sin reenviar</button>}
    </>}
    {/* Preparar solo cuando no existe una intención activa. */}
    {loaded && !ready && !pending && <>
      {/* No convertir el valor a punto flotante. */}
      <label>Importe en XLM · 0.1 a 100 <input inputMode="decimal" value={amount} onChange={event=>setAmount(event.target.value)} maxLength={11}/></label>
      {/* Separar preparación de autorización. */}
      <button disabled={busy} onClick={()=>void run(create)}>{item?"Preparar otra donación":"Preparar donación"}</button>
    </>}
    {/* Anunciar al lector de pantalla. */}
    <p role="status">{busy?"Consultando…":notice}</p>
  </section>;
}
