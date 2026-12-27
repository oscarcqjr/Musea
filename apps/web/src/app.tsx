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
    {/* El título explica el orden del catálogo. */}
    <h1>Obras recientes</h1>
    {/* Sin filtro de autor se solicitan todas las obras públicas. */}
    <Gallery />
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
    {/* La cabecera permite regresar al inicio desde cualquier vista. */}
    <header>
      {/* El nombre funciona también como enlace de vuelta al feed. */}
      <a className="brand" href="/">Musea</a>
      {/* El lema conserva la identidad del proyecto. */}
      <span>Donde el arte encuentra su gente.</span>
      {/* El ranking es accesible desde cualquier página. */}
      <a className="patron-link" href="/mecenas">Mecenas de Musea</a>
      {/* El cierre de sesión desmonta el panel privado de pago. */}
      <Wallet onPayer={setPayer} onProfile={setOwn} />
    </header>
    {/* La ruta decide qué contenido mostrar. */}
    <main><CurrentView payer={payer} own={own} /></main>
    {/* Separar el estado del proceso de los fallos del catálogo. */}
    <Health />
  </>;
}
