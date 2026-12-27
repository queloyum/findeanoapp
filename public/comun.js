'use strict';
/* Compartido por el móvil y la pantalla de la casa. */
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Cambia el HTML solo si es distinto, para no perder scroll ni toques a medias. */
function paint(el, html) {
  if (el && el._html !== html) {
    el._html = html;
    el.innerHTML = html;
  }
}

let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3200);
}

async function post(body) {
  const res = await fetch('/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error), { shown: true });
  return data;
}

// ---- Reloj: todo se mide con la hora del ordenador de la casa ----
let skew = 0;
const serverNow = () => Date.now() + skew;
const secondsLeft = (ts) => Math.max(0, Math.ceil((ts - serverNow()) / 1000));
setInterval(() => {
  document.querySelectorAll('[data-ends]').forEach((el) => {
    const s = secondsLeft(+el.dataset.ends);
    const text = el.dataset.long && s > 90 ? `${Math.round(s / 60)} min` : `${s} s`;
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('hurry', s <= 10);
  });
}, 200);

/** Canal en directo. Se rehace solo al volver de tener el móvil bloqueado. */
function connect(query, handlers) {
  let es;
  let last = Date.now();
  let stopped = false;
  const open = () => {
    if (stopped) return;
    if (es) es.close();
    last = Date.now();
    es = new EventSource(`/events?${query}`);
    es.onopen = () => ($('#offline').hidden = true);
    es.onerror = () => ($('#offline').hidden = false);
    for (const name of ['state', 'draw', 'trivia', 'notice', 'nosession', 'ping']) {
      es.addEventListener(name, (e) => {
        last = Date.now();
        const data = JSON.parse(e.data);
        if (name === 'state') skew = data.now - Date.now();
        if (handlers[name]) handlers[name](data);
      });
    }
  };
  const check = () => {
    if (!stopped && (Date.now() - last > 25000 || es.readyState === 2)) open();
  };
  setInterval(check, 4000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - last > 11000) open();
  });
  open();
  return () => {
    stopped = true;
    es.close();
  };
}

// ---- Sonido (se genera aquí, sin archivos) ----
let audio;
function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = audio || new Ctx();
  audio.resume();
}
function chime(notes = [659, 880, 1175]) {
  if (navigator.vibrate) navigator.vibrate([80, 60, 160]);
  if (!audio || audio.state !== 'running') return;
  notes.forEach((f, i) => {
    const at = audio.currentTime + i * 0.13;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
    o.connect(g).connect(audio.destination);
    o.start(at);
    o.stop(at + 0.4);
  });
}

/** Lienzo de 1000 x 1000 unidades, igual en todos los dispositivos. */
class Lienzo {
  constructor() {
    this.strokes = [];
    this.canvas = null;
  }
  attach(canvas) {
    this.canvas = canvas;
    if (this.ro) this.ro.disconnect();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
  }
  resize() {
    const px = Math.round(this.canvas.clientWidth * (window.devicePixelRatio || 1));
    if (!px) return;
    this.canvas.width = this.canvas.height = px;
    this.redraw();
  }
  redraw() {
    if (!this.canvas) return;
    this.canvas.getContext('2d').clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.strokes.forEach((s) => this.line(s, 0));
  }
  /** Pinta un trazo desde la coordenada `from` (para añadir solo lo nuevo). */
  line({ c, w, p }, from) {
    if (!this.canvas) return;
    const ctx = this.canvas.getContext('2d');
    const k = this.canvas.width / 1000;
    ctx.strokeStyle = c;
    ctx.lineWidth = w * k;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    const i0 = Math.max(0, from - 2);
    ctx.moveTo(p[i0] * k, p[i0 + 1] * k);
    if (p.length - i0 <= 2) ctx.lineTo(p[i0] * k, p[i0 + 1] * k);
    for (let i = i0 + 2; i < p.length; i += 2) ctx.lineTo(p[i] * k, p[i + 1] * k);
    ctx.stroke();
  }
  apply(op) {
    if (op.x) {
      this.strokes = [];
      this.redraw();
    } else if (op.u) {
      this.strokes.pop();
      this.redraw();
    } else {
      const last = this.strokes[this.strokes.length - 1];
      if (last && last.s === op.s) {
        const from = last.p.length;
        last.p.push(...op.p);
        this.line(last, from);
      } else {
        const s = { ...op, p: op.p.slice() };
        this.strokes.push(s);
        this.line(s, 0);
      }
    }
  }
  set(strokes) {
    this.strokes = strokes;
    this.redraw();
  }
}

const maskHtml = (mask) =>
  (mask || []).map((c) => (c === '_' ? '<b class="gap"></b>' : c === ' ' ? '<b class="sp"></b>' : `<b>${esc(c)}</b>`)).join('');

function chatHtml(chat, player) {
  return chat
    .slice()
    .reverse()
    .map((m) => {
      const p = player(m.by);
      return m.kind === 'ok'
        ? `<p class="hit">${esc(p.name)} lo ha adivinado</p>`
        : `<p><span>${esc(p.name)}</span> ${esc(m.text)}</p>`;
    })
    .join('');
}

const total = (p) => p.pic + p.triv + p.tes;
const byScore = (players) => players.slice().sort((a, b) => total(b) - total(a) || a.name.localeCompare(b.name));

const byRace = (t) => t.race.slice().sort((a, b) => {
  const fa = t.finished.indexOf(a.id), fb = t.finished.indexOf(b.id);
  if (fa >= 0 || fb >= 0) return (fa < 0 ? 99 : fa) - (fb < 0 ? 99 : fb);
  return b.step - a.step;
});
const papersHtml = (t, player) => Array.from({ length: t.max }, (_, i) => {
  const p = t.papers[i];
  return p
    ? `<div class="row">${cara(player(p.by).avatar)}<span>${esc(player(p.by).name)}</span><small>${p.ready ? 'Listo' : 'Falta la pista'}</small></div>`
    : '<div class="row off"><span>Libre</span></div>';
}).join('');
