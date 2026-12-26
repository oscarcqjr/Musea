// Varial 7 publica una referencia a un alias interno de su monorepo. Declarar solo el error público.
// Reflejar el contrato sin cargar el código interno de la extensión.
declare module "@shared/api/types" {
  // Nombre histórico conservado en el SDK de Varial.
  export interface FreighterApiError {
    // Categoría numérica de error.
    code: number;
    // Mensaje externo que no se registra.
    message: string;
    // Detalles opcionales.
    ext?: string[];
  }
}
