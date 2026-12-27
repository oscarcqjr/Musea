// Pruebas locales de Soroban. Los saldos son ficticios del host de pruebas, sin RPC, firmas ni fondos de Testnet.
// Acceder a la lógica contractual y su cliente generado.
use super::*;
// Crear direcciones sintéticas y controlar red y plazos.
use soroban_sdk::testutils::{Address as _,Ledger as _,storage::Persistent as _};
// Forzar un fallo verificable en la última transferencia.
use stellar_tokens::non_fungible::NFTStorageKey;

/// Recibe el entorno y devuelve dos StrKey públicas sintéticas sin material de firma.
fn roles(e:&Env)->(Address,Address){
    // La primera corresponde al rol administrativo de laboratorio.
    let admin=Address::from_str(e,"GAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQDZ7H");
    // La segunda solo representa a la tesorería de laboratorio.
    let treasury=Address::from_str(e,"GABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEJXA");
    // Conservar el orden del constructor.
    (admin,treasury)
}

// Datos efímeros de una instancia independiente.
struct Case {
    e:Env, contract:Address, artist:Address, buyer:Address, treasury:Address, asset:Address,
}
impl Case {
    /// Crea una venta local con el saldo indicado en stroops y devuelve su entorno aislado.
    fn new(balance:i128)->Self {
        // Host nativo sin conexión a ninguna red.
        let e=Env::default();
        // Fijar la identidad exigida por el constructor.
        e.ledger().set_network_id(TESTNET);
        // Dos identidades independientes del simulador.
        let artist=Address::generate(&e); let buyer=Address::generate(&e);
        // Separar autorización y destino de la tarifa.
        let (admin,recipient)=roles(&e);
        // Ejecutar constructor real.
        let contract=e.register(Musea,(&admin,&recipient));
        // Consultar la configuración inicial antes de instrumentar el host.
        let client=MuseaClient::new(&e,&contract);
        // Verificar la constante de red antes de sustituirla en el host.
        assert_eq!(client.view(&1).asset,Address::from_str(&e,SAC));
        // Asegurar que el constructor no intercambió los roles.
        assert_eq!(client.view(&1).treasury,recipient);
        // El SAC emitido de laboratorio necesita un destino sin requisito de línea de confianza.
        let treasury=Address::generate(&e);
        // Sustituir el receptor solo en memoria tras verificar la configuración real.
        e.as_contract(&contract,||e.storage().instance().set(&Key::Treasury,&treasury));
        // SAC local sin claves externas.
        let asset=e.register_stellar_asset_contract_v2(admin.clone()).address();
        // Solo el ensayo dispone de acceso al almacenamiento interno.
        e.as_contract(&contract,||e.storage().instance().set(&Key::Asset,&asset));
        // Aislar la lógica contable de la autorización, probada aparte.
        e.mock_all_auths();
        // Saldo contable interno, nunca financiación externa.
        token::StellarAssetClient::new(&e,&asset).mint(&buyer,&balance);
        // Huella de ensayo.
        let digest=BytesN::from_array(&e,&[1;32]);

        // Asignar obra, artista y huella.
        client.attest(&1,&BytesN::from_array(&e,&[2;16]),&artist,&digest);
        // Crear una sola pieza.
        client.mint(&1,&digest);
        // Precio fraccionario para comprobar el redondeo.
        client.list(&1,&10_001,&300,&0);
        Self{e,contract,artist,buyer,treasury,asset}
    }
    /// Devuelve el cliente de este contrato sin efectos externos.
    fn client(&self)->MuseaClient<'_>{MuseaClient::new(&self.e,&self.contract)}
    /// Lee los tres saldos del SAC de prueba en orden comprador, vendedor y plataforma.
    fn balances(&self)->(i128,i128,i128){
        let cash=token::Client::new(&self.e,&self.asset);
        (cash.balance(&self.buyer),cash.balance(&self.artist),cash.balance(&self.treasury))
    }
    /// Comprueba saldos iniciales, titular y vigencia después de una reversión.
    fn unchanged(&self,before:(i128,i128,i128)){
        // Ninguno de los pagos debe persistir.
        assert_eq!(self.balances(),before);
        // La obra sigue con el artista.
        assert_eq!(self.client().owner_of(&1),self.artist);
        // Recuperar la lectura actual.
        let p=self.client().view(&1).piece.get(0).unwrap();
        // También se revierte el consumo de la oferta.
        assert_eq!((p.price,p.revision,p.closed),(10_001,1,false));
    }
}
#[test]
/// Sin parámetros. Verifica venta, evento contable, comisión congelada, atribución y rechazo de reventa.
fn sale(){
    // Preparar el pago con fondos suficientes.
    let s=Case::new(20_000);let c=s.client();
    // Un cambio posterior solo afectará a futuras ofertas.
    c.set_rate(&500);
    // Rechazar precio manipulado.
    assert!(c.try_buy(&1,&s.buyer,&10_000,&300,&1).is_err());
    // Rechazar tarifa manipulada.
    assert!(c.try_buy(&1,&s.buyer,&10_001,&500,&1).is_err());
    // Comprar en los términos originales.
    c.buy(&1,&s.buyer,&10_001,&300,&1);
    // El residuo de división favorece al artista.
    assert_eq!(s.balances(),(9999,9701,300));
    // La titularidad cambia.
    assert_eq!(c.owner_of(&1),s.buyer);
    // La autoría permanece.
    assert_eq!(c.view(&1).piece.get(0).unwrap().artist,s.artist);
    // Repetir no paga de nuevo.
    assert!(c.try_buy(&1,&s.buyer,&10_001,&300,&1).is_err());
    // Sin reventa.
    assert!(c.try_list(&1,&12,&500,&2).is_err());
}
#[test]
/// Sin parámetros. El primer abono cabe pero falta un stroop para el segundo.
fn rollback_second_payment(){
    let s=Case::new(10_000);
    // El SAC rechaza la comisión.
    assert!(s.client().try_buy(&1,&s.buyer,&10_001,&300,&1).is_err());
    // También debe desaparecer el pago al artista.
    s.unchanged((10_000,0,0));
}
#[test]
/// Sin parámetros. Provoca desbordamiento del balance NFT al final, después de ambos abonos.
fn rollback_nft(){
    let s=Case::new(20_000);
    // Modificar solo el almacenamiento sintético para forzar la rama de error de OpenZeppelin.
    s.e.as_contract(&s.contract,||{
        s.e.storage().persistent().set(&NFTStorageKey::Balance(s.buyer.clone()),&u32::MAX);
    });
    // La transferencia final no puede incrementar el balance.
    assert!(s.client().try_buy(&1,&s.buyer,&10_001,&300,&1).is_err());
    // Exigir reversión completa de fondos, NFT y oferta.
    s.unchanged((20_000,0,0));
}
#[test]
/// Sin parámetros. Comprueba cancelación, revisión y cambio de propietario fuera del mercado.
fn stale(){
    let s=Case::new(20_000);let c=s.client();
    // Revocar la oferta inicial.
    c.cancel(&1,&1);
    // Relistar al mismo precio con otra revisión.
    c.list(&1,&10_001,&300,&2);
    // Un consentimiento antiguo nunca se reutiliza.
    assert!(c.try_buy(&1,&s.buyer,&10_001,&300,&1).is_err());
    // Transferencia directa por el titular.
    c.transfer(&s.artist,&s.buyer,&1);
    // La oferta anterior desaparece.
    assert!(c.try_buy(&1,&s.buyer,&10_001,&300,&3).is_err());
    // Incluso si vuelve al artista.
    c.transfer(&s.buyer,&s.artist,&1);
    // No rehabilitar una venta primaria.
    assert!(c.try_list(&1,&100,&300,&5).is_err());
}
#[test]
/// Sin parámetros. Rechaza una segunda emisión y comprueba que la asociación persistente se renueva.
fn uniqueness_and_ttl(){
    let s=Case::new(20_000);let c=s.client();
    let p=c.view(&1).piece.get(0).unwrap();
    // Otro ID para la misma obra.
    assert!(c.try_attest(&2,&p.work,&s.artist,&p.digest).is_err());
    // Nunca repetir Base::mint.
    assert!(c.try_mint(&1,&p.digest).is_err());
    // Limitar el poder de la autoridad.
    assert!(c.try_set_rate(&1001).is_err());
    // Revisar el plazo del registro.
    s.e.as_contract(&s.contract,||assert!(s.e.storage().persistent().get_ttl(&Key::Piece(1))>=100_000));
}
#[test]
/// Sin parámetros. Sin autorizaciones, el host debe denegar las operaciones sensibles.
fn auth(){
    let s=Case::new(20_000); let c=s.client();
    let p=c.view(&1).piece.get(0).unwrap();
    // Preparar un ID legítimo aún no acuñado.
    c.attest(&2,&BytesN::from_array(&s.e,&[3;16]),&s.artist,&p.digest);
    // Desactivar los permisos simulados para todas las llamadas siguientes.
    s.e.set_auths(&[]);
    // Sin firma del artista.
    assert!(c.try_mint(&2,&p.digest).is_err());
    // Sin autorización administrativa.
    assert!(c.try_attest(&3,&BytesN::from_array(&s.e,&[4;16]),&s.artist,&p.digest).is_err());
    // No cancelar por terceros.
    assert!(c.try_cancel(&1,&1).is_err());
    // No cambiar la tasa.
    assert!(c.try_set_rate(&0).is_err());
    // No cargar al comprador sin su consentimiento.
    assert!(c.try_buy(&1,&s.buyer,&10_001,&300,&1).is_err());
    // Sin transferencia arbitraria.
    assert!(c.try_transfer(&s.artist,&s.buyer,&1).is_err());
    s.unchanged((20_000,0,0));
}

