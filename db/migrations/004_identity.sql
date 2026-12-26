-- Persistir solo identificadores derivados. El rol web no administra el esquema.
-- Cada fila corresponde a una solicitud del navegador.
CREATE TABLE challenges (
  -- Identificador público aleatorio incluido en el texto firmado.
  nonce text PRIMARY KEY,
  -- SHA-256 del secreto efímero de la cookie previa al acceso.
  browser text NOT NULL,
  -- Dirección pública validada por el SDK.
  wallet text NOT NULL,
  -- Origen configurado por el servidor.
  origin text NOT NULL,
  -- Bytes UTF-8 reproducibles sin reconstruir desde el cliente.
  message text NOT NULL,
  -- El reloj SQL limita la ventana de aceptación.
  expires timestamptz NOT NULL,
  -- Máximo de intentos incluso entre procesos.
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3)
);
-- Retirar desafíos caducados sin recorrer todos los registros.
CREATE INDEX challenges_expiry ON challenges(expires);
-- Una sesión nunca se identifica mediante la dirección pública.
CREATE TABLE sessions (
  -- SHA-256 del token aleatorio de 256 bits.
  digest text PRIMARY KEY,
  -- Permitir iniciar antes de crear el perfil.
  wallet text NOT NULL,
  -- Caducidad absoluta, sin renovación implícita.
  expires timestamptz NOT NULL
);
-- Facilitar la purga periódica al iniciar nuevos desafíos.
CREATE INDEX sessions_expiry ON sessions(expires);
DO $roles$
DECLARE
  -- Mantener separados los entornos.
  member text := current_database() || '_member';
BEGIN
  -- %I escapa el identificador del rol. Borrar consume o revoca.
  EXECUTE format('GRANT SELECT, INSERT, DELETE ON challenges,sessions TO %I',member);
  -- No modificar el mensaje ni ampliar la vigencia.
  -- FOR SHARE exige permiso UPDATE en una columna. Nunca conceder cambios de titular o vencimiento.
  EXECUTE format('GRANT UPDATE(digest) ON sessions TO %I',member);
  EXECUTE format('GRANT UPDATE(attempts) ON challenges TO %I',member);
  -- Impedir reasignación de wallet y alta de demos.
  EXECUTE format('GRANT SELECT, INSERT(id,wallet,display_name,bio), UPDATE(display_name,bio) ON users TO %I',member);
  -- El autor y la imagen permanecen inmutables.
  EXECUTE format('GRANT SELECT, INSERT(id,creator_id,title,description,alt_text,image_key,image_sha256,webp,rights_declared,state,published_at), UPDATE(title,description,alt_text) ON artworks TO %I',member);
END
$roles$;
