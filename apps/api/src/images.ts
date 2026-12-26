// Convierte una única imagen de tamaño acotado en WebP estático sin metadatos.
// Decodificar el contenido real mediante libvips.
import sharp from "sharp";
// Limitar multipart antes de procesar los bytes.
import multer from "multer";
// Cinco MiB tanto de entrada como de salida.
export const maxBytes = 5 * 1024 * 1024;
// Middleware reservado a rutas con sesión comprobada.
export const upload = multer({
  // No abrir rutas elegidas por el cliente.
  storage: multer.memoryStorage(),
  // Acotar también campos y cabeceras de formulario.
  limits: { files: 1, fields: 4, parts: 6, fileSize: maxBytes + 1, fieldSize: 8192, fieldNameSize: 40 },
}).single("image");
/** Recibe bytes y MIME declarado. Devuelve WebP limpio o null ante formato, tamaño o contenido inválido. */
export async function recode(data: Buffer, mime: string): Promise<Buffer | null> {
  // Rechazar archivos vacíos o excesivos antes de decodificar.
  if (!data.length || data.length > maxBytes) return null;
  // Evitar entregar SVG u otros formatos a decodificadores ajenos.
  const prefix = data.subarray(0, 12);
  // Marcador inicial JPEG.
  const format = prefix.subarray(0, 3).equals(Buffer.from([255,216,255])) ? "jpeg"
    // Firma binaria PNG.
    : prefix.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ? "png"
    // Contenedor y variante WebP.
    : prefix.toString("latin1",0,4) === "RIFF" && prefix.toString("latin1",8,12) === "WEBP" ? "webp" : null;
  // Una extensión o MIME falso no basta.
  if (!format || mime !== "image/" + format) return null;
  try {
    // Limitar memoria y rechazar truncamientos.
    const input = sharp(data, { limitInputPixels: 12_000_000, failOn: "warning" });
    // Consultar dimensiones antes de descomprimir todos los píxeles.
    const meta = await input.metadata();
    // Acotar ambos lados y excluir múltiples páginas.
    if (meta.format !== format || meta.width > 4096 || meta.height > 4096 || (meta.pages ?? 1) !== 1) return null;
    // Aplicar orientación, descartar EXIF y reconstruir el archivo.
    const result = await input.rotate().webp({ quality: 85 }).toBuffer();
    // Comprobar también el coste de almacenamiento.
    return result.length <= maxBytes ? result : null;
  } catch {
    // No devolver detalles internos del decodificador.
    return null;
  }
}