/// Sin argumentos. Una red local con identificador ajeno debe abortar el constructor.
#[test]
#[should_panic]
fn wrong_network(){
    // El entorno de laboratorio no usa el identificador de Testnet por defecto.
    let e=Env::default();
    // Estas direcciones efímeras no se registran en ninguna red.
    let _=e.register(Musea,roles(&e));
}

/// Sin argumentos. Una transferencia delegada también cierra la oferta primaria.
#[test]
fn delegated_transfer(){
    // Partir de una venta abierta y crear un operador independiente.
    let s=Case::new(20_000);
    // El cliente ejecuta el contrato en memoria.
    let c=s.client();
    // El tercero recibe un permiso puntual con vencimiento.
    let operator=Address::generate(&s.e);
    // El host simula el consentimiento del artista en esta prueba positiva.
    c.approve(&s.artist,&operator,&1,&1000);
    // El tercero mueve el token, sin operar con XLM.
    c.transfer_from(&operator,&s.artist,&s.buyer,&1);
    // Consultar el estado posterior de la pieza.
    let p=c.view(&1).piece.get(0).unwrap();
    // Comprobar cierre, precio, autor y nuevo titular por separado.
    assert!(p.closed && p.price==0 && p.artist==s.artist);
    // La transferencia se refleja en la implementación estándar.
    assert_eq!(c.owner_of(&1),s.buyer);
    // No registrar una compra por una transferencia directa.
    assert_eq!(s.balances(),(20_000,0,0));
}

