// Dinero exacto. El API transporta cadenas y PostgreSQL almacena stroops enteros.
// Siete posiciones decimales por XLM, sin aritmética flotante.
const unit=10_000_000n;
/** Recibe XLM decimal canónico. Devuelve stroops del MVP o null sin redondear ni aceptar exponentes. */
export function stroops(value:unknown):bigint|null {
  // Acotar antes de convertir a BigInt.
  if(typeof value!=="string" || !/^(0|[1-9]\d{0,2})(\.\d{1,7})?$/.test(value)) return null;
  // Separar parte entera y fracción sin interpretar formato regional.
  const [whole,part=""]=value.split(".");
  // Completar a la derecha para conservar el valor posicional.
  const n=BigInt(whole!)*unit+BigInt(part.padEnd(7,"0"));
  // Admitir ambos extremos de 0.1 a 100 XLM.
  return n>=1_000_000n && n<=1_000_000_000n?n:null;
}
/** Recibe stroops no negativos y devuelve XLM con siete decimales, también para la comisión. */
export function xlm(n:bigint) {
  // El residuo contiene solo la fracción.
  return String(n/unit)+"."+String(n%unit).padStart(7,"0");
}
