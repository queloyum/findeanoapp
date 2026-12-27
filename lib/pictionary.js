'use strict';
const { UserError, shuffle, normalize, distance, clamp } = require('./util');

const CHOOSE_MS = 15000;
const REVEAL_MS = 7000;
const DRAWER_GONE_MS = 15000;
const MAX_POINTS = 60000; // coordenadas por dibujo
const MAX_CHAT = 25;

/**
 * Dibuja y adivina. Todo el estado vive aquí; los móviles solo lo pintan.
 * Las fases avanzan en tick(), así que se puede probar con un reloj falso.
 */
class Pictionary {
  constructor({ store, builtin, isOnline, changed, emitDraw, now = Date.now, random = Math.random }) {
    Object.assign(this, { store, builtin, isOnline, changed, emitDraw, now, random });
    this.g = null;
    this.strokes = [];
    this.points = 0;
    this.turnId = 0;
    this.chatId = 0;
    this.usedBuiltin = new Set();
  }

  get active() {
    return !!this.g && this.g.phase !== 'end';
  }

  online() {
    return Object.keys(this.store.players).filter((id) => this.isOnline(id));
  }

  start({ rounds = 1, seconds = 80, source = 'mezcla' } = {}) {
    if (this.active) throw new UserError('Ya hay una partida en marcha.');
    const online = this.online();
    if (online.length < 2) throw new UserError('Hacen falta al menos 2 personas conectadas.');
    if (source === 'grupo' && this.store.words.length < 3) {
      throw new UserError('Añadid al menos 3 palabras del grupo, o elegid «Mezcla».');
    }
    this.g = {
      phase: 'choosing',
      round: 1,
      rounds: clamp(Math.round(+rounds) || 1, 1, 3),
      seconds: clamp(Math.round(+seconds) || 80, 30, 180),
      source: source === 'grupo' ? 'grupo' : 'mezcla',
      queue: shuffle(online, this.random),
      done: new Set(),
      scores: {},
      chat: [],
      drawer: null,
      guessed: [],
      gains: {},
    };
    this.nextTurn();
  }

  stop() {
    if (!this.active) return;
    this.finish();
  }

  finish() {
    this.g.phase = 'end';
    this.g.endsAt = null;
    this.g.word = null;
    this.g.options = null;
    this.resetCanvas();
    this.changed();
  }

  /** Llamar cuando alguien se conecta: entra en la cola si aún no ha dibujado. */
  joined(id) {
    const g = this.g;
    if (this.active && g.drawer !== id && !g.done.has(id) && !g.queue.includes(id)) g.queue.push(id);
  }

  nextTurn() {
    const g = this.g;
    const online = this.online();
    if (online.length < 2) return this.finish();

    let drawer = null;
    while (g.queue.length && !drawer) {
      const id = g.queue.shift();
      if (online.includes(id)) drawer = id;
    }
    if (!drawer) {
      if (g.round >= g.rounds) return this.finish();
      g.round++;
      g.done = new Set();
      g.queue = shuffle(online, this.random);
      // Que nadie dibuje dos veces seguidas al cambiar de ronda.
      if (g.queue[0] === g.drawer) g.queue.push(g.queue.shift());
      drawer = g.queue.shift();
    }

    g.done.add(drawer);
    g.drawer = drawer;
    g.phase = 'choosing';
    g.word = null;
    g.options = this.pickOptions();
    g.guessed = [];
    g.guessPoints = {};
    g.gains = {};
    g.hints = [];
    g.chat = [];
    g.goneAt = null;
    g.endsAt = this.now() + CHOOSE_MS;
    this.turnId++;
    this.resetCanvas();
    this.changed();
  }

  /** Tres palabras sin repetir. En «mezcla», dos del grupo y una incluida si se puede. */
  pickOptions() {
    const { source } = this.g;
    let group = this.store.words.filter((w) => !w.used);
    if (group.length < 3 && source === 'grupo') {
      this.store.words.forEach((w) => (w.used = false));
      group = this.store.words;
    }
    group = shuffle(group, this.random).map((w) => w.text);
    if (source === 'grupo' && group.length) return group.slice(0, 3);

    let own = this.builtin.filter((w) => !this.usedBuiltin.has(w));
    if (own.length < 3) {
      this.usedBuiltin.clear();
      own = this.builtin;
    }
    const taken = group.slice(0, 2);
    const keys = new Set(taken.map(normalize));
    const rest = shuffle(own, this.random).filter((w) => !keys.has(normalize(w)));
    return shuffle(taken.concat(rest.slice(0, 3 - taken.length)), this.random);
  }

  choose(id, index) {
    const g = this.g;
    if (!this.active || g.phase !== 'choosing' || g.drawer !== id) return;
    const word = g.options[index];
    if (word === undefined) throw new UserError('Esa palabra ya no está disponible.');
    this.beginDrawing(word);
  }

  beginDrawing(word) {
    const g = this.g;
    g.word = word;
    g.options = null;
    g.phase = 'drawing';
    g.endsAt = this.now() + g.seconds * 1000;
    const custom = this.store.words.find((w) => w.text === word);
    if (custom) custom.used = true;
    else this.usedBuiltin.add(word);
    this.changed();
  }

