-- Conservar las etiquetas del comprobante aunque luego cambien los nombres o el título.
-- Añadir texto descriptivo sin modificar hashes, importes ni fechas.
ALTER TABLE donations ADD COLUMN work_title text, ADD COLUMN donor_name text, ADD COLUMN artist_name text;
-- Para pagos existentes solo conocemos los nombres al migrar.
UPDATE donations d SET work_title=a.title, donor_name=p.display_name, artist_name=c.display_name
-- La intención identifica una única obra.
FROM donation_intents i JOIN artworks a ON a.id=i.artwork_id
-- Vincular los dos perfiles mediante sus claves originales.
JOIN users p ON p.id=i.payer_id JOIN users c ON c.id=i.creator_id
-- Actualizar únicamente el recibo correspondiente.
WHERE d.intent_id=i.id;
-- Si falta algún vínculo se revierte la migración completa.
ALTER TABLE donations ALTER COLUMN work_title SET NOT NULL, ALTER COLUMN donor_name SET NOT NULL, ALTER COLUMN artist_name SET NOT NULL;
-- Ordenar por inclusión en red y desempatar por UUID para paginar.
CREATE INDEX receipts_order ON donations(ledger DESC,intent_id DESC);
-- Acotar búsquedas de ingresos confirmados por artista.
CREATE INDEX received_by ON donation_intents(recipient) WHERE state='confirmed';
-- Datos privados locales, nunca parte del memo ni del XDR.
CREATE TABLE donation_messages (
  -- Una sola fila por recibo existente. El rol web no puede eliminar recibos.
  intent_id uuid PRIMARY KEY REFERENCES donations(intent_id) ON DELETE CASCADE,
  -- PostgreSQL cuenta caracteres Unicode, no bytes.
  body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 500 AND body ~'[^[:space:]]'),
  -- Instante local de escritura independiente del cierre del ledger.
  created_at timestamptz NOT NULL DEFAULT now()
);
DO $grant$
BEGIN
  -- El lector público no recibe acceso. Sin edición ni borrado por el rol web.
  EXECUTE format('GRANT SELECT, INSERT(intent_id,body) ON donation_messages TO %I',current_database() || '_member');
END
$grant$;
