// Presenta la portada y comunica si la API respondió al montar el componente.
// Importar las vistas públicas conectadas al mismo proxy.
import { Gallery, Profile, Detail } from "./gallery";
// Las llaves importan dos hooks de React para conservar estado y sincronizarse con la red.
import { useState, useEffect } from "react";

// El panel gestiona la sesión sin impedir la lectura pública.
import { Leaderboard } from "./Recognition";
// Abrir comprobantes en su vista privada.
import { Receipt } from "./Receipts";
// Recibir los datos mínimos de la identidad comprobada.
import { Wallet } from "./Wallet";
/** Health no recibe propiedades. Devuelve el aviso con el estado de la última consulta vigente. */
function Health() {
  // El genérico limita los estados a tres literales. La desestructuración separa valor y actualizador. El primer render indica carga.
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

  /** Efecto sin argumentos. Inicia la consulta tras el montaje y devuelve una función de limpieza para esta ejecución. */
  useEffect(() => {
    // Cada ejecución crea su propia bandera mutable, compartida únicamente con sus funciones internas.
    let ignore = false;

    /** Sin parámetros. Consulta la salud y actualiza el estado si sigue vigente. La promesa se resuelve sin valor (Promise<void>). */
    // async permite usar await dentro de la función sin convertir el efecto de React en una promesa.
    async function checkHealth() {
      // try reúne fallos de red, estado HTTP y lectura de JSON para manejarlos en catch.
      try {
        // La ruta relativa usa el origen de la página. await espera las cabeceras sin bloquear la interfaz.
        const response = await fetch("/api/health");

        // fetch también resuelve ante un 404 o 500. ok exige un código entre 200 y 299.
        if (!response.ok) {
          // throw dirige la ejecución al mismo manejo de fallo que una desconexión.
          throw new Error("Respuesta de red no satisfactoria");
        }

        // El segundo await espera la lectura y el análisis del cuerpo como JSON.
        const data = await response.json();

        // Después de las esperas, descarta una respuesta de un efecto ya retirado.
        if (!ignore) {
          // La igualdad estricta exige el valor textual exacto del contrato, incluidas las minúsculas.
          if (data.status === "ok") {
            // Pide un nuevo render con el mensaje de conexión correcta.
            setStatus("success");
          // Un HTTP satisfactorio también puede contener un estado inesperado.
          } else {
            // El contenido incorrecto se refleja como error de conexión.
            setStatus("error");
          }
        }
      // catch omite el detalle técnico y agrupa los fallos de la consulta.
      } catch {
        // Un fallo tardío tampoco debe sobrescribir el resultado de otra ejecución.
        if (!ignore) {
          // React volverá a renderizar para mostrar la alerta.
          setStatus("error");
        }
      }
    }

    // Inicia la función asíncrona. El propio efecto devuelve su limpieza de forma síncrona.
    checkHealth();

    /** React llama a esta función sin argumentos al desmontar o antes de repetir el efecto. Retorna void. */
    return () => {
      // La clausura cambia la bandera que leerá la consulta pendiente. La petición de red puede terminar.
      ignore = true;
    };
  // El arreglo vacío evita repetir la consulta por cada cambio de estado.
  }, []);

  // Los paréntesis mantienen el JSX multilínea dentro de la expresión de retorno.
  return (
    <footer>
      {/* Mantener la identidad en el pie de todas las vistas. */}
      <a className="signature" href="/">Musea</a>
      {/* Indicar la única red que admite el proyecto. */}
      <span>El jardín de las musas · Stellar Testnet</span>
      {/* Las llaves evalúan JavaScript. && muestra el aviso de carga solo mientras se espera. */}
      {status === "loading" && <p role="status">Conectando...</p>}
      {/* role="status" permite anunciar la conexión sin interrumpir al lector de pantalla. */}
      {status === "success" && <p role="status">API conectada</p>}
      {/* role="alert" da prioridad al aviso cuando la consulta falla. */}
      {status === "error" && <p role="alert">Error de conexión</p>}
    </footer>
  );
}

