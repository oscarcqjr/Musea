// Colección pública de un perfil. Solo presenta piezas verificadas por el servidor en Stellar Testnet.
// La consulta no requiere sesión ni acceso a la extensión.
import {useEffect,useState} from "react";
// Identidad, procedencia y evidencia de una lectura.
export type Collected={id:string;token:number;ledger:number;title:string;alt:string;author:string;name:string};
// Cada página puede no tener coincidencias y aun así ofrecer otro cursor.
type Page={enabled:boolean;items:Collected[];next?:number|null};
/** Recibe una copia verificada y presenta la obra original, su identificación y el enlace de autoría. */
export function CollectionCard({item}:{item:Collected}){
  // Mantener una tarjeta por token.
  return <article>
    {/* El detalle permite volver a consultar el titular actual. */}
    <a href={"/obras/"+item.id}>
      {/* Usar el WebP inmutable de la emisión. */}
      <img src={"/api/nft/"+item.id+"/image"} alt={item.alt}/>
      {/* Mostrar el título original como texto seguro. */}
      <h3>{item.title}</h3>
    </a>
    {/* El coleccionista no reemplaza al autor. */}
    <p>Creado por <a href={"/artistas/"+item.author}>{item.name}</a></p>
    {/* Distinguir el token del UUID de la publicación. */}
    <strong>NFT #{item.token}</strong>
    {/* Acotar la verificación al momento de lectura. */}
    <p>Titularidad verificada en Stellar Testnet · Ledger {item.ledger}</p>
  </article>;
}
/** Recibe el UUID público del perfil y devuelve su colección, incluso sin sesión. */
export function Collection({id}:{id:string}){
  // Mantener las páginas ya verificadas.
  const [items,setItems]=useState<Collected[]>([]);
  // Distinguir vacío, espera y fallo.
  const [status,setStatus]=useState<"loading"|"done"|"disabled"|"error">("loading");
  // Renovar una lectura sin recargar todo el perfil.
  const [attempt,setAttempt]=useState(0);
  /** Consulta las páginas en orden y cancela lecturas obsoletas al salir. */
  useEffect(()=>{
    // Un controlador por montaje o reintento.
    const controller=new AbortController();
    /** Sin argumentos. Acumula resultados verificados o comunica el fallo sin inventar titularidad. */
    async function load(){
      // Mostrar el estado desde el inicio de la consulta.
      setStatus("loading");
      // Descartar la evidencia previa al actualizar.
      setItems([]);
      // El token cero se reserva a configuración.
      let after=0;
      // Recorrer también lotes sin adquisiciones.
      while(!controller.signal.aborted){
        // Limitar por página y permitir cancelar.
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(45000)]);
        // Consultar el perfil visitado sin usar la wallet conectada.
        const response=await fetch("/api/nft/collection/"+id+"?after="+after,{cache:"no-store",signal});
        // Un fallo no equivale a una colección vacía.
        if(!response.ok) throw Error("Colección no disponible");
        // La API filtra por propietario actual.
        const page:Page=await response.json();
        // Evitar actualizaciones de una consulta anterior.
        if(controller.signal.aborted) return;
        // Respetar el modo sin contrato.
        if(page.enabled===false) return setStatus("disabled");
        // Añadir las tarjetas en orden de token sin esperar al último lote.
        setItems(previous=>previous.concat(page.items));
        // Solo el final del cursor acredita ausencia de más obras.
        if(page.next==null) return setStatus("done");
        // Evitar ciclos.
        if(!Number.isSafeInteger(page.next)||page.next<=after) throw Error("Cursor inválido");
        // Continuar tras el último candidato procesado.
        after=page.next;
      }
    }
    // Ignorar cancelaciones intencionales de React.
    void load().catch(()=>{if(!controller.signal.aborted)setStatus("error");});
    // Abandonar la petición al cambiar de vista.
    return ()=>controller.abort();
  },[id,attempt]);
  // No anunciar titularidad sin contrato.
  if(status==="disabled") return null;
  // Región distinta de la galería editorial.
  return <section className="collection" aria-labelledby="collection-title">
    {/* Título visible durante la carga. */}
    <h2 id="collection-title">Mi colección</h2>
    {/* Una tarjeta por NFT verificado. */}
    <div className="gallery">{items.map(item=><CollectionCard key={item.token} item={item}/>)}</div>
    {/* No ocultar la espera de RPC. */}
    {status==="loading"&&<p role="status">Verificando titularidad en Stellar Testnet…</p>}
    {/* Diferenciar de las obras creadas. */}
    {status==="done"&&!items.length&&<p>Este perfil aún no tiene obras coleccionadas.</p>}
    {/* Conservar los lotes completados. */}
    {status==="error"&&<p role="alert">No se pudo verificar toda la colección.</p>}
    {/* Volver a comprobar después de una transferencia. */}
    {status!=="loading"&&<button onClick={()=>setAttempt(value=>value+1)}>Actualizar colección</button>}
  </section>;
}
