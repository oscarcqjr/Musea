# Musea, el jardín de las musas

Esta guía explica cómo mantener el rediseño del bloque 6 sin cambiar las reglas de autoría, sesiones, pagos o titularidad. La interfaz utiliza los mismos datos y rutas del MVP. La pintura de la portada es decorativa. La galería se alimenta de publicaciones del servidor.

## Recorrido y composición

La portada combina una columna jónica dibujada en SVG con la pintura panorámica y el acceso al catálogo. El enlace de teclado permite saltar los controles de sesión. La flecha «Explorar obras» lleva al feed existente. En móvil, la pintura se separa del texto. La navegación permanece visible sin un menú oculto.

El perfil toma las primeras tres imágenes del conjunto que ya carga Gallery. El contenido publicado determina el friso sin otra consulta ni preferencias nuevas. Las imágenes decorativas se excluyen del árbol de accesibilidad porque las mismas obras tienen enlaces y texto alternativo en la galería. Un perfil sin publicaciones mantiene su nombre y biografía. Mi colección, reconocimiento, historial y obras creadas son regiones independientes. La colección solo muestra las adquisiciones verificadas por el servidor.

La galería utiliza un marco de proporción estable en escritorio. La propiedad object-fit con el valor contain conserva el dibujo completo y deja márgenes cuando sus proporciones difieren. En móvil las imágenes recuperan su altura natural, con un límite relativo a la ventana. Los marcos y la textura no modifican el archivo original, el WebP de emisión ni su huella.

## Sistema visual

Las variables de apps/web/src/styles.css concentran los pigmentos, la escala, el ancho de lectura y las superficies. La regla :root es el punto de partida para cualquier ajuste. No superponer adornos a las cifras, mensajes o direcciones de pago. El bronce sobre marfil ofrece solo 1,75 a 1 y se reserva para elementos ornamentales. La selección se comunica también mediante subrayado o aria-pressed.

- Cinzel 600 identifica la marca y el pie.
- Cormorant Garamond 500 identifica salas, títulos y cartelas.
- Lora 400 se usa para biografías, descripciones y el lema.
- Inter 500 mantiene legibles los controles, el historial y los importes.

Los archivos WOFF2 latinos proceden de Google Fonts y se sirven localmente con sus licencias SIL Open Font License en apps/web/public/jardin/fonts. Fuentes originales y atribuciones disponibles en [Cinzel](https://github.com/google/fonts/tree/main/ofl/cinzel), [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond), [Lora](https://github.com/google/fonts/tree/main/ofl/lora) e [Inter](https://github.com/google/fonts/tree/main/ofl/inter). No se contacta al proveedor desde la aplicación.

La imagen musa.webp es la ilustración generada con IA para la portada aprobada. Su versión WebP pesa 440 458 bytes. El capitel, el laurel y las vetas son dibujos o filtros vectoriales. Badge.tsx conserva los seis motivos de rango y añade un relieve, un doble arco de hojas y un borde metálico. El texto sigue identificando cada rango independientemente del color.

## Revisar una modificación

1. Iniciar la aplicación con npm run dev desde la raíz. Comprobar el salto al contenido con Tab y Enter, la navegación al catálogo y la carga de más obras.
2. Comparar en 320, 390, 768, 1024 y 1440 píxeles. Revisar un original vertical y uno horizontal, un perfil sin obras, un perfil de artista y una colección. Comprobar el perfil de un tercero sin iniciar sesión.
3. Alternar ambos periodos de Mecenas. Verificar que cada rango se identifica por su nombre y que las métricas respetan la visibilidad del titular.
4. Con datos de laboratorio, probar alta, edición, publicación y formularios de revisión. Comparar precio, comisión de Musea, neto y red por separado. Las cantidades se formatean desde los mismos valores exactos que antes del rediseño. No usar una transacción real como prueba de diseño.
5. En el recibo revisar que el mensaje privado y los controles no aparecen al imprimir. Comprobar el cierre y la posterior denegación del recibo.
6. Ejecutar npm test, npm run typecheck, npm run build y bash scripts/check-soroban.sh. Volver a abrir una obra después de compilar con el servidor activo. Vite separa la caché por puerto y entorno para evitar que la prueba de proxy y la compilación invaliden módulos abiertos en desarrollo.

Los ensayos de navegador de esta revisión fueron locales. El repositorio no añade un requisito de Playwright. La [evidencia](EVIDENCE.md#bloque-6--el-jardín-de-las-musas) distingue las comprobaciones públicas de los ensayos privados.
