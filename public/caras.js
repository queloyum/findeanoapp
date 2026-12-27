'use strict';
/* Un personaje animado por persona. Provisionales: se cambiarán por las caras de verdad. */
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
  milton: ['#f7802d', 'bola', 'gafas', 'sonrisa', 'cresta'],
  chango: ['#c98b4e', 'taco', 'dos', 'risa', 'pelos'],
  quelo: ['#2fb58a', 'gota', 'uno', 'sonrisa', null],
  cabe: ['#7c9cf5', 'taco', 'gafas', 'lado', 'antenas'],
  feli: ['#ffcf3f', 'huevo', 'dos', 'lengua', 'hoja'],
  gaby: ['#f28bb3', 'nube', 'puntos', 'risa', null],
  tomi: ['#8fce5a', 'flan', 'tres', 'diente', 'antenas'],
  ali: ['#b58af0', 'fantasma', 'dos', 'oh', 'corona'],
  manu: ['#5cc4e8', 'bola', 'uno', 'diente', 'cuernos'],
  amy: ['#ff7d6b', 'huevo', 'puntos', 'sonrisa', 'pelos'],
  davide: ['#e8b04a', 'flan', 'dos', 'lado', 'gorro'],
  orestis: ['#9fb4ad', 'fantasma', 'gafas', 'risa', 'cuernos'],
  carlota: ['#e872c8', 'gota', 'tres', 'lengua', null],
};

/** Pinta la cara de alguien: su personaje si es del grupo, o su emoji si es un invitado. */
function cara(avatar, extra = '') {
  const key = String(avatar).slice(1);
  if (avatar[0] !== '@' || !Object.hasOwn(PERSONAJES, key)) return `<span class="cara emoji ${extra}">${esc(avatar[0] === '@' ? '🙂' : avatar)}</span>`;
  const [color, forma, ojos, boca, cabeza] = PERSONAJES[key];
  // Cada uno parpadea a su ritmo.
  const delay = -(Object.keys(PERSONAJES).indexOf(key) * 0.37).toFixed(2);
  return `<svg class="cara ${extra}" viewBox="0 0 100 100" aria-hidden="true" style="--t:${delay}s"><g class="cuerpo">${cabeza ? `<g class="cabeza">${CABEZAS[cabeza]}</g>` : ''}<g fill="${color}">${FORMAS[forma]}</g><g class="${ojos === 'gafas' ? '' : 'ojos'}">${OJOS[ojos]}</g>${BOCAS[boca]}</g></svg>`;
}
