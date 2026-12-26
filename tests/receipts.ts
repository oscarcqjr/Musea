// Prueba HTTP privada sobre la obra de musea_test. La evidencia de red procede del doble del escenario de pagos.
// Comprobar respuestas y restricciones persistentes.
import {expect} from "vitest";
// Generar un identificador de sesión desechable, nunca una clave de Stellar.
import {randomBytes,createHash} from "node:crypto";
// Reservar preparación y limpieza al entorno de prueba.
import type {Pool} from "pg";
// Enviar el origen permitido por la aplicación local.
import {origin} from "../apps/api/src/auth";
// Cliente de intenciones privado ya configurado por la prueba anterior.
type Call=(path:string,body?:object,wallet?:string)=>Promise<Response>;
/** Recibe base y contexto sintéticos. Comprueba lectura, integridad y mensajes con sesiones separadas, sin red Stellar. */
export async function checkReceipts(db:Pool,call:Call,endpoint:string,artworkId:string,cookie:string,payer:string,artist:string,small:string) {
  // Evitar endpoints públicos de perfil.
  const base=endpoint+"receipts";
  // Segunda sesión para reproducir el acceso tras volver a entrar.
  const raw=randomBytes(32).toString("hex"),hash=createHash("sha256").update(raw).digest("hex");
  // No imprimir identificadores de sesión.
  const fresh="museaSession="+raw;
  /** Recibe ruta, contexto de prueba y mensaje opcional. Devuelve respuesta del historial o de escritura. */
  function access(path:string,session=cookie,message?:unknown,wallet=payer) {
    // Ejercer permisos en la API real.
    const headers={origin,cookie:session,"X-Musea":"1","X-Wallet":wallet,"Content-Type":"application/json"};
    // No enviar identidad en el cuerpo.
    return message===undefined?fetch(base+path,{headers}):fetch(base+path+"/message",{method:"POST",headers,body:JSON.stringify({message})});
  }
  /** Recibe XLM exactos y crea un comprobante local mediante el doble de Horizon. */
  async function confirmed(amount:string) {
    // Aunque haya varias donaciones anteriores, abrir la ficha debe dar el estado inicial.
    const query="?artworkId="+artworkId;
    expect(await (await call(query)).json()).toBeNull();
    // Asociar la misma obra con otra intención.
    const t=await (await call("",{artworkId,amount})).json() as {id:string;hash:string};
    // No reutilizar ninguna prueba previa.
    const path="/"+t.id,body={hash:t.hash};
    // Una intención aún no es un pago.
    expect((await access(path,cookie,"antes")).status).toBe(404);
    // Reservar sin transmitir.
    expect((await call(path+"/reserve",body)).status).toBe(200);
    // Al recargar durante la verificación se recupera exclusivamente el hash pendiente.
    expect(await (await call(query)).json()).toMatchObject({id:t.id,state:"pending",hash:t.hash});
    // Pendiente tampoco habilita la escritura.
    expect((await access(path,cookie,"pendiente")).status).toBe(404);
    // Confirmar solo con el verificador de prueba.
    expect((await call(path+"/confirm",body)).status).toBe(200);
    // Una confirmación no debe aparecer como una intención pendiente en la próxima visita.
    expect(await (await call(query)).json()).toBeNull();
    // Usar el mismo UUID en el historial.
    return path;
  }
  try {
    // Crear otra sesión del mismo titular.
    await db.query("INSERT INTO sessions VALUES($1,$2,now()+interval '2 minutes')",[hash,payer]);
    // Anónimo sin cookie.
    expect((await access("/"+small,"")).status).toBe(401);
    // Un stroop menos del mínimo.
    const below=await confirmed("9.9999999");
    // La suma con el pago anterior supera diez pero no cuenta.
    expect((await access(below,cookie,"no acumular")).status).toBe(404);
    // Umbral exacto incluido.
    const path=await confirmed("10");
    // Un stroop por encima.
    const more=await confirmed("10.0000001");
    // Verificar la acción para un recibo antiguo de 10 XLM aunque haya otro pago posterior.
    const before=await (await access("?direction=sent",fresh)).json() as {items:unknown[]};
    expect(before.items).toContainEqual(expect.objectContaining({id:path.slice(1),canWrite:true,hasMessage:false}));
    // Un stroop por debajo nunca ofrece escritura.
    expect(before.items).toContainEqual(expect.objectContaining({id:below.slice(1),canWrite:false,hasMessage:false}));
    // Una segunda sesión del pagador recupera el recibo.
    const detail=await access(path,fresh);
    // Evitar caché privada.
    expect(detail.headers.get("cache-control")).toBe("no-store");
    // Confirmar importes y privacidad.
    expect(await detail.json()).toMatchObject({payer,recipient:artist,network:"TESTNET",xlm:"10.0000000",fee:"0.0000100",message:null,canWrite:true});
    // No admitir blancos, exceso, tipos inválidos ni NUL.
    for(const invalid of [" ","a".repeat(501),42,"\0"]) expect((await access(path,cookie,invalid)).status).toBe(400);
    // Comprobar que el servidor conserva texto sin interpretarlo.
    const literal="<img src=x onerror=alert(1)>";
    // Dos sesiones concurrentes del mismo donador.
    const pair=await Promise.all([access(path,cookie,literal),access(path,fresh,literal)]);
    // Solo una inserción.
    expect(pair.map(r=>r.status).sort()).toEqual([201,409]);
    // Prohibir cambios posteriores.
    expect((await access(path,cookie,"sustituir")).status).toBe(409);
    // Quinientos caracteres Unicode completos.
    expect((await access(more,cookie,"🎨".repeat(500))).status).toBe(201);
    // Listado privado del pagador.
    const sent=await (await access("?direction=sent")).json() as {items:unknown[]};
    // Solo confirmadas.
    expect(sent.items).toHaveLength(4);
    // Una vez escrito, el historial conserva solo la indicación de lectura.
    expect(sent.items).toContainEqual(expect.objectContaining({id:path.slice(1),canWrite:false,hasMessage:true}));
    // Sin mensajes en el resumen.
    expect(JSON.stringify(sent)).not.toContain(literal);
    // Validación del cursor antes de SQL.
    expect((await access("?direction=sent&cursor=error")).status).toBe(400);
    // Cambiar solo la identidad de la sesión sintética.
    await db.query("UPDATE sessions SET wallet=$2 WHERE digest=$1",[hash,artist]);
    // Solo el artista y el donador leen el mensaje.
    expect(await (await access(path,fresh)).json()).toMatchObject({sent:false,message:literal,canWrite:false});
    // El artista no puede escribir como donador.
    expect((await access(path,fresh,"texto",artist)).status).toBe(404);
    // Ambas perspectivas coinciden.
    const inbox=await (await access("?direction=received",fresh)).json() as {items:unknown[]};
    expect(inbox.items).toHaveLength(4);
    // El artista puede consultar el texto bajo demanda y no puede reemplazarlo.
    expect(inbox.items).toContainEqual(expect.objectContaining({id:path.slice(1),sent:false,hasMessage:true,canWrite:false}));
    expect(JSON.stringify(inbox)).not.toContain(literal);
    // Tercero ajeno al pago.
    await db.query("UPDATE sessions SET wallet='tercero' WHERE digest=$1",[hash]);
    // No revelar existencia ni cuerpo.
    expect((await access(path,fresh)).status).toBe(404);
    // El tercero no puede escribir.
    expect((await access(path,fresh,"texto","tercero")).status).toBe(404);
    // El filtro no permite enumeración.
    expect(await (await access("?direction=sent",fresh)).json()).toEqual({items:[],next:null});
  } finally {
    // El escenario padre retira los pagos y sus mensajes por cascada.
    await db.query("DELETE FROM sessions WHERE digest=$1",[hash]);
  }
}
