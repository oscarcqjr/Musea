-- Perfiles vinculados y originales recodificados locales. No se exponen direcciones en las vistas.
-- UNIQUE permite varios NULL para las demostraciones y un solo perfil por clave.
ALTER TABLE users ADD COLUMN wallet text UNIQUE
  -- El SDK validará también la suma de control.
  CHECK (wallet IS NULL OR (NOT is_demo AND wallet ~ '^G[A-Z2-7]{55}$'));
-- Guardar los bytes con la fila permite revertir una publicación sin archivos huérfanos.
ALTER TABLE artworks ADD COLUMN webp bytea
  -- Solo imágenes propias con nombre derivado del UUID generado en el servidor.
  CHECK (webp IS NULL OR (NOT is_demo AND image_key = id::text AND octet_length(webp) BETWEEN 1 AND 5242880));
-- El lector accede solo a imágenes de obras visibles.
CREATE VIEW public_images AS
-- No devolver metadatos privados ni borradores.
SELECT a.id, a.webp FROM artworks a
-- Reutilizar todas las reglas de visibilidad de la galería.
JOIN public_artworks p ON p.id = a.id WHERE a.webp IS NOT NULL;
-- Calcular el rol de lectura del entorno actual.
DO $grant$
BEGIN
  -- Escapar el identificador con %I y evitar privilegios de escritura.
  EXECUTE format('GRANT SELECT ON public_images TO %I', current_database() || '_reader');
END
$grant$;
