'use strict';
const crypto = require('crypto');
const { UserError, normalize } = require('./util');

const PAPERS = 5;
const POINTS = 50; // por papel encontrado
const PODIUM = [150, 100, 50]; // extra para los tres primeros en acabar
const WAIT_MS = 10000; // tras fallar, para que nadie pruebe palabras a lo loco

const WORDS = `abanico acordeon alfombra almendra amapola ancla andamio anguila armario avellana azulejo bambu bandera barniz
bisagra bocina botijo brocha bufanda burbuja cacerola calcetin candado caramelo carbon carrusel cascabel castor cencerro cereza
chancleta charco ciruela clavel cometa confeti coral cuchara dedal delfin domino embudo erizo escarcha esponja estropajo farol
flauta fresa galleta garbanzo gaviota girasol gominola grillo guisante hebilla helecho hoguera imperdible jengibre jilguero
lagarto lenteja libelula limonada luciernaga mandarina manivela marmota mejillon membrillo merengue mirlo mostaza nenufar nuez
orquidea ostra panal pandereta pantufla patinete percha perejil pestillo petardo pimienta pomelo purpurina rabanito regadera
remolino sandalia sardina silbato tambor tetera tornillo trebol trompeta turron vainilla veleta yogur zueco`.split(/\s+/);

/**
 * Búsqueda del tesoro: cinco personas esconden un papel cada una.
 * Cada jugador avanza a su ritmo: la palabra de un papel le da la pista del siguiente.
 * El sitio exacto solo lo ve quien lo escondió, y desde el móvil en que lo escribió.
 */
class Tesoro {
  constructor({ store, changed, notify, now = Date.now }) {
    Object.assign(this, { store, changed, notify, now });
    store.tesoro = { phase: 'prep', papers: [], progress: {}, finished: [], ...(store.tesoro || {}) };
    this.waits = {};
  }

  get t() {
    return this.store.tesoro;
  }

  /** `session` cambia si alguien entra con el nombre de otro: así no puede leer su escondite. */
  save(id, session, { place, clue }) {
    const { t } = this;
    if (t.phase !== 'prep') throw new UserError('La búsqueda ya ha empezado: no se puede cambiar.');
    const where = String(place || '').trim().slice(0, 600);
    const hint = String(clue || '').trim().slice(0, 400);
    if (where.length < 10) throw new UserError('Explica mejor el sitio exacto.');
    let paper = t.papers.find((p) => p.by === id);
    if (paper && paper.session !== session) throw new UserError('Este papel se guardó desde otro móvil. Bórralo y vuelve a crearlo.');
    if (!paper) {
      if (t.papers.length >= PAPERS) throw new UserError('Ya hay cinco papeles escondidos.');
      const free = WORDS.filter((w) => !t.papers.some((p) => p.word === w));
      paper = { id: crypto.randomBytes(5).toString('hex'), by: id, word: free[crypto.randomInt(free.length)], clue: '', clueBy: null };
      t.papers.push(paper);
    }
    // Si cambia el sitio, la pista que escribió Claude ya no vale.
    const stale = paper.clueBy === 'claude' && paper.place !== where && hint === paper.clue;
    if (stale || !hint) Object.assign(paper, { clue: '', clueBy: null });
    else if (hint !== paper.clue) Object.assign(paper, { clue: hint, clueBy: 'autor' });
    Object.assign(paper, { place: where, session });
    this.changed();
  }

  remove(id) {
    if (this.t.phase !== 'prep') throw new UserError('La búsqueda ya ha empezado: no se puede cambiar.');
    this.t.papers = this.t.papers.filter((p) => p.by !== id);
    this.changed();
  }

  start() {
    const { t } = this;
    if (t.phase === 'running') throw new UserError('La búsqueda ya está en marcha.');
    if (t.papers.length < 2) throw new UserError('Hacen falta al menos 2 papeles escondidos.');
    if (t.papers.some((p) => !p.clue)) throw new UserError('Falta la pista de algún papel.');
    Object.assign(t, { phase: 'running', progress: {}, finished: [], startedAt: this.now() });
    this.waits = {};
    Object.keys(this.store.players).forEach((id) => this.route(id));
    this.changed();
    this.notify('¡Empieza la búsqueda del tesoro!');
  }

