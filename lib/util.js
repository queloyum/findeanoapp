'use strict';

/** Error cuyo mensaje se puede enseñar tal cual al jugador. */
class UserError extends Error {}

function shuffle(list, random = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Minúsculas, sin tildes, signos ni artículo inicial: "¡El Camión!" -> "camion" */
function normalize(text) {
  const words = String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ');
  if (words.length > 1 && /^(el|la|los|las|un|una|unos|unas)$/.test(words[0])) words.shift();
  return words.join('');
}

/** Distancia de edición, para avisar de "casi". */
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = row;
  }
  return prev[b.length];
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

module.exports = { UserError, shuffle, normalize, distance, clamp };
