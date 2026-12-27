// Vistas públicas. Los enlaces normales permiten recargar, compartir y usar el historial del navegador.
// Gestionar el ciclo de vida y las transiciones de carga.
import { type ReactNode, lazy, Suspense, useEffect, useState } from "react";
// Compartir el contrato entre listado y detalle.
import { artist, artwork, page, read, type Artist, type Artwork, type Page } from "./catalog";

// El historial requiere una sesión propia validada por el servidor.
import { Recognition } from "./Recognition";
// Mantener los recibos fuera de los perfiles ajenos.
import { History } from "./Receipts";
// El componente de pagos solo aparece en fichas reales.
const Donation=lazy(async()=>({default:(await import("./Donation")).Donation}));
// Sin parámetros, cargar el mercado solo en obras reales.
const Nft=lazy(async()=>({default:(await import("./Nft")).Nft}));
// La colección pública se renderiza sin importar el módulo de firmas de Varial.
import {Collection} from "./Collection";
// Presentar fechas en español con día estable.
const dates = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" });

/** Recibe una ruta y su validador, devuelve el dato o el mensaje correspondiente a su carga. */
function useResource<T>(path: string, validate: (value: unknown) => value is T) {
  // Vincular cada resultado con su URL impide duplicar la página anterior entre render y efecto.
  const [result, setResult] = useState<{ path: string; value: T }>();
  // El error es independiente del último resultado.
  const [error, setError] = useState<string>();
  /** Efecto sin argumentos. Inicia la lectura y devuelve su limpieza al desmontarse. */
  useEffect(() => {
    // Cada ejecución dispone de una señal distinta.
    const controller = new AbortController();
    // Restablecer la vista al solicitar otro recurso.
    setError(undefined);
    // La señal cancela tanto fetch como la lectura del cuerpo.
    read(path, validate, controller.signal).then(
      /** Recibe el dato validado y lo guarda si sigue vigente. Retorna void. */
      value => { if (!controller.signal.aborted) setResult({ path, value }); },
      /** Recibe el error y comunica un fallo recuperable sin mostrar detalles internos. Retorna void. */
      reason => {
        // Ignorar cancelaciones deliberadas.
        if (!controller.signal.aborted) setError(reason?.message === "No encontramos esta página." ? reason.message : "No se pudo cargar el catálogo.");
      },
    );
    /** Limpieza sin parámetros ni resultado que invalida esta petición. */
    return () => controller.abort();
  // Repetir solo cuando cambian la URL o la función de validación.
  }, [path, validate]);
  // Los componentes deciden cómo presentar cada estado.
  return { data: result?.path === path ? result.value : undefined, error };
}

/** Recibe el mensaje opcional de fallo y devuelve un aviso de carga o un enlace de reintento. */
function Notice({ error }: { error: string | undefined }) {
  // Un mensaje ausente indica espera.
  if (!error) return <p role="status">Cargando catálogo…</p>;
  // La recarga conserva el enlace actual.
  return <p role="alert">{error} <a href={location.href}>Volver a intentar</a></p>;
}

/** Recibe una obra y devuelve una tarjeta semántica con enlaces independientes a obra y perfil. */
export function ArtworkCard({ work }: { work: Artwork }) {
  // Agrupar una publicación con su atribución.
  return <article>
    {/* El id codificado conserva un único segmento en el enlace. */}
    <a href={"/obras/" + encodeURIComponent(work.id)}>
      {/* Reservar el espacio antes de descargar la miniatura. */}
      <img src={work.image} alt={work.altText} width="800" height="600" loading="lazy" />
      {/* El mismo enlace cubre imagen y título. */}
      <h3>{work.title}</h3>
      {/* Identificar solo los registros ficticios. */}
      {work.isDemo && <small>Demostración</small>}
    </a>
    {/* La autoría lleva a la galería del artista. */}
    <a href={"/artistas/" + encodeURIComponent(work.creator.id)}>{work.creator.name}</a>
    {/* El atributo conserva la fecha exacta para lectores automáticos. */}
    <time dateTime={work.publishedAt}>{dates.format(new Date(work.publishedAt))}</time>
  </article>;
}