  end() {
    if (this.t.phase !== 'running') return;
    this.t.phase = 'done';
    this.changed();
  }

  /** Vuelve a preparar sin borrar los papeles, o borrándolos todos. */
  reset({ wipe } = {}) {
    Object.assign(this.t, { phase: 'prep', progress: {}, finished: [] });
    if (wipe) this.t.papers = [];
    this.changed();
  }

  /**
   * Orden de papeles de cada jugador. Se empieza en un papel distinto cada vez para que
   * no vayan todos en fila detrás del primero, y nadie tiene que buscar el suyo.
   */
  route(id) {
    const { t } = this;
    if (!t.progress[id]) {
      const from = Object.keys(t.progress).length % t.papers.length;
      const order = t.papers.slice(from).concat(t.papers.slice(0, from));
      t.progress[id] = { order: order.filter((p) => p.by !== id).map((p) => p.id), step: 0 };
    }
    return t.progress[id];
  }

  word(id, text) {
    const { t } = this;
    if (t.phase !== 'running') throw new UserError('La búsqueda no está en marcha.');
    const mine = this.route(id);
    if (mine.step >= mine.order.length) return {};
    const left = (this.waits[id] || 0) - this.now();
    if (left > 0) throw new UserError(`Espera ${Math.ceil(left / 1000)} s para volver a probar.`);
    const key = normalize(text);
    if (!key) return {};
    const paper = t.papers.find((p) => normalize(p.word) === key);
    if (!paper || paper.id !== mine.order[mine.step]) {
      const later = paper && mine.order.indexOf(paper.id) > mine.step;
      if (later) return { result: 'luego' };
      this.waits[id] = this.now() + WAIT_MS;
      return { result: 'no' };
    }
    mine.step++;
    const player = this.store.players[id];
    let points = POINTS;
    const done = mine.step === mine.order.length;
    if (done) {
      points += PODIUM[t.finished.length] || 0;
      t.finished.push(id);
    }
    player.tes = (player.tes || 0) + points;
    this.changed();
    if (done) this.notify(`${player.name} ha terminado la búsqueda del tesoro`);
    return { result: done ? 'fin' : 'ok', points };
  }

  forget(id) {
    const { t } = this;
    delete t.progress[id];
    t.finished = t.finished.filter((f) => f !== id);
    if (t.phase === 'prep') t.papers = t.papers.filter((p) => p.by !== id);
  }

  common() {
    const { t } = this;
    return {
      phase: t.phase,
      max: PAPERS,
      papers: t.papers.map((p) => ({ by: p.by, ready: !!p.clue })),
      finished: t.finished,
      race: Object.entries(t.progress).map(([id, p]) => ({ id, step: p.step, total: p.order.length })),
    };
  }

  view(id, session) {
    const { t } = this;
    const paper = t.papers.find((p) => p.by === id);
    const view = this.common();
    if (paper) {
      view.mine = paper.session === session
        ? { place: paper.place, clue: paper.clue, clueBy: paper.clueBy, word: paper.word }
        : { locked: true };
    }
    if (t.phase === 'running') {
      const { order, step } = this.route(id);
      const next = t.papers.find((p) => p.id === order[step]);
      view.hunt = { step, total: order.length, clue: next ? next.clue : null };
    }
    return view;
  }

  // ---- Para escribir las pistas desde el ordenador de la casa ----
  places() {
    return this.t.papers.map(({ id, place, clue, clueBy }) => ({ id, place, clue, clueBy }));
  }

  setClue({ id, clue }) {
    if (this.t.phase !== 'prep') throw new UserError('La búsqueda ya ha empezado.');
    const paper = this.t.papers.find((p) => p.id === id);
    const text = String(clue || '').trim().slice(0, 400);
    if (!paper || !text) throw new UserError('Ese papel no existe o la pista está vacía.');
    Object.assign(paper, { clue: text, clueBy: 'claude' });
    this.changed();
  }
}

module.exports = { Tesoro, WORDS, WAIT_MS };
