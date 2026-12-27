// Medallones originales de Musea dibujados con vectores. La etiqueta visible conserva el significado sin depender del color.
// Evitar colisiones entre los degradados de varias insignias.
import {useId} from "react";
// Reutilizar los pigmentos de la interfaz como esmalte y relieve de cada nivel.
const colors:Record<string,string[]>={
  // El boceto recuerda el grafito.
  boceto:["var(--tinta)","var(--salvia)"],
  // Los reflejos del agua aclaran el fondo azul.
  acuarela:["var(--azul)","var(--salvia)"],
  // Las capas del óleo combinan azul y bronce.
  oleo:["var(--azul)","var(--bronce)"],
  // El mármol se recorta sobre piedra cálida.
  escultura:["var(--arcilla)","var(--salvia)"],
  // Terracota y tierra enmarcan el arco clásico.
  renacimiento:["var(--tierra)","var(--rojo)"],
  // El rango superior reúne bronce y umbra.
  mecenas:["var(--tierra)","var(--bronce)"]
};
/** Recibe el código de rango y devuelve el motivo central en coordenadas de 120 unidades. */
function Motif({id}:{id:string}) {
  if(id==="boceto") return <g>
    {/* Trazos de construcción de un estudio a lápiz. */}
    <path d="M29 77q22-11 1-15T47 39M49 88q20-15 26-10t16-7" stroke="var(--marfil)" fill="none" strokeDasharray="2 3"/>
    {/* Girar el lápiz alrededor del centro sin deformarlo. */}
    <g transform="rotate(38 60 60)">
      {/* Madera y punta afilada. */}
      <path fill="var(--bronce)" d="M51 31h18v46l-9 18-9-18Z"/>
      {/* Reflejo y madera expuesta. */}
      <path fill="var(--marfil)" d="M52 34h6v42l-6 2zM51 77l9-4 9 4-9 18Z"/>
      {/* Mina oscura. */}
      <path fill="var(--tierra)" d="M62 33h5v44l-5-2zM56 87h8l-4 9Z"/>
      {/* Goma rosada. */}
      <rect x="51" y="23" width="18" height="13" rx="5" fill="var(--rojo)"/>
      {/* Casquillo metálico. */}
      <path d="M51 34h18v6H51z" fill="var(--salvia)"/>
    </g>
  </g>;
  if(id==="acuarela") return <g>
    {/* Superponer lavados translúcidos como pétalos húmedos. */}
    {[0,60,120,180,240,300].map(a=><ellipse key={a} cx="60" cy="43" rx="14" ry="21" transform={`rotate(${a} 60 60)`} fill="var(--salvia)" opacity=".34"/>)}
    {/* Onda turquesa de pigmento. */}
    <path d="M26 76Q45 56 57 75T92 68Q79 101 48 85Z" fill="var(--salvia)"/>
    {/* Mango de pincel en diagonal. */}
    <path d="M48 66Q60 33 85 24Q80 46 57 70Z" fill="var(--marfil)"/>
    {/* Virola clara. */}
    <path d="M49 58l10 8-7 9-10-9Z" fill="var(--marfil)"/>
    {/* Punta flexible de pelo cargada de azul. */}
    <path d="M44 65Q35 66 33 76l-8 3Q52 87 53 72Z" fill="var(--tierra)"/>
    {/* Gota suspendida. */}
    <circle cx="79" cy="60" r="4" fill="var(--marfil)"/>
  </g>;
  if(id==="oleo") return <g transform="rotate(-24 60 60)">
    {/* Paleta de nogal claro con hueco real para el pulgar. */}
    <path fill="var(--marfil)" fillRule="evenodd" d="M90 62C109 22 25 14 23 60S87 101 73 81Q60 63 90 62ZM57 66a6 8 0 1 0 12 0a6 8 0 1 0-12 0"/>
    {/* Cinco manchas de pintura siguiendo la curva de la paleta. */}
    {["var(--rojo)","var(--bronce)","var(--marfil)","var(--salvia)","var(--azul)"].map((fill,i)=><ellipse key={fill} cx="38" cy="60" rx="6" ry="5" fill={fill} transform={`rotate(${i*40-40} 58 60)`}/>)}
    {/* Espátula superpuesta. */}
    <path d="M56 93 92 55 96 60 61 95Z" fill="var(--marfil)"/>
  </g>;
  if(id==="escultura") return <g>
    {/* Silueta de busto clásico de perfil. */}
    <path d="M38 88Q41 76 54 70V56Q35 30 61 26Q79 23 77 43L83 55H77L74 65H64Q66 75 86 83V88Z" fill="var(--marfil)"/>
    {/* Planos de sombra bajo mandíbula y clavícula. */}
    <path d="M60 65 70 65 61 60 53 49 55 70 44 79 55 85 72 78Z" fill="var(--salvia)"/>
    {/* Mechones tallados. */}
    <path d="M50 60Q31 54 39 43Q32 31 47 32Q45 20 60 25Q73 18 78 34L62 41 56 54 52 49Z" fill="var(--bronce)"/>
    {/* Detalles del pelo, ojo y túnica. */}
    <path d="M45 46q-6-9 6-8t5-9M70 47h5M47 85l12-7" fill="none" stroke="var(--azul)" strokeWidth="2"/>
    {/* Pedestal pulido. */}
    <path d="M35 88h53v6H35Z" fill="var(--marfil)"/>
  </g>;
  if(id==="renacimiento") return <g>
    {/* Marco arquitectónico con arco de medio punto. */}
    <path d="M32 89V51a28 28 0 0 1 56 0v38Z" fill="var(--tierra)" stroke="var(--bronce)" strokeWidth="7"/>
    {/* Sol de pan de oro. */}
    <circle cx="61" cy="48" r="10" fill="var(--bronce)"/>
    {/* Montañas del paisaje en perspectiva. */}
    <path d="M36 74 51 56 65 69 75 58 84 71V85H36Z" fill="var(--salvia)"/>
    {/* Primer plano del pequeño retablo. */}
    <path d="M36 74Q48 63 64 77L84 70V85H36Z" fill="var(--tierra)"/>
    {/* Remates ornamentales. */}
    <path d="M25 90h70M25 50h14m42 0h14M59 17v12" stroke="var(--marfil)" strokeWidth="4"/>
  </g>;
  return <g>
    {/* Reflejar una rama de laurel en el eje vertical. */}
    {[-1,1].map(side=><g key={side} transform={`translate(60 0) scale(${side} 1)`}>
      {/* Tallo curvado que abraza la corona. */}
      <path d="M-4 93Q43 77 25 36" fill="none" stroke="var(--bronce)" strokeWidth="2"/>
      {/* Alternar hojas de bronce y oro. */}
      {[0,1,2,3,4].map(n=><path key={n} transform={`rotate(${n*21} 0 60)`} d="M29 49Q26 36 34 29Q39 39 29 49M29 49Q17 45 20 33Q28 38 29 49" fill={n%2?"var(--bronce)":"var(--marfil)"}/>)}
    </g>)}
    {/* Corona de tres puntas. */}
    <path d="M38 45 52 56 60 34 69 56 82 45 76 69H44Z" fill="var(--marfil)"/>
    {/* Base y destello de luz. */}
    <path d="M44 74h32M60 25v-9m-5 5h10" stroke="var(--marfil)" strokeWidth="3"/>
    {/* Gema central. */}
    <path d="M60 49 65 59 60 65 55 59Z" fill="var(--rojo)"/>
  </g>;
}
/** Recibe identificador de nivel. Devuelve una insignia SVG decorativa, acompañada siempre del nombre en la interfaz. */
export function Badge({id}:{id:string}) {
  // Un degradado independiente por instancia.
  const key=useId().replace(/[^a-zA-Z0-9]/g,"");
  // Usar la paleta del material.
  const [dark,mid]=colors[id]??colors.boceto!;
  return <svg className="badge" viewBox="0 0 120 120" aria-hidden="true">
    {/* Simular luz desde la esquina superior izquierda. */}
    <defs><radialGradient id={key} cx=".35" cy=".22" r=".8">
      {/* Fundir esmalte y sombra. */}
      <stop stopColor={mid}/><stop offset="1" stopColor={dark}/>
    </radialGradient>
      {/* El borde facetado refleja la luz con una franja de bronce. */}
      <linearGradient id={key+"rim"} x2=".8" y2="1">
        {/* Luz cenital, pátina y canto inferior. */}
        <stop stopColor="var(--marfil)"/><stop offset=".28" stopColor="var(--bronce)"/>
        <stop offset=".6" stopColor="var(--arcilla)"/><stop offset=".86" stopColor="var(--bronce)"/>
        <stop offset="1" stopColor="var(--tierra)"/>
      </linearGradient>
    </defs>
    {/* Canto del medallón. */}
    <circle cx="60" cy="60" r="58" fill={`url(#${key}rim)`} stroke="var(--arcilla)"/>
    {/* Esmalte del rango. */}
    <circle cx="60" cy="60" r="53" fill={`url(#${key})`} stroke="var(--marfil)"/>
    {/* Perlado de la moneda. */}
    <circle cx="60" cy="60" r="49" fill="none" stroke="var(--marfil)" strokeDasharray="1 4.13" strokeWidth="1.6"/>
    {/* Reflejar un tallo para construir las dos ramas de la corona. */}
    {[-1,1].map(side=><g key={side} transform={`translate(60 60) scale(${side} 1)`}>
      {/* Un arco circular sigue el relieve exterior. */}
      <path d="M-3 44 Q43 39 41 -2 Q40 -24 18 -38" fill="none" stroke="var(--bronce)" strokeWidth="1.5"/>
      {/* Cada paso coloca dos hojas enfrentadas sin cubrir la figura. */}
      {Array.from({length:9},(_,i)=><path key={i} transform={`rotate(${-i*15} 0 0)`} fill="var(--marfil)" d="M5 42Q9 35 16 36Q13 41 5 42M5 42Q11 47 18 42Q12 40 5 42"/>)}
    </g>)}
    {/* El motivo se reduce uniformemente para caber en la corona. */}
    <g transform="translate(15 15) scale(.75)" className="relief"><Motif id={id}/></g>
    {/* Diamante de remate a las doce. */}
    <path fill="var(--marfil)" d="M60 12l4 6-4 6-4-6Z"/>
  </svg>;
}
