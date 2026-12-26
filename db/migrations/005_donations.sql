-- Separar el compromiso previo a la firma de la evidencia comprobada en Stellar Testnet.
-- Una intención nunca equivale por sí sola a dinero recibido.
CREATE TABLE donation_intents (
  -- UUID aleatorio generado por la API.
  id uuid PRIMARY KEY,
  -- Vincular la obra mediante clave foránea.
  artwork_id uuid NOT NULL REFERENCES artworks(id),
  -- Perfil autenticado que decide donar.
  payer_id uuid NOT NULL REFERENCES users(id),
  -- Autor obtenido de la obra publicada.
  creator_id uuid NOT NULL REFERENCES users(id),
  -- Clave pública de origen fijada en la creación.
  payer text NOT NULL,
  -- Destino directo, sin intermediario de Musea.
  recipient text NOT NULL,
  -- No admitir otras redes.
  network text NOT NULL DEFAULT 'TESTNET' CHECK(network='TESTNET'),
  -- Stroops enteros, incluidos ambos extremos.
  amount bigint NOT NULL CHECK(amount BETWEEN 1000000 AND 1000000000),
  -- Memo Hash aleatorio que identifica este intento sin publicar datos personales.
  memo bytea NOT NULL UNIQUE CHECK(octet_length(memo)=32),
  -- Secuencia exacta de la transacción que se espera.
  seq bigint NOT NULL CHECK(seq>0),
  -- Límite conservador de comisión de red en stroops.
  fee bigint NOT NULL CHECK(fee BETWEEN 1 AND 10000),
  -- Segundos Unix para minTime.
  started bigint NOT NULL,
  -- maxTime obligatorio y sin extensiones.
  expires bigint NOT NULL CHECK(expires=started+300),
  -- Hash Testnet del cuerpo antes de firmar, también tras recargar.
  hash text UNIQUE NOT NULL CHECK(hash ~'^[0-9a-f]{64}$'),
  -- Pendiente no supone confirmación.
  state text NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','pending','confirmed','expired','failed','cancelled')),
  -- Rechazar autodonaciones también en SQL.
  CHECK(payer<>recipient AND payer_id<>creator_id),
  -- Vincular el recibo al hash exacto de su intención.
  UNIQUE(id,hash)
);
-- Serializar incluso dos pestañas que solicitan pagar la misma obra.
CREATE UNIQUE INDEX donation_active ON donation_intents(payer_id,artwork_id) WHERE state IN ('ready','pending');
-- Orden determinista de las últimas solicitudes propias.
CREATE INDEX donation_history ON donation_intents(payer,artwork_id,started DESC,id DESC);
-- Registro inmutable del pago verificado. Los datos económicos se obtienen por la FK compuesta.
CREATE TABLE donations (
  -- Solo un recibo por intención.
  intent_id uuid PRIMARY KEY,
  -- Una transacción nunca puede acreditar otra obra.
  tx_hash text UNIQUE NOT NULL,
  -- Ledger de inclusión confirmado en Horizon.
  ledger bigint NOT NULL CHECK(ledger>0),
  -- Instante de cierre de la red, independiente del reloj de la API.
  confirmed_at timestamptz NOT NULL,
  -- Comisión real cobrada por Stellar.
  fee_paid bigint NOT NULL CHECK(fee_paid>=0),
  -- Impedir intercambiar referencias entre dos pagos.
  FOREIGN KEY(intent_id,tx_hash) REFERENCES donation_intents(id,hash)
);
DO $grant$
DECLARE
  -- Identificar solo el rol operativo de esta base.
  member text := current_database() || '_member';
BEGIN
  -- Aplicar las condiciones de visibilidad existentes.
  EXECUTE format('GRANT SELECT ON public_artworks TO %I',member);
  -- Mantener inmutables importe, límites, participantes y hash.
  EXECUTE format('GRANT SELECT,INSERT,UPDATE(state) ON donation_intents TO %I',member);
  -- Sin permisos para modificar o borrar recibos.
  EXECUTE format('GRANT SELECT,INSERT ON donations TO %I',member);
END
$grant$;
