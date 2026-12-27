'use strict';
/**
 * Generador mínimo de códigos QR (modo byte, corrección L, versiones 1-5).
 * Da de sobra para una dirección local y evita depender de internet o de npm.
 */
const VERSIONS = [null, [19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // [datos, corrección]

function gfMul(a, b) {
  let r = 0;
  for (let i = 7; i >= 0; i--) {
    r = (r << 1) ^ ((r >>> 7) * 0x11d);
    r ^= ((b >>> i) & 1) * a;
  }
  return r;
}

function errorCorrection(data, degree) {
  const div = new Array(degree).fill(0);
  div[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      div[j] = gfMul(div[j], root);
      if (j + 1 < degree) div[j] ^= div[j + 1];
    }
    root = gfMul(root, 2);
  }
  const rem = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    div.forEach((c, i) => (rem[i] ^= gfMul(c, factor)));
  }
  return rem;
}

function qrMatrix(text) {
  const bytes = [...Buffer.from(text, 'utf8')];
  const version = VERSIONS.findIndex((v) => v && bytes.length + 2 <= v[0]);
  if (version < 1) throw new Error('Texto demasiado largo para el QR');
  const [capacity, degree] = VERSIONS[version];
  const size = version * 4 + 17;

  // Modo (4 bits) + longitud (8 bits) + datos + cierre: todo desplazado medio byte.
  const nibbles = [4, bytes.length >> 4, bytes.length & 15];
  bytes.forEach((b) => nibbles.push(b >> 4, b & 15));
  nibbles.push(0);
  const data = [];
  for (let i = 0; i < nibbles.length; i += 2) data.push((nibbles[i] << 4) | nibbles[i + 1]);
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);
  const all = data.concat(errorCorrection(data, degree));

  const m = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    m[y][x] = !!dark;
    fixed[y][x] = true;
  };

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
    }
  }
  if (version > 1) {
    const c = size - 7;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) set(c + dx, c + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }

  // Formato: corrección L (01) y máscara 0.
  const format = 1 << 3;
  let rem = format;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((format << 10) | rem) ^ 0x5412;
  const bit = (i) => (bits >>> i) & 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, 1);

  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
        if (fixed[y][x]) continue;
        const dark = n < all.length * 8 ? (all[n >>> 3] >>> (7 - (n & 7))) & 1 : 0;
        n++;
        m[y][x] = !!(dark ^ ((x + y) % 2 === 0 ? 1 : 0));
      }
    }
  }
  return m;
}

function qrSvg(text) {
  const m = qrMatrix(text);
  const total = m.length + 8;
  let path = '';
  m.forEach((row, y) => row.forEach((dark, x) => dark && (path += `M${x + 4} ${y + 4}h1v1h-1z`)));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${total}v${total}H0z"/><path fill="#000" d="${path}"/></svg>`;
}

module.exports = { qrMatrix, qrSvg };
