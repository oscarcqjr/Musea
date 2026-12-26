-- Perfiles ficticios. El último permite comprobar una galería sin obras.
INSERT INTO users (id, display_name, bio, created_at, is_demo)
-- Los UUID y fechas fijos reproducen los enlaces en instalaciones nuevas.
VALUES
('10000000-0000-4000-8000-000000000001','Alma Ríos','Exploro el movimiento del agua y la geometría de las órbitas.','2026-01-01Z',true),
('10000000-0000-4000-8000-000000000002','Leo Prado','Dibujo paisajes y patios desde la memoria del color.','2026-01-01Z',true),
('10000000-0000-4000-8000-000000000003','Inés Luna','Preparo una primera serie de collages digitales.','2026-01-01Z',true)
-- Evitar que una recarga sobrescriba una fila existente.
ON CONFLICT (id) DO NOTHING;
