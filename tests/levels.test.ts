// Pruebas de la configuración de insignias sobre stroops exactos, sin cuentas ni base de datos.
import {expect,test} from "vitest";
// Usar los mismos límites que consume la API.
import {levels,progress} from "../apps/api/src/recognition";
// Cada caso recibe el nivel y su índice y exige un cambio exactamente en el umbral.
levels.forEach((level,index)=>{
  // Sin argumentos. Prueba el último stroop del nivel anterior y el primero del actual.
  test("umbral inclusivo · "+level.name,()=>{
    // Comprobar que no se adelanta una insignia al redondear.
    expect(progress(level.minimum-1n).badge?.id).toBe(levels[index-1]?.id);
    // En el límite exacto se concede el nuevo rango.
    expect(progress(level.minimum).badge?.id).toBe(level.id);
  });
});
// Sin parámetros. Comprueba el progreso parcial y el rango final sin meta inalcanzable.
test("progreso de tramo y rango máximo",()=>{
  // De cinco a diez XLM, siete y medio representan la mitad.
  expect(progress(75_000_000n)).toMatchObject({remaining:"2.5",percent:50,next:{name:"Escultura"}});
  // El máximo permanece estable incluso tras superar el umbral.
  expect(progress(1_100_000_000n)).toMatchObject({remaining:"0",percent:100,next:null});
});
