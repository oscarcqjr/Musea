// Escenario HTTP sobre musea_test. Horizon es un doble explícito, nunca se firma ni se envía XDR.
// Evitar colisiones con perfiles de otras pruebas.
import {randomUUID} from "node:crypto";
// Usar únicamente la base de prueba ya migrada.
import type {Pool} from "pg";
// Controlar respuestas de red y contar filas.
import {expect,vi} from "vitest";
// Aislar cotización y lectura. El SQL y las rutas son reales.
import * as stellar from "../apps/api/src/stellar";
// Reproducir la cabecera de origen permitida.
import {origin} from "../apps/api/src/auth";
// Probar la ampliación del bloque 3 antes de restaurar la identidad del artista.
import {checkReceipts} from "./receipts";
/** Recibe entorno de prueba, obra, sesión sintética y cuentas públicas. Prueba concurrencia, limpia filas y restaura la sesión. */
export async function donationHttp(owner:Pool,endpoint:string,artworkId:string,cookie:string,digest:string,payer:string,artist:string) {
  // Solo este UUID se elimina al terminar.
  const pid=randomUUID(),base=endpoint+"donation-intents";
  // No consultar cuentas de red.
  const pricing=vi.spyOn(stellar,"quote").mockResolvedValue({fee:"100",seq:"123456789"});
  // Emular retraso inicial sin atribuir hechos on-chain.
  const verification=vi.spyOn(stellar,"reconcile").mockResolvedValue("pending");
  /** Recibe sufijo, cuerpo y dirección de contexto. Devuelve la respuesta HTTP local privada. */
  function call(path:string,body?:object,wallet=payer) {
    // No registrar credenciales.
    return fetch(base+path,{method:body?"POST":"GET",headers:{cookie,origin,"X-Musea":"1","X-Wallet":wallet,"Content-Type":"application/json"},body:body?JSON.stringify(body):null});
  }
  // Cantidad que distingue un stroop.
  const data={artworkId,amount:"0.1000001"};
  try {
    // La sesión sintética ya está asociada al segundo usuario.
    await owner.query("INSERT INTO users(id,wallet,display_name) VALUES($1,$2,'Pagador de prueba')",[pid,payer]);
    // Impedir que el cliente imponga destino.
    expect((await call("",{...data,recipient:artist})).status).toBe(400);
    // Validación monetaria en servidor.
    expect((await call("",{...data,amount:"0.000001"})).status).toBe(400);
    // Dos pestañas compiten por una intención activa.
    const [a,b]=await Promise.all([call("",data),call("",data)]);
    // Ningún conflicto se convierte en error interno.
    expect([a.status,b.status]).toEqual([200,200]);
    // Leer respuesta sin cookies.
    const first=await a.json() as stellar.Intent;
    // Ambos clientes reciben los mismos términos.
    expect(await b.json()).toEqual(first);
    // La obra determina el destino.
    expect(first).toMatchObject({payer,recipient:artist,amount:"1000001",state:"ready"});
    // Cinco minutos exactos.
    expect(Number(first.expires)-Number(first.started)).toBe(300);
    // Cancelación sin envío.
    expect((await call("/"+first.id+"/cancel",{hash:first.hash})).status).toBe(200);
    // Crear una intención distinta después de cancelar.
    const t=await (await call("",data)).json() as stellar.Intent;
    // El nuevo memo impide intercambiar hashes.
    expect(t.hash).not.toBe(first.hash);
    // Vincular cada paso al hash correspondiente.
    const path="/"+t.id+"/",body={hash:t.hash};
    // Un hash ajeno no permite enviar.
    expect((await call(path+"reserve",{hash:first.hash})).status).toBe(400);
    // Solo un navegador recibe permiso de emisión.
    const reserves=await Promise.all([call(path+"reserve",body),call(path+"reserve",body)]);
    // El perdedor debe detenerse.
    expect(reserves.map(r=>r.status).sort()).toEqual([200,409]);
    // No olvidar un posible pago en vuelo.
    expect((await call(path+"cancel",body)).status).toBe(409);
    // No sumar mientras Horizon no confirme.
    expect(await (await call(path+"confirm",body)).json()).toMatchObject({state:"pending",ledger:null});
    // Fallo de lectura después de transmitir.
    verification.mockRejectedValueOnce(Error("timeout"));
    // Mantener incertidumbre.
    expect((await call(path+"confirm",body)).status).toBe(503);
    // Recuperación desde una página nueva.
    expect(await (await call("?artworkId="+artworkId)).json()).toMatchObject({state:"pending",hash:t.hash});
    // Evidencia sintética solo para probar atomicidad.
    verification.mockResolvedValue({ledger:123,date:new Date(Number(t.started)*1000).toISOString(),charged:"100"});
    // Confirmaciones simultáneas.
    const [left,right]=await Promise.all([call(path+"confirm",body),call(path+"confirm",body)]);
    // Comparar recibos ya confirmados.
    const receipt=await left.json();
    // Usar el ledger aportado por el verificador.
    expect(receipt).toMatchObject({state:"confirmed",ledger:"123",hash:t.hash});
    // La carrera debe ser idempotente.
    expect(await right.json()).toEqual(receipt);
    // Otro reintento no modifica el recibo.
    expect(await (await call(path+"confirm",body)).json()).toEqual(receipt);
    // Recuento real, no solo respuesta HTTP.
    expect((await owner.query("SELECT FROM donations WHERE intent_id=$1",[t.id])).rowCount).toBe(1);
    // Usar la misma sesión efímera y los mismos controles de red aislados.
    await checkReceipts(owner,call,endpoint,artworkId,cookie,payer,artist,t.id);
    // Cambiar al titular de la obra.
    await owner.query("UPDATE sessions SET wallet=$2 WHERE digest=$1",[digest,artist]);
    // No filtrar el recibo privado.
    expect((await call("/"+t.id,undefined,artist)).status).toBe(404);
    // Impedir autodonación.
    expect((await call("",data,artist)).status).toBe(403);
  } finally {
    // No afectar pruebas posteriores.
    pricing.mockRestore();verification.mockRestore();
    // Restaurar al pagador del escenario.
    await owner.query("UPDATE sessions SET wallet=$2 WHERE digest=$1",[digest,payer]);
    // El propietario de pruebas elimina primero filas dependientes.
    await owner.query("DELETE FROM donations WHERE intent_id IN (SELECT id FROM donation_intents WHERE payer_id=$1)",[pid]);
    // Retirar solo intenciones creadas en el ensayo.
    await owner.query("DELETE FROM donation_intents WHERE payer_id=$1",[pid]);
    // Conservar el resto del catálogo.
    await owner.query("DELETE FROM users WHERE id=$1",[pid]);
  }
}
