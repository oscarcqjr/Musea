// Catálogo de composiciones originales. Las claves acotan los archivos que pueden mostrarse.
// Cada tupla contiene clave, título, sufijo del autor, texto alternativo y descripción.
export const samples = [
  // Marea interior corresponde al recurso público demo/marea.svg.
  ["marea","Marea interior","1","Un disco de coral entre ondas azul marino sobre fondo arena.","La costa se pliega sobre sí misma en una serie de líneas concéntricas."],
  // Patio de las tres corresponde al recurso público demo/patio.svg.
  ["patio","Patio de las tres","2","Un arco amarillo arroja una sombra violeta sobre una escalera rosa.","Un patio imaginario en el instante en que la luz divide los muros."],
  // Órbita verde corresponde al recurso público demo/orbita.svg.
  ["orbita","Órbita verde","1","Elipses verdes entrelazadas y una luna clara en un campo oscuro.","Trayectorias de un jardín visto desde muy lejos."],
  // Tras la sierra corresponde al recurso público demo/sierra.svg.
  ["sierra","Tras la sierra","2","Capas de montañas rojizas recortadas frente a un sol crema.","Las sombras del valle se convierten en bandas de color al caer la tarde."],
  // Eco de papel corresponde al recurso público demo/eco.svg.
  ["eco","Eco de papel","1","Cuadrados azules giran sobre un fondo de color lavanda.","Una forma que vuelve al centro después de cada giro."],
  // Juncos corresponde al recurso público demo/juncos.svg.
  ["juncos","Juncos","2","Tallos negros y hojas ovaladas de color oliva sobre fondo marfil.","Las plantas de la ribera se inclinan en direcciones opuestas."],
// as const mantiene los cinco campos como una tupla de solo lectura.
] as const;
