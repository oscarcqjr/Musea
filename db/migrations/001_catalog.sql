-- Construye el catálogo relacional dentro de la transacción del ejecutor.
-- La identidad del perfil permanece estable si cambia el nombre público.
CREATE TABLE users (
  -- La clave primaria impide duplicados y crea un índice único.
  id uuid PRIMARY KEY,
  -- Rechazar nombres vacíos o demasiado largos.
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 80),
  -- Permitir una biografía vacía pero acotada.
  bio text NOT NULL DEFAULT '' CHECK (length(bio) <= 800),
  -- Registrar el instante de alta con zona.
  created_at timestamptz NOT NULL DEFAULT now(),
  -- La carga de muestras debe marcar los perfiles expresamente.
  is_demo boolean NOT NULL DEFAULT false
);

-- Cada fila representa una obra con un único autor.
CREATE TABLE artworks (
  -- El mismo UUID sirve como enlace público y desempate del feed.
  id uuid PRIMARY KEY,
  -- Muchos cuadros pueden apuntar al mismo perfil. Impedir borrar su autor.
  creator_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  -- Exigir un título legible.
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 140),
  -- Limitar la extensión de la ficha.
  description text NOT NULL CHECK (length(description) <= 2000),
  -- Conservar una descripción accesible diferente del título.
  alt_text text NOT NULL CHECK (length(btrim(alt_text)) BETWEEN 1 AND 300),
  -- Solo claves simples. El servidor valida además la lista permitida.
  image_key text NOT NULL CHECK (image_key ~ '^[a-z0-9-]+$'),
  -- La huella identifica los bytes, no demuestra la autoría.
  image_sha256 text NOT NULL CHECK (image_sha256 ~ '^[0-9a-f]{64}$'),
  -- La publicación requiere una declaración explícita.
  rights_declared boolean NOT NULL DEFAULT false,
  -- Mantener oculta una obra recién creada.
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','published')),
  -- Guardar la fecha de creación aunque siga en borrador.
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Conservar los microsegundos para ordenar sin pérdidas.
  published_at timestamptz,
  -- Diferenciar muestras y obras reales.
  is_demo boolean NOT NULL DEFAULT false,
  -- Una publicación válida exige derechos y una fecha finita posterior al alta.
  CHECK (state <> 'published' OR (rights_declared AND published_at IS NOT NULL AND isfinite(published_at) AND published_at >= created_at))
);

-- La API solo puede leer esta proyección de campos públicos.
CREATE VIEW public_profiles AS
-- Evitar SELECT * para no incluir futuras credenciales o preferencias.
SELECT id, display_name, bio, is_demo FROM users;

-- Esta vista aplica el mismo filtro al detalle y al feed.
CREATE VIEW public_artworks AS
-- Omitir los campos administrativos.
SELECT id, creator_id, title, description, alt_text, image_key, published_at, is_demo
-- El propietario de la vista proporciona acceso controlado a la tabla.
FROM artworks
-- Excluir borradores y publicaciones programadas.
WHERE state = 'published' AND rights_declared AND published_at <= now();

-- Los nombres de rol se derivan de la base verificada. %I cita identificadores, no valores de usuario.
DO $grants$
BEGIN
  -- El lector solo accede a las dos vistas.
  EXECUTE format('GRANT SELECT ON public_profiles, public_artworks TO %I', current_database() || '_reader');
  -- La carga comprueba filas previas sin actualizar ni borrar datos.
  EXECUTE format('GRANT INSERT, SELECT ON users, artworks TO %I', current_database() || '_seed');
END
$grants$;
