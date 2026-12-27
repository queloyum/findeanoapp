'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Pictionary } = require('../lib/pictionary');
const { Trivia } = require('../lib/trivia');
const { normalize } = require('../lib/util');

function game(n) {
  const store = { players: {}, words: [] };
  const online = new Set();
  for (let i = 0; i < n; i++) {
    store.players[`p${i}`] = { id: `p${i}`, name: `P${i}`, pic: 0, triv: 0 };
    online.add(`p${i}`);
  }
  const clock = { t: new Date(2026, 11, 31, 9, 0).getTime() };
  const p = new Pictionary({
    store, builtin: ['gato', 'perro', 'mesa', 'silla', 'camión'], isOnline: (id) => online.has(id),
    changed() {}, emitDraw() {}, now: () => clock.t,
  });
  return { store, online, clock, p };
}

test('normaliza tildes, mayúsculas y artículos', () => {
  assert.equal(normalize('¡El Camión!'), 'camion');
  assert.equal(normalize('montaña rusa'), normalize('Montaña  RUSA'));
});

test('con 13 personas, todas dibujan una vez y nadie ve la palabra antes de tiempo', () => {
  const { p, clock } = game(13);
  p.start({ rounds: 1 });
  const drawers = [];
  while (p.active) {
    const d = p.g.drawer;
    drawers.push(d);
    const other = p.online().find((id) => id !== d);
    assert.equal(p.view(other).options, null);
    p.choose(other, 0);
    assert.equal(p.g.phase, 'choosing');
    p.choose(d, 0);
    assert.equal(p.view(other).word, null);
    assert.equal(p.view(null).word, null);
    assert.equal(p.view(d).word, p.g.word);
    for (const id of p.online()) if (id !== d) p.guess(id, p.g.word.toUpperCase());
    assert.equal(p.g.phase, 'reveal');
    clock.t += 7001;
    p.tick();
  }
  assert.equal(new Set(drawers).size, 13);
  assert.equal(drawers.length, 13);
});

test('si quien dibuja se va, el juego sigue', () => {
  const { p, clock, online } = game(4);
  p.start({});
  const d = p.g.drawer;
  p.choose(d, 0);
  online.delete(d);
  p.tick();
  clock.t += 15001;
  p.tick();
  assert.equal(p.g.phase, 'reveal');
  clock.t += 7001;
  p.tick();
  assert.notEqual(p.g.drawer, d);
});

test('las palabras del grupo se usan sin repetir', () => {
  const { p, store } = game(3);
  store.words = ['a1', 'b2', 'c3', 'd4'].map((text) => ({ id: text, text, by: 'p0', used: false }));
  p.start({ source: 'grupo' });
  assert.ok(p.g.options.every((o) => store.words.some((w) => w.text === o)));
  p.choose(p.g.drawer, 0);
  assert.equal(store.words.filter((w) => w.used).length, 1);
});

test('la trivia lanza 5 preguntas al día, distintas y separadas entre 1 y 2 horas', () => {
  for (let round = 0; round < 50; round++) {
    const { store, clock } = game(2);
    const times = [];
    const questions = Array.from({ length: 12 }, (_, i) => ({ cat: 'x', q: `q${i}`, a: ['ok', 'n1', 'n2', 'n3'] }));
    const t = new Trivia({ store, questions, changed() {}, announce: () => times.push(clock.t), now: () => clock.t });
    const end = clock.t + 24 * 3600e3 - 9 * 3600e3 - 1;
    for (; clock.t < end; clock.t += 60000) t.tick();
    assert.equal(times.length, 5);
    assert.equal(new Set(store.trivia.used).size, 5);
    times.slice(1).forEach((x, i) => {
      const gap = (x - times[i]) / 60000;
      assert.ok(gap >= 59 && gap <= 121, `separación de ${gap} min`);
    });
    assert.ok(new Date(times[0]).getHours() >= 10);
  }
});

test('trivia: solo puntúa acertar a tiempo y no se filtra la solución', () => {
  const { store, clock } = game(3);
  const t = new Trivia({ store, questions: [{ cat: 'x', q: '¿?', a: ['ok', 'a', 'b', 'c'] }], changed() {}, announce() {}, now: () => clock.t });
  t.launch();
  assert.equal(t.view('p0').current.q, null);
  const { seq, correct } = store.trivia.current;
  for (const id of ['p0', 'p1', 'p2']) t.open(id);
  assert.equal(t.view('p0').current.correct, undefined);
  t.answer('p0', seq, correct);
  t.answer('p1', seq, (correct + 1) % 4);
  clock.t += 30000;
  assert.throws(() => t.answer('p2', seq, correct));
  t.tick();
  assert.equal(store.trivia.current, null);
  assert.deepEqual(['p0', 'p1', 'p2'].map((id) => store.players[id].triv), [150, 0, 0]);
});
