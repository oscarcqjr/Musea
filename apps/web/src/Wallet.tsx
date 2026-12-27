// Panel privado de Musea. Las páginas públicas siguen disponibles sin extensión ni sesión.
// Separar estado local, vigilancia y envío del formulario.
import {useEffect,useState,type SubmitEvent} from "react";
// Usar el adaptador exclusivo de Testnet.
import {connectWallet,checkWallet,shortAddress,sign,testnet} from "./varial";
// Reutilizar el contrato del catálogo.
import {artwork,read,type Artwork} from "./catalog";
// La sesión puede existir sin perfil.
type Me={wallet:string;profile:null|{id:string;name:string;bio:string}};
// Forzar comprobación de origen en peticiones externas al sitio.
const headers={"X-Musea":"1"};
/** Recibe ruta local, verbo, datos y contexto. Devuelve respuesta válida o un mensaje seguro. */
async function request(path:string,method:string,data?:FormData|object,wallet?:string) {
  // El navegador calcula el delimitador multipart.
  const files=data instanceof FormData;
  // Mantener la cookie HttpOnly dentro del navegador.
  const response=await fetch("/api/"+path,{method,headers:{...headers,
    // La dirección solo sirve para detectar discrepancias.
    ...(wallet?{"X-Wallet":wallet}:{}),...(!files && data?{"Content-Type":"application/json"}:{})},
    // Serializar solo metadatos JSON.
    body:files?data:data?JSON.stringify(data):null});
  // Diferenciar errores previsibles sin mostrar cuerpos del servidor.
  if(!response.ok) {
    const errors:Record<number,string>={400:"Revisa los campos.",401:"Sesión o firma caducada o inválida.",403:"Comprueba permisos y cuenta simple de Testnet.",413:"Archivo demasiado grande.",415:"Imagen inválida o demasiado grande.",429:"Demasiados intentos. Espera un minuto.",503:"Servicio no disponible. Inténtalo después."};
    // No tratar HTTP 4xx como éxito.
    throw Error(errors[response.status]??"No se pudo completar la solicitud.");
  }
  // Solo el consumidor que espera JSON lo decodifica.
  return response;
}
/** Sin argumentos. Solicita revocación y comunica cualquier fallo al usuario. */
async function revoke() {
  // El servidor borra la sesión y la cookie.
  await request("auth/logout","POST");
}
/** Sin argumentos. Pide consentimiento explícito para el mensaje del servidor y espera la creación de sesión. */
async function login() {
  // Solicitar dirección sin considerarla prueba.
  const wallet=await connectWallet();
  // Obtener un reto nuevo por intento.
  const {message,nonce}=await (await request("auth/challenge","POST",{wallet})).json();
  // Separar el vencimiento para validar la plantilla completa.
  const expires=message.split("\n")[5];
  // No firmar textos ajenos al inicio de sesión.
  if(!/^[a-f0-9]{64}$/.test(nonce) || !(Date.parse(expires)>Date.now()) || message!==["Musea | Iniciar sesión",location.origin,testnet,wallet,nonce,expires].join("\n")) throw Error("Desafío inesperado.");
  // Mostrar cuenta completa y origen.
  if(!window.confirm("Revisa el mensaje completo antes de firmar en Varial.\n\n"+message)) throw Error("Firma cancelada.");
  // Solo Varial tiene acceso a la clave.
  const signature=await sign(wallet,message);
  // La respuesta establece cookie si la prueba supera todas las verificaciones.
  await request("auth/verify","POST",{nonce,signature});
  // Recuperar el estado desde el servidor.
  location.reload();
}
/** Recibe el actualizador de identidad. Devuelve controles de sesión y edición. Limpia los observadores al desmontar. */
export function Wallet({onPayer,onProfile}:{onPayer:(wallet:string|null)=>void;onProfile:(id:string|null)=>void}) {
  // No guardar credenciales en almacenamiento web.
  const [me,setMe]=useState<Me|null>(null);
  // Precargar solo la obra propia de la ficha actual.
  const [work,setWork]=useState<Artwork|null>(null);
  // Mostrar estados y errores accesibles.
  const [notice,setNotice]=useState("");
  // Evitar doble envío.
  const [busy,setBusy]=useState(true);
  /** Al montar, restaura y supervisa la cuenta. Devuelve limpieza del temporizador. */
  // Comunicar solo la cuenta de un perfil verificado y retirarla al perder la sesión.
  // Compartir el UUID de sesión para mostrar el historial exclusivamente en el perfil propio.
  useEffect(()=>onProfile(me?.profile?.id??null),[me,onProfile]);
  useEffect(()=>onPayer(me?.profile?me.wallet:null),[me,onPayer]);
  useEffect(()=>{
    // Cancelar operaciones de una vista ya destruida.
    const controller=new AbortController();
    // Compartir cancelación entre lecturas.
    const {signal}=controller;
    // Impedir comprobaciones simultáneas.
    let active=false;
    /** Sin argumentos. Verifica sesión y wallet actuales sin abrir diálogos de firma. */
    async function refresh() {
      // Ignorar ciclos superpuestos.
      if(active || signal.aborted) return;
      // Reservar este ciclo.
      active=true;
      try {
        // Leer cookie solo mediante la API.
        const response=await fetch("/api/me",{headers,signal});
        // La navegación anónima es normal.
        if(response.status===401){setMe(null);setWork(null);return;}
        // Ante incertidumbre ocultar formularios.
        if(!response.ok) throw Error();
        // La identidad procede del servidor.
        const current:Me=await response.json();
        // Detectar cambio de cuenta o de red.
        try {await checkWallet(current.wallet);}
        catch {
          // No revocar desde una vista antigua.
          if(signal.aborted) return;
          // Bloquear la interfaz inmediatamente.
          setMe(null);
          // Invalidar la sesión incluso si se vuelve después a Testnet.
          await revoke();
          // Explicar el motivo.
          setNotice("Sesión cerrada por cambio de cuenta, red o permisos.");
          return;
        }
        // Evitar actualizaciones tras desmontar.
        if(signal.aborted) return;
        // Habilitar perfil únicamente con contexto válido.
        setMe(current);
        // Detectar ficha individual.
        const id=/^\/obras\/([a-f0-9-]+)\/?$/.exec(location.pathname)?.[1];
        // Mostrar edición solo para el autor visible.
        if(id && current.profile) {
          // Validar datos de la obra pública.
          const item=await read("artworks/"+id,artwork,signal);
          // El servidor repetirá la autorización en SQL.
          setWork(item.creator.id===current.profile.id?item:null);
        }
      } catch {
        // Fallar cerrado.
        if(!signal.aborted){setMe(null);setNotice("No se pudo comprobar la sesión. Recarga la página.");}
      } finally {
        // Liberar la vigilancia.
        active=false;
      }
    }
    // Activar controles tras la primera consulta.
    void refresh().finally(()=>{if(!signal.aborted)setBusy(false);});
    // Revisar también la expiración con la pestaña abierta.
    const timer=setInterval(refresh,10000);
    // Volver a evaluar al regresar desde la extensión.
    window.addEventListener("focus",refresh);
    // Liberar recursos y listeners.
    return ()=>{controller.abort();clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[]);
  /** Recibe operación asíncrona, evita doble clic y presenta el error sin datos sensibles. */
  async function run(action:()=>Promise<void>) {
    // Restablecer avisos anteriores.
    setBusy(true);setNotice("");
    // Esperar confirmación real.
    try {await action();}
    // Anunciar fallo.
    catch(error){setNotice(error instanceof Error?error.message:"Operación cancelada.");}
    // Permitir reintentar.
    finally {setBusy(false);}
  }
  /** Recibe envío nativo y selecciona perfil, publicación o edición. No devuelve datos. */
  function submit(event:SubmitEvent<HTMLFormElement>) {
    // No enviar datos por la URL.
    event.preventDefault();
    // Requerir una identidad comprobada.
    if(!me || busy) return;
    // Capturar antes de desactivar controles.
    const form=event.currentTarget, data=new FormData(form);
    /** Sin argumentos. Revisa contexto y espera persistencia antes de navegar. */
    void run(async()=>{
      // Revalidar antes de cada cambio.
      try {await checkWallet(me.wallet);}
      // Bloquear una sesión antigua.
      catch {setMe(null);await revoke();throw Error("Vuelve a conectar tu cuenta de Testnet.");}
      // Elegir método y serialización.
      const create=form.id==="publish",profile=form.id==="profile";
      // Solo editar la obra activa.
      const path=profile?"me":create?"artworks":"artworks/"+work?.id;
      // Omitir cualquier identificador de autor.
      const response=await request(path,create?"POST":"PATCH",create?data:Object.fromEntries(data),me.wallet);
      // Leer identificador nuevo o confirmación de edición.
      const id=await response.json();
      // Mostrar la versión persistida.
      location.assign(profile?"/artistas/"+id:"/obras/"+(create?id:work?.id));
    });
  }
  // Agrupar controles independientes del catálogo.
  return <section className={me?"studio connected":"studio"} aria-label="Cuenta de Testnet">
    {/* Anunciar cambios de estado. */}
    <p role="status">{notice}</p>
    {/* El clic solicita conexión y firma. */}
    {!me?<button className="access" disabled={busy} onClick={()=>void run(login)}>
      {/* El icono de cuenta acompaña la etiqueta explícita de Varial. */}
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
        {/* Cabeza y hombros en el mismo trazo que el capitel. */}
        <circle cx="12" cy="7.5" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>
      </svg>Conectar Varial
    </button>:<>
      {/* Resumir la dirección solo después de verificarla. */}
      <span>Testnet · {shortAddress(me.wallet)}</span>
      {/* Revocar en servidor antes de recargar. */}
      <button className="logout" disabled={busy} onClick={()=>void run(async()=>{await revoke();location.reload();})}>Cerrar sesión</button>
      {/* Presentar el alta antes de la primera publicación. */}
      <details open={!me.profile}><summary>{me.profile?"Editar perfil":"Crear perfil"}</summary>
        {/* Separar campos entre titulares. */}
        <form id="profile" onSubmit={submit} key={me.wallet}>
          {/* Nombre público. */}
          <label>Nombre<input required name="name" maxLength={80} defaultValue={me.profile?.name}/></label>
          {/* Biografía opcional. */}
          <label>Biografía<textarea name="bio" maxLength={800} defaultValue={me.profile?.bio}/></label>
          {/* Enviar únicamente los dos textos. */}
          <button disabled={busy}>Guardar perfil</button>
        </form>
      </details>
      {/* Acceder a publicaciones propias. */}
      {me.profile && <a href={"/artistas/"+me.profile.id}>Mi perfil y galería</a>}
      {/* Ofrecer alta y, en una ficha propia, edición. */}
      {me.profile && (work ? [null,work] : [null]).map(item=><details key={item?.id??"publish"}>
        {/* Identificar la acción. */}
        <summary>{item?"Editar esta obra":"Publicar obra"}</summary>
        {/* Compartir límites editoriales. */}
        <form id={item?"edit":"publish"} onSubmit={submit}>
          {/* Título obligatorio. */}
          <label>Título<input required name="title" maxLength={140} defaultValue={item?.title}/></label>
          {/* Texto opcional. */}
          <label>Descripción<textarea name="description" maxLength={2000} defaultValue={item?.description}/></label>
          {/* Descripción accesible obligatoria. */}
          <label>Texto alternativo<input required name="altText" maxLength={300} defaultValue={item?.altText}/></label>
          {/* La edición conserva la imagen. */}
          {!item && <>
            {/* El servidor verifica contenido real. */}
            <label>JPEG, PNG o WebP · 5 MiB · 4096 px por lado · 12 MP<input required type="file" name="image" accept="image/jpeg,image/png,image/webp"/></label>
            {/* Declaración sin marcar inicialmente. */}
            <label><input required type="checkbox" name="rights" value="true"/> Tengo derecho a publicar esta obra.</label>
          </>}
          {/* Enviar una sola operación. */}
          <button disabled={busy}>{item?"Guardar cambios":"Publicar"}</button>
        </form>
      </details>)}
    </>}
  </section>;
}
