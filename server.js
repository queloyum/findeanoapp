'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');
const { Pictionary } = require('./lib/pictionary');
const { Trivia } = require('./lib/trivia');
const { Tesoro } = require('./lib/tesoro');
const { qrSvg } = require('./lib/qr');
const { UserError, normalize } = require('./lib/util');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};
const MAX_PLAYERS = 30;
const MAX_WORDS = 500;
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Direcciones a las que se pueden conectar los móviles, la más probable primero. */
function lanAddresses() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if ((a.family !== 'IPv4' && a.family !== 4) || a.internal || a.address.startsWith('169.254.')) continue;
      let score = 0;
      if (/^(en|eth|wl|wi-?fi|ethernet)/i.test(name)) score += 2;
      if (/^(utun|tun|tap|ppp|docker|br-|bridge|veth|vmnet|vbox|virtualbox|vmware|vethernet|tailscale|zt)/i.test(name)) score -= 5;
      if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) score += 1;
      found.push({ address: a.address, score });
    }
  }
  return found.sort((a, b) => b.score - a.score).map((f) => f.address);
}

const ROSTER = readJson(path.join(__dirname, 'data', 'jugadores.json'));
const GROUP_WORDS = readJson(path.join(__dirname, 'data', 'palabras-grupo.json'));
/** "@milton" para la gente del grupo; null para el resto. */
const rosterAvatar = (name) => {
  const key = normalize(name);
  return ROSTER.some((n) => normalize(n) === key) ? `@${key}` : null;
};

