// Casos con bytes reales generados localmente, sin wallets ni sesiones.
// Crear imágenes pequeñas y reproducibles.
import sharp from "sharp";
// Comprobar resultados observables.
import { test, expect } from "vitest";
// Usar la misma validación que el servidor.
import { recode, maxBytes } from "../apps/api/src/images";
/** Recibe dimensiones y devuelve un generador de píxeles RGB. */
function fixture(width = 8, height = 8) {
  // Evitar descargar archivos externos.
  return sharp({create:{width,height,channels:3,background:"red"}});
}
/** Recibe formato y verifica la salida de la conversión. */
test.each(["png","jpeg","webp"] as const)("normaliza %s y elimina EXIF", async format => {
  // Incluir datos que no deben publicarse.
  const input = await fixture().withExif({IFD0:{Artist:"Musea"}}).toFormat(format).toBuffer();
  // Procesar el formato declarado.
  const output = await recode(input,"image/"+format);
  // Exigir éxito.
  expect(output).toBeTruthy();
  // Inspeccionar el resultado por separado.
  const meta = await sharp(output!).metadata();
  // Comprobar formato uniforme.
  expect(meta.format).toBe("webp");
  // Descartar identidad de cámara.
  expect(meta.exif).toBeUndefined();
});
/** Sin argumentos, comprueba que cada entrada no válida devuelve null. */
test("rechaza exceso, falsificación y corrupción", async () => {
  // Imagen de referencia.
  const png = await fixture().png().toBuffer();
  // MIME falso.
  expect(await recode(png,"image/jpeg")).toBeNull();
  // Exceso de bytes, contenido activo y truncamiento.
  for (const data of [Buffer.alloc(maxBytes+1),Buffer.from("<svg/>"),png.subarray(0,32),
    // Cada lado tiene un máximo independiente.
    await fixture(4097,1).png().toBuffer(),await fixture(1,4097).png().toBuffer(),
    // Verificar límite de píxeles aun con ambos lados válidos.
    await fixture(3500,3500).png().toBuffer()]) {
    // No producir datos publicables.
    expect(await recode(data,"image/png")).toBeNull();
  }
});
