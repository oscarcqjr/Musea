// Clasificación voluntaria y panel del donador. Los datos públicos ya llegan filtrados desde la API.
// Cancelar lecturas obsoletas al cambiar usuario o periodo.
import {useEffect,useState} from "react";
// Reutilizar el mismo medallón en perfil y clasificación.
import {Badge} from "./Badge";
// Confirmar cuenta y Testnet antes de publicar preferencias.
import {checkWallet} from "./varial";
// Los umbrales se reciben del servidor como XLM decimal.
type Level={id:string;name:string;minimum:string};
// Los campos ajenos ausentes son privados.
type Summary={id:string;name?:string;total?:string;monthly?:string;artists?:number;biggest?:string;badge?:Level|null;historical?:string|null;monthplace?:string|null};
// Una página pública y el catálogo de rangos.
type Page={items:Summary[];levels:Level[];next:string|null};
// El texto de cada permiso corresponde a campos concretos de la API.
const choices={
  // No obliga a mostrar cifras exactas.
  ranking:"Participar en ambos rankings con mi nombre, enlace al perfil y posiciones",
  // Compartir solo los dos totales.
  totals:"Mostrar XLM acumulados y del mes UTC",
  // No identifica a los artistas.
  artists:"Mostrar el número de artistas distintos apoyados",
  // No incluye el recibo.
  biggest:"Mostrar mi mayor donación individual",
  // Informar sobre inferencias posibles.
  badge:"Mostrar mi insignia histórica y el rango de importes que implica",
};
// Guardar una decisión independiente por control.
type Preferences=Record<keyof typeof choices,boolean>;
// Solo el propietario ve el progreso exacto.
type Mine=Summary & {preferences:Preferences;next:Level|null;remaining:string;percent:number};
// Las peticiones privadas conservan la cookie HttpOnly.
const header={"X-Musea":"1"};
/** Recibe ruta de lectura. Devuelve la respuesta más reciente y un indicador de error. Descarta respuestas tardías. */
function useData<T>(path:string) {
  // Asociar cada respuesta a la ruta solicitada.
  const [result,setResult]=useState<{path:string;data?:T;error?:boolean}>({path});
  /** Al abrir o recuperar el foco actualiza la vista sin reutilizar caché. Devuelve una función de limpieza. */
  useEffect(()=>{
    // Cancelar también una lectura todavía en curso.
    let controller:AbortController;
    /** Sin parámetros. Consulta el recurso y oculta resultados obsoletos si el servidor rechaza el acceso. */
    async function refresh() {
      // Invalidar la petición anterior.
      controller?.abort();
      // Crear un ciclo de lectura independiente.
      controller=new AbortController();
      // Mantener la referencia local tras cada espera.
      const {signal}=controller;
      try {
        // No reutilizar datos tras cambios de privacidad.
        const r=await fetch("/api/"+path,{headers:header,signal,cache:"no-store"});
        // No interpretar mensajes de error como estadísticas.
        if(!r.ok) throw Error();
        // Recibir datos del contrato correspondiente.
        const data:T=await r.json();
        // Mostrar solo la solicitud actual.
        if(!signal.aborted)setResult({path,data});
      // Una cancelación voluntaria no es un fallo.
      } catch {if(!signal.aborted)setResult({path,error:true});}
    }
    // Leer al montar.
    void refresh();
    // Actualizar tras cambiar permisos en otra pestaña.
    window.addEventListener("focus",refresh);
    // Liberar recursos al desmontar.
    return ()=>{controller.abort();window.removeEventListener("focus",refresh);};
  },[path]);
  // No mezclar los dos periodos.
  return result.path===path?result:{path};
}
/** Recibe una proyección autorizada y devuelve solo cifras presentes, incluido el cero real. */
function Figures({row}:{row:Summary}) {
  return <dl className="figures">
    {/* La cifra histórica no se reinicia. */}
    {row.total!==undefined && <div><dt>Total acumulado</dt><dd>{row.total} XLM</dd></div>}
    {/* Usar el mes del ledger. */}
    {row.monthly!==undefined && <div><dt>Mes actual · UTC</dt><dd>{row.monthly} XLM</dd></div>}
    {/* Un creador puede tener varias obras. */}
    {row.artists!==undefined && <div><dt>Artistas distintos</dt><dd>{row.artists}</dd></div>}
    {/* Máximo de un solo recibo. */}
    {row.biggest!==undefined && <div><dt>Mayor donación</dt><dd>{row.biggest} XLM</dd></div>}
    {/* Solo si participa. */}
    {row.historical && <div><dt>Puesto histórico</dt><dd>#{row.historical}</dd></div>}
    {/* Solo si aportó este mes. */}
    {row.monthplace && <div><dt>Puesto mensual</dt><dd>#{row.monthplace}</dd></div>}
  </dl>;
}
/** Recibe cuenta y permisos actuales. Guarda solo tras confirmación explícita y comunica fallos. */
function Visibility({wallet,initial}:{wallet:string;initial:Preferences}) {
  // No publicar al alternar una casilla.
  const [draft,setDraft]=useState(initial);
  // Impedir doble envío.
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  /** Sin parámetros. Verifica identidad y guarda los cinco permisos en una sola solicitud. */
  async function save() {
    // Marcar operación en curso.
    setBusy(true);setError(false);
    try {
      // Detenerse ante cuenta distinta.
      await checkWallet(wallet);
      // El backend obtiene el titular de la sesión.
      const response=await fetch("/api/me/stats",{method:"PATCH",headers:{...header,"Content-Type":"application/json","X-Wallet":wallet},body:JSON.stringify(draft)});
      // No anunciar cambios no confirmados.
      if(!response.ok) throw Error();
      // Leer las posiciones y preferencias persistidas.
      location.reload();
    // Mantener el borrador si no se pudo guardar.
    } catch {setBusy(false);setError(true);}
  }
  return <details className="permissions">
    {/* El donador decide qué publicar. */}
    <summary>Privacidad del reconocimiento</summary>
    {/* Explicar el alcance antes de aceptar. */}
    <p>Cada casilla publica esa información en tu perfil y, si participas, en la clasificación. El orden permite comparar aportes y usa el número de artistas para desempatar. Puedes desmarcar y guardar para retirar el permiso. El progreso exacto es privado.</p>
    {/* La aplicación no controla el historial de la red. */}
    <p>Stellar Testnet es pública. Ocultar datos en Musea no cambia el ledger.</p>
    {/* Generar cada opción desde el contrato. */}
    {(Object.keys(choices) as (keyof Preferences)[]).map(key=><label key={key}>
      {/* Modificar solo la preferencia elegida. */}
      <input type="checkbox" disabled={busy} checked={draft[key]} onChange={event=>setDraft({...draft,[key]:event.target.checked})}/>{choices[key]}
    </label>)}
    {/* Una acción explícita confirma el consentimiento. */}
    <button disabled={busy} onClick={save}>Guardar privacidad</button>
    {/* Evitar exponer detalles internos. */}
    {error && <p role="alert">No se pudieron guardar los cambios. Revisa tu sesión de Testnet.</p>}
  </details>;
}
/** Recibe perfil y cuenta solo si es propia. Presenta el resumen público o el progreso privado. */
export function Recognition({id,wallet}:{id:string;wallet:string|null}) {
  // La API controla qué datos salen de cada ruta.
  const {data,error}=useData<Mine>(wallet?"me/stats":"users/"+id+"/recognition");
  // Conservar el resto del perfil.
  if(error) return <p role="alert">No se pudo consultar el reconocimiento.</p>;
  // No mostrar secciones privadas vacías ni respuestas de otro usuario.
  if(!data || data.id!==id || (!wallet && Object.keys(data).length<=2)) return null;
  return <section className="recognition">
    {/* Identificar el carácter de prueba de los importes. */}
    <p className="kicker">{wallet?"Mi reconocimiento · Vista privada":"Reconocimiento"} · Stellar Testnet</p>
    <div className="level-line">
      {/* No inventar una insignia antes del primer pago. */}
      {data.badge && <Badge id={data.badge.id}/>}
      <div>
        {/* El cero inicial carece de rango. */}
        {data.badge!==undefined && <h2>{data.badge?.name??"Sin rango"}</h2>}
        {/* Mostrar la meta solo al titular. */}
        {wallet && (data.next?<>
          {/* Diferencia exacta entre acumulado y meta. */}
          <p>Faltan {data.remaining} XLM para {data.next.name} · {data.percent}% del tramo</p>
          {/* Indicador accesible. */}
          <progress max={100} value={data.percent} aria-label={"Progreso hacia "+data.next.name}/>
        </>:<p>Has alcanzado el rango más alto.</p>)}
      </div>
    </div>
    {/* Respetar los campos omitidos por privacidad. */}
    <Figures row={data}/>
    {/* Los permisos solo se consultan en el perfil propio. */}
    {wallet && <Visibility key={JSON.stringify(data.preferences)} wallet={wallet} initial={data.preferences}/>}
  </section>;
}
/** Sin propiedades. Devuelve el ranking público, sus filtros y la colección de seis rangos. */
export function Leaderboard() {
  // Abrir en la primera página histórica.
  const [period,setPeriod]=useState("historical"),[after,setAfter]=useState("0");
  // Cambiar la consulta sin mezclar filas.
  const {data,error}=useData<Page>("leaderboard?period="+period+"&after="+after);
  // Elegir la posición y el importe de la misma ventana.
  const monthly=period==="monthly";
  return <section className="patrons">
    {/* Mostrar la red antes de cualquier importe. */}
    <p className="kicker">Reconocimiento · XLM de prueba · Stellar Testnet</p>
    {/* Título de la sección. */}
    <h1>Mecenas de Musea</h1>
    {/* Aclarar el criterio y la privacidad. */}
    <p>Participación voluntaria. Orden por XLM donados, después por artistas distintos y finalmente por identificador. Las cifras se muestran solo con permiso.</p>
    <div className="periods">
      {/* Reiniciar el cursor al cambiar de periodo. */}
      {["historical","monthly"].map(key=><button key={key} aria-pressed={period===key} onClick={()=>{setPeriod(key);setAfter("0");}}>{key==="monthly"?"Mes actual · UTC":"Histórico"}</button>)}
    </div>
    {/* Distinguir fallo de lista vacía. */}
    {error && <p role="alert">No se pudo consultar la clasificación.</p>}
    {/* Anunciar el estado de red. */}
    {!data && !error && <p role="status">Consultando clasificación…</p>}
    {data && <>
      {/* No añadir donaciones simuladas. */}
      {!data.items.length && <p>Aún no hay participantes públicos en este periodo. Puedes sumarte desde la privacidad de tu perfil.</p>}
      {/* Enlazar solo perfiles voluntarios. */}
      {data.items.map(row=><a className="patron" key={row.id} href={"/artistas/"+row.id}>
        {/* La API calcula la posición global. */}
        <strong>#{monthly?row.monthplace:row.historical}</strong>
        {/* Usar texto escapado de React. */}
        <span>{row.name}
          {/* Solo añadir métricas históricas que el titular eligió compartir. */}
          {row.artists!==undefined && <small>Artistas apoyados · {row.artists}</small>}
          {/* La mayor aportación individual no depende del mes seleccionado. */}
          {row.biggest!==undefined && <small>Mayor donación histórica · {row.biggest} XLM</small>}
        </span>
        {/* Rango siempre histórico si autorizó compartirlo. */}
        {row.badge && <span className="medal"><Badge id={row.badge.id}/>{row.badge.name}</span>}
        {/* Omitir importes sin consentimiento. */}
        {row.total!==undefined && <strong>{monthly?row.monthly:row.total} XLM</strong>}
      </a>)}
      <div className="periods">
        {/* Consultar otra vez la primera página. */}
        {after!=="0" && <button onClick={()=>setAfter("0")}>Volver al inicio</button>}
        {/* No solicitar resultados privados. */}
        {data.next && <button onClick={()=>setAfter(data.next!)}>Siguientes puestos</button>}
      </div>
      {/* Separar la guía de la actividad real. */}
      <h2 className="heading">Los rangos del mecenazgo</h2>
      {/* No representan activos transferibles. */}
      <p>El rango depende del total histórico y se conserva al cambiar de mes. Las insignias no tienen valor económico.</p>
      <div className="ranks">
        {/* Los umbrales provienen de la configuración de la API. */}
        {data.levels.map(level=><div key={level.id}><Badge id={level.id}/><strong>{level.name}</strong><span>Desde {level.minimum} XLM</span></div>)}
      </div>
    </>}
  </section>;
}
