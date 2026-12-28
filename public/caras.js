'use strict';
/* Caras dibujadas a mano a partir de las fotos. Las fotos no están en el repositorio. */
const cabezaDe = (piel, orejas = true) => `<g fill="${piel}">${orejas ? '<ellipse cx="27" cy="54" rx="4.5" ry="7"/><ellipse cx="73" cy="54" rx="4.5" ry="7"/>' : ''}<path d="M41 68h18v22H41z"/></g><path d="M41 77q9 7 18 0v4q-9 7-18 0z" opacity=".16"/><path d="M50 23c16 0 23 12 23 28S63 80 50 80 27 67 27 51s7-28 23-28z" fill="${piel}"/>`;
const ropa = (color, extra = '') => `<path d="M12 100c1-11 9-15 24-17q14 9 28 0c15 2 23 6 24 17z" fill="${color}"/>${extra}`;
const cuelloAlto = (color) => `<path d="M38 79q12 8 24 0l2 9q-14 8-28 0z" fill="${color}"/>`;
const nariz = '<path d="M50 53q-4 7-2 9 2 1.500 5 0" class="linea fina" opacity=".55"/>';
const barba = (color, op) => `<path d="M27.300 57C28 72 38 80 50 80s22-8 22.700-23C70 64 66 66 60 64.500q-10-3-20 0C34 66 30 64 27.300 57z" fill="${color}" opacity="${op}"/>`;
const ojo = (x, y, iris, r = 4.6) => `<ellipse cx="${x}" cy="${y}" rx="${r + 1}" ry="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r * 0.66}" fill="${iris}"/><circle cx="${x}" cy="${y}" r="${r * 0.33}"/><circle cx="${x + 1}" cy="${y - 1.200}" r=".9" fill="#fff"/>`;
const CARAS = {
  // Pelo negro y rojo, ojos como platos.
  milton: {
    atras: '<path d="M50 15C28 15 23 34 24 52c0 15-3 23-11 28q13 6 25 1V40h24v41q12 5 25-1c-8-5-11-13-11-28 1-18-4-37-26-37z" fill="#e23c4c"/>',
    piel: '#eebb94',
    ropa: ropa('#1f1f27', '<path d="M34 88q16 9 32 0M33 92q17 9 34 0" class="linea fina" style="stroke:#d3303f"/><path d="M40 80l-11 5 5 9 13-7zM60 80l11 5-5 9-13-7z" fill="#8fb3ee"/><path d="M36 83l3 7M32 85l3 7M64 83l-3 7M68 85l-3 7" class="linea fina" style="stroke:#fff"/>'),
    cara: `${barba('#4a3a35', 0.22)}<path d="M26 50C23 28 33 16 50 16s27 12 24 34c-1-10-5-18-12-21q-12-4-24 0c-7 3-11 11-12 21z" fill="#241b1d"/>`,
    ojos: ojo(39, 50, '#5a3a25', 6.4) + ojo(61, 50, '#5a3a25', 6.4),
    gesto: 'susto',
    encima: '<g class="cejas"><path d="M30 42q8-6 16-1M54 41q8-5 16 1" class="linea" style="stroke:#2a2020"/></g><path d="M49 39v-5" class="linea fina" opacity=".35"/><path d="M42 72q8-5 16 0" class="linea" style="stroke:#c4655f"/>',
  },
  // Coleta al viento, dilatadores y barba.
  chango: {
    atras: '<g class="coleta"><path d="M30 34C19 46 24 62 14 74q-4 4-9 5 9 3 14-1-3 7-9 11 14-1 20-15z" fill="#a8713c"/></g><path d="M46 17q0-7-4-10 7 1 8 5 2-4 6-5-3 4-2 10z" fill="#4a3022"/>',
    piel: '#e9ae82',
    ropa: ropa('#2c2729', '<path d="M36 90q-2-4 0-7M64 90q2-4 0-7" class="linea fina" style="stroke:#3b4a4c"/>'),
    cara: `${barba('#7a4a2a', 0.62)}<path d="M26 50C23 27 33 16 50 16s27 11 24 34c-1-11-4-19-11-23q-13-5-26 0c-7 4-10 12-11 23z" fill="#4a3022"/><circle cx="26" cy="62" r="3.200"/><circle cx="74" cy="62" r="3.200" fill="#e9ae82" stroke="#e4e6ea" stroke-width="2.200"/>`,
    ojos: '<ellipse cx="39" cy="50" rx="5" ry="3.400" fill="#fff"/><ellipse cx="61" cy="50" rx="5" ry="3.400" fill="#fff"/><circle cx="39" cy="50" r="2.800"/><circle cx="61" cy="50" r="2.800"/>',
    encima: '<path d="M31 43q7-6 15-1M54 42q8-5 15 1" class="linea" style="stroke:#3a261c"/><path d="M31 55l-3-1M69 55l3-1" class="linea fina" opacity=".4"/><path d="M36 69q3-7 14-6 11-1 14 6-7-2-14-1-7-1-14 1z" fill="#6b3f22"/><path d="M41 70q9 6 18 0" class="linea" style="stroke:#a84f45"/>',
  },
  // Beso, gafas finas y bufanda a rayas en la cabeza.
  amy: {
    atras: '<path d="M50 13C26 13 17 32 19 54c1 13 1 24 6 32h50c5-8 5-19 6-32 2-22-7-41-31-41z" fill="#4a2a20"/><path d="M25 86c-5-8-5-19-6-32-2-22 7-41 31-41s33 19 31 41c-1 13-1 24-6 32" class="linea" style="stroke:#55302a;stroke-width:7.500"/><path d="M50 13C26 13 17 32 19 54c1 13 1 24 6 32" class="linea" style="stroke:#7ba6ea;stroke-width:7;stroke-dasharray:8 8;stroke-linecap:butt"/><path d="M50 13c24 0 33 19 31 41-1 13-1 24-6 32" class="linea" style="stroke:#7ba6ea;stroke-width:7;stroke-dasharray:8 8;stroke-linecap:butt"/>',
    piel: '#f1bd98', orejas: false,
    ropa: ropa('#41312f', '<path d="M33 82q17 11 34 0l1 9q-18 10-36 0z" fill="#4a2a20"/><path d="M37 84l-1 9M46 87v9M55 87v9M63 84l1 9" class="linea" style="stroke:#7ba6ea;stroke-linecap:butt"/>'),
    cara: '<path d="M50 18C32 17 23 30 23 48c0 10-1 17-3 23 8-3 10-15 11-24 1-6 5-12 12-16 11 3 22 6 26 16 1 9 2 20 10 25-2-7-2-14-2-24 0-18-9-30-27-30z" fill="#6b4329"/><path d="M43 31c-6 3-10 8-12 14M54 23c10 3 16 10 18 20" class="linea fina" style="stroke:#96643c"/>',
    ojos: '<path d="M34 53q5-3 10 0M56 53q5-3 10 0" class="linea" style="stroke-width:3"/>',
    encima: '<path d="M33 43q6-3 11 0M56 43q6-3 11 0" class="linea" style="stroke:#4f3122;stroke-width:3"/><g fill="#fff" fill-opacity=".22" stroke="#b98579" stroke-width="1.800"><path d="M29 48q9-4 18 1 1 11-8 12-9 0-10-13zM71 48q-9-4-18 1-1 11 8 12 9 0 10-13z"/><path d="M47 51q3-2 6 0" fill="none"/></g><path d="M53 62a2.200 2.200 0 1 1 1 3.500" class="linea fina" style="stroke:#d9a02c"/><g class="beso"><path d="M41 73q5-5 9-2 4-3 9 2-3 6-9 6t-9-6z" fill="#dd6468"/><path d="M42 73q8 2 16 0" class="linea fina" style="stroke:#a93f49"/></g><circle cx="50" cy="68.500" r="1.200" fill="#d9a02c"/>',
  },
  // Rapado, gafas redondas y helado.
  davide: {
    atras: '', piel: '#f3c3a4', ropa: ropa('#f3ecdb'),
    cara: '<path d="M27 46C25 28 34 19 50 19s25 9 23 27c-2-8-4-12-8-15q-15-4-30 0c-4 3-6 7-8 15z" fill="#8a6a50"/><path d="M41 67q4-4 9-3 5-1 9 3-9-2-18 0z" fill="#7b5a45" opacity=".55"/>',
    ojos: '', fijo: '<path d="M35 51q4 4 8 0M57 51q4 4 8 0" class="linea" style="stroke-width:3"/>',
    encima: '<path d="M33 40q6-3 11 0M56 40q6-3 11 0" class="linea" style="stroke:#8a6a50;stroke-width:3"/><g fill="#fff" fill-opacity=".25" stroke="#17211d" stroke-width="2.200"><circle cx="39" cy="50" r="9"/><circle cx="61" cy="50" r="9"/><path d="M48 49q2-2 4 0M30 48l-4-1M70 48l4-1" fill="none"/></g><path d="M43 71q7 4 14-1" class="linea" style="stroke:#c9625f;stroke-width:3.500"/><g class="helado"><path d="M63 84h16l-5 15h-6z" fill="#d99a55"/><path d="M66 86l8 10M76 86l-8 10" class="linea fina" style="stroke:#a86d33"/><circle cx="66" cy="80" r="7" fill="#fff"/><path d="M67 84c-2-9 5-15 12-17 1 6 4 11 1 17z" fill="#f7ab83"/><path d="M63 94q8-5 16 0v6H63z" fill="#f3c3a4"/></g>',
  },
  // Flequillo corto, gafas en la cabeza y pendiente de ají.
  manu: {
    atras: '<path d="M50 14C28 14 22 32 23 50c0 11 3 18 7 22h40c5-3 9-11 8-22 1-19-6-36-28-36z" fill="#1d191b"/><path d="M75 60q7 4 4 12M77 52q7 3 6 9" class="linea fina" style="stroke:#1d191b"/>',
    piel: '#f0b897', ropa: ropa('#4d5836', cuelloAlto('#1b1b22')),
    cara: '<path d="M26 52C23 29 32 17 50 17s27 12 24 35c-2-7-4-13-7-17l-6-4-3 7-4-6-4 6-4-6-4 7-4-5-3 7c-2 3-4 6-5 11z" fill="#1d191b"/><g fill="#a5472a" fill-opacity=".85" stroke="#55241a" stroke-width="2"><ellipse cx="38" cy="19" rx="10" ry="6" transform="rotate(-14 38 19)"/><ellipse cx="62" cy="17" rx="10" ry="6" transform="rotate(8 62 17)"/><path d="M48 16h4"/></g>',
    ojos: ojo(39, 52, '#4a2d1e', 4.2) + ojo(61, 52, '#4a2d1e', 4.2) + '<path d="M33 50q6-4 12 0M55 50q6-4 12 0" class="linea" style="stroke-width:2.500"/>',
    encima: '<path d="M32 45q6-3 13 0" class="linea" style="stroke:#2a2020"/><g class="ceja"><path d="M55 42q7-5 13 0" class="linea" style="stroke:#2a2020"/></g><path d="M46 60a2.200 2.200 0 1 0 1 4" class="linea fina" style="stroke:#d9a02c"/><path d="M42 71q9 2 16-2" class="linea" style="stroke:#d0615f"/><g class="aji"><circle cx="75" cy="63" r="2.800" fill="none" stroke="#d9a02c" stroke-width="1.600"/><path d="M73 67h4q1 6-2 11-3-5-2-11z" fill="#e11d2a"/></g>',
  },
  // Raya al medio, ojos verdes y aro en la nariz.
  feli: {
    atras: '<path d="M50 15C28 15 21 33 22 52c0 13 0 23 6 30 6 2 12 2 14-2h16c3 4 9 3 13 1 6-7 7-16 7-29 1-19-6-37-28-37z" fill="#17151b"/>',
    piel: '#efb793', ropa: ropa('#1b1b20', `${cuelloAlto('#5c5a72')}<path d="M62 91q7-3 10 0 1 5-2 8h-6q-3-3-2-8z" fill="#f0eee9"/><circle cx="65" cy="94" r="1.300"/><circle cx="69.500" cy="94" r="1.300"/>`),
    cara: '<path d="M50 17C32 16 23 30 24 50c0 9 0 15 3 20 3-7 3-15 6-23 3-9 10-16 17-20 7 4 13 11 16 20 3 8 3 15 5 21 4-5 5-10 5-18 1-20-8-34-26-33z" fill="#17151b"/><path d="M50 18v8" class="linea fina" style="stroke:#4a4654"/><g fill="#c9784f" opacity=".5"><circle cx="35" cy="60" r=".9"/><circle cx="38" cy="62" r=".9"/><circle cx="41" cy="60" r=".9"/><circle cx="59" cy="60" r=".9"/><circle cx="62" cy="62" r=".9"/><circle cx="65" cy="60" r=".9"/></g>',
    ojos: ojo(40, 52, '#6f9a6a', 4.4) + ojo(60, 52, '#6f9a6a', 4.4) + '<path d="M34 50q6-5 12 0M54 50q6-5 12 0" class="linea" style="stroke-width:2.200"/>',
    encima: '<path d="M33 44q6-4 13-1M54 43q7-3 13 1" class="linea" style="stroke:#241d20"/><path d="M48 63.500a2.500 2.500 0 1 0 4 0" class="linea fina" style="stroke:#c3c8d0"/><g class="mueca"><path d="M41 71q9 6 18-2" class="linea" style="stroke:#c45a55"/></g>',
  },
  // Rodete, flequillo y gafas de sol a media nariz.
  carlota: {
    atras: '<circle cx="50" cy="13" r="13" fill="#6d4430"/><path d="M42 8q8-7 16 1M41 15q9-7 18 0M47 1l-3-6M54 1l4-5" class="linea fina" style="stroke:#a46c43"/><path d="M61 17l9-5 2 6-8 5z" fill="#2b1a16"/><path d="M50 17C29 17 23 34 24 50q1 9 3 13h46q3-5 3-13c1-17-5-33-26-33z" fill="#33231f"/>',
    piel: '#f4c6aa', ropa: ropa('#a4532b', '<path d="M36 78q14 11 28 0l6 9q-7 6-13 7l-3 6H42l-3-6q-7-2-10-7z" fill="#191a22"/><path d="M41 87l9 6 8-5" class="linea fina" style="stroke:#3a3c4a"/>'),
    ojos: ojo(39, 51, '#7a4c30', 4) + ojo(61, 51, '#7a4c30', 4) + '<path d="M33 49.500q6-4 12 0M55 49.500q6-4 12 0" class="linea" style="stroke-width:2.500"/>',
    cara: '',
    encima: '<path d="M26 54C22 30 32 18 50 18s28 12 24 36q-1-6-4-9-5 3-9 0-5 3-11 1-6 2-11-1-4 3-9 0-3 3-4 9z" fill="#33231f"/><path d="M42 24q-5 8-5 17M50 23v19M58 24q5 8 5 17" class="linea fina" style="stroke:#5f4133"/><g class="gafas"><g fill="#3a1e18" stroke="#1c0f0d" stroke-width="2.500"><ellipse cx="38" cy="61" rx="10" ry="5.500"/><ellipse cx="62" cy="61" rx="10" ry="5.500"/><path d="M48 60q2-2 4 0M28 59l-2-5M72 59l2-5" fill="none"/></g><path d="M33 59l5-1M57 59l5-1" class="linea fina" style="stroke:#fff" opacity=".6"/></g><path d="M41 73q5-4 9-1.500 4-2.500 9 1.500-3 5-9 5t-9-5z" fill="#c81e2c"/><circle cx="26" cy="63" r="1.500" fill="#d9a02c"/><ellipse cx="26" cy="67.500" rx="2.400" ry="3" fill="#fff" stroke="#c9ccd2" stroke-width=".8"/>',
    sinNariz: true,
  },
  // Rubio despeinado, bigote y sombra de ojos azul.
  orestis: {
    atras: '<path d="M26 50q-3-14 4-24h40q7 10 4 24z" fill="#5b4a31"/>',
    piel: '#f1c3a2', ropa: ropa('#1c1f24', '<path d="M41 82l9 14 9-14q-9 6-18 0z" fill="#f1c3a2"/>'),
    cara: '<g class="pelo"><path d="M27 41q-9-2-9-8 5 2 7 0-5-7-1-12 3 5 7 4-2-9 5-14 1 6 5 7 1-9 11-12-1 6 3 9 5-6 11-4-4 4-1 8 8-1 11 5-5 0-6 4 7 4 5 13-6-6-13-8-12-5-22 0-8 2-13 8z" fill="#c7a75a"/><path d="M34 27q3-7 8-9M48 25q0-9 5-13M60 26q2-7 8-8" class="linea fina" style="stroke:#8d7038"/></g>',
    ojos: '<g fill="#e0487c" opacity=".75"><path d="M34 51l-8-2 3 4-3 3 8-1zM66 51l8-2-3 4 3 3-8-1z"/></g>' + ojo(40, 52, '#6d93b5', 4.4) + ojo(60, 52, '#6d93b5', 4.4) + '<path d="M34 50q6-6 12 0M54 50q6-6 12 0" class="linea" style="stroke:#2f9bea;stroke-width:3.500"/>',
    encima: '<path d="M33 42q6-3 13 0M54 42q7-3 13 0" class="linea" style="stroke:#b08c50;stroke-width:3"/><path d="M36 69q4-6 14-5 10-1 14 5-7-1-14 0-7-1-14 0z" fill="#b5803f"/><path d="M42 72q9 5 17-1" class="linea" style="stroke:#cf6662"/><circle cx="74" cy="63" r="2.500" fill="none" stroke="#d5d9df" stroke-width="1.600"/>',
  },
};

