// Punto de entrada del navegador. Conecta el árbol de React con el HTML servido por Vite.
// StrictMode activa comprobaciones adicionales durante el desarrollo.
import { StrictMode } from "react";
// createRoot es la función de React DOM que administra el contenido de un elemento existente.
import { createRoot } from "react-dom/client";
// El import predeterminado toma App del archivo app.tsx respetando las minúsculas de la ruta.
import App from "./app";
// La importación sin identificador pide a Vite que cargue los estilos por su efecto visual.
import "./styles.css";

// Busca el id definido en index.html. El resultado puede ser null.
const container = document.getElementById("root");

// Este control permite a TypeScript descartar null en el resto del módulo.
if (!container) {
  // El error identifica la causa si la plantilla cambia y desaparece el contenedor.
  throw new Error("No se encontró el contenedor raíz de Musea.");
}

// createRoot recibe el elemento validado y render recibe el árbol JSX que debe aparecer en él.
createRoot(container).render(
  // StrictMode puede repetir el ciclo de montaje y limpieza de los efectos para descubrir errores.
  <StrictMode>
    {/* La etiqueta en mayúscula monta el componente importado sin propiedades. */}
    <App />
  </StrictMode>,
);
