// Cliente de lectura del catálogo. Convierte respuestas desconocidas en tipos comprobados.
// La biografía completa solo aparece en el perfil.
export type Artist = { id: string; name: string; bio: string; isDemo: boolean };
// Datos comunes a una tarjeta y a la ficha de detalle.
export type Artwork = {
  // Identidad y textos editoriales.
  id: string; title: string; description: string;
  // Texto alternativo, ruta y fecha pública.
  altText: string; image: string; publishedAt: string;
  // Pick limita el autor a dos campos.
  creator: Pick<Artist, "id" | "name">; isDemo: boolean;
};
// null indica que ya se llegó al final.
export type Page = { items: Artwork[]; nextCursor: string | null };

/** Recibe cualquier JSON y determina si admite lectura por claves. */
function record(value: unknown): value is Record<string, unknown> {
  // Excluir null y arreglos, que también son objetos en JavaScript.
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Recibe una respuesta sin validar. Devuelve si tiene los campos públicos del artista. */
export function artist(value: unknown): value is Artist {
  // Verificar identidad y nombre.
  return record(value) && typeof value.id === "string" && typeof value.name === "string"
    // Comprobar el contenido específico del perfil.
    && typeof value.bio === "string" && typeof value.isDemo === "boolean";
}

/** Recibe una ficha y devuelve si es segura para los enlaces e imágenes de la galería. */
export function artwork(value: unknown): value is Artwork {
  // Comprobar primero los campos principales.
  return record(value) && typeof value.id === "string" && typeof value.title === "string"
    // Las descripciones deben ser texto.
    && typeof value.description === "string" && typeof value.altText === "string"
    // Separar la demo de archivos WebP con UUID de la propia obra.
    && typeof value.image === "string" && (value.isDemo ? /^\/demo\/[a-z0-9-]+\.svg$/.test(value.image)
      : /^[a-f0-9-]{36}$/.test(value.id) && value.image === "/api/images/" + value.id + ".webp")
    // Evitar que el formateador reciba una fecha inválida.
    && typeof value.publishedAt === "string" && Number.isFinite(Date.parse(value.publishedAt))
    // La tarjeta necesita el nombre visible.
    && record(value.creator) && typeof value.creator.name === "string"
    // El enlace debe apuntar a un identificador.
    && typeof value.creator.id === "string" && typeof value.isDemo === "boolean";
}

/** Recibe el JSON del feed y devuelve si todas las obras y el cursor cumplen el contrato. */
export function page(value: unknown): value is Page {
  // Reutilizar la misma validación para todas las fichas.
  return record(value) && Array.isArray(value.items) && value.items.every(artwork)
    // Diferenciar una página final de otra con más datos.
    && (value.nextCursor === null || typeof value.nextCursor === "string");
}

/** Recibe una ruta local, una guarda de tipos y una señal de cancelación. Resuelve el dato validado o rechaza la petición. */
export async function read<T>(path: string, validate: (value: unknown) => value is T, signal: AbortSignal): Promise<T> {
  // Conservar el mismo origen y permitir cancelar al cambiar de vista.
  const response = await fetch("/api/" + path, { signal });
  // Distinguir el recurso ausente de una interrupción.
  if (response.status === 404) throw new Error("No encontramos esta página.");
  // Un 503 también resuelve la promesa de fetch.
  if (!response.ok) throw new Error("El catálogo no está disponible.");
  // No confiar en el tipo declarado en red.
  const value: unknown = await response.json();
  // Fallar antes del render si cambió el contrato.
  if (!validate(value)) throw new Error("La respuesta del catálogo es inválida.");
  // La guarda anterior estrechó el valor a T.
  return value;
}
