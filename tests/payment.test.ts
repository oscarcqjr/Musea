// Escenarios aislados de Payment. No hay claves privadas, firmas reales, pagos ni peticiones de red.
// Comparar condiciones y restaurar dobles.
import {test,expect,vi,afterEach} from "vitest";
// Construir XDR sin firmar.
import {Account,Asset,Memo,Networks,Operation,TransactionBuilder,xdr} from "@stellar/stellar-sdk/base";
// Verificar el contrato del servidor.
import {build,fingerprint,inspect,matches,reconcile,remaining,type Intent} from "../apps/api/src/stellar";
// Comparar la construcción independiente del navegador.
import {authorize,prepare} from "../apps/web/src/payment";
// Dirección pública de SEP-53.
// Controlar cancelación sin abrir una extensión ni pedir acceso a cuentas.
import {getAddress,getNetwork,signTransaction} from "@stellar/varial-sdk";
// Fábrica local sin parámetros. Devuelve dobles que nunca firman.
vi.mock("@stellar/varial-sdk",()=>({getAddress:vi.fn(),getNetwork:vi.fn(),signTransaction:vi.fn()}));
const payer="GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L";
// Dirección de prueba sin valor económico.
const recipient="GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
// Ventana del ensayo.
const started=String(Math.floor(Date.now()/1000));
// Secuencia mayor que el máximo entero seguro de Number.
const terms={payer,recipient,amount:"1000001",fee:"100",memo:"ab".repeat(32),seq:"9007199254740999",started,expires:String(Number(started)+300)};
// No firmar ni enviar.
const tx=build(terms);
// Valor esperado para cada comparación.
const intent:Intent={...terms,id:"fixture",artwork:"demo",hash:fingerprint(tx),state:"pending"};
// Restaurar fetch aunque falle una aserción.
afterEach(()=>{vi.unstubAllGlobals();});
/** Sin argumentos, comprueba acuerdo exacto y rechazo de una tarifa engañosa. */
test("ambos constructores generan el mismo XDR en Testnet",()=>{
  // Representación que se mostraría antes de firmar.
  const ui={...intent,xlm:"0.1000001",feeXlm:"0.0000100",ledger:null,date:null,charged:null};
  // Igualdad byte a byte.
  expect(prepare(ui).toXDR()).toBe(tx.toXDR());
  // No firmar una cantidad distinta de la mostrada.
  expect(()=>prepare({...ui,feeXlm:"0"})).toThrow();
  // El verificador acepta el cuerpo previsto.
  expect(matches(intent,tx)).toBe(true);
});
/** Sin argumentos, cambia un dato cada vez para localizar regresiones. */
test("rechaza cambios de red, participantes, memo, importe, tiempo y secuencia",()=>{
  // Casos independientes del navegador.
  for(const change of [{recipient:payer},{payer:recipient},{memo:"cd".repeat(32)},{amount:"1000002"},{expires:String(Number(started)+301)},{fee:"200"},{seq:"99"}]) {
    // Ningún cuerpo distinto puede acreditarse.
    expect(matches(intent,build({...terms,...change}))).toBe(false);
  }
  // No usar Mainnet ni siquiera para el caso negativo.
  const foreign=TransactionBuilder.fromXDR(tx.toXDR(),"Red aislada de prueba");
  // La frase de red forma parte del hash.
  expect(fingerprint(foreign as typeof tx)).not.toBe(intent.hash);
});
/** Sin parámetros, construye operaciones no admitidas y comprueba su rechazo. */
test("rechaza activo emitido, origen alternativo y segunda operación",()=>{
  // Condiciones de referencia.
  const data={destination:recipient,amount:"0.1000001",asset:Asset.native()};
  // Operación nativa.
  const pay=Operation.payment(data);
  // Una etiqueta XLM no implica activo nativo.
  for(const operations of [[pay,pay],[Operation.payment({...data,source:recipient})],[Operation.payment({...data,asset:new Asset("XLM",payer)})]]) {
    // Conservar el resto del contexto.
    const builder=new TransactionBuilder(new Account(payer,String(BigInt(terms.seq)-1n)),{fee:"100",networkPassphrase:Networks.TESTNET});
    // Introducir el caso a rechazar.
    for(const op of operations) builder.addOperation(op);
    // Ventana original.
    const altered=builder.addMemo(Memo.hash(terms.memo)).setTimebounds(Number(started),Number(terms.expires)).build();
    // Rechazar antes de registrar.
    expect(matches(intent,altered)).toBe(false);
  }
});
/** Sin argumentos, valida decodificación y límites. La firma de relleno no tiene autoridad en Stellar. */
test("Horizon sintético distingue evidencia, fallo y discrepancias",()=>{
  // Crear una copia separada de la transacción.
  const sample=build(terms);
  // Relleno estructural para emular un sobre incluido por Horizon, jamás se transmite.
  sample.signatures.push(new xdr.DecoratedSignature({hint:new Uint8Array(4),signature:new Uint8Array(64)}));
  // Respuesta externa simulada explícitamente.
  const row={successful:true,operation_count:1,hash:intent.hash,fee_charged:"100",ledger:7,created_at:new Date(Number(started)*1000).toISOString(),envelope_xdr:sample.toXDR()};
  // Solo aquí se acepta el escenario.
  expect(inspect(intent,row)).toEqual({ledger:7,date:row.created_at,charged:"100"});
  // Un fallo no genera recibo.
  expect(inspect(intent,{...row,successful:false})).toBe("failed");
  // Ninguna discordancia se acredita.
  for(const change of [{hash:"otro"},{operation_count:2},{created_at:"2001-01-01T00:00:00Z"},{fee_charged:"101"},{envelope_xdr:tx.toXDR()}]) expect(inspect(intent,{...row,...change})).toBe("review");
});
/** Sin argumentos, calcula stroops disponibles con datos sintéticos. */
test("reserva y ofertas se restan del saldo",()=>{
  // Reserva neta de tres unidades.
  const account={account_id:payer,sequence:"1",signers:[],thresholds:{low_threshold:0,med_threshold:0,high_threshold:0},subentry_count:1,num_sponsoring:1,num_sponsored:1,balances:[{asset_type:"native",balance:"2.0000000",selling_liabilities:"0.4000000"}]};
  // Queda 0.1 XLM, insuficiente para sumar también la comisión.
  expect(remaining(account,5000000)).toBe(1000000n);
});
/** Sin argumentos, simula Horizon en memoria sin alcanzar ningún servidor. */
test("404 temprano, vencimiento y timeout nunca producen evidencia",async()=>{
  // Aislar fetch en este caso.
  const get=vi.fn();
  // Capturar exclusivamente las lecturas del verificador.
  vi.stubGlobal("fetch",get);
  // Antes y después del límite.
  for(const seconds of [0,301]) {
    // Último cierre indexado antes de buscar el hash.
    get.mockResolvedValueOnce(Response.json({network_passphrase:Networks.TESTNET})).mockResolvedValueOnce(Response.json({_embedded:{records:[{closed_at:new Date((Number(started)+seconds)*1000).toISOString()}]}})).mockResolvedValueOnce(new Response(null,{status:404}));
    // Un 404 no basta por sí solo.
    expect(await reconcile(intent)).toBe(seconds?"expired":"pending");
  }
  // Interrupción de red.
  get.mockRejectedValueOnce(Error("timeout"));
  // No convertir indisponibilidad en vencimiento.
  await expect(reconcile(intent)).rejects.toThrow("timeout");
  // Identidad inesperada de red.
  get.mockResolvedValueOnce(Response.json({network_passphrase:"otra"}));
  // No seguir con la consulta.
  await expect(reconcile(intent)).rejects.toThrow("Red inesperada");
});