/// Sin entradas. Rechaza una sola cuenta para ambos roles aunque sea clásica.
#[test]
#[should_panic]
fn shared_role(){
    // Inicializar exclusivamente el host local.
    let e=Env::default();
    // Aislar el fallo de identidad del fallo de red.
    e.ledger().set_network_id(TESTNET);
    // Usar la misma cuenta válida dos veces.
    let (admin,_)=roles(&e);
    // El constructor debe abortar.
    let _=e.register(Musea,(&admin,&admin));
}

/// Sin entradas. Impide sustituir administración por un contrato C.
#[test]
#[should_panic]
fn contract_admin(){
    // Emular Testnet en memoria.
    let e=Env::default();
    // El identificador de red debe pasar la primera condición.
    e.ledger().set_network_id(TESTNET);
    // generate devuelve una dirección de contrato.
    let _=e.register(Musea,(Address::generate(&e),roles(&e).1));
}

/// Sin entradas. Impide usar una tesorería de tipo contrato.
#[test]
#[should_panic]
fn contract_treasury(){
    // Preparar una red válida.
    let e=Env::default();
    // Probar solo el tipo de destinatario.
    e.ledger().set_network_id(TESTNET);
    // Fallar antes de guardar parámetros.
    let _=e.register(Musea,(roles(&e).0,Address::generate(&e)));
}

