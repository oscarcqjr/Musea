// Mercado primario y colección. El usuario decide por separado si simula, firma y transmite.
// Ofrecer lectura independiente del historial de Horizon.
import {Verification} from "./Verification";
// Ciclo de lectura y consentimiento.
import {useEffect,useState} from "react";
// Compartir solo el formato exacto de XLM.
import {decimal} from "./payment";
// Última comprobación antes de transmitir.
import {checkWallet} from "./varial";
// Usar únicamente Testnet.
import {network,price,split,simulate,signNFT,fingerprint,type Action,type Market} from "./market";
/** Recibe ruta relativa NFT y devuelve JSON fresco o rechaza si falla la verificación. */
async function read<T>(path:string):Promise<T>{
  // Limitar la espera.
  const response=await fetch("/api/nft/"+path,{cache:"no-store",signal:AbortSignal.timeout(25000)});
  // No confundir un fallo con una colección vacía.
  if(!response.ok) throw Error("Lectura NFT fallida.");
  // Contrato de respuesta de la API.
  return response.json();
}
// Etiquetas explícitas.
const labels={attest:"Certificar obra",mint:"Acuñar",list:"Poner en venta",cancel:"Cancelar oferta",buy:"Comprar"};
// Conservar el sobre original en memoria.
type Quote=Awaited<ReturnType<typeof simulate>>;
/** Recibe obra, cuenta activa y relación editorial. Devuelve controles sujetos a autorización en cadena. */
export function Nft({id,wallet,mine}:{id:string;wallet:string|null;mine:boolean}){
  // Sin controles hasta consultar el contrato.
  const [m,setMarket]=useState<Market>();
  // Decimal escrito sin conversión flotante.
  const [input,setInput]=useState("");
  // Simulación visible.
  const [quote,setQuote]=useState<Quote>();
  // No persistir la firma.
  const [signed,setSigned]=useState<Quote["tx"]>();
  // Solo la huella se conserva entre recargas.
  const [pending,setPending]=useState("");
  // Separar la última huella resuelta de la operación pendiente de esta sesión.
  const [resolved,setResolved]=useState("");
  // Estado accesible.
  const [note,setNote]=useState("");
  // Evitar doble clic.
  const [busy,setBusy]=useState(false);
  // Separar cuentas y despliegues.
  const key="musea:nft:"+wallet+":"+id+":"+m?.contract;
  /** Sin parámetros. Consulta el estado de la obra al abrir y descarta lecturas tardías. */
  useEffect(()=>{
    // Identificar montaje.
    let active=true;
    // Sin contrato no hay mercado.
    void read<Market>(id).then(value=>{if(active&&value.enabled)setMarket(value);}).catch(()=>setNote("No se pudo verificar el NFT en Testnet."));
    // Invalidar respuesta tardía.
    return ()=>{active=false;};
  },[id]);
  /** Sin argumentos. Recupera solo el hash de esta cuenta y contrato. */
  useEffect(()=>{
    // Sin reenvío automático.
    if(m&&wallet) setPending(localStorage.getItem(key)??"");
  },[key,m,wallet]);
  // MVP independiente del despliegue.
  if(!m) return note?<p role="alert">{note}</p>:null;
  // Leer estado vigente.
  const p=m.piece,artist=m.copy?.artist;
  // Cero equivale a ausencia de oferta.
  const listed=BigInt(p?.price??0)>0n;
  // Certificación y acuñación requieren cuentas concretas.
  const action:Action|null=!wallet||!m.copy?null:!p?(wallet===m.admin?"attest":null):!p.minted?(wallet===artist?"mint":null):p.closed?null:
    // Solo venta primaria.
    wallet===artist?(listed?"cancel":"list"):listed&&wallet!==m.treasury?"buy":null;
  // Precio firmado o actual.
  const amount=quote?.amount??BigInt(p?.price??0);
  // Nunca aplicar cambios retroactivos.
  const bps=listed?p!.bps:m.rate;
  // Previsualizar reparto exacto.
  const {fee,net}=split(amount,bps);
  /** Sin argumentos. Avanza una etapa por clic y conserva incertidumbre ante fallo de transporte. */
  async function run(){
    // Exigir perfil conectado.
    if(!wallet||!m||busy) return;
    // Bloquear controles mientras responde la extensión.
    setBusy(true);
    // Limpiar aviso anterior.
    setNote("");
    try{
      // Consultar sin volver a transmitir.
      if(pending){
        // Buscar la huella exacta.
        const result=await network.getTransaction(pending);
        // Nunca asumir éxito.
        if(result.status==="NOT_FOUND") return setNote("Sin confirmación. Verifica la huella y vuelve a consultar.");
        // Resultado definitivo.
        setResolved(pending);
        // Retirar el bloqueo solo al conocer el resultado.
        localStorage.removeItem(key);
        // Permitir nuevas acciones.
        setPending("");
        // Releer propietario y condiciones.
        setMarket(await read<Market>(id));
        // Separar confirmación de simulación.
        return setNote(result.status==="SUCCESS"?"Confirmada en Testnet.":"Falló en Testnet. Revisa la oferta.");
      }
      // La sesión del servidor decide, incluso si se modifica la interfaz.
      if(!m.copy&&mine){
        // Sin wallet de destino suministrada.
        const result=await fetch("/api/nft/"+id,{method:"POST",headers:{"X-Musea":"1","X-Wallet":wallet}});
        // No pasar a acuñar tras un conflicto.
        if(!result.ok) throw Error();
        // Mostrar la copia fijada.
        return setMarket(await read<Market>(id));
      }
      // Sin permisos de interfaz.
      if(!action) return;
      // Primer clic sin firma.
      if(!quote) return setQuote(await simulate(m,action,wallet,action==="list"?price(input):amount));
      // Segundo clic sin envío.
      if(!signed) return setSigned(await signNFT(quote.tx,wallet));
      // Confirmar la red al enviar.
      await checkWallet(wallet);
      // Detectar otra pestaña.
      if(localStorage.getItem(key)) return setPending(localStorage.getItem(key)!);
      // Calcular antes del intento.
      const hash=fingerprint(signed);
      // Persistir incluso si se corta la conexión.
      localStorage.setItem(key,hash);
      // No mostrar un segundo botón de envío.
      setPending(hash);
      // Eliminar firma del estado.
      setSigned(undefined);
      // Descartar propuesta usada.
      setQuote(undefined);
      // Tercer clic explícito.
      const answer=await network.sendTransaction(signed);
      // Rechazo explícito de admisión.
      if(answer.status==="ERROR"||answer.status==="TRY_AGAIN_LATER"){
        // Sin reenvíos automáticos.
        localStorage.removeItem(key);
        // Solicitar nueva simulación.
        setPending("");
        // Evitar confirmar un rechazo.
        setNote("RPC rechazó el envío. Actualiza la obra antes de repetir.");
      }
    }catch{
      // No imprimir XDR ni errores internos.
      setNote("Operación sin confirmar. Revisa precio, saldo, cuenta y red. Si hay huella, consulta su estado.");
    }finally{
      // Volver a habilitar el panel.
      setBusy(false);
    }
  }
  // Direcciones completas sin desbordar el panel.
  return <section className="market"><h2>NFT · Stellar Testnet</h2>
    {/* Atribución fija. */}
    {m.copy?<><h3>#{m.copy.token} · {JSON.parse(m.copy.metadata).name}</h3>
      {/* Conservar visible la dirección completa del artista para revisar el destinatario. */}
      <p>Creado por <strong>{JSON.parse(m.copy.metadata).author}</strong><code>{artist}</code></p>
      {/* Comparar con la ficha editable. */}
      <a href={"/api/nft/"+id+"/metadata"}>Metadatos originales</a> · <a href={"/api/nft/"+id+"/image"}>Imagen original</a>
      {/* Mostrar evidencia y estado. */}
      <p>SHA-256<code>{m.hash}</code></p>
      {/* Separar la cuenta titular de la dirección del artista. */}
      <p>{m.owner&&m.owner!==artist?"Coleccionado por":"Titular"} · ledger {m.ledger}<code>{m.owner??(p?"Pendiente de acuñar":"Pendiente de certificación")}</code></p>
    </>:mine?<p>Fijar la copia hará públicos e inmutables tu dirección, nombre, imagen y metadatos.</p>:<p>Sin acuñar</p>}
    {/* Desglose previo a la firma. */}
    {amount>0n&&<>
      {/* Separar las cantidades sin recalcular los valores de la simulación. */}
      <dl className="breakdown">
        {/* El bruto coincide con el precio en stroops del contrato. */}
        <dt>Precio</dt><dd>{decimal(String(amount))} XLM</dd>
        {/* La tasa se fijó al crear la oferta. */}
        <dt>Musea · {bps/100}%</dt><dd>{decimal(String(fee))} XLM</dd>
        {/* El coste de red se revisa aparte antes de firmar. */}
        <dt>Neto del artista</dt><dd>{decimal(String(net))} XLM</dd>
      </dl>
      <p>La compra no transfiere derechos de autor.</p>
    </>}
    {/* Conservar los decimales tecleados. */}
    {action==="list"&&!quote&&!pending&&<label>Precio fijo en XLM <input inputMode="decimal" value={input} onChange={e=>setInput(e.target.value)}/></label>}
    {/* Revisar cuentas antes de abrir Varial. */}
    {quote&&<><h3>{labels[quote.action]}</h3>
      {/* Mostrar los tres identificadores completos antes de solicitar autorización. */}
      <p>Cuenta<code>{wallet}</code></p>
      <p>Contrato<code>{m.contract}</code></p>
      <p>Tesorería<code>{m.treasury}</code></p>
      {/* Distinguir coste máximo y comisión comercial. */}
      <p>Red hasta {decimal(quote.tx.fee)} XLM, incluidos {decimal(quote.resource)} XLM de recursos. Vigente hasta {new Date(Number(quote.tx.timeBounds!.maxTime)*1000).toLocaleTimeString()}.</p>
      {/* Olvidar sin enviar. */}
      <button className="secondary" disabled={busy} onClick={()=>{setSigned(undefined);setQuote(undefined);}}>Descartar</button>
    </>}
    {/* La huella permite reconciliar incluso después de recargar. */}
    {pending&&<p>Hash pendiente {pending}</p>}
    {/* Mantener el acceso al resultado sin confundirlo con un nuevo envío. */}
    {(pending||resolved)&&<Verification hash={pending||resolved}/>}
    {/* Cada transición requiere intención explícita. */}
    {(pending||action||(!m.copy&&mine))&&<button disabled={busy} onClick={run}>{pending?"Consultar resultado":signed?"Enviar a Testnet":quote?"Firmar en Varial":action?"Simular · "+labels[action]:"Fijar copia pública irreversible"}</button>}
    {/* Anunciar resultados sin depender del color. */}
    <p role="status">{note}</p>
  </section>;
}