/* Monstruitos provisionales para quien todavía no tiene su cara dibujada. */
const FORMAS = {
  bola: '<circle cx="50" cy="54" r="35"/>',
  huevo: '<path d="M50 18c20 0 32 24 32 42S68 90 50 90 18 78 18 60s12-42 32-42z"/>',
  taco: '<rect x="17" y="22" width="66" height="67" rx="18"/>',
  gota: '<path d="M50 12c6 14 33 27 33 48a33 30 0 0 1-66 0c0-21 27-34 33-48z"/>',
  nube: '<path d="M30 88a17 17 0 0 1-9-32 17 17 0 0 1 14-27 18 18 0 0 1 32 1 17 17 0 0 1 13 27 17 17 0 0 1-10 31z"/>',
  flan: '<path d="M28 26h44c5 0 8 3 9 8l8 48c1 5-2 8-7 8H18c-5 0-8-3-7-8l8-48c1-5 4-8 9-8z"/>',
  fantasma: '<path d="M18 90V52a32 32 0 0 1 64 0v38l-11-8-10 8-11-8-11 8-10-8z"/>',
};
const OJOS = {
  dos: '<circle cx="38" cy="50" r="8" fill="#fff"/><circle cx="62" cy="50" r="8" fill="#fff"/><circle cx="39" cy="51" r="4"/><circle cx="61" cy="51" r="4"/>',
  uno: '<circle cx="50" cy="48" r="14" fill="#fff"/><circle cx="51" cy="49" r="7"/><circle cx="54" cy="46" r="2" fill="#fff"/>',
  puntos: '<circle cx="38" cy="50" r="5"/><circle cx="62" cy="50" r="5"/>',
  tres: '<g fill="#fff"><circle cx="32" cy="52" r="7"/><circle cx="50" cy="45" r="7"/><circle cx="68" cy="52" r="7"/></g><circle cx="32" cy="53" r="3.5"/><circle cx="50" cy="46" r="3.5"/><circle cx="68" cy="53" r="3.5"/>',
  gafas: '<path d="M22 43h56l-3 13a9 9 0 0 1-9 6h-3a9 9 0 0 1-9-7l-1-4h-6l-1 4a9 9 0 0 1-9 7h-3a9 9 0 0 1-9-6z"/><path d="M31 47l-3 8M59 47l-3 8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
};
const BOCAS = {
  sonrisa: '<path d="M38 68q12 11 24 0" class="linea"/>',
  risa: '<path d="M36 66h28a14 14 0 0 1-28 0z"/><path d="M43 76a10 10 0 0 1 14 0 13 13 0 0 1-14 0z" fill="#e5383b"/>',
  diente: '<path d="M37 68q13 9 26 0" class="linea"/><path d="M45 71h8v7h-8z" fill="#fff"/>',
  lado: '<path d="M42 72q12 1 20-7" class="linea"/>',
  oh: '<ellipse cx="50" cy="71" rx="6" ry="7"/>',
  lengua: '<path d="M36 67q14 9 28 0" class="linea"/><path d="M51 71v5a5 5 0 0 0 10 0v-7z" fill="#e5383b"/>',
};
const CABEZAS = {
  antenas: '<path d="M37 26Q32 14 26 11M63 26q5-12 11-15" class="linea"/><circle cx="25" cy="10" r="5"/><circle cx="75" cy="10" r="5"/>',
  cuernos: '<path d="M29 34Q16 26 20 9q8 11 21 14zM71 34q13-8 9-25-8 11-21 14z" fill="#fff6d8"/>',
  hoja: '<path d="M50 24V12" class="linea"/><path d="M50 14q2-13 19-12-2 14-19 12z" fill="#2fa84f"/>',
  cresta: '<path d="M32 28l2-19 10 11 6-17 7 17 10-11 1 19z" fill="#e5383b"/>',
  gorro: '<path d="M22 34a28 25 0 0 1 56 0z" fill="#2b7de9"/><path d="M18 32h64v8H18z" fill="#fff"/><circle cx="50" cy="9" r="6" fill="#fff"/>',
  corona: '<path d="M28 31l-3-22 14 10 11-15 11 15 14-10-3 22z" fill="#ffcf3f"/>',
  pelos: '<path d="M42 24Q38 12 30 10M50 22V6M58 24q4-12 12-14" class="linea"/>',
};
// [color, forma, ojos, boca, cabeza]
const PERSONAJES = {
  quelo: ['#2fb58a', 'gota', 'uno', 'sonrisa', null],
  cabe: ['#7c9cf5', 'taco', 'gafas', 'lado', 'antenas'],
  gaby: ['#f28bb3', 'nube', 'puntos', 'risa', null],
  tomi: ['#8fce5a', 'flan', 'tres', 'diente', 'antenas'],
  ali: ['#b58af0', 'fantasma', 'dos', 'oh', 'corona'],
};