/** Con la cuenta activa, devuelve la vista de la ruta actual. Los enlaces nativos mantienen el historial. */
function CurrentView({payer,own}:{payer:string|null;own:string|null}) {
  // El navegador entrega la ruta sin los parámetros de consulta.
  const path = location.pathname;
  // Extraer el tipo de página y el identificador de un enlace directo.
  const route = /^\/(artistas|obras|recibos)\/([a-f0-9-]+)\/?$/i.exec(path);
  // La clasificación pública no exige conexión con Varial.
  if(path==="/mecenas" || path==="/mecenas/") return <Leaderboard/>;
  // La portada introduce el feed general.
  if (path === "/") return <>
    {/* La imagen decorativa deja libre el primer plano para el texto real. */}
    <section className="hero" aria-labelledby="jardin">
      {/* Usar la misma retícula de lectura que la navegación. */}
      <div className="wrap">
        {/* El símbolo no forma parte del nombre accesible. */}
        <div className="kicker"><span aria-hidden="true">✦</span> Museo de arte digital</div>
        {/* Mantener la composición de la portada en dos líneas. */}
        <h1 id="jardin">El jardín de<br/>las musas</h1>
        {/* Conservar el lema original. */}
        <p>Donde el arte encuentra su gente.</p>
        {/* Desplazar el foco al comienzo del catálogo existente. */}
        <a className="cta" href="#obras">Explorar obras <span aria-hidden="true">↓</span></a>
      </div>
    </section>
    {/* Mantener el feed y la paginación del catálogo. */}
    <div className="wrap" id="obras" tabIndex={-1}>
      {/* La rama y el filete se dibujan con CSS. */}
      <h2 className="heading">Obras recientes</h2>
      {/* Usar solo publicaciones del servidor. */}
      <Gallery />
    </div>
  </>;
  // No enviar rutas arbitrarias al servidor.
  if (!route?.[2]) return <h1>Página no encontrada</h1>;
  // Conservar la URL del recibo mientras Varial recupera el acceso después del cierre de sesión.
  if(route[1]?.toLowerCase()==="recibos") return payer?<Receipt key={payer+route[2]} id={route[2]} wallet={payer}/>:<p>Inicia sesión con la cuenta del donador o del artista para consultar el recibo.</p>;
  // Seleccionar el perfil o la ficha de obra.
  return route[1]?.toLowerCase() === "artistas"
    // El perfil contiene su propia galería.
    ? <Profile id={route[2]} wallet={route[2]===own?payer:null} />
    // La obra mantiene un enlace al perfil.
    : <Detail id={route[2]} mine={own} payer={payer} />;
}

/** Sin propiedades. Compone el marco común y mantiene la salud de la API independiente de los datos. */
export default function App() {
  // Solo compartir la dirección pública de una sesión con perfil comprobado.
  const [payer,setPayer]=useState<string|null>(null);
  // El identificador del perfil solo controla la presentación, nunca concede permisos.
  const [own,setOwn]=useState<string|null>(null);
  // El fragmento agrupa cabecera, contenido y pie sin añadir un nodo.
  return <>
    {/* Un usuario de teclado puede omitir todos los controles del estudio. */}
    <a className="skip" href="#contenido">Saltar al contenido</a>
    {/* Los controles privados pasan a su propia fila cuando hay sesión. */}
    <header className="mast">
      {/* Alinear el capitel, el menú y la cuenta. */}
      <div className="wrap bar">
        {/* El texto identifica el destino incluso si el icono no se carga. */}
        <a href="/" className="logo" aria-label="Musea, inicio">
          {/* Capitel jónico original, con dos volutas simétricas. */}
          <svg viewBox="0 0 48 50" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
            {/* Arquitrabe y estrías de la columna. */}
            <path d="M3 5H45 M6 9H42 M12 23L11 42 M18 23L17 42 M24 23V42 M30 23L31 42 M36 23L37 42 M9 46H39 M16 19H32 M8 13H40"/>
            {/* Repetir la curva hacia el otro lado sin descargar imágenes. */}
            <path id="voluta" d="M9 13C-2 13 1 28 10 24C17 21 11 13 7 18Q5 21 9 21"/>
            <use href="#voluta" transform="translate(48) scale(-1 1)"/>
          </svg>Musea
        </a>
        {/* El subrayado y aria-current identifican el destino activo. */}
        <nav aria-label="Principal">
          {/* Llegar directamente al feed desde otra sección. */}
          <a href="/#obras" aria-current={location.pathname==="/"?"page":undefined}>Galería</a>
          {/* Conservar la ruta pública de reconocimiento. */}
          <a href="/mecenas" aria-current={location.pathname.startsWith("/mecenas")?"page":undefined}>Mecenas</a>
        </nav>
        {/* Conservar el mismo ciclo de sesión y de acceso a la wallet. */}
        <Wallet onPayer={setPayer} onProfile={setOwn} />
      </div>
    </header>
    {/* Solo la portada necesita una ilustración de borde a borde. */}
    <main id="contenido" tabIndex={-1} className={location.pathname==="/"?"home":"wrap"}><CurrentView payer={payer} own={own} /></main>
    {/* Separar el estado del proceso de los fallos del catálogo. */}
    <Health />
  </>;
}
