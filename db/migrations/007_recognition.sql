-- Reconocimiento exclusivamente desde recibos verificados. Ningún contador se modifica al donar.
-- La ausencia de fila equivale a no autorizar ninguna publicación.
CREATE TABLE recognition_preferences (
  -- Un solo conjunto de permisos por perfil.
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  -- Consentimiento para nombre, enlace y posición en ambas clasificaciones.
  ranking boolean NOT NULL DEFAULT false,
  -- Publicar acumulado y total del mes.
  totals boolean NOT NULL DEFAULT false,
  -- Mostrar la variedad de destinatarios.
  artists boolean NOT NULL DEFAULT false,
  -- Mostrar la mayor donación individual.
  biggest boolean NOT NULL DEFAULT false,
  -- Autorizar el nivel histórico independientemente del importe exacto.
  badge boolean NOT NULL DEFAULT false
);
-- Base común para lecturas privadas y públicas sin almacenar datos derivados.
CREATE VIEW verified_support AS
-- Usar stroops originales y fecha de cierre comprobada en Horizon.
SELECT i.payer_id,i.creator_id,i.amount,d.confirmed_at
-- La PK y el hash único impiden sumar dos veces una operación.
FROM donations d JOIN donation_intents i ON i.id=d.intent_id AND i.hash=d.tx_hash
-- La cuenta pagadora debe corresponder al perfil.
JOIN users p ON p.id=i.payer_id AND p.wallet=i.payer
-- Exigir la cuenta del artista registrada al confirmar.
JOIN users c ON c.id=i.creator_id AND c.wallet=i.recipient
-- Solo aportes directos a obras asociadas al artista, incluso si luego se retiran.
JOIN artworks a ON a.id=i.artwork_id AND a.creator_id=c.id
-- Ni intenciones pendientes ni importes de otra red.
WHERE i.state='confirmed' AND i.network='TESTNET'
  -- Excluir muestras, sin fabricar registros de actividad.
  AND NOT p.is_demo AND NOT c.is_demo AND NOT a.is_demo
  -- Defender también la lectura contra autodonación detectable.
  AND i.payer_id<>i.creator_id AND i.payer<>i.recipient;
-- Calcular las dos ventanas con una misma instantánea transaccional.
CREATE VIEW support_stats AS
-- El inicio de mes se calcula en UTC aunque la sesión de PostgreSQL use otro huso horario.
WITH period AS (
  SELECT date_trunc('month',now() AT TIME ZONE 'UTC') AS start_utc
), activity AS (
  -- Incluir el primer instante del mes.
  SELECT v.*,v.confirmed_at >= (start_utc AT TIME ZONE 'UTC')
    -- Excluir el inicio del siguiente, incluso en diciembre.
    AND v.confirmed_at < ((start_utc + interval '1 month') AT TIME ZONE 'UTC') AS current_month
  -- El periodo contiene una sola fila y no multiplica los pagos.
  FROM verified_support v CROSS JOIN period
)
-- SUM de bigint devuelve numeric exacto y MAX conserva el mayor pago.
SELECT payer_id,sum(amount) AS total,max(amount) AS biggest,
  -- Varias obras de un mismo autor cuentan una vez.
  count(DISTINCT creator_id)::integer AS artists,
  -- Sin pagos este mes el total mensual es cero.
  coalesce(sum(amount) FILTER (WHERE current_month),0) AS monthly,
  -- Desempatar dentro del mismo mes.
  count(DISTINCT creator_id) FILTER (WHERE current_month)::integer AS monthly_artists
-- Cada pagador aparece una sola vez sin sumar comisiones.
FROM activity GROUP BY payer_id;
-- Los perfiles ocultos nunca ocupan posiciones ni dejan saltos visibles.
CREATE VIEW support_positions AS
-- Identidad pública solo para el participante voluntario.
SELECT s.payer_id,
  -- Mayor importe, más artistas y finalmente UUID ascendente.
  row_number() OVER (ORDER BY s.total DESC,s.artists DESC,s.payer_id) AS historical,
  -- Los totales cero van al final y no reciben puesto mensual.
  CASE WHEN s.monthly>0 THEN row_number() OVER (ORDER BY s.monthly DESC,s.monthly_artists DESC,s.payer_id) END AS monthly
-- Filtrar antes de numerar las filas de cada ventana.
FROM support_stats s JOIN recognition_preferences p ON p.user_id=s.payer_id WHERE p.ranking;
DO $permissions$
DECLARE
  -- Separar el rol operativo de desarrollo y pruebas.
  member text := current_database() || '_member';
BEGIN
  -- Ningún permiso de lectura al rol público del catálogo.
  EXECUTE format('GRANT SELECT ON support_stats,support_positions TO %I',member);
  -- Impedir reasignar las preferencias a otro usuario.
  EXECUTE format('GRANT SELECT,INSERT,UPDATE(ranking,totals,artists,biggest,badge) ON recognition_preferences TO %I',member);
END
$permissions$;
