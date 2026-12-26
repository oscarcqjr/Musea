-- Inserción parametrizada. La posición de cada campo coincide con el arreglo de seed.ts.
INSERT INTO artworks (id, creator_id, title, description, alt_text, image_key, image_sha256,
                      state, rights_declared, created_at, published_at, is_demo)
-- $1 y $2 son identidades. $3 a $5 son textos. $6 y $7 vinculan el SVG local a sus bytes.
VALUES ($1, $2, $3, $4, $5, $6, $7, 'published', true, '2026-01-02Z', $8, true)
-- $8 conserva microsegundos. El ID estable permite reintentos sin modificar filas ajenas.
ON CONFLICT (id) DO NOTHING;
