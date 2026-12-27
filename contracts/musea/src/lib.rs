// Colección Musea para Testnet. Una autorización vincula la obra local al artista antes de acuñar.
#![no_std]
// Usar las primitivas del host sin claves privadas.
use soroban_sdk::{contract, contractimpl, contracttype, contractevent, token, Address, BytesN, Env, String};
// Reutilizar propiedad, permisos y contabilidad NFT de OpenZeppelin.
use stellar_tokens::non_fungible::{Base, NonFungibleToken, emit_transfer};

// SHA-256 de la frase oficial de Stellar Testnet, contrastado con el SDK.
const TESTNET: [u8;32] = [206,224,48,45,89,132,77,50,189,202,145,92,130,3,221,68,179,63,187,126,220,25,5,30,163,122,190,223,40,236,212,114];
// Único contrato permitido, derivado de Asset.native().contractId(Networks.TESTNET).
const SAC: &str = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

#[contracttype]
#[derive(Clone)]
// Separar las claves del mercado del almacenamiento de OpenZeppelin.
enum Key {
    // Configuración de instancia. Solo cambia la tasa futura.
    Admin, Treasury, Rate, Asset,
    // Índice permanente del UUID de la obra para impedir doble acuñación.
    Work(BytesN<16>),
    // Atribución y oferta actual por identificador de token.
    Piece(u32),
}
#[contracttype]
#[derive(Clone)]
// Registro de emisión y condiciones de venta, sin setters para la autoría.
pub struct Piece {
    // Dirección original independiente del titular.
    pub artist: Address,
    // UUID de PostgreSQL, sin guiones.
    pub work: BytesN<16>,
    // Huella del JSON exacto conservado fuera de cadena.
    pub digest: BytesN<32>,
    // URI por contenido fijada antes de la firma del artista.
    pub uri: String,
    // Distinguir autorización y existencia efectiva del NFT.
    pub minted: bool,
    // Cerrar la venta primaria permanentemente al cambiar de titular.
    pub closed: bool,
    // Stroops positivos en oferta. Cero significa sin listar.
    pub price: i128,
    // Puntos básicos congelados al listar.
    pub bps: u32,
    // Distinguir incluso dos ofertas con el mismo precio.
    pub revision: u32,
}
#[contracttype]
// Lectura conjunta de titularidad y condiciones en una misma simulación.
pub struct View {
    // Vector vacío cuando aún falta autorización.
    pub piece: soroban_sdk::Vec<Piece>,
    // Consultar siempre el propietario de OpenZeppelin.
    pub owner: Option<Address>,
    // Destino de la comisión.
    pub treasury: Address,
    // Autoridad que acredita la obra en Musea.
    pub admin: Address,
    // Comisión disponible para la próxima oferta.
    pub rate: u32,
    // SAC de XLM para validación cruzada.
    pub asset: Address,
}
#[contractevent]
// Evento de negocio, independiente de los recibos de donación.
pub struct Sale {
    #[topic]
    // Identificador NFT indexado.
    pub id: u32,
    // Cuenta autorizada que recibe la pieza.
    pub buyer: Address,
    // Artista que recibe el neto.
    pub seller: Address,
    // Precio bruto sin los costes de la red.
    pub price: i128,
    // Comisión de Musea efectivamente transferida.
    pub fee: i128,
}
#[contract]
// Un único contrato para propiedad y venta. Sin administración de claves ni actualización de código.
pub struct Musea;

