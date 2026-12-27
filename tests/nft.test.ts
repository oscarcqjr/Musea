// Pruebas sin red. Los valores sintéticos nunca producen firmas, donaciones ni transacciones publicadas.
// Aserciones de regresión.
import {expect,test,vi} from "vitest";
// Serializador real del SDK.
import {Asset,Networks,StrKey,nativeToScVal,scValToNative} from "@stellar/stellar-sdk/base";
// Contrastar evidencia local.
import {checkRoles,decodeView,digest} from "../apps/api/src/nft-chain";
// Probar argumentos antes de firmar.
import {price,split,invocation,type Market} from "../apps/web/src/market";
// Solo bytes públicos de prueba.
const artist=StrKey.encodeEd25519PublicKey(Buffer.alloc(32,1));
// Otra identidad sintética.
const buyer=StrKey.encodeEd25519PublicKey(Buffer.alloc(32,2));
// Derivar SAC oficial.
const asset=Asset.native().contractId(Networks.TESTNET);
// Copia de laboratorio.
const copy={token:1,id:"00000000-0000-4000-8000-000000000001",author:"perfil",artist,metadata:"{}"};
// Huella de los bytes exactos.
const hash=digest(copy.metadata);
// Estado listado.
const piece={artist,work:Buffer.from(copy.id.replaceAll("-",""),"hex"),digest:Buffer.from(hash,"hex"),uri:"urn:sha256:"+hash,minted:true,closed:false,price:10001n,bps:300,revision:1};
// Comisión actual distinta de la acordada.
const state={admin:artist,asset,treasury:buyer,rate:500,owner:artist,piece:[piece]};
/** Sin parámetros. Comprueba enteros y formatos excluidos. */
test("XLM exactos y reparto incluso en los extremos",()=>{
  // Límite de i64.
  expect(price("922337203685.4775807")).toBe(9223372036854775807n);
  // Resto para el artista.
  expect(split(price("0.0010001"),300)).toEqual({fee:300n,net:9701n});
  // Cada entrada debe rechazarse.
  for(const bad of ["0","-1","1e1","0.00000001","922337203685.4775808"]) expect(()=>price(bad)).toThrow();
});
/** Sin argumentos. Rechaza sustituciones de cadena, token y metadatos. */
test("la proyección rechaza alteraciones y ofertas huérfanas",()=>{
  // Serialización segura.
  expect(decodeView(state,copy).piece?.price).toBe("10001");
  // La venta no sigue activa al cambiar el dueño.
  expect(()=>decodeView({...state,owner:buyer},copy)).toThrow();
  // Prohibir otro activo.
  expect(()=>decodeView({...state,asset:artist},copy)).toThrow();
  // Incluso espacios cambian el hash.
  expect(()=>decodeView(state,{...copy,metadata:"{ }"})).toThrow();
  // Nunca reasignar autor.
  expect(()=>decodeView(state,{...copy,artist:buyer})).toThrow();
  // Rechazar otra obra.
  expect(()=>decodeView(state,{...copy,id:"00"})).toThrow();
  // Reconocer adquisición.
  expect(decodeView({...state,owner:buyer,piece:[{...piece,price:0n,closed:true}]},copy).owner).toBe(buyer);
});
/** Sin argumentos. Inspecciona el ABI de las cinco operaciones en memoria. */
test("el XDR lleva el precio, revisión, cuenta y comisión congelados",()=>{
  // Contrato ficticio sin red.
  const m:Market={...decodeView(state,copy),enabled:true,copy,hash,contract:StrKey.encodeContract(Buffer.alloc(32,3)),ledger:1};
  // Verificar aridad.
  for(const [action,count] of [["attest",4],["mint",2],["list",4],["cancel",2],["buy",5]] as const){
    // Extraer argumentos sin firmar.
    const body=invocation(m,action,buyer,10001n).body;
    // Descartar cualquier operación clásica.
    if(body.type!=="invokeHostFunction") throw Error();
    // Aceptar solo una invocación de contrato.
    const host=body.invokeHostFunctionOp.hostFunction;
    if(host.type!=="hostFunctionTypeInvokeContract") throw Error();
    // Extraer la llamada tipada.
    const call=host.invokeContract;
    // Función exacta.
    expect(call.functionName.toString()).toBe(action);
    // Sin parámetros adicionales.
    expect(call.args).toHaveLength(count);
    // Tarifa histórica.
    if(action==="buy") expect(call.args.map(arg=>scValToNative(arg))).toEqual([1,buyer,10001n,300,1]);
    // La URI se deriva en cadena.
    if(action==="attest") expect(call.args.map(arg=>arg.type)).toEqual(["scvU32","scvBytes","scvAddress","scvBytes"]);
  }
  // Sin modificación del precio.
  expect(()=>invocation(m,"buy",buyer,1n)).toThrow();
  // Sin coma flotante.
  expect(scValToNative(nativeToScVal(10001n,{type:"i128"}))).toBe(10001n);
});

/** Sin parámetros. Rechaza roles intercambiados, coincidentes o ausentes, sin usar cuentas reales. */
test("la instancia debe coincidir con ambos roles aprobados",()=>{
  // Simular las direcciones públicas validadas por el operador.
  vi.stubEnv("MUSEA_NFT_ADMIN",artist);
  // El receptor de la tasa es otra cuenta.
  vi.stubEnv("MUSEA_NFT_TREASURY",buyer);
  try{
    // Aceptar únicamente la correspondencia correcta.
    expect(()=>checkRoles(state)).not.toThrow();
    // Un mismo Wasm puede desplegarse con parámetros invertidos.
    expect(()=>checkRoles({admin:buyer,treasury:artist})).toThrow();
    // Una sola dirección no cumple la separación de funciones.
    expect(()=>decodeView({...state,treasury:artist},copy)).toThrow();
    // No inferir el receptor de la cadena si falta la referencia local.
    vi.stubEnv("MUSEA_NFT_TREASURY",undefined);
    // Fallar cerrado.
    expect(()=>checkRoles(state)).toThrow();
  }finally{
    // Ningún cambio de configuración debe escapar de la prueba.
    vi.unstubAllEnvs();
  }
});
