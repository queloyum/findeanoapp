'use strict';
const { UserError, shuffle, clamp } = require('./util');

const MIN = 60 * 1000;
const GAP_MIN = 60 * MIN; // entre pregunta y pregunta: de 1 a 2 horas
const GAP_MAX = 120 * MIN;
const OPEN_MS = 55 * MIN; // cuánto se puede responder antes de ver la solución
const ANSWER_MS = 20000; // desde que TÚ abres la pregunta
const GRACE_MS = 1500;

const defaults = () => ({
  enabled: true,
  perDay: 5,
  from: 10,
  to: 23,
  day: null,
  schedule: [],
  launched: 0,
  used: [],
  current: null,
  history: [],
  seq: 0,
});

/** Preguntas sorpresa repartidas por el día. Compara con la hora real, así que aguanta reinicios. */
class Trivia {
  constructor({ store, questions, changed, announce, now = Date.now, random = Math.random }) {
    Object.assign(this, { store, questions, changed, announce, now, random });
    store.trivia = { ...defaults(), ...(store.trivia || {}) };
  }

  get t() {
    return this.store.trivia;
  }

  at(hour) {
    const d = new Date(this.now());
    d.setHours(hour, 0, 0, 0);
    return d.getTime();
  }

  dayKey() {
    const d = new Date(this.now());
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  between(a, b) {
    return Math.round(a + this.random() * (b - a));
  }

  plan() {
    const { t } = this;
    const now = this.now();
    const start = this.at(t.from);
    const end = this.at(t.to) - 10 * MIN;
    let next = now < start ? start + this.between(0, 20 * MIN) : now + this.between(3 * MIN, 10 * MIN);
    if (t.current) next = Math.max(next, t.current.openedAt + this.between(GAP_MIN, GAP_MAX));
    t.schedule = [];
    for (let i = t.launched; i < t.perDay && next <= end; i++) {
      t.schedule.push(next);
      next += this.between(GAP_MIN, GAP_MAX);
    }
  }

  configure({ enabled, perDay, from, to }) {
    const { t } = this;
    const f = clamp(Math.round(+from), 0, 23);
    const h = clamp(Math.round(+to), 1, 24);
    const n = clamp(Math.round(+perDay), 1, 12);
    if (![f, h, n].every(Number.isFinite)) throw new UserError('Revisa los horarios de la trivia.');
    if (h <= f) throw new UserError('La hora de fin tiene que ser posterior a la de inicio.');
    Object.assign(t, { enabled: !!enabled, from: f, to: h, perDay: n });
    if (t.enabled) this.plan();
    else t.schedule = [];
    this.changed();
  }

  tick() {
    const { t } = this;
    const now = this.now();
    if (t.current && (now >= t.current.closesAt || this.everyoneDone())) this.close();
    if (!t.enabled) return;
    if (t.day !== this.dayKey()) {
      t.day = this.dayKey();
      t.launched = 0;
      this.plan();
      this.changed();
    }
    if (t.schedule.length && now >= this.at(t.to)) {
      t.schedule = [];
      this.changed();
    }
    if (t.schedule.length && now >= t.schedule[0] && !t.current) {
      t.schedule.shift();
      t.launched++;
      this.launch();
      // Si el ordenador estuvo dormido, evitamos que salgan todas de golpe.
      if (t.schedule.length && t.schedule[0] < now + GAP_MIN) {
        const delta = now + this.between(GAP_MIN, GAP_MAX) - t.schedule[0];
        const end = this.at(t.to) - 10 * MIN;
        t.schedule = t.schedule.map((s) => s + delta).filter((s) => s <= end);
      }
    }
  }

  launch() {
    const { t } = this;
    if (t.current) throw new UserError('Ya hay una pregunta abierta.');
    let pool = this.questions.filter((q) => !t.used.includes(q.q));
    if (!pool.length) {
      t.used = [];
      pool = this.questions;
    }
    const q = pool[Math.floor(this.random() * pool.length)];
    t.used.push(q.q);
    const options = shuffle(q.a, this.random);
    t.current = {
      seq: ++t.seq,
      cat: q.cat,
      q: q.q,
      fact: q.fact || '',
      options,
      correct: options.indexOf(q.a[0]),
      openedAt: this.now(),
      closesAt: this.now() + OPEN_MS,
      views: {},
      answers: {},
    };
    this.changed();
    this.announce(t.current.seq);
  }

  open(id) {
    const c = this.t.current;
    if (!c) throw new UserError('Esta pregunta ya se ha cerrado.');
    if (!c.views[id]) c.views[id] = this.now();
    this.changed();
  }

  answer(id, seq, choice) {
    const c = this.t.current;
    if (!c || c.seq !== seq) throw new UserError('Esta pregunta ya se ha cerrado.');
    if (!c.views[id] || c.answers[id]) return;
    const ms = this.now() - c.views[id];
    if (ms > ANSWER_MS + GRACE_MS) throw new UserError('¡Se acabó el tiempo!');
    if (!Number.isInteger(choice) || !c.options[choice]) return;
    c.answers[id] = { choice, ms: Math.min(ms, ANSWER_MS) };
    this.changed();
  }

  expired(id) {
    const c = this.t.current;
    return !c.answers[id] && !!c.views[id] && this.now() - c.views[id] > ANSWER_MS + GRACE_MS;
  }

  everyoneDone() {
    const c = this.t.current;
    const ids = Object.keys(this.store.players);
    return ids.length > 1 && ids.every((id) => c.answers[id] || this.expired(id));
  }

  close() {
    const { t } = this;
    const c = t.current;
    if (!c) return;
    const results = {};
    for (const [id, a] of Object.entries(c.answers)) {
      const ok = a.choice === c.correct;
      const points = ok ? 100 + Math.round(50 * (1 - a.ms / ANSWER_MS)) : 0;
      results[id] = { choice: a.choice, points };
      if (this.store.players[id]) this.store.players[id].triv += points;
    }
    t.history.unshift({
      seq: c.seq, cat: c.cat, q: c.q, fact: c.fact, options: c.options, correct: c.correct, at: c.openedAt, results,
    });
    t.history.length = Math.min(t.history.length, 12);
    t.current = null;
    this.changed();
  }

  view(id) {
    const { t } = this;
    const c = t.current;
    let current = null;
    if (c) {
      const answer = c.answers[id];
      const status = answer ? 'answered' : this.expired(id) ? 'expired' : c.views[id] ? 'open' : 'new';
      current = {
        seq: c.seq,
        cat: c.cat,
        status,
        closesAt: c.closesAt,
        answered: Object.keys(c.answers).length,
        choice: answer ? answer.choice : null,
        deadline: c.views[id] ? c.views[id] + ANSWER_MS : null,
        // El enunciado no se manda hasta que lo abres, para que el reloj sea justo.
        q: status === 'new' ? null : c.q,
        options: status === 'new' ? null : c.options,
      };
    }
    return {
      enabled: t.enabled,
      left: t.schedule.length,
      from: t.from,
      to: t.to,
      current,
      history: t.history.map(({ results, ...h }) => ({
        ...h,
        mine: results[id] || null,
        winners: Object.keys(results).filter((p) => results[p].points > 0),
      })),
    };
  }

  hostView() {
    const { t } = this;
    return { ...this.view(null), perDay: t.perDay, schedule: t.schedule };
  }
}

module.exports = { Trivia, ANSWER_MS, OPEN_MS, GAP_MIN, GAP_MAX };