/// Lee una clave obligatoria de instancia y aborta si el estado no está disponible.
fn setting<T: soroban_sdk::TryFromVal<Env,soroban_sdk::Val>>(e:&Env,key:Key)->T {
    e.storage().instance().get(&key).unwrap()
}
/// Recibe entorno y token. Devuelve la pieza o revierte si no está autorizada.
fn piece(e:&Env,id:u32)->Piece {
    e.storage().persistent().get(&Key::Piece(id)).unwrap()
}
/// Persiste la pieza y amplía el plazo de conservación de la atribución y el UUID.
fn save(e:&Env,id:u32,p:&Piece) {
    // Los datos persistentes se pueden restaurar después del archivo.
    let store=e.storage().persistent();
    // Escribir bajo el mismo identificador.
    store.set(&Key::Piece(id),p);
    // Renovar por debajo del umbral indicado en ledgers.
    store.extend_ttl(&Key::Piece(id),100_000,200_000);
    // Mantener también la restricción de unicidad.
    store.extend_ttl(&Key::Work(p.work.clone()),100_000,200_000);
    // Renovar instancia y código durante operaciones de escritura.
    e.storage().instance().extend_ttl(100_000,200_000);
}
/// Al transferir, invalida la oferta y bloquea para siempre otra venta primaria si cambió de manos.
fn invalidate(e:&Env,id:u32,from:&Address,to:&Address) {
    // Debe tratarse de una pieza autorizada.
    let mut p=piece(e,id);
    // No dejar una oferta vinculada al propietario anterior.
    p.price=0;
    // Volver al artista no rehabilita la venta.
    p.closed=p.closed || from!=to;
    // Invalidar firmas sobre revisiones anteriores.
    p.revision=p.revision.checked_add(1).unwrap();
    // Todos los cambios se confirman o revierten juntos.
    save(e,id,&p);
}
/// Recibe stroops y puntos básicos. Devuelve neto y comisión truncada a favor del vendedor.
fn split(price:i128,bps:u32)->(i128,i128) {
    // Límite nativo y techo contractual del diez por ciento.
    assert!(price>0 && price<=i64::MAX as i128 && bps<=1000);
    // La división entera descarta solo fracciones de stroop.
    let fee=price.checked_mul(bps as i128).unwrap()/10_000;
    // La suma coincide exactamente con el bruto.
    (price-fee,fee)
}
/// Recibe una huella de 32 bytes y devuelve su URI canónica sin depender del cliente.
fn content_uri(e:&Env,digest:&BytesN<32>)->String {
    // El prefijo ocupa 11 bytes y cada octeto genera dos dígitos hexadecimales.
    let mut out=[0u8;75];
    // La URI identifica contenido y no permite sustituirlo por una URL externa.
    out[..11].copy_from_slice(b"urn:sha256:");
    // Usar minúsculas para que la comprobación de la API sea exacta.
    let digits=b"0123456789abcdef";
    // Mantener el orden de bytes de SHA-256, incluidos los ceros iniciales.
    for (i,b) in digest.to_array().into_iter().enumerate(){
        // Los cuatro bits superiores seleccionan el primer dígito.
        out[11+2*i]=digits[(b>>4) as usize];
        // Los cuatro inferiores completan el par.
        out[12+2*i]=digits[(b&15) as usize];
    }
    // Convertir el texto ASCII a un valor del host Soroban.
    String::from_bytes(e,&out)
}

