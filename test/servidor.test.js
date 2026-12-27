'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../server');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label) {
  for (let i = 0; i < 200; i++) {
    if (fn()) return;
    await wait(20);
  }
  throw new Error(`No ocurrió: ${label}`);
}

/** Un móvil de mentira: usa el mismo canal que el navegador. */
async function phone(base, name) {
  const p = { strokes: [], state: null };
  p.post = async (body) => {
    const r = await fetch(`${base}/api`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: p.token, ...body }) });
    return { status: r.status, ...(await r.json()) };
  };
  p.token = (await p.post({ action: 'join', name, avatar: '🦊' })).token;
  p.abort = new AbortController();
  const res = await fetch(`${base}/events?token=${p.token}`, { signal: p.abort.signal });
  (async () => {
    let buf = '';
    const dec = new TextDecoder();
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const [, event, data] = buf.slice(0, i).match(/^event: (.*)\ndata: ([\s\S]*)$/);
        buf = buf.slice(i + 2);
        const d = JSON.parse(data);
        if (event === 'state') p.state = d;
        if (event === 'draw') d.ops ? p.strokes.push(...d.ops) : (p.strokes = d.full || []);
      }
    }
  })().catch(() => {});
  await until(() => p.state, 'primer estado');
  return p;
}

test('13 móviles juegan un turno sincronizados', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'finde-'));
  const stateFile = path.join(dir, 'estado.json');
  const app = createApp({ stateFile, groupWords: [] });
  const base = `http://127.0.0.1:${await app.listen(0)}`;
  try {
    const phones = [];
    for (let i = 0; i < 13; i++) phones.push(await phone(base, `Jugador ${i + 1}`));
    await until(() => phones.every((p) => p.state.players.filter((x) => x.online).length === 13), '13 conectados');

    assert.equal((await phones[0].post({ action: 'join', name: 'JUGADOR 2' })).status, 400);
    const added = await phones[0].post({ action: 'addWords', text: 'La abuela, el perro de Juan\nLa Abuela' });
    assert.deepEqual([added.added, added.skipped], [2, 1]);
    await until(() => phones[1].state.words.total === 2, 'recuento de palabras');
    assert.equal(phones[1].state.words.mine.length, 0);

    assert.ok((await phones[3].post({ action: 'start' })).ok);
    await until(() => phones.every((p) => p.state.pic.phase === 'choosing'), 'fase de elección');
    const drawer = phones.find((p) => p.state.me === p.state.pic.drawer);
    const rest = phones.filter((p) => p !== drawer);
    assert.ok(rest.every((p) => p.state.pic.options === null));
    await drawer.post({ action: 'choose', index: 0 });
    await until(() => phones.every((p) => p.state.pic.phase === 'drawing'), 'fase de dibujo');

    const { turnId, word } = drawer.state.pic;
    const stroke = { s: 1, c: '#e5383b', w: 8, p: [10, 10, 500, 500] };
    const sent = Date.now();
    await drawer.post({ action: 'draw', turnId, ops: [stroke] });
    await until(() => rest.every((p) => p.strokes.length === 1), 'dibujo en todos los móviles');
    console.log(`el trazo tardó ${Date.now() - sent} ms en llegar a 12 móviles`);
    assert.deepEqual(rest[0].strokes[0].p, stroke.p);
    await rest[0].post({ action: 'draw', turnId, ops: [stroke] });
    await wait(60);
    assert.equal(rest[1].strokes.length, 1, 'solo dibuja quien tiene el turno');

    // Uno pierde la conexión y al volver recupera el dibujo.
    rest[5].abort.abort();
    await until(() => rest[0].state.players.filter((x) => x.online).length === 12, 'desconexión');
    const back = await phone(base, rest[5].state.players.find((x) => x.id === rest[5].state.me).name);
    assert.equal(back.state.me, rest[5].state.me);
    await until(() => back.strokes.length === 1, 'dibujo recuperado');
    rest[5] = back;

    await Promise.all(rest.map((p) => p.post({ action: 'guess', text: word })));
    await until(() => rest.every((p) => p.state.pic.phase === 'reveal'), 'solución');
    assert.equal(rest[0].state.pic.gains[drawer.state.me], 100);

    // Protecciones básicas.
    assert.equal((await fetch(`${base}/server.js`)).status, 404);
    assert.equal((await fetch(`${base}/..%2fdata%2festado.json`)).status, 404);
    assert.equal((await fetch(`${base}/api`, { method: 'POST', body: '{"host":true,"action":"resetScores"}' })).status, 415);
    assert.equal((await phones[0].post({ action: 'constructor' })).status, 400);
    for (const f of ['/', '/pantalla', '/app.js', '/comun.js', '/pantalla.js', '/style.css', '/qr.svg']) {
      assert.equal((await fetch(base + f)).status, 200, f);
    }
    [...phones, back].forEach((p) => p.abort.abort());
  } finally {
    await app.close();
  }
  const saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  assert.equal(Object.keys(saved.players).length, 13);
  fs.rmSync(dir, { recursive: true });
});