const dibujo = (c) => `${c.atras}${cabezaDe(c.piel, c.orejas)}${c.ropa}${c.cara}${c.fijo || ''}<g class="${c.gesto || ''}"><g class="ojos">${c.ojos}</g></g>${c.sinNariz ? '' : nariz}${c.encima}`;
const monstruo = ([color, forma, ojos, boca, cabeza]) => `${cabeza ? `<g class="cabeza">${CABEZAS[cabeza]}</g>` : ''}<g fill="${color}">${FORMAS[forma]}</g><g class="${ojos === 'gafas' ? '' : 'ojos'}">${OJOS[ojos]}</g>${BOCAS[boca]}`;

/** Pinta la cara de alguien: la suya si es del grupo, o su emoji si es un invitado. */
function cara(avatar, extra = '') {
  const key = String(avatar).slice(1);
  const dentro = avatar[0] !== '@' ? '' : Object.hasOwn(CARAS, key) ? dibujo(CARAS[key]) : Object.hasOwn(PERSONAJES, key) ? monstruo(PERSONAJES[key]) : '';
  if (!dentro) return `<span class="cara emoji ${extra}">${esc(avatar[0] === '@' ? '🙂' : avatar)}</span>`;
  // Cada uno parpadea a su ritmo.
  const delay = -([...key].reduce((n, l) => n + l.charCodeAt(0), 0) % 48 / 10);
  return `<svg class="cara ${extra}" viewBox="0 0 100 100" aria-hidden="true" style="--t:${delay}s"><g class="cuerpo">${dentro}</g></svg>`;
}
