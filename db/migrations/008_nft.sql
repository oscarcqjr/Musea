-- Índice de emisiones y copia inmutable de Musea. La titularidad y la oferta solo se leen en Soroban.
CREATE TABLE nft_snapshots (
  -- ID positivo estable y compatible con u32 hasta el límite de integer.
  token_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- La unicidad serializa preparaciones simultáneas de una misma obra.
  artwork_id uuid NOT NULL UNIQUE REFERENCES artworks(id),
  -- Atribución histórica, independiente de quién coleccione.
  artist_id uuid NOT NULL REFERENCES users(id),
  -- Dirección pública de la persona que autoriza acuñar.
  artist text NOT NULL,
  -- Mantener los bytes UTF-8 exactos sin normalizar el JSON.
  metadata text NOT NULL CHECK(json_typeof(metadata::json)='object'),
  -- Conservar el WebP original incluso si se edita la ficha.
  image bytea NOT NULL CHECK(octet_length(image) BETWEEN 1 AND 5242880),
  -- Fecha de preparación local, no de acuñación.
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Rechazar ALTERACIONES editoriales y borrados accidentales.
CREATE FUNCTION reject_snapshot_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- La transacción se revierte, sin modificación parcial.
  RAISE EXCEPTION 'Copia de emisión inmutable';
END
$$;
-- Ni la aplicación ni las operaciones normales del propietario pueden reescribir la obra.
CREATE TRIGGER immutable_nft BEFORE UPDATE OR DELETE ON nft_snapshots
FOR EACH ROW EXECUTE FUNCTION reject_snapshot_change();
DO $roles$
BEGIN
  -- Solo el rol operativo puede leer e insertar. No se concede borrar ni editar.
  EXECUTE format('GRANT INSERT(artwork_id,artist_id,artist,metadata,image),SELECT ON nft_snapshots TO %I',current_database() || '_member');
END
$roles$;