/// Sin entradas. Comprueba la URI y la autorización que solicita cada acción.
#[test]
fn binding(){
    // Partir de una pieza emitida.
    let s=Case::new(20_000);
    // Usar el cliente del host.
    let c=s.client();
    // Contrastar bytes con ceros iniciales.
    assert_eq!(c.token_uri(&1),String::from_str(&s.e,"urn:sha256:0101010101010101010101010101010101010101010101010101010101010101"));
    // Elegir otro resumen con dígitos alfabéticos.
    let digest=BytesN::from_array(&s.e,&[0xaf;32]);
    // Reservar un segundo UUID.
    c.attest(&2,&BytesN::from_array(&s.e,&[3;16]),&s.artist,&digest);
    // El host debe haber pedido exactamente el consentimiento administrativo.
    let auth=s.e.auths();
    // Excluir autorizaciones adicionales.
    assert_eq!(auth.len(),1);
    // La tesorería no puede certificar.
    assert_eq!(auth[0].0,roles(&s.e).0);
    // Rechazar la huella de otra pieza aunque firme el autor.
    assert!(c.try_mint(&2,&BytesN::from_array(&s.e,&[1;32])).is_err());
    // El artista acepta solo su copia.
    c.mint(&2,&digest);
    // Confirmar que el permiso pedido al host es del artista.
    assert_eq!(s.e.auths()[0].0,s.artist);
    // Contrastar los 64 caracteres resultantes.
    assert_eq!(c.token_uri(&2),String::from_str(&s.e,"urn:sha256:afafafafafafafafafafafafafafafafafafafafafafafafafafafafafafafaf"));
}

/// Sin entradas. Verifica límites, redondeo, invariantes y autoridad sobre la tasa.
#[test]
fn rates(){
    // Preparar una oferta vigente al tres por ciento.
    let s=Case::new(20_000);
    // Usar únicamente el contrato local.
    let c=s.client();
    // El mínimo y máximo son inclusivos.
    for rate in [0,1000] {
        // Actualizar la tasa de futuras ofertas.
        c.set_rate(&rate);
        // El administrador es el único firmante solicitado.
        let auth=s.e.auths();
        // Verificar cardinalidad.
        assert_eq!(auth.len(),1);
        // Rechazar una regresión que invoque el rol incorrecto.
        assert_eq!(auth[0].0,roles(&s.e).0);
        // Distinguir tasa general y oferta existente.
        assert_eq!(c.view(&1).rate,rate);
        // La oferta conserva el tres por ciento.
        assert_eq!(c.view(&1).piece.get(0).unwrap().bps,300);
    }
    // Una tasa fuera de rango no modifica la última válida.
    assert!(c.try_set_rate(&1001).is_err());
    // Verificar reversión.
    assert_eq!(c.view(&1).rate,1000);
    // Recorrer todas las tasas permitidas y los extremos monetarios.
    for rate in 0..=1000 {
        // Incluir umbral de un stroop al tres por ciento.
        for gross in [1,33,34,10_001,i64::MAX as i128] {
            // La división entera reserva el residuo al artista.
            let (net,fee)=split(gross,rate);
            // No crear ni destruir valor.
            assert!(net>0 && fee>=0 && net+fee==gross && fee<=gross/10);
        }
    }
    // Comprobar redondeo justo antes del primer stroop.
    assert_eq!(split(33,300),(33,0));
    // Y justo después.
    assert_eq!(split(34,300),(33,1));
    // Abrir la posibilidad de listar con el máximo.
    c.cancel(&1,&1);
    // Prohibir importes que el SAC no puede representar.
    for bad in [-1,0,i64::MAX as i128+1] {
        // La revisión no avanza ante fallos.
        assert!(c.try_list(&1,&bad,&1000,&2).is_err());
    }
    // Quitar todos los permisos, incluido el del artista.
    s.e.set_auths(&[]);
    // Ni siquiera un precio válido puede listarse sin firma.
    assert!(c.try_list(&1,&100,&1000,&2).is_err());
}
