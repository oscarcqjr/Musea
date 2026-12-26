// Ensayo local aislado de SEP-53. Nunca entrega una sesión ni transmite una transacción.
// Resolver las dependencias desde sus paquetes originales.
import { createRequire } from "node:module";
// La prueba usa un identificador impredecible de uso único.
import { randomBytes } from "node:crypto";
// Resolver la página sin exponer el directorio de trabajo.
import { fileURLToPath } from "node:url";
// El SDK oficial verifica la clave pública y los bytes de la firma.
import { Keypair, Networks, StrKey } from "@stellar/stellar-sdk";
// Servir solo los recursos explícitamente enumerados.
import express from "express";
// Encontrar el SDK usado por el frontend.
const web = createRequire(new URL("../apps/web/package.json", import.meta.url));
// El ensayo no carga la API del catálogo ni toca PostgreSQL.
const app = express();
// Fijar el origen para no confiar en la cabecera de un tercero.
const origin = "http://localhost:5182";
// Mantener en memoria una prueba efímera para un solo navegador local.
let probe;

/** Recibe petición, respuesta y continuación. Rechaza otros dominios y sitios o continúa sin resultado. */
app.use((req, res, next) => {
  // No conservar mensajes en caché.
  res.set("Cache-Control", "no-store");
  // Limitar recursos y evitar marcos externos.
  res.set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  // No aceptar otro origen.
  if (req.get("host") !== "localhost:5182" || (req.method === "POST" && req.get("origin") !== origin)) return res.sendStatus(403);
  // Pasar al cuerpo pequeño o al recurso estático.
  next();
});
// Limitar el tamaño antes de leer la firma.
app.use(express.json({limit:"2kb"}));
/** Sin entrada de usuario. Envía la página HTML como respuesta. */
app.get("/", (_req,res) => res.sendFile(fileURLToPath(new URL("./probe.html",import.meta.url))));
/** Sirve el archivo oficial UMD del SDK instalado sin usar CDN. */
app.get("/wallet.js", (_req,res) => res.sendFile(web.resolve("@stellar/varial-sdk")));
/** Entrega la interfaz de ensayo al navegador. */
app.get("/probe.js", (_req,res) => res.sendFile(fileURLToPath(new URL("./probe.js",import.meta.url))));
/** Recibe una dirección pública y devuelve el mensaje fijo de prueba con nonce nuevo. */
app.post("/message", (req,res) => {
  // Ningún dato privado se necesita para comprobar SEP-53.
  const address = req.body?.address;
  // Solo claves clásicas G válidas.
  if (typeof address !== "string" || !StrKey.isValidEd25519PublicKey(address)) return res.sendStatus(400);
  // Saltos LF y UTF-8 sin normalizar.
  const message = ["Musea | Prueba SEP-53 sin inicio de sesión", origin, Networks.TESTNET, address, randomBytes(32).toString("hex")].join("\n");
  // La vigencia máxima es de cinco minutos.
  probe = { address, message, expires: Date.now()+300000 };
  // La extensión debe mostrar exactamente el texto enviado.
  res.json({message});
});
/** Recibe la firma Base64 y devuelve solo el resultado de la comprobación, sin conservarla. */
app.post("/check",(req,res)=>{
  // Recuperar el texto que originó el servidor, nunca el aportado por el cliente.
  const current = probe;
  // Descartarlo antes de verificar para impedir su segundo uso.
  probe = undefined;
  // La firma se procesa en memoria y jamás se registra.
  const signature = req.body?.signature;
  // Rechazar entradas sin contexto.
  if (!current || current.expires <= Date.now() || typeof signature !== "string") return res.sendStatus(400);
  // Recuperar los 64 bytes Ed25519.
  const bytes = Buffer.from(signature,"base64");
  // Construir únicamente la representación pública.
  const key = Keypair.fromPublicKey(current.address);
  // Verificar el original y un control negativo.
  const valid = bytes.length === 64 && key.verifyMessage(current.message, bytes) && !key.verifyMessage(current.message+"!",bytes);
  // No imprimir direcciones ni firmas.
  console.log(valid ? "SEP53: firma válida y control negativo correcto" : "SEP53: incompatible");
  // No emitir cookies ni tokens.
  res.json({valid});
});
/** Error y contexto HTTP entrantes. La respuesta genérica evita imprimir datos sensibles. */
app.use((_error,_req,res,_next)=>res.sendStatus(400));
/** Al iniciar, sin argumentos ni retorno, anunciar la URL local. */
app.listen(5182,"127.0.0.1",error=>{if(error) throw error; console.log(origin)});
