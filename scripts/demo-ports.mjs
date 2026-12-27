// Comprueba los puertos locales de la demo antes de iniciar servicios, sin enviar señales a otros procesos.
// once convierte el evento de escucha en promesa y rechaza si el servidor emite error.
import { once } from "node:events";
// Crear sockets TCP temporales con las mismas direcciones de escucha que Express y Vite.
import { createServer } from "node:net";

/** Recibe el nombre de variable y su valor predeterminado. Devuelve el puerto o informa del error y devuelve null. */
function port(name, fallback) {
  // Mantener una representación decimal canónica para que el origen de sesión coincida con el del navegador.
  const value = process.env[name] ?? fallback;
  // No admitir cero, cadenas vacías, ceros iniciales ni puertos fuera del intervalo TCP.
  if (!/^[1-9]\d{0,4}$/.test(value) || Number(value) > 65535) {
    // Evitar imprimir valores arbitrarios heredados del entorno.
    console.error(name + " must be a decimal port from 1 to 65535 without leading zeros.");
    // Distinguir la configuración inválida de un puerto en uso.
    return null;
  }
  // Entregar un número para que Node no interprete el valor como ruta de socket.
  return Number(value);
}

/** Recibe etiqueta, host y puerto. La promesa devuelve verdadero si pudo escuchar o informa del error y devuelve falso. */
async function available(label, host, number) {
  // Crear un servidor TCP sin manejadores de aplicación.
  const probe = createServer();
  // Node interpreta cero en esta propiedad como rechazo de todas las conexiones entrantes.
  probe.maxConnections = 0;
  // Capturar también los fallos de resolución de localhost y permisos del sistema.
  try {
    // Escuchar solo en la interfaz local correspondiente, sin compartir el socket.
    probe.listen({ host, port: number, exclusive: true });
    // Esperar la confirmación real del sistema operativo.
    await once(probe, "listening");
    // El bloque finally libera el puerto antes de entregar el resultado.
    return true;
  } catch (error) {
    // Separar una colisión de otros problemas que también impiden arrancar.
    const reason = error.code === "EADDRINUSE" ? "already in use (EADDRINUSE)" : (error.code ?? "cannot listen");
    // Señalar el servicio y la variable que debe cambiar el operador.
    console.error(label + " · " + host + ":" + number + " · " + reason);
    // El llamador comprobará también el otro puerto para mostrar ambos conflictos.
    return false;
  } finally {
    // Liberar exclusivamente el socket temporal creado por esta comprobación.
    if (probe.listening) await probe[Symbol.asyncDispose]();
  }
}

// Reutilizar los valores de arranque predeterminados de Express y Vite.
const api = port("MUSEA_API_PORT", "3000");
// El puerto web también determina el origen local de la sesión.
const web = port("MUSEA_WEB_PORT", "5173");
// Detener la preparación ante errores de configuración antes de abrir sockets.
if (api === null || web === null || api === web) {
  // Impedir que los dos servicios compitan por el mismo puerto al arrancar.
  if (api !== null && api === web) console.error("MUSEA_API_PORT and MUSEA_WEB_PORT must be different.");
  // El código 2 comunica un error de uso al script Bash.
  process.exitCode = 2;
} else {
  // Express escucha explícitamente en la dirección IPv4 de bucle local.
  const apiFree = await available("API (MUSEA_API_PORT)", "127.0.0.1", api);
  // Vite resuelve localhost según el entorno de Node.
  const webFree = await available("Web (MUSEA_WEB_PORT)", "localhost", web);
  // Informar del fallo sin buscar ni detener a los propietarios de los puertos.
  if (!apiFree || !webFree) process.exitCode = 1;
}
// Sugerir un par distinto al solicitado, sin afirmar que esos puertos estén libres.
if (process.exitCode) {
  // Ofrecer otra combinación cuando ya se utiliza una de las alternativas habituales.
  const [nextApi, nextWeb] = [api, web].some(isSuggestedPort) ? [3398, 5198] : [3397, 5197];
  // Explicar la solución en inglés para los jueces de la demostración.
  console.error("Choose two free ports. Example if available:");
  // Mostrar una orden completa para copiar en la terminal.
  console.error(`MUSEA_API_PORT=${nextApi} MUSEA_WEB_PORT=${nextWeb} npm run demo`);
  // Evitar que el visitante abra por error la instancia anterior.
  console.error(`Then open http://localhost:${nextWeb}/ · No processes were stopped.`);
}

/** Recibe un puerto o null y devuelve si coincide con alguno del primer ejemplo, sin efectos laterales. */
function isSuggestedPort(number) {
  // Comparar ambos servicios para que el ejemplo descarte el par anterior.
  return number === 3397 || number === 5197;
}