function createApp({ stateFile = path.join(__dirname, 'data', 'estado.json'), groupWords = GROUP_WORDS, now, random } = {}) {
  let saved = {};
  if (fs.existsSync(stateFile)) {
    try {
      saved = readJson(stateFile);
    } catch {
      const backup = `${stateFile}.roto-${Date.now()}`;
      fs.renameSync(stateFile, backup);
      console.error(`No pude leer los datos guardados. Los dejo en ${backup} y empiezo de cero.`);
    }
  }
  const store = { players: saved.players || {}, words: saved.words || [], trivia: saved.trivia, tesoro: saved.tesoro };
  for (const p of Object.values(store.players)) {
    p.tes = p.tes || 0;
    p.avatar = rosterAvatar(p.name) || p.avatar;
  }
  const knownWords = new Set(store.words.map((w) => normalize(w.text)));
  for (const text of groupWords) {
    if (!knownWords.has(normalize(text))) store.words.push({ id: crypto.randomBytes(5).toString('hex'), text, by: null, used: false });
  }
  const clients = new Set(); // { res, id, host }
  let port = 0;

  // ---- Guardado ----
  let saveTimer = null;
  let closed = false;
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = null;
    fs.writeFileSync(`${stateFile}.tmp`, JSON.stringify(store));
    fs.renameSync(`${stateFile}.tmp`, stateFile);
  };
  const saveSoon = () => {
    if (!saveTimer && !closed) saveTimer = setTimeout(save, 500);
  };

  // ---- Envío a los móviles ----
  const send = (client, event, data) => {
    // Un móvil dormido no puede acumular datos sin límite: que se reconecte.
    if (client.res.writableLength > 2e6) return client.res.destroy();
    client.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const isOnline = (id) => {
    for (const c of clients) if (c.id === id) return true;
    return false;
  };
  const urls = () => lanAddresses().map((a) => `http://${a}:${port}`);

  function snapshot(client) {
    const base = {
      now: (now || Date.now)(),
      players: Object.values(store.players).map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, pic: p.pic, triv: p.triv, tes: p.tes, online: isOnline(p.id),
      })),
      words: { total: store.words.length, mine: client.host ? [] : store.words.filter((w) => w.by === client.id).map((w) => ({ id: w.id, text: w.text })) },
      pic: pictionary.view(client.id),
    };
    if (client.host) return { ...base, host: true, urls: urls(), trivia: trivia.hostView(), tesoro: tesoro.common() };
    return { ...base, me: client.id, trivia: trivia.view(client.id), tesoro: tesoro.view(client.id, client.token) };
  }

  let pending = false;
  const changed = () => {
    saveSoon();
    if (pending) return;
    pending = true;
    setImmediate(() => {
      pending = false;
      for (const c of clients) send(c, 'state', snapshot(c));
    });
  };
  const emitDraw = (msg, exceptId) => {
    for (const c of clients) if (!exceptId || c.id !== exceptId) send(c, 'draw', msg);
  };

  const pictionary = new Pictionary({
    store, builtin: readJson(path.join(__dirname, 'data', 'palabras.json')), isOnline, changed, emitDraw, now, random,
  });
  const trivia = new Trivia({
    store, questions: readJson(path.join(__dirname, 'data', 'preguntas.json')), changed, now, random,
    announce: (seq) => { for (const c of clients) send(c, 'trivia', { seq }); },
  });

  const tesoro = new Tesoro({
    store, changed, now, notify: (text) => { for (const c of clients) send(c, 'notice', { text }); },
  });

  // ---- Acciones ----
  function join({ name, avatar }) {
    const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    const key = normalize(clean) || clean;
    if (!clean) throw new UserError('Escribe tu nombre.');
    const icon = rosterAvatar(clean) || [...String(avatar || '')].slice(0, 4).join('').replace(/^@+/, '') || '🙂';
    const same = Object.values(store.players).find((p) => (normalize(p.name) || p.name) === key);
    if (same) {
      // Mismo nombre y desconectado: es la misma persona que vuelve (otro navegador, otra IP…).
      if (isOnline(same.id)) throw new UserError('Ya hay alguien conectado con ese nombre.');
      same.avatar = icon;
      same.token = crypto.randomUUID();
      changed();
      return { token: same.token };
    }
    if (Object.keys(store.players).length >= MAX_PLAYERS) throw new UserError('La casa está llena.');
    const id = crypto.randomBytes(6).toString('hex');
    store.players[id] = { id, name: clean, avatar: icon, token: crypto.randomUUID(), pic: 0, triv: 0, tes: 0 };
    changed();
    return { token: store.players[id].token };
  }

  function addWords(id, text) {
    const known = new Set(store.words.map((w) => normalize(w.text)));
    let added = 0;
    let skipped = 0;
    for (const raw of String(text || '').split(/[\n,;]+/)) {
      const word = raw.replace(/\s+/g, ' ').trim().slice(0, 32);
      const key = normalize(word);
      if (!word) continue;
      if (!key || known.has(key)) {
        skipped++;
        continue;
      }
      if (store.words.length >= MAX_WORDS) throw new UserError('Ya hay demasiadas palabras.');
      known.add(key);
      store.words.push({ id: crypto.randomBytes(5).toString('hex'), text: word, by: id, used: false });
      added++;
    }
    changed();
    return { added, skipped };
  }

  const playerActions = {
    start: (id, b) => pictionary.start(b),
    stop: () => pictionary.stop(),
    choose: (id, b) => pictionary.choose(id, b.index),
    guess: (id, b) => pictionary.guess(id, b.text),
    draw: (id, b) => pictionary.draw(id, b.turnId, b.ops),
    addWords: (id, b) => addWords(id, b.text),
    removeWord: (id, b) => {
      store.words = store.words.filter((w) => !(w.id === b.id && w.by === id));
      changed();
    },
    paperSave: (id, b) => tesoro.save(id, b.token, b),
    paperRemove: (id) => tesoro.remove(id),
    treasureWord: (id, b) => tesoro.word(id, b.text),
    triviaOpen: (id) => trivia.open(id),
    triviaAnswer: (id, b) => trivia.answer(id, b.seq, b.choice),
  };
  const hostActions = {
    stop: () => pictionary.stop(),
    treasureStart: () => tesoro.start(),
    treasureEnd: () => tesoro.end(),
    treasureReset: (b) => tesoro.reset(b),
    treasurePlaces: () => ({ papers: tesoro.places() }),
    treasureClue: (b) => tesoro.setClue(b),
    triviaLaunch: () => trivia.launch(),
    triviaClose: () => trivia.close(),
    triviaConfig: (b) => trivia.configure(b),
    kick: (b) => {
      if (!Object.hasOwn(store.players, b.id)) return;
      delete store.players[b.id];
      tesoro.forget(b.id);
      for (const c of clients) if (c.id === b.id) { send(c, 'nosession', {}); c.res.end(); }
      changed();
    },
    resetScores: () => {
      for (const p of Object.values(store.players)) p.pic = p.triv = p.tes = 0;
      changed();
    },
  };

  const byToken = (token) => (token ? Object.values(store.players).find((p) => p.token === token) : null);

  function handleAction(body, isHost) {
    if (body.action === 'join') return join(body);
    if (body.host) {
      if (!isHost) throw new UserError('Solo desde el ordenador de la casa.');
      if (Object.hasOwn(hostActions, body.action)) return hostActions[body.action](body);
    } else {
      const player = byToken(body.token);
      if (!player) throw new UserError('Vuelve a entrar con tu nombre.');
      if (Object.hasOwn(playerActions, body.action)) return playerActions[body.action](player.id, body);
    }
    throw new UserError('Acción desconocida.');
  }

  // ---- HTTP ----
  const isLocal = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
  const json = (res, status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  };

  function openStream(req, res, url) {
    const host = url.searchParams.get('host') === '1';
    if (host && !isLocal(req)) return json(res, 403, { error: 'Solo desde el ordenador de la casa.' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    const player = host ? null : byToken(url.searchParams.get('token'));
    const client = { res, id: player ? player.id : null, token: player ? player.token : null, host };
    if (!host && !player) {
      send(client, 'nosession', {});
      return res.end();
    }
    clients.add(client);
    const drop = () => { if (clients.delete(client)) changed(); };
    req.on('close', drop);
    res.on('close', drop);
    res.on('error', drop);
    if (player) pictionary.joined(player.id);
    send(client, 'state', snapshot(client));
    send(client, 'draw', { reset: pictionary.turnId, full: pictionary.strokes });
    changed();
  }

  function readAction(req, res) {
    // Exigir JSON impide que otra web abierta en el ordenador mande órdenes a este servidor.
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Formato no válido.' });
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 3e5) req.destroy();
      else chunks.push(c);
    });
    req.on('end', () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object') throw new UserError('Formato no válido.');
        json(res, 200, { ok: true, ...(handleAction(body, isLocal(req)) || {}) });
      } catch (e) {
        if (e instanceof UserError || e instanceof SyntaxError) return json(res, 400, { error: e instanceof UserError ? e.message : 'Formato no válido.' });
        console.error(e);
        json(res, 500, { error: 'Algo ha fallado en el servidor.' });
      }
    });
  }

  function serveFile(res, pathname) {
    const name = pathname === '/' ? 'index.html' : pathname === '/pantalla' ? 'pantalla.html' : pathname.slice(1);
    const type = TYPES[path.extname(name)];
    if (!type || !/^[\w.-]+$/.test(name)) return json(res, 404, { error: 'No existe.' });
    fs.readFile(path.join(PUBLIC, name), (err, data) => {
      if (err) return json(res, 404, { error: 'No existe.' });
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  }

  const server = http.createServer((req, res) => {
    let url;
    try {
      url = new URL(req.url, 'http://local');
    } catch {
      return json(res, 400, { error: 'Dirección no válida.' });
    }
    if (req.method === 'POST' && url.pathname === '/api') return readAction(req, res);
    if (req.method !== 'GET') return json(res, 405, { error: 'No permitido.' });
    if (url.pathname === '/events') return openStream(req, res, url);
    if (url.pathname === '/jugadores') {
      return json(res, 200, ROSTER.map((name) => {
        const p = Object.values(store.players).find((x) => normalize(x.name) === normalize(name));
        return { name, avatar: rosterAvatar(name), online: !!p && isOnline(p.id) };
      }));
    }
    if (url.pathname === '/qr.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      return res.end(qrSvg(urls()[0] || `http://localhost:${port}`));
    }
    serveFile(res, url.pathname);
  });

  const timers = [
    setInterval(() => { pictionary.tick(); trivia.tick(); }, 250),
    setInterval(() => { for (const c of clients) send(c, 'ping', 1); }, 10000),
  ];

  return {
    server, store, pictionary, trivia, urls,
    listen(wanted, attempts = 10) {
      return new Promise((resolve, reject) => {
        const tryPort = (p, left) => {
          server.once('error', (e) => {
            if (e.code === 'EADDRINUSE' && left > 0) tryPort(p + 1, left - 1);
            else reject(e);
          });
          server.listen(p, '0.0.0.0', () => {
            server.removeAllListeners('error');
            port = server.address().port;
            resolve(port);
          });
        };
        tryPort(wanted, attempts);
      });
    },
    close() {
      closed = true;
      timers.forEach(clearInterval);
      for (const c of clients) c.res.destroy();
      save();
      return new Promise((r) => server.close(r));
    },
  };
}

if (require.main === module) {
  const app = createApp();
  app.listen(Number(process.env.PORT) || 3000).then((port) => {
    const screen = `http://localhost:${port}/pantalla`;
    console.log('\n  Finde Año está en marcha.\n');
    console.log(`  Pantalla de la casa (este ordenador):  ${screen}`);
    app.urls().forEach((u, i) => console.log(`  ${i ? '             o prueba con' : 'Móviles, en la misma wifi'}:  ${u}`));
    if (!app.urls().length) console.log('  Ojo: este ordenador no parece conectado a ninguna wifi.');
    console.log('\n  Deja esta ventana abierta. Para apagar: Ctrl + C.\n');
    if (!process.env.NO_OPEN) {
      const cmd = { darwin: 'open', win32: 'start ""' }[process.platform] || 'xdg-open';
      exec(`${cmd} "${screen}"`, () => {});
    }
  }, (e) => {
    console.error('No se pudo arrancar:', e.message);
    process.exit(1);
  });
  const quit = () => app.close().finally(() => process.exit(0));
  process.on('SIGINT', quit);
  process.on('SIGTERM', quit);
}

module.exports = { createApp };
