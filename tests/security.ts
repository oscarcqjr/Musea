// Pruebas aisladas de protocolo y autorización. Ningún dato de prueba representa un inicio real de Oscar.
// Usar dobles solo para la disponibilidad de Horizon.
import {expect,vi} from "vitest";
// Esperar la apertura del servidor temporal.
import {once} from "node:events";
// Crear referencias efímeras, nunca claves de Stellar.
import {randomBytes} from "node:crypto";
// Producir imagen de prueba sin archivos externos.
import sharp from "sharp";
// Usar exclusivamente musea_test.
import {database} from "../apps/api/src/db/connection";
// Incluir todas las rutas de producción.
import {createApp} from "../apps/api/src/app";
// Verificar funciones reales.
import {consume,digest,validSignature,origin} from "../apps/api/src/auth";
// Sustituir solo la consulta de elegibilidad durante la prueba HTTP.
import * as network from "../apps/api/src/testnet";
// Reutilizar la obra y las sesiones sintéticas del escenario de autorización.
import {donationHttp} from "./donation-http";
// Dirección del caso ASCII oficial de SEP-53.
const key="GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L";
// Identidad distinta para pruebas negativas.
const other="GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
// Firma pública de Hello, World! publicada en SEP-53, sin material privado.
const vector="fO5dbYhXUhBMhe6kId/cuVq/AfEnHRHEvsP8vXh03M1uLpi5e46yO2Q8rEBzu3feXQewcQE5GArp88u6ePK6BA==";
/** Sin argumentos. Prueba seguridad HTTP y concurrencia con un catálogo ya migrado. Libera filas propias al terminar. */
export async function security() {
  // Vector conocido sin usar la wallet de Oscar.
  expect(validSignature(key,"Hello, World!",vector)).toBe(true);
  // Firma de otra clave.
  expect(validSignature(other,"Hello, World!",vector)).toBe(false);
  // Mensaje alterado.
  expect(validSignature(key,"Hello, World?",vector)).toBe(false);
  // Separar preparación del rol operativo.
  const owner=database("test","owner"),member=database("test","member"),reader=database("test","reader");
  // Puerto efímero de pruebas.
  const server=createApp(reader,member).listen(0,"127.0.0.1");
  // Esperar antes de usar el puerto.
  await once(server,"listening");
  // Consultar puerto asignado.
  const address=server.address();
  // Evitar destinos externos.
  if(!address || typeof address==="string") throw Error("Sin puerto");
  // Mantener tráfico HTTP local.
  const endpoint="http://127.0.0.1:"+address.port+"/api/";
  // Cookie sintética solo para probar permisos tras la etapa de autenticación.
  const raw=randomBytes(32).toString("hex"),hash=digest(raw);
  // Delimitar limpieza a esta ejecución.
  const hashes=[hash,digest(raw+"a"),digest(raw+"b")];
  // Registrar identificadores de retos públicos para limpieza.
  const nonces:string[]=[];
  // No eliminar perfiles ajenos al ensayo.
  let profile:string|undefined;
  /** Recibe ruta, datos, método y contexto opcional. Devuelve respuesta local sin registrar cabeceras. */
  function call(path:string,body:object,method="POST",cookie="",wallet=key) {
    // Diferenciar formularios binarios.
    const files=body instanceof FormData;
    // Reproducir el contrato del navegador.
    return fetch(endpoint+path,{method,headers:{origin,cookie,"X-Musea":"1","X-Wallet":wallet,...(files?{}:{"Content-Type":"application/json"})},body:files?body:JSON.stringify(body)});
  }
  /** Sin argumentos. Obtiene reto y contexto efímero sin exponerlos en la salida. */
  async function challenge() {
    // Solicitar una prueba nueva.
    const r=await call("auth/challenge",{wallet:key});
    // Comprobar disponibilidad.
    expect(r.status).toBe(200);
    // Datos públicos.
    const {nonce,message}=await r.json() as {nonce:string;message:string};
    // Restringir eliminación posterior.
    nonces.push(nonce);
    // Comprobar todos los vínculos.
    expect(message.split("\n").slice(0,5)).toEqual(["Musea | Iniciar sesión",origin,"Test SDF Network ; September 2015",key,nonce]);
    // No imprimir la cookie.
    const header=r.headers.get("set-cookie")??"";
    // Exigir ambas protecciones.
    expect(header.includes("HttpOnly") && header.includes("SameSite=Strict")).toBe(true);
    // Solo reenviar el par nombre y valor.
    const cookie=header.split(";")[0]!;
    return {nonce,cookie,browser:digest(cookie.split("=")[1]!)};
  }
  try {
    // Bloquear CSRF.
    expect((await fetch(endpoint+"auth/challenge",{method:"POST",headers:{origin:"https://otro.invalid","X-Musea":"1"}})).status).toBe(403);
    // Rechazar StrKey inválido.
    expect((await call("auth/challenge",{wallet:"invalida"})).status).toBe(400);
    // Sin sesión.
    expect((await call("me",{},"PATCH")).status).toBe(401);
    // No abrir el procesador de imágenes.
    expect((await call("artworks",{})).status).toBe(401);
    // Intentos limitados por desafío.
    const first=await challenge();
    // El vector público no corresponde a este desafío.
    const proof={nonce:first.nonce,signature:vector};
    // Sin cookie del navegador.
    expect((await call("auth/verify",proof)).status).toBe(401);
    // No crear sesión por firma inválida.
    for(let i=0;i<4;i++) expect((await call("auth/verify",proof,"POST",first.cookie)).status).toBe(401);
    // El cuarto intento no obtiene el mensaje.
    expect((await owner.query("SELECT attempts FROM challenges WHERE nonce=$1",[first.nonce])).rows[0].attempts).toBe(3);
    // Probar caducidad sin esperar minutos.
    const stale=await challenge();
    // Modificación reservada al propietario de pruebas.
    await owner.query("UPDATE challenges SET expires=now() WHERE nonce=$1",[stale.nonce]);
    // Caducidad en la propia sentencia final.
    expect(await consume(member,stale.nonce,stale.browser,hash)).toBe(false);
    // Comprobar únicamente el paso SQL posterior a la firma.
    const race=await challenge();
    // Dos conexiones compiten por la misma fila.
    const results=await Promise.all(hashes.slice(1).map(h=>consume(member,race.nonce,race.browser,h)));
    // Exactamente una inserción.
    expect(results.sort()).toEqual([false,true]);
    // Un tercer intento también falla.
    expect(await consume(member,race.nonce,race.browser,hash)).toBe(false);
    // Aislar permisos HTTP de la disponibilidad de red, sin sustituir verificación de firma.
    const horizon=vi.spyOn(network,"onTestnet").mockResolvedValue(true);
    // Fixture SQL de autorización, nunca login simulado en producción.
    await owner.query("INSERT INTO sessions VALUES($1,$2,now()+interval '1 minute')",[hash,key]);
    // Usarlo solo contra la instancia efímera.
    const cookie="museaSession="+raw;
    // Evitar alterar datos previos.
    expect((await owner.query("SELECT id FROM users WHERE wallet=$1",[key])).rowCount).toBe(0);
    // Perfil mínimo.
    const data={name:"Prueba",bio:""};
    // Intento de asignación de titular.
    expect((await call("me",{...data,wallet:other},"PATCH",cookie)).status).toBe(400);
    // Dar de alta con permisos restringidos.
    const saved=await call("me",data,"PATCH",cookie);
    // Verificar INSERT y FOR SHARE.
    expect(saved.status).toBe(200);
    // Guardar exclusivamente el ID propio.
    profile=await saved.json() as string;
    // Edición del propio perfil.
    expect((await call("me",{...data,name:"Nuevo"},"PATCH",cookie)).status).toBe(200);
    // Preparar multipart real.
    const form=new FormData(),fields={title:"Obra",description:"",altText:"Rojo"};
    // Incorporar textos.
    for(const [k,v] of Object.entries(fields)) form.set(k,v);
    // Generar imagen original.
    const png=await sharp({create:{width:4,height:4,channels:3,background:"red"}}).png().toBuffer();
    // Confirmar que el nombre externo se descarta.
    form.set("image",new Blob([new Uint8Array(png)],{type:"image/png"}),"../../archivo.png");
    // Derechos sin confirmar.
    expect((await call("artworks",form,"POST",cookie)).status).toBe(400);
    // Declaración explícita.
    form.set("rights","true");
    // Publicar desde sesión de prueba.
    const created=await call("artworks",form,"POST",cookie);
    // Verificar recodificación y permisos SQL.
    expect(created.status).toBe(200);
    // Consultar resultado público.
    const id=await created.json() as string;
    // Ruta generada por el servidor.
    const image=await fetch(endpoint+"images/"+id+".webp");
    // Formato recodificado.
    expect(image.headers.get("content-type")).toBe("image/webp");
    // Edición propia.
    expect((await call("artworks/"+id,fields,"PATCH",cookie)).status).toBe(200);
    // Cambiar titular del escenario sintético.
    await owner.query("UPDATE sessions SET wallet=$2 WHERE digest=$1",[hash,other]);
    // Denegar obra de otro autor.
    expect((await call("artworks/"+id,fields,"PATCH",cookie,other)).status).toBe(403);
    // Comprobar pagos privados entre dos usuarios locales sin llamar a Stellar.
    await donationHttp(owner,endpoint,id,cookie,hash,other,key);
    // Pérdida de elegibilidad.
    horizon.mockResolvedValue(false);
    // Revocación.
    expect((await call("me",data,"PATCH",cookie,other)).status).toBe(403);
    // La sesión ya no existe.
    expect((await call("me",data,"PATCH",cookie,other)).status).toBe(401);
    // Preparar cookie vencida.
    await owner.query("INSERT INTO sessions VALUES($1,$2,now())",[hash,key]);
    // No aceptar vencidas.
    expect((await call("me",data,"PATCH",cookie)).status).toBe(401);
    // Preparar cierre de sesión.
    await owner.query("UPDATE sessions SET expires=now()+interval '1 minute' WHERE digest=$1",[hash]);
    // Revocar explícitamente.
    expect((await call("auth/logout",{},"POST",cookie)).status).toBe(204);
    // No reutilizar la cookie.
    expect((await call("me",data,"PATCH",cookie)).status).toBe(401);
    // Saturar el límite de IP usando entradas inválidas sin crear filas.
    for(let i=0;i<16;i++) {
      // Comprobar el middleware real.
      const response=await call("auth/challenge",{});
      // El exceso queda bloqueado.
      if(i===15) expect(response.status).toBe(429);
    }
  } finally {
    // Restaurar Horizon.
    vi.restoreAllMocks();
    // Cerrar el servidor temporal.
    await server[Symbol.asyncDispose]();
    // Retirar publicaciones antes de su FK.
    await owner.query("DELETE FROM artworks WHERE creator_id=$1",[profile]);
    // Borrar solo el perfil del ensayo.
    await owner.query("DELETE FROM users WHERE id=$1",[profile]);
    // Limpiar desafíos propios.
    await owner.query("DELETE FROM challenges WHERE nonce=ANY($1)",[nonces]);
    // Limpiar sesiones propias.
    await owner.query("DELETE FROM sessions WHERE digest=ANY($1)",[hashes]);
    // Cerrar todos los pools.
    await Promise.all([owner.end(),member.end(),reader.end()]);
  }
}