#[contractimpl]
impl Musea {
    /// Inicializa una única vez la autoridad y tesorería acordadas. Rechaza otro identificador de red.
    pub fn __constructor(e:Env,admin:Address,treasury:Address) {
        // Ni siquiera se puede inicializar esta colección en Mainnet.
        assert!(e.ledger().network_id()==BytesN::from_array(&e,&TESTNET));
        // Guardar configuración con la instancia.
        // Separar los roles antes de persistir cualquier parámetro irreversible.
        assert!(admin!=treasury);
        // El SDK genera StrKey canónica. Solo las cuentas clásicas empiezan por G.
        assert!(admin.to_string().to_bytes().get(0)==Some(b'G'));
        // Un contrato C tampoco puede sustituir a la tesorería.
        assert!(treasury.to_string().to_bytes().get(0)==Some(b'G'));
        // Guardar únicamente la configuración validada.
        let settings=e.storage().instance();
        // El administrador no puede transferir piezas de terceros.
        settings.set(&Key::Admin,&admin);
        // No permitir cambiar la cuenta de cobro.
        settings.set(&Key::Treasury,&treasury);
        // Tres por ciento inicial.
        settings.set(&Key::Rate,&300u32);
        // El comprador no puede sustituir el activo.
        settings.set(&Key::Asset,&Address::from_str(&e,SAC));
        // Metadatos generales de la colección.
        Base::set_metadata(&e,String::from_str(&e,"urn:sha256:"),String::from_str(&e,"Musea Testnet"),String::from_str(&e,"MUSEA"));
    }
    /// Lee un ID sin firmar. Devuelve propietario real y estado de venta, sin modificar datos.
    pub fn view(e:Env,id:u32)->View {
        // Distinguir pieza aún desconocida.
        let item:Option<Piece>=e.storage().persistent().get(&Key::Piece(id));
        // No derivar titularidad de la base local.
        let owner=if item.as_ref().is_some_and(|p|p.minted){Some(Base::owner_of(&e,id))}else{None};
        let mut pieces=soroban_sdk::Vec::new(&e);
        // Representar la ausencia en XDR mediante un vector de cero o una pieza.
        if let Some(p)=item {pieces.push_back(p);}
        View{piece:pieces,owner,admin:setting(&e,Key::Admin),treasury:setting(&e,Key::Treasury),rate:setting(&e,Key::Rate),asset:setting(&e,Key::Asset)}
    }
    /// Cambia puntos básicos solo para ofertas futuras y exige autorización administrativa.
    pub fn set_rate(e:Env,bps:u32) {
        // Firmar exactamente esta tasa.
        setting::<Address>(&e,Key::Admin).require_auth();
        // Limitar al diez por ciento.
        assert!(bps<=1000);
        // No reescribir las ofertas ya fijadas.
        e.storage().instance().set(&Key::Rate,&bps);
    }
    /// La autoridad certifica UUID, artista y copia inmutable. No crea el NFT ni puede reatribuirlo.
    pub fn attest(e:Env,id:u32,work:BytesN<16>,artist:Address,digest:BytesN<32>) {
        // Una sesión HTTP no autoriza llamadas directas al contrato.
        setting::<Address>(&e,Key::Admin).require_auth();
        // Usar almacenamiento restaurable.
        let store=e.storage().persistent();
        // Bloquear tanto ID como obra repetidos.
        assert!(id>0 && !store.has(&Key::Piece(id)) && !store.has(&Key::Work(work.clone())));
        // El cliente coteja la URI urn:sha256: más 64 dígitos con el JSON.
        let uri=content_uri(&e,&digest);
        // Reservar la obra antes de acuñar.
        store.set(&Key::Work(work.clone()),&id);
        // Fijar la atribución para toda la vida del contrato.
        save(&e,id,&Piece{artist,work,digest,uri,minted:false,closed:false,price:0,bps:0,revision:0});
    }
    /// El artista acepta la huella concreta del token y acuña exclusivamente a su propia cuenta.
    pub fn mint(e:Env,id:u32,digest:BytesN<32>) {
        // Leer la certificación inmutable.
        let mut p=piece(&e,id);
        // Exigir consentimiento del creador, incluso si otra persona controla la API.
        p.artist.require_auth();
        // Base::mint exige que el proyecto garantice la unicidad.
        assert!(!p.minted && p.digest==digest);
        // Registrar titular, balance y evento estándar.
        Base::mint(&e,&p.artist,id);
        // Impedir una segunda acuñación con el mismo ID.
        p.minted=true;
        save(&e,id,&p);
    }
    /// El creador autoriza un precio bruto, comisión y versión exactos para una venta primaria.
    pub fn list(e:Env,id:u32,price:i128,bps:u32,revision:u32) {
        let mut p=piece(&e,id);
        // Esta autorización permite la entrega posterior solo bajo los términos firmados.
        p.artist.require_auth();
        // Exigir cancelación antes de relistar.
        assert!(p.minted && !p.closed && p.price==0 && p.revision==revision);
        // Impedir cambios silenciosos durante la firma.
        assert!(Base::owner_of(&e,id)==p.artist && bps==setting::<u32>(&e,Key::Rate));
        // Validar rango y aritmética del pago.
        split(price,bps);
        // Congelar la comisión actual.
        p.price=price; p.bps=bps;
        // Versionar la nueva oferta.
        p.revision=p.revision.checked_add(1).unwrap();
        save(&e,id,&p);
    }
    /// Retira únicamente la oferta vigente firmada por el artista propietario.
    pub fn cancel(e:Env,id:u32,revision:u32) {
        let p=piece(&e,id);
        // No admitir cancelaciones ajenas.
        p.artist.require_auth();
        // Rechazar ofertas obsoletas.
        assert!(p.price>0 && p.revision==revision && Base::owner_of(&e,id)==p.artist);
        // Solo retirar la oferta, permitiendo otra del mismo autor.
        invalidate(&e,id,&p.artist,&p.artist);
    }
    /// El comprador firma exactamente el precio y la revisión. XLM y NFT se liquidan en una invocación.
    pub fn buy(e:Env,id:u32,buyer:Address,price:i128,bps:u32,revision:u32) {
        // La autorización incluye las transferencias del activo nativo.
        buyer.require_auth();
        let p=piece(&e,id);
        // No aceptar destinos del cliente.
        let treasury:Address=setting(&e,Key::Treasury);
        // Sin autocompras ni pujas vacías.
        assert!(buyer!=p.artist && buyer!=treasury && p.minted && !p.closed && p.price>0);
        // Bloquear cambios de condiciones y doble ejecución.
        assert!(p.revision==revision && p.price==price && p.bps==bps);
        // Verificar al titular justo antes de liquidar.
        assert!(Base::owner_of(&e,id)==p.artist);
        // Los costes de red se pagan por separado.
        let (net,fee)=split(price,bps);
        // Consumir la oferta antes de las llamadas externas.
        invalidate(&e,id,&p.artist,&buyer);
        // Solo el SAC nativo fijado al construir.
        let xlm=token::Client::new(&e,&setting(&e,Key::Asset));
        // El vendedor recibe íntegro el neto pactado.
        xlm.transfer(&buyer,&p.artist,&net);
        // Si falla también revierte el abono anterior.
        if fee>0 {xlm.transfer(&buyer,&treasury,&fee);}
        // Aplicar la autorización de venta previa, verificar titular y limpiar aprobaciones.
        Base::update(&e,Some(&p.artist),Some(&buyer),id);
        // Evento estándar equivalente a transfer.
        emit_transfer(&e,&p.artist,&buyer,id);
        // Si hay error se revierte estado y efectos, salvo recursos de red consumidos.
        Sale{id,buyer,seller:p.artist,price,fee}.publish(&e);
    }
}
#[contractimpl(contracttrait)]
impl NonFungibleToken for Musea {
    // Heredar lecturas y aprobaciones de OpenZeppelin sin habilitar quema.
    type ContractType=Base;
    /// Devuelve la URI original para un token existente o revierte.
    fn token_uri(e:&Env,token_id:u32)->String {
        // Exigir existencia.
        Base::owner_of(e,token_id);
        piece(e,token_id).uri
    }
    /// Transferencia directa autenticada. Invalida toda oferta anterior.
    fn transfer(e:&Env,from:Address,to:Address,token_id:u32) {
        // OpenZeppelin comprueba firma y propiedad.
        Base::transfer(e,&from,&to,token_id);
        invalidate(e,token_id,&from,&to);
    }
    /// Transferencia delegada comprobando permiso vigente del operador.
    fn transfer_from(e:&Env,spender:Address,from:Address,to:Address,token_id:u32) {
        // Mantener todas las verificaciones del estándar.
        Base::transfer_from(e,&spender,&from,&to,token_id);
        invalidate(e,token_id,&from,&to);
    }
}

// Las pruebas nativas se excluyen de la compilación Wasm.
#[cfg(test)]
mod tests;
