-- Índices B-tree parciales. Excluyen borradores y no dependen del reloj.
-- La fecha ordena y el UUID rompe empates de manera determinista.
CREATE INDEX artworks_feed ON artworks (published_at DESC, id DESC)
-- La vista incluye este predicado además del límite temporal.
WHERE state = 'published' AND rights_declared;
-- Agrupar por artista permite recorrer una galería ya ordenada.
CREATE INDEX artworks_gallery ON artworks (creator_id, published_at DESC, id DESC)
-- Reducir espacio dedicado a filas que nunca aparecen en la vista.
WHERE state = 'published' AND rights_declared;
-- Facilitar localizar obras privadas del creador.
CREATE INDEX artworks_drafts ON artworks (creator_id) WHERE state = 'draft';