/** Sin argumentos. Comprueba que una red distinta o la cancelación impiden obtener un sobre autorizado. */
test("Varial no firma en otra red y cancelar no transmite",async()=>{
  // La operación todavía no lleva firmas.
  const ui={...intent,xlm:"0.1000001",feeXlm:"0.0000100",ledger:null,date:null,charged:null};
  // Detectar cualquier intento de envío sin salir del proceso de prueba.
  const transport=vi.fn();
  // Bloquear la red incluso si se introdujera accidentalmente un POST.
  vi.stubGlobal("fetch",transport);
  // Declarar una red ajena sin contactar con ella.
  vi.mocked(getNetwork).mockResolvedValueOnce({network:"otra",networkPassphrase:"otra"});
  // Interrumpir antes del diálogo de Varial.
  await expect(authorize(ui)).rejects.toThrow("Testnet");
  // Comprobar la ausencia de una petición de firma.
  expect(signTransaction).not.toHaveBeenCalled();
  // Seleccionar la cuenta pública del escenario en Testnet.
  vi.mocked(getNetwork).mockResolvedValue({network:"TESTNET",networkPassphrase:Networks.TESTNET});
  // Simular únicamente la lectura local de dirección.
  vi.mocked(getAddress).mockResolvedValue({address:payer});
  // Devolver una cancelación, nunca una autorización fabricada.
  vi.mocked(signTransaction).mockResolvedValue({signedTxXdr:"",signerAddress:""});
  // El rechazo no proporciona una transacción transmisible.
  await expect(authorize(ui)).rejects.toThrow("cancelada");
  // Ninguna rama puede transmitir automáticamente.
  expect(transport).not.toHaveBeenCalled();
});
