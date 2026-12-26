// Historial privado y recibo imprimible. El mensaje se presenta como texto fuera del documento impreso.
// Gestionar lecturas privadas, paginación y envío explícito.
import {useEffect,useState,type SubmitEvent} from "react";
// Verificar el contexto antes de enviar un mensaje.
import {checkWallet} from "./varial";
// Campos mínimos del listado.
type Row={id:string;artwork:string;title:string;artist:string;donor:string;xlm:string;date:string;sent:boolean;canWrite:boolean;hasMessage?:boolean};
// Datos adicionales solo para participantes.
type Detail=Row & {payer:string;recipient:string;hash:string;ledger:string;fee:string;network:string;message:string|null};
// Un cursor nulo indica el final del historial.
type Page={items:Row[];next:string|null};
// Solicitar acceso mediante la cookie HttpOnly del sitio.
const headers={"X-Musea":"1"};
/** Recibe ruta relativa y señal de cancelación. Devuelve JSON autorizado o rechaza el acceso. */
async function read<T>(path:string,signal:AbortSignal):Promise<T> {
  // No conservar respuestas privadas en cachés HTTP.
  const response=await fetch("/api/receipts"+path,{headers,signal,cache:"no-store"});
  // Proteger por igual recursos ajenos e inexistentes.
  if(!response.ok) throw Error("Sin acceso");
  // Consumir únicamente respuestas correctas.
  return response.json();
}
/** Sin parámetros. Devuelve el selector privado de pagos enviados y recibidos. */
export function History() {
  // Comenzar por los pagos realizados.
  const [direction,setDirection]=useState("sent");
  return <section className="history">
    {/* El perfil público no monta esta sección. */}
    <h2>Mis donaciones</h2>
    {/* Reiniciar la lista con pagos propios. */}
    <button aria-pressed={direction==="sent"} onClick={()=>setDirection("sent")}>Realizadas</button>
    {/* Mostrar ingresos del artista actual. */}
    <button aria-pressed={direction==="received"} onClick={()=>setDirection("received")}>Recibidas</button>
    {/* La clave evita mezclar páginas de filtros distintos. */}
    <List key={direction} direction={direction}/>
  </section>;
}
/** Recibe sentido del movimiento. Devuelve enlaces privados paginados por ledger y UUID. */
function List({direction}:{direction:string}) {
  // Acumular solo las páginas ya cargadas.
  const [rows,setRows]=useState<Row[]>([]);
  // Primera consulta sin cursor.
  const [cursor,setCursor]=useState("");
  // Guardar la referencia opaca entregada por la API.
  const [next,setNext]=useState<string|null>(null);
  // Separar ausencia de pagos y error.
  const [state,setState]=useState("loading");
  /** Al cambiar de página solicita resultados y devuelve una función que cancela la petición anterior. */
  useEffect(()=>{
    // Evitar lecturas después de cerrar sesión.
    const controller=new AbortController();
    // Desactivar paginación durante la consulta.
    setState("loading");
    // No incluir datos del titular.
    const query="?direction="+direction+(cursor?"&cursor="+encodeURIComponent(cursor):"");
    // Recibir únicamente movimientos del participante.
    read<Page>(query,controller.signal).then(page=>{
      // Ignorar respuestas de otra pestaña de historial.
      if(controller.signal.aborted) return;
      // Agregar al avanzar, reemplazar al abrir.
      setRows(old=>cursor?[...old,...page.items]:page.items);
      // Habilitar lectura de la página siguiente.
      setNext(page.next);setState("ready");
    // Una cancelación normal no representa un error.
    }).catch(()=>{if(!controller.signal.aborted)setState("error");});
    // Liberar la consulta al desmontar.
    return ()=>controller.abort();
  },[direction,cursor]);
  return <>
    {/* El enlace conserva la referencia al volver a iniciar sesión. */}
    {rows.map(row=><div key={row.id}>
      {/* El comprobante privado está disponible para ambos participantes. */}
      <a className="movement" href={"/recibos/"+row.id}>
      {/* Identificar obra, contraparte y cierre del ledger. */}
      <span>{row.title} · {row.sent?"Para "+row.artist:"De "+row.donor}<br/><time dateTime={row.date}>{new Date(row.date).toLocaleString()}</time></span>
      {/* Importe decimal exacto desde la API. */}
      <strong>{row.xlm} XLM</strong>
      </a>
      {/* Cada pago válido conserva su propia oportunidad de escribir aunque haya pagos más recientes. */}
      {row.canWrite && <a href={"/recibos/"+row.id+"#mensaje"}>Escribir al artista</a>}
      {/* El artista puede abrir el texto directamente desde sus donaciones recibidas. */}
      {row.hasMessage && (row.sent?<a href={"/recibos/"+row.id+"#mensaje"}>Ver mensaje enviado</a>:<Inbox id={row.id}/>)}
    </div>)}
    {/* Mostrar el progreso de red. */}
    {state==="loading" && <p role="status">Consultando historial…</p>}
    {/* No confundir fallo con lista vacía. */}
    {state==="error" && <p role="alert">No pudimos cargar tu historial. Revisa la sesión y recarga.</p>}
    {/* Excluir intenciones pendientes. */}
    {state==="ready" && !rows.length && <p>Todavía no hay donaciones confirmadas en esta sección.</p>}
    {/* Continuar desde la última fila visible. */}
    {state==="ready" && next && <button onClick={()=>setCursor(next)}>Ver más recibos</button>}
  </>;
}
/** Recibe el identificador de un recibo del artista. Solo consulta el texto al solicitarlo y lo descarta al ocultarlo. */
function Inbox({id}:{id:string}) {
  // No conservar mensajes en el listado de la API ni en el almacenamiento local.
  const [message,setMessage]=useState<string|null>(null);
  // Diferenciar una lectura en curso de un fallo de autorización.
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  /** Sin argumentos. Lee la vista individual con la sesión actual o cierra la vista previa. */
  async function toggle() {
    // Ocultar descarta el texto y permite volver a comprobar la autorización al reabrir.
    if(message!==null){setMessage(null);return;}
    // Evitar dos peticiones simultáneas.
    setBusy(true);setError(false);
    try {
      // La API vuelve a verificar que la sesión pertenece a un participante.
      const row=await read<Detail>("/"+id,AbortSignal.timeout(10000));
      // Solo el receptor utiliza la vista previa de entradas.
      if(row.sent || row.message===null) throw Error("Mensaje no disponible");
      // React escapa el contenido al representar la cadena.
      setMessage(row.message);
    } catch {
      // No revelar el contenido de errores internos.
      setError(true);
    } finally {
      // Liberar el control incluso si la sesión caducó.
      setBusy(false);
    }
  }
  return <div className="inbox">
    {/* Anunciar el estado del panel de texto privado. */}
    <button disabled={busy} aria-expanded={message!==null} onClick={toggle}>{message===null?"Leer mensaje recibido":"Ocultar mensaje"}</button>
    {/* Tratar el texto como datos sin interpretar HTML. */}
    {message!==null && <p className="private-note">{message}</p>}
    {/* Si cambió la sesión solicitar una nueva lectura. */}
    {error && <p role="alert">No se pudo leer el mensaje. Revisa tu sesión.</p>}
  </div>;
}
/** Recibe UUID y dirección activa. Devuelve comprobante y conversación privada de una sola intervención. */
export function Receipt({id,wallet}:{id:string;wallet:string}) {
  // Mantener el dato privado solo en memoria.
  const [row,setRow]=useState<Detail|null>(null);
  // Diferenciar el acceso rechazado de la espera inicial.
  const [failed,setFailed]=useState(false);
  // Forzar nueva consulta tras insertar o detectar un mensaje previo.
  const [version,setVersion]=useState(0);
  /** Solicita el comprobante al abrir o publicar. Al desmontar cancela cualquier respuesta pendiente. */
  useEffect(()=>{
    // Cancelar al cambiar de titular.
    const controller=new AbortController();
    // Confirmar que la sesión actual coincide con un participante.
    read<Detail>("/"+id,controller.signal).then(value=>{
      // Evitar mostrar datos tras un cambio entre pestañas.
      if(wallet!==value.payer && wallet!==value.recipient) throw Error("Cambio de cuenta");
      // Mostrar la versión persistida.
      if(!controller.signal.aborted)setRow(value);
    // No revelar por qué se deniega el acceso.
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    // Liberar al salir.
    return ()=>controller.abort();
  },[id,wallet,version]);
  // Tras la lectura asíncrona ya existe el destino del enlace del historial.
  useEffect(()=>{
    // Situar la vista en el formulario o el mensaje solicitado expresamente.
    if(row && location.hash==="#mensaje") document.getElementById("mensaje")?.scrollIntoView();
  },[row]);
  // No exponer detalles privados.
  if(failed) return <p role="alert">Recibo no disponible para esta sesión.</p>;
  // Esperar la validación.
  if(!row) return <p role="status">Consultando recibo…</p>;
  // El enlace solo apunta al verificador de Testnet.
  const url="https://horizon-testnet.stellar.org/transactions/"+row.hash;
  return <>
    {/* Facilitar el acceso al formulario desde la parte superior de cualquier recibo elegible. */}
    {row.canWrite && <a href="#mensaje">Escribir al artista</a>}
    {/* Este es el único contenido imprimible de la página. */}
    <article className="receipt">
      {/* Identificar el comprobante. */}
      <h1>Musea · Recibo de donación</h1>
      {/* No confundir con un pago en dinero real. */}
      <p>Confirmada · Stellar {row.network} · XLM de prueba</p>
      {/* El artista recibe el importe íntegro. */}
      <h2>{row.xlm} XLM</h2>
      {/* Vincular la obra conservando el título registrado. */}
      <p>Obra · <a href={"/obras/"+row.artwork}>{row.title}</a></p>
      {/* Mostrar la cuenta completa de origen. */}
      <p>Donador · {row.donor}<br/><code>{row.payer}</code></p>
      {/* Mostrar la cuenta completa de destino. */}
      <p>Artista · {row.artist}<br/><code>{row.recipient}</code></p>
      {/* Usar el cargo real del ledger. */}
      <p>Comisión de red · {row.fee} XLM<br/>Comisión de Musea · 0 XLM</p>
      {/* Fecha UTC independiente del dispositivo. */}
      <p>Fecha de confirmación · {new Date(row.date).toISOString()}<br/>Ledger · {row.ledger}</p>
      {/* La huella identifica la operación confirmada. */}
      <p>Hash · <code>{row.hash}</code></p>
      {/* Imprimir la URL completa incluso en papel. */}
      <p>Verificación en Horizon Testnet<br/><a target="_blank" rel="noreferrer" href={url}>{url}</a></p>
    </article>
    {/* El navegador ofrece el destino PDF sin enviar información a terceros. */}
    <button onClick={()=>window.print()}>Imprimir o guardar como PDF</button>
    {/* React escapa texto de usuario sin HTML ni Markdown. */}
    {row.message!==null?<section id="mensaje"><h2>Mensaje privado del donador</h2><p className="private-note">{row.message}</p></section>
      :row.canWrite && <Message id={id} wallet={wallet} reload={()=>setVersion(n=>n+1)}/>}
  </>;
}
/** Recibe recibo, identidad y actualización. Devuelve formulario de un solo mensaje opcional. */
function Message({id,wallet,reload}:{id:string;wallet:string;reload:()=>void}) {
  // Conservar el borrador solo en memoria.
  const [text,setText]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  // Contar puntos de código como PostgreSQL, incluso emojis.
  const size=[...text].length;
  /** Recibe envío del formulario. Comprueba la cuenta y publica texto local, sin firma ni comisión. */
  async function send(event:SubmitEvent<HTMLFormElement>) {
    // No incluir el mensaje en la URL.
    event.preventDefault();
    // Evitar envíos inválidos.
    if(busy || !text.trim() || size>500) return;
    // Evitar doble clic.
    setBusy(true);setError("");
    try {
      // Exigir la misma cuenta activa en Testnet.
      await checkWallet(wallet);
      // La sesión determina los dos participantes.
      const response=await fetch("/api/receipts/"+id+"/message",{method:"POST",headers:{...headers,"X-Wallet":wallet,"Content-Type":"application/json"},body:JSON.stringify({message:text})});
      // Si ganó otra pestaña, recuperar el texto original.
      if(!response.ok && response.status!==409) throw Error();
      // Mostrar únicamente la copia persistida.
      reload();
    } catch {
      // No volver a enviar automáticamente.
      setBusy(false);setError("No pudimos confirmar el mensaje. Revisa la sesión y recarga el recibo.");
    }
  }
  return <form id="mensaje" className="note-form" onSubmit={send}>
    {/* Solo disponible para un pago confirmado de diez XLM o más. */}
    <h2>Escribir al artista</h2>
    {/* Explicar privacidad antes de enviar. */}
    <p>Solo ustedes dos podrán leerlo en Musea. Se envía una vez y no se puede editar. No aparece en la cadena ni en el PDF.</p>
    {/* Entrada de texto plano. */}
    <label>Mensaje privado<textarea value={text} rows={5} onChange={event=>setText(event.target.value)}/></label>
    {/* Mostrar el mismo límite que valida el servidor. */}
    <p>{size} / 500 caracteres</p>
    {/* El servidor vuelve a comprobar el importe y la unicidad. */}
    <button disabled={busy || !text.trim() || size>500}>Enviar mensaje</button>
    {/* No incluir el contenido en avisos. */}
    {error && <p role="alert">{error}</p>}
  </form>;
}
