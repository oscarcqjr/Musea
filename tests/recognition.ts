// Escenarios de reconocimiento exclusivamente en musea_test. Sin pagos ni firmas de red.
// Crear identificadores efímeros sin claves Stellar.
import {randomUUID,randomBytes} from "node:crypto";
// Esperar el puerto local.
import {once} from "node:events";
// Verificar igualdad estricta y aislar la comprobación de cuentas.
import {expect,vi} from "vitest";
// Fijar el entorno de pruebas en cada conexión.
import {database} from "../apps/api/src/db/connection";
// Recorrer los mismos middlewares que en desarrollo.
import {createApp} from "../apps/api/src/app";
// Emplear el formato real de la sesión de prueba.
import {digest,origin} from "../apps/api/src/auth";
// No consultar Horizon con perfiles ficticios.
import * as network from "../apps/api/src/testnet";
/** Sin argumentos. Prueba sumas, desempates, permisos y retirada de consentimiento. Elimina exclusivamente sus propios registros. */
export async function recognitionTest() {
  // Separar preparación, catálogo y API.
  const owner=database("test","owner"),reader=database("test","reader"),member=database("test","member");
  // Escuchar en un puerto temporal local.
  const server=createApp(reader,member).listen(0,"127.0.0.1");
  // No conectar antes de arrancar.
  await once(server,"listening");
  // Recuperar el puerto asignado.
  const address=server.address();
  // Evitar destinos externos.
  if(!address || typeof address==="string") throw Error("Puerto local ausente");
  // No enviar el contexto a terceros.
  const base="http://127.0.0.1:"+address.port+"/api/";
  // Dos donadores y dos artistas sintéticos.
  const users=["D","E","F","H"].map(letter=>({id:randomUUID(),wallet:"G"+letter.repeat(55),name:"Prueba "+letter}));
  // Asignar participantes de forma reproducible.
  const [a,b,c,d]=[users[0]!,users[1]!,users[2]!,users[3]!] as const;
  // Limitar la limpieza a estas identidades.
  const ids=users.map(u=>u.id),raw=randomBytes(32).toString("hex");
  // El único doble sustituye la comprobación de red para la preferencia privada.
  const guard=vi.spyOn(network,"onTestnet").mockResolvedValue(true);
  // Contexto temporal sin registro de cookies.
  const headers={origin,"X-Musea":"1","X-Wallet":a.wallet,cookie:"museaSession="+raw,"Content-Type":"application/json"};
  // Valores iniciales obligatorios.
  const hidden={ranking:false,totals:false,artists:false,biggest:false,badge:false};
  // Separar respuesta privada y pública.
  const mine="me/stats",profile="users/"+a.id+"/recognition";
  /** Recibe ruta y devuelve JSON si hay éxito. Solo la ruta privada lleva cookie. */
  async function get(path:string) {
    // Leer como visitante sin credenciales cuando corresponda.
    const response=await fetch(base+path,path===mine?{headers}:{});
    // Detectar fallos HTTP.
    expect(response.status).toBe(200);
    // No conservar estadísticas tras cambios.
    expect(response.headers.get("cache-control")).toBe("no-store");
    // Las aserciones comparan campos exactos.
    return await response.json() as Record<string,unknown>;
  }
  /** Recibe preferencias y devuelve el estado HTTP de la actualización propia. */
  async function update(data:object) {
    // Enviar únicamente las preferencias de prueba.
    return (await fetch(base+mine,{method:"PATCH",headers,body:JSON.stringify(data)})).status;
  }
  /** Recibe participantes, obra, stroops, desfase mensual y estado. Inserta una muestra sintética sin tocar desarrollo. */
  async function support(from:typeof a,to:typeof a,work:string,amount:string,seconds:number,confirmed=true) {
    // Cada evento tiene una clave independiente incluso con el mismo importe.
    const id=randomUUID(),hash=randomBytes(32).toString("hex");
    await owner.query(`
      -- Crear la intención con todos los participantes fijados. Sin FK a entornos externos.
      INSERT INTO donation_intents(id,artwork_id,payer_id,creator_id,payer,recipient,amount,memo,seq,fee,started,expires,hash,state)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,1,100,1,301,$9,$10)`,
      // Valores exclusivos de la prueba SQL.
      [id,work,from.id,to.id,from.wallet,to.wallet,amount,randomBytes(32),hash,confirmed?"confirmed":"pending"]);
    // Una intención sin recibo no debe sumar.
    if(!confirmed) return;
    await owner.query(`
      -- Usar el cierre de ledger simulado, no el momento de inserción, en el límite de mes UTC.
      INSERT INTO donations(intent_id,tx_hash,ledger,confirmed_at,fee_paid,work_title,donor_name,artist_name)
      VALUES($1,$2,1,(date_trunc('month',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') + $3 * interval '1 second',100,'Prueba','A','B')`,
      // El cero pertenece al mes actual y el segundo anterior al mes pasado.
      [id,hash,seconds]);
  }
  try {
    // Interrumpir ante una conexión inesperada.
    expect((await owner.query("SELECT current_database() AS db")).rows[0].db).toBe("musea_test");
    // Perfiles sintéticos diferenciados de la demo.
    for(const u of users) await owner.query("INSERT INTO users(id,wallet,display_name) VALUES($1,$2,$3)",[u.id,u.wallet,u.name]);
    // Autorizar únicamente al primer donador de prueba.
    await owner.query("INSERT INTO sessions VALUES($1,$2,now()+interval '2 minutes')",[digest(raw),a.wallet]);
    // Denegar lecturas privadas sin cookie.
    expect((await fetch(base+mine,{headers:{"X-Musea":"1"}})).status).toBe(401);
    // Sin rango antes del primer pago.
    expect(await get(mine)).toMatchObject({total:"0",artists:0,badge:null,preferences:hidden,percent:0});
    // Dos obras del mismo artista y una del otro.
    const [one,two,three]=[randomUUID(),randomUUID(),randomUUID()] as const;
    for(const [id,creator] of [[one,c.id],[two,c.id],[three,d.id]]) {
      // No publicar muestras en la galería.
      await owner.query("INSERT INTO artworks(id,creator_id,title,description,alt_text,image_key,image_sha256) VALUES($1,$2,'Prueba','','Prueba','test',repeat('0',64))",[id,creator]);
    }
    // Cinco XLM justo antes del mes.
    await support(a,c,one,"50000000",-1);
    // Otro pago igual, mismo creador.
    await support(a,c,two,"50000000",0);
    // Pendiente de cien XLM que debe excluirse.
    await support(a,d,three,"1000000000",0,false);
    // Segundo donador con el mismo total.
    await support(b,c,one,"40000000",-1);
    // Dos artistas distintos ganan el desempate histórico.
    await support(b,d,three,"60000000",-1);
    // Exactitud sin sumar comisiones.
    expect(await get(mine)).toMatchObject({total:"10",monthly:"5",artists:1,biggest:"5",badge:{name:"Escultura"},historical:null});
    // El visitante solo conoce el perfil público.
    const identity={id:a.id,name:a.name};
    // Sin métricas, ni siquiera progreso o posiciones.
    expect(await get(profile)).toEqual(identity);
    // Usuarios privados no ocupan puestos.
    expect((await get("leaderboard")).items).toEqual([]);
    // Impedir cambio de permisos ajenos.
    expect(await update({...hidden,user_id:b.id})).toBe(400);
    // No aceptar valores ambiguos.
    expect(await update({...hidden,ranking:"false"})).toBe(400);
    // Segundo participante de prueba, sin importes publicados.
    await owner.query("INSERT INTO recognition_preferences(user_id,ranking) VALUES($1,true)",[b.id]);
    // Aceptar solo la clasificación.
    expect(await update({...hidden,ranking:true})).toBe(204);
    // Las cifras de dinero y artistas continúan ocultas.
    const publicA={...identity,historical:"2",monthplace:"1"};
    // Orden histórico y autorización exacta.
    expect((await get("leaderboard")).items).toEqual([{id:b.id,name:b.name,historical:"1",monthplace:null},publicA]);
    // Sin puesto mensual para el segundo donador.
    expect((await get("leaderboard?period=monthly")).items).toEqual([publicA]);
    // Paginación estable por posición.
    expect((await get("leaderboard?after=1")).items).toEqual([publicA]);
    // Retirar ranking y compartir solo el rango.
    expect(await update({...hidden,badge:true})).toBe(204);
    // No filtrar total ni progreso exacto.
    expect(await get(profile)).toEqual({...identity,badge:{id:"escultura",name:"Escultura",minimum:"10"}});
    // La retirada es inmediata.
    expect((await get("leaderboard?period=monthly")).items).toEqual([]);
    // Habilitar solo métricas concretas.
    expect(await update({...hidden,totals:true,biggest:true,artists:true})).toBe(204);
    // Sin rango implícito.
    expect(await get(profile)).toEqual({...identity,total:"10",monthly:"5",biggest:"5",artists:1});
    // Revocar todos los permisos.
    expect(await update(hidden)).toBe(204);
    // Confirmar ausencia de campos en la API, no solo en la pantalla.
    expect(await get(profile)).toEqual(identity);
    // Igualar también los artistas entre ambos pagadores para comprobar el desempate final por UUID.
    await support(a,d,three,"1000000",-1);
    // El otro participante aporta lo mismo a un artista que ya apoyaba.
    await support(b,d,three,"1000000",-1);
    // Las dos identidades aceptan participar sin exponer sus cifras.
    expect(await update({...hidden,ranking:true})).toBe(204);
    // Las mismas cantidades y variedad deben ordenar de forma estable por identificador.
    const tie=(await get("leaderboard")).items as {id:string}[];
    expect(tie.map(item=>item.id)).toEqual([a.id,b.id].sort());
    // Los parámetros del periodo no pueden convertirse en SQL libre.
    expect((await fetch(base+"leaderboard?period=otro")).status).toBe(400);
    // Impedir acceso del lector de catálogo.
    await expect(reader.query("SELECT * FROM support_stats")).rejects.toMatchObject({code:"42501"});
  } finally {
    // Devolver el adaptador real a las pruebas siguientes.
    guard.mockRestore();
    // Liberar HTTP antes de retirar datos.
    await server[Symbol.asyncDispose]();
    // Eliminar la sesión efímera.
    await owner.query("DELETE FROM sessions WHERE digest=$1",[digest(raw)]);
    // Respetar dependencias de recibos.
    await owner.query("DELETE FROM donations WHERE intent_id IN (SELECT id FROM donation_intents WHERE payer_id=ANY($1))",[ids]);
    // Retirar también la intención pendiente.
    await owner.query("DELETE FROM donation_intents WHERE payer_id=ANY($1)",[ids]);
    // Quitar solo obras de los participantes locales.
    await owner.query("DELETE FROM artworks WHERE creator_id=ANY($1)",[ids]);
    // Las preferencias se borran en cascada.
    await owner.query("DELETE FROM users WHERE id=ANY($1)",[ids]);
    // Cerrar los pools incluso cuando falla una aserción.
    await Promise.all([reader.end(),member.end(),owner.end()]);
  }
}
