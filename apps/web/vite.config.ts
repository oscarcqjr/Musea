// Configura el servidor web local y el reenvío de las llamadas a la API durante el desarrollo.
// Convertir las URL del módulo a rutas locales, incluso si la carpeta contiene espacios.
import { fileURLToPath } from "node:url";
// defineConfig permite comprobar los nombres y tipos de las opciones de Vite.
import { defineConfig } from "vite";
// La importación predeterminada aporta la fábrica del plugin de React.
import react from "@vitejs/plugin-react";

// ?? usa 3000 solo si falta la variable. Number convierte el texto del entorno a número.
const apiPort = Number(process.env.MUSEA_API_PORT ?? 3000);
// El operador de negación y los dos límites descartan fracciones, NaN y puertos fuera de 1–65535.
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
  // Un destino inválido debe fallar al iniciar, antes de intentar la primera petición.
  throw new Error("MUSEA_API_PORT debe ser un entero entre 1 y 65535.");
}

// Un puerto opcional permite verificar la galería mientras otra instancia usa el puerto habitual.
const webPort = Number(process.env.MUSEA_WEB_PORT ?? 5173);
// Impedir que una opción inválida haga que Vite elija otro puerto silenciosamente.
if (!Number.isInteger(webPort) || webPort < 1 || webPort > 65535) {
  // Informar de cuál variable debe corregirse.
  throw new Error("MUSEA_WEB_PORT debe ser un entero entre 1 y 65535.");
}

/** Recibe la orden de Vite y devuelve la configuración con una caché propia para cada entorno. */
export default defineConfig(({command})=>({
  // Invocar react() activa la integración de JSX y la actualización de componentes en desarrollo.
  plugins: [react()],
  // El proxy de Vitest usa un puerto efímero aunque herede webPort. No compartir su caché con la aplicación.
  cacheDir: "node_modules/.vite/musea-"+webPort+"-"+(process.env.VITEST?"test":command),
  // Preparar también los módulos diferidos para que entrar en una obra no invalide el catálogo abierto.
  optimizeDeps: { include: ["@stellar/stellar-sdk/base","@stellar/stellar-sdk/rpc","@stellar/varial-sdk"] },
  // server agrupa los ajustes del servidor de desarrollo.
  server: {
    // Limitar el servicio de archivos al frontend y sus dependencias, excluyendo la caché privada del repositorio.
    fs: {
      // Una lista explícita evita autorizar el monorepo entero por detección de workspaces.
      allow: [
        // Incluir los módulos y recursos propios del frontend.
        fileURLToPath(new URL(".", import.meta.url)),
        // npm instala las dependencias compartidas en la raíz.
        fileURLToPath(new URL("../../node_modules", import.meta.url)),
      // Mantener las exclusiones predeterminadas de Vite para archivos sensibles.
      ],
    },
    // El navegador accede a la web por este puerto.
    port: webPort,
    // Si el puerto está ocupado, fallar evita cambiar silenciosamente la URL.
    strictPort: true,
    // Cada clave de proxy selecciona las solicitudes que comienzan con ese prefijo.
    proxy: {
      // La plantilla sustituye apiPort y conserva la ruta completa, por ejemplo /api/health.
      "/api/": `http://127.0.0.1:${apiPort}`,
    },
  },
}));