  guess(id, raw) {
    const g = this.g;
    const text = String(raw || '').trim().slice(0, 60);
    if (!text || !this.active || g.phase !== 'drawing') return {};
    if (g.drawer === id) throw new UserError('Estás dibujando: ¡no vale chivarse!');
    if (g.guessed.includes(id)) return {};

    const a = normalize(text);
    const b = normalize(g.word);
    if (a && a === b) {
      const left = clamp((g.endsAt - this.now()) / (g.seconds * 1000), 0, 1);
      g.guessed.push(id);
      g.guessPoints[id] = Math.round(50 + 50 * left);
      this.say('ok', id, '');
      const waiting = this.online().filter((p) => p !== g.drawer && !g.guessed.includes(p));
      if (!waiting.length) this.endTurn();
      else this.changed();
      return { result: 'ok' };
    }
    // Lo que está a una letra no se enseña a los demás: sería una pista.
    if (b.length >= 4 && distance(a, b) === 1) return { result: 'casi' };
    this.say('guess', id, text);
    this.changed();
    return { result: 'no' };
  }

  say(kind, by, text) {
    this.g.chat.push({ id: ++this.chatId, kind, by, text });
    if (this.g.chat.length > MAX_CHAT) this.g.chat.shift();
  }

  endTurn() {
    const g = this.g;
    const others = this.online().filter((p) => p !== g.drawer).length;
    g.gains = { ...g.guessPoints };
    if (g.guessed.length) {
      // El que dibuja gana según cuánta gente lo ha pillado.
      g.gains[g.drawer] = Math.round((100 * g.guessed.length) / Math.max(others, g.guessed.length));
    }
    for (const [id, pts] of Object.entries(g.gains)) {
      g.scores[id] = (g.scores[id] || 0) + pts;
      if (this.store.players[id]) this.store.players[id].pic += pts;
    }
    g.phase = 'reveal';
    g.endsAt = this.now() + REVEAL_MS;
    this.changed();
  }

  tick() {
    if (!this.active) return;
    const g = this.g;
    const t = this.now();

    if (g.phase !== 'reveal') {
      if (this.isOnline(g.drawer)) g.goneAt = null;
      else if (!g.goneAt) g.goneAt = t;
      else if (t - g.goneAt > DRAWER_GONE_MS) {
        // Al dibujante se le fue el móvil: seguimos con otro.
        if (g.phase === 'choosing') return this.nextTurn();
        return this.endTurn();
      }
    }

    if (g.phase === 'choosing' && t >= g.endsAt) {
      return this.beginDrawing(g.options[Math.floor(this.random() * g.options.length)]);
    }
    if (g.phase === 'drawing') {
      if (t >= g.endsAt) return this.endTurn();
      return this.maybeHint((g.endsAt - t) / (g.seconds * 1000));
    }
    if (g.phase === 'reveal' && t >= g.endsAt) this.nextTurn();
  }

  maybeHint(left) {
    const g = this.g;
    const letters = [...g.word].map((c, i) => (/[\p{L}\p{N}]/u.test(c) ? i : -1)).filter((i) => i >= 0);
    const want = (letters.length >= 4 && left < 0.5 ? 1 : 0) + (letters.length >= 7 && left < 0.25 ? 1 : 0);
    if (g.hints.length >= want) return;
    const free = letters.filter((i) => !g.hints.includes(i));
    g.hints.push(free[Math.floor(this.random() * free.length)]);
    this.changed();
  }

  mask() {
    const { word, hints } = this.g;
    if (!word) return null;
    return [...word].map((c, i) => (/[\p{L}\p{N}]/u.test(c) && !hints.includes(i) ? '_' : c));
  }

  // ---- Dibujo ----

  resetCanvas() {
    this.strokes = [];
    this.points = 0;
    this.emitDraw({ reset: this.turnId });
  }

  draw(id, turnId, ops) {
    const g = this.g;
    if (!this.active || g.phase !== 'drawing' || g.drawer !== id || turnId !== this.turnId) return;
    if (!Array.isArray(ops)) return;
    const accepted = [];
    for (const op of ops.slice(0, 200)) {
      if (!op || typeof op !== 'object') continue;
      if (op.x) {
        this.strokes = [];
        this.points = 0;
        accepted.push({ x: 1 });
      } else if (op.u) {
        const gone = this.strokes.pop();
        if (gone) this.points -= gone.p.length;
        accepted.push({ u: 1 });
      } else if (Number.isInteger(op.s) && Array.isArray(op.p) && /^#[0-9a-f]{6}$/i.test(op.c)) {
        const p = op.p.slice(0, 2000).map((n) => clamp(Math.round(+n) || 0, 0, 1000));
        if (p.length % 2) p.pop();
        if (!p.length || this.points + p.length > MAX_POINTS) continue;
        this.points += p.length;
        const last = this.strokes[this.strokes.length - 1];
        const clean = { s: op.s, c: op.c, w: clamp(+op.w || 8, 2, 90), p };
        if (last && last.s === op.s) last.p.push(...p);
        else this.strokes.push({ ...clean, p: p.slice() });
        accepted.push(clean);
      }
    }
    if (accepted.length) this.emitDraw({ ops: accepted }, id);
  }

  // ---- Vista ----

  /** Lo que puede ver cada jugador. La palabra solo viaja a quien ya la sabe. */
  view(id) {
    const g = this.g;
    if (!g) return { phase: 'lobby' };
    const knows = g.phase === 'reveal' || id === g.drawer || g.guessed.includes(id);
    return {
      phase: g.phase,
      turnId: this.turnId,
      round: g.round,
      rounds: g.rounds,
      seconds: g.seconds,
      turn: g.done.size,
      turns: g.done.size + g.queue.length,
      drawer: g.drawer,
      endsAt: g.endsAt,
      options: g.phase === 'choosing' && id === g.drawer ? g.options : null,
      mask: this.mask(),
      word: knows && g.phase !== 'end' ? g.word : null,
      guessed: g.guessed,
      gains: g.phase === 'reveal' ? g.gains : null,
      scores: g.scores,
      chat: g.chat,
    };
  }
}

module.exports = { Pictionary, CHOOSE_MS, REVEAL_MS, DRAWER_GONE_MS };
