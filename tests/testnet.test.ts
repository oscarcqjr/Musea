// Política de cuentas con datos estructurales sintéticos. No se generan claves ni sesiones.
// Comprobar condiciones positivas y negativas.
import { test, expect } from "vitest";
// Evaluar la política independientemente de la red.
import { simple } from "../apps/api/src/testnet";
// Dirección pública nula de referencia para validar el formato StrKey.
const key = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
// Única clave de peso estándar.
const signer = {key,type:"ed25519_public_key",weight:1};
// Umbrales predeterminados.
const thresholds = {low_threshold:0,med_threshold:0,high_threshold:0};
// Datos locales que no acreditan una cuenta real.
const account = {account_id:key,signers:[signer],thresholds};
/** Sin argumentos. Verifica política de identidad y autoridad sin solicitudes de red. */
test("acepta únicamente una maestra sencilla", () => {
  // Configuración permitida.
  expect(simple(key,account)).toBe(true);
  // Respuesta cruzada.
  expect(simple(key,{...account,account_id:"otra"})).toBe(false);
  // Clave inválida.
  expect(simple("G"+"A".repeat(55),account)).toBe(false);
  // Peso insuficiente.
  expect(simple(key,{...account,thresholds:{...thresholds,high_threshold:2}})).toBe(false);
  // Ausencia, multifirma, delegación, desactivación y tipo incorrecto.
  for (const signers of [[],[signer,signer],[{...signer,key:"otra"}],[{...signer,weight:0}],[{...signer,type:"sha256_hash"}]]) {
    // Denegar por defecto.
    expect(simple(key,{...account,signers})).toBe(false);
  }
});
