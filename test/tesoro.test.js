'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Tesoro, WORDS, WAIT_MS } = require('../lib/tesoro');

function hunt(players = 13) {
  const store = { players: {} };
  for (let i = 0; i < players; i++) store.players[`p${i}`] = { id: `p${i}`, name: `P${i}`, tes: 0 };
  const clock = { t: 1e6 };
  const t = new Tesoro({ store, changed() {}, notify() {}, now: () => clock.t });
  return { store, clock, t };
}
const hide = (t, i, clue = `pista ${i}`) => t.save(`p${i}`, `s${i}`, { place: `sitio secreto número ${i}`, clue });

test('las palabras de los papeles no se repiten', () => assert.equal(new Set(WORDS).size, WORDS.length));

test('13 personas completan la búsqueda y nadie busca su propio papel', () => {
  const { store, t } = hunt();
  for (let i = 0; i < 5; i++) hide(t, i);
  assert.throws(() => hide(t, 6), /cinco/);
  t.start();
  const starts = new Set();
  for (let i = 0; i < 13; i++) {
    const id = `p${i}`;
    starts.add(t.view(id, `s${i}`).hunt.clue);
    const { order } = store.tesoro.progress[id];
    assert.equal(order.length, i < 5 ? 4 : 5);
    let r;
    order.forEach((pid) => {
      const p = store.tesoro.papers.find((x) => x.id === pid);
      assert.notEqual(p.by, id);
      assert.equal(t.view(id, `s${i}`).hunt.clue, p.clue);
      r = t.word(id, ` ${p.word.toUpperCase()} `);
    });
    assert.equal(r.result, 'fin');
  }
  assert.equal(starts.size, 5, 'empiezan repartidos');
  assert.equal(store.players.p0.tes, 4 * 50 + 150);
  assert.equal(store.players.p12.tes, 5 * 50);
});

test('el escondite solo lo ve su autor desde su móvil', () => {
  const { t } = hunt();
  hide(t, 0);
  hide(t, 1);
  const secret = /sitio secreto/;
  assert.match(JSON.stringify(t.view('p0', 's0')), secret);
  assert.doesNotMatch(JSON.stringify(t.view('p0', 'otro')), secret);
  assert.doesNotMatch(JSON.stringify(t.view('p5', 's5')), secret);
  assert.doesNotMatch(JSON.stringify(t.common()), secret);
  assert.throws(() => t.save('p0', 'otro', { place: 'otro sitio distinto' }));
  t.start();
  const p5 = JSON.stringify(t.view('p5', 's5'));
  t.t.papers.forEach((p) => assert.ok(!p5.includes(p.word)));
});

test('sin pista no empieza; Claude puede ponerla y caduca si cambia el sitio', () => {
  const { t } = hunt();
  hide(t, 0);
  hide(t, 1, '');
  assert.throws(() => t.start(), /pista/);
  const { id } = t.places()[1];
  t.setClue({ id, clue: 'de Claude' });
  t.save('p1', 's1', { place: 'un lugar totalmente nuevo', clue: 'de Claude' });
  assert.equal(t.places()[1].clue, '');
  t.setClue({ id, clue: 'otra' });
  t.start();
  assert.equal(t.t.phase, 'running');
});

test('fallar obliga a esperar; una palabra de otro papel no penaliza', () => {
  const { store, clock, t } = hunt();
  for (let i = 0; i < 5; i++) hide(t, i);
  t.start();
  const word = (n) => store.tesoro.papers.find((p) => p.id === store.tesoro.progress.p9.order[n]).word;
  assert.equal(t.word('p9', word(2)).result, 'luego');
  assert.equal(t.word('p9', 'inventada').result, 'no');
  assert.throws(() => t.word('p9', word(0)), /Espera/);
  clock.t += WAIT_MS;
  assert.equal(t.word('p9', word(0)).result, 'ok');
});