/** Recibe perfil y secciones opcionales. Devuelve la galería paginada y reutiliza las publicaciones para la cabecera. */
export function Gallery({ profile,children }: { profile?: Artist;children?:ReactNode }) {
  // La portada sigue consultando el catálogo general.
  const creatorId=profile?.id;
  // El primer lote carece de marcador.
  const [cursor, setCursor] = useState("");
  // Conservar páginas anteriores al pedir la siguiente.
  const [previous, setPrevious] = useState<Artwork[]>([]);
  // Un primer lote pequeño permite probar la navegación con seis muestras.
  const params = new URLSearchParams({ limit: "4" });
  // El perfil filtra en el servidor.
  if (creatorId) params.set("creatorId", creatorId);
  // El cliente reenvía el marcador opaco sin reconstruir la fecha.
  if (cursor) params.set("cursor", cursor);
  // Toda página debe validar su estructura.
  const { data, error } = useResource<Page>("artworks?" + params, page);
  // Mostrar lo ya cargado incluso mientras llega el lote nuevo.
  const items = previous.concat(data?.items ?? []);

  /** Sin argumentos ni valor de retorno. Guarda el lote actual antes de pedir el cursor siguiente. */
  function more() {
    // Evitar una petición al final del listado.
    if (!data?.nextCursor) return;
    // Mantener los resultados ya visibles.
    setPrevious(items);
    // La nueva URL provocará otra consulta.
    setCursor(data.nextCursor);
  }

  // Identificar la región para tecnologías de asistencia.
  return <>
    {/* El contenido editorial del artista determina la portada de su perfil sin otra consulta. */}
    {profile && <div className="profile-cover">
      {/* El perfil sigue siendo legible cuando aún no hay publicaciones. */}
      <div>
        {/* Distinguir las demostraciones sin atribuirlas a una cuenta real. */}
        <div className="kicker">{profile.isDemo?"Perfil de demostración":"Perfil de Musea"}</div>
        {/* Nombre y biografía se imprimen como texto seguro. */}
        <h1>{profile.name}</h1>
        <p className="bio">{profile.bio}</p>
      </div>
      {/* Reutilizar hasta tres obras enteras, ya enlazadas en la galería accesible. */}
      {items.length>0 && <div className="folio" aria-hidden="true">
        {/* Cada miniatura mantiene la proporción original dentro de su marco. */}
        {items.slice(0,3).map(work=><img key={work.id} alt="" src={work.image}/>)}
      </div>}
    </div>}
    {/* Mantener la separación entre colecciones, reconocimientos y autoría. */}
    {children}
    {/* Identificar la galería editorial solo en perfiles. */}
    {profile && <h2 className="heading">Obras creadas</h2>}
    <section aria-label="Galería de obras">
    {/* La cuadrícula controla las columnas según el espacio disponible. */}
    <div className="gallery">
      {/* Cada función recibe una ficha y devuelve su tarjeta con clave estable. */}
      {items.map(work => <ArtworkCard key={work.id} work={work} />)}
    </div>
    {/* Anunciar un fallo aunque se conserven resultados previos. */}
    {!data && <Notice error={error} />}
    {/* Distinguir el vacío válido del error. */}
    {data && !items.length && <p>Este espacio aún no tiene obras publicadas.</p>}
    {/* Solo ofrecer otra página si el servidor la confirmó. */}
    {data?.nextCursor && <button onClick={more}>Ver más obras</button>}
    </section>
  </>;
}

/** Recibe UUID y cuenta propia opcional. Devuelve perfil, reconocimiento permitido y galería. */
export function Profile({ id,wallet }: { id: string;wallet:string|null }) {
  // Validar el perfil antes de solicitar sus publicaciones.
  const { data, error } = useResource("users/" + encodeURIComponent(id), artist);
  // Un artista desconocido no equivale a una galería vacía.
  if (!data) return <Notice error={error} />;
  // Compartir el lote de publicaciones con la cabecera sin cambiar los permisos.
  return <Gallery profile={data} key={data.id}>
    {/* Las adquisiciones pertenecen al perfil visitado, independientemente de la sesión. */}
    {!data.isDemo && <Collection id={data.id} key={"collection-"+data.id}/>}
    {/* Cambiar de cuenta desmonta también las preferencias privadas. */}
    {!data.isDemo && <Recognition id={id} wallet={wallet} key={"recognition-"+(wallet??id)}/>}
    {/* Desmontar el historial al cerrar sesión. */}
    {wallet && <History key={"history-"+id}/>}
  </Gallery>;
}

/** Recibe UUID y posible pagador y devuelve una vista de la obra completa con autor y descripción. */
export function Detail({ id,payer,mine }: { mine:string|null;id: string; payer:string|null }) {
  // Consultar la ficha por su ruta permanente.
  const { data, error } = useResource("artworks/" + encodeURIComponent(id), artwork);
  // Compartir los estados de espera y fallo.
  if (!data) return <Notice error={error} />;
  // Separar la imagen del texto editorial.
  return <div className="detail">
    {/* Conservar la composición completa del original. */}
    <img src={data.image} alt={data.altText} width="800" height="600" />
    {/* Agrupar la atribución y fecha junto al título. */}
    <div>
      {/* La obra encabeza la página de detalle. */}
      <h1>{data.title}</h1>
      {/* Identificar solo los registros ficticios. */}
      {data.isDemo && <small>Demostración</small>}
      {/* Conectar con las demás obras del creador. */}
      <a href={"/artistas/" + encodeURIComponent(data.creator.id)}>{data.creator.name}</a>
      {/* Mostrar el día de publicación. */}
      <time dateTime={data.publishedAt}>{dates.format(new Date(data.publishedAt))}</time>
      {/* Presentar el texto de la ficha. */}
      <p>{data.description}</p>
      {/* Reiniciar el estado privado si cambia el usuario o la obra. */}
      {!data.isDemo && (payer?<Suspense fallback={<p>Preparando panel…</p>}><Donation key={payer+id} payer={payer} artwork={id}/></Suspense>:<p>Inicia sesión y crea tu perfil para donar en Testnet.</p>)}
      {/* Reiniciar la firma al cambiar de perfil o de cuenta. */}
      {!data.isDemo&&<Suspense fallback={null}><Nft key={id+payer+mine} id={id} wallet={payer} mine={mine===data.creator.id}/></Suspense>}
    </div>
  </div>;
}
