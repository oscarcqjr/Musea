// Verificar límites y exactitud sin consultar la red.
// Ejecutar casos independientes del SDK.
import {expect,test} from "vitest";
// Usar las funciones de producción.
import {stroops,xlm} from "../apps/api/src/money";
/** Sin parámetros, comprueba conversiones en ambas direcciones. */
test("límites inclusivos y un stroop de diferencia",()=>{
  // Límite inferior.
  expect(stroops("0.1")).toBe(1000000n);
  // Límite superior.
  expect(stroops("100")).toBe(1000000000n);
  // Un solo stroop adicional.
  expect(stroops("0.1000001")).toBe(1000001n);
  // La comisión puede ser menor que el pago mínimo.
  expect(xlm(100n)).toBe("0.0000100");
  // Ida y vuelta exacta.
  expect(xlm(stroops("99.9999999")!)).toBe("99.9999999");
});
/** Sin parámetros, comprueba que no hay coerción de entradas. */
test("rechaza formatos imprecisos y límites excedidos",()=>{
  // Ningún valor se corrige silenciosamente.
  for(const value of [null,0.1,"","0","-1","1.00000000","100.0000001","0.0999999","1e0","1,5"," 1","01","9".repeat(500)]) expect(stroops(value)).toBeNull();
});
