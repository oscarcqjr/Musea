// Pruebas negativas del adaptador con respuestas controladas. No generan firmas ni sesiones.
// Comprobar rechazos y llamadas sin abrir ninguna extensión.
import {test,expect,vi} from "vitest";
// Sustituir solo la frontera con Varial.
import {getAddress,getNetwork,signMessage} from "@stellar/varial-sdk";
// Ejecutar el código real del adaptador.
import {checkWallet,shortAddress,sign,testnet} from "../apps/web/src/varial";
// Fábrica sin parámetros que devuelve lectores y diálogo de prueba.
vi.mock("@stellar/varial-sdk",()=>({getAddress:vi.fn(),getNetwork:vi.fn(),signMessage:vi.fn()}));
// Dirección pública del ejemplo SEP-53.
const key="GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L";
/** Sin argumentos, comprueba que no se llama al diálogo de autorización. */
test("bloquea una red distinta antes de solicitar la firma",async()=>{
  // Sin conexión a ninguna red.
  vi.mocked(getNetwork).mockResolvedValue({network:"otra",networkPassphrase:"otra"});
  // Exigir identificación exacta.
  await expect(sign(key,"prueba")).rejects.toThrow("Testnet");
  // No firmar en otra red.
  expect(signMessage).not.toHaveBeenCalled();
});
/** Sin argumentos, verifica el rechazo de cambios y cancelaciones sin emitir firma. */
test("detecta cuenta distinta y cancelación",async()=>{
  // Respuesta local del adaptador.
  vi.mocked(getNetwork).mockResolvedValue({network:"TESTNET",networkPassphrase:testnet});
  // Alternar contexto del navegador.
  vi.mocked(getAddress).mockResolvedValueOnce({address:"otra"}).mockResolvedValue({address:key});
  // Detectar cambio de identidad.
  await expect(checkWallet(key)).rejects.toThrow("cuenta");
  // La persona rechaza el diálogo.
  vi.mocked(signMessage).mockResolvedValue({signedMessage:null,signerAddress:key});
  // No continuar hacia la API.
  await expect(sign(key,"prueba")).rejects.toThrow("cancelada");
  // Abreviar solo para etiquetas.
  expect(shortAddress(key)).toBe("GBXFXN…ZYCP7L");
});
