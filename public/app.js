'use strict';
const COLORS = ['#17211d', '#e5383b', '#f7802d', '#ffcf3f', '#2fa84f', '#2b7de9', '#8a4fd3', '#f28bb3', '#8b5a2b', '#ffffff'];
const COLOR_NAMES = ['Negro', 'Rojo', 'Naranja', 'Amarillo', 'Verde', 'Azul', 'Morado', 'Rosa', 'Marrón', 'Blanco (goma)'];
const SIZES = [8, 20, 50];
const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐧', '🦖', '🐝', '🦩', '🐨', '🐯', '🦉', '🐳', '🌵', '🍕'];

const view = $('#view');
const nav = $('#nav');
const lienzo = new Lienzo();
let token = localStorage.getItem('token');
let S = null; // último estado recibido
let tab = 'dibuja';
let shown = null; // qué pantalla está montada
let disconnect = null;
let canvasTurn = 0;
const opts = { rounds: 1, seconds: 80, source: 'mezcla' };
const brush = { c: COLORS[0], w: SIZES[0] };

const player = (id) => S.players.find((p) => p.id === id) || { name: 'Alguien', avatar: '👤' };
const send = (action, data = {}) =>
  post({ token, action, ...data }).catch((e) => {
    toast(e.shown ? e.message : 'No hay conexión con el ordenador de la casa.');
    return null;
  });

// ---- Entrar ----
async function renderJoin() {
  nav.hidden = true;
  document.body.classList.remove('playing', 'typing');
  shown = 'join';
  view._html = null;
  let roster = [];
  try {
    roster = await (await fetch('/jugadores')).json();
  } catch {
    toast('No hay conexión con el ordenador de la casa.');
  }
  if (shown !== 'join') return;
  view.innerHTML = `
    <section class="join">
      <h1>Finde Año</h1>
      <h2>¿Quién eres?</h2>
      <div class="roster">${roster.map((p) => `<button type="button" data-name="${esc(p.name)}" ${p.online ? 'disabled' : ''}>${cara(p.avatar)}<span>${esc(p.name)}</span></button>`).join('')}</div>
      <details><summary>No estoy en la lista</summary>
        <form class="stack"><label for="name">Tu nombre</label>
          <input id="name" maxlength="16" autocomplete="off" required>
          <button class="btn main">Entrar</button></form>
      </details>
    </section>`;
  const enter = async (name) => {
    const avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
    const r = await send('join', { name, avatar });
    if (!r) return;
    token = r.token;
    localStorage.setItem('token', token);
    start();
  };
  $('.roster').onclick = (e) => {
    const b = e.target.closest('[data-name]');
    if (b) enter(b.dataset.name);
  };
  $('form').onsubmit = (e) => {
    e.preventDefault();
    enter($('#name').value.trim());
  };
}

function start() {
  if (disconnect) disconnect();
  disconnect = connect(`token=${encodeURIComponent(token)}`, {
    state(s) {
      S = s;
      render();
    },
    draw(m) {
      if (m.reset !== undefined) {
        // Si soy yo quien dibuja y vuelvo de un corte, mi lienzo es el bueno.
        const mine = S && S.pic.drawer === S.me && m.full && canvasTurn === m.reset && lienzo.strokes.length;
        canvasTurn = m.reset;
        if (!mine) {
          lienzo.set(m.full || []);
          if (!m.full) outbox = [];
        }
      } else m.ops.forEach((op) => lienzo.apply(op));
    },
    trivia() {
      chime();
      if (tab !== 'trivia') toast('Nueva pregunta de trivia');
    },
    notice(m) {
      chime([523, 659, 784]);
      toast(m.text);
    },
    nosession() {
      disconnect();
      token = null;
      S = null;
      localStorage.removeItem('token');
      renderJoin();
    },
  });
}

// ---- Navegación ----
nav.onclick = (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  render();
  scrollTo(0, 0);
};

function mount(key, html) {
  if (shown === key) return false;
  shown = key;
  view._html = null;
  view.innerHTML = html;
  return true;
}

function render() {
  nav.hidden = false;
  nav.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  const c = S.trivia.current;
  $('#dot').hidden = !(c && (c.status === 'new' || c.status === 'open'));
  const playing = tab === 'dibuja' && ['drawing', 'reveal'].includes(S.pic.phase);
  document.body.classList.toggle('playing', playing);
  if (!playing) document.body.classList.remove('typing');
  if (tab === 'dibuja') playing ? renderPlay() : renderLobby();
  if (tab === 'trivia') renderTrivia();
  if (tab === 'tesoro') renderTreasure();
  if (tab === 'palabras') renderWords();
  if (tab === 'ranking') renderRanking();
}

// ---- Dibuja: espera y elección ----
const seg = (name, list) =>
  `<div class="seg" role="group">${list
    .map(([v, l]) => `<button data-opt="${name}" data-v="${v}" aria-pressed="${opts[name] === v}">${l}</button>`)
    .join('')}</div>`;

function renderLobby() {
  mount('lobby', '');
  const g = S.pic;
  if (g.phase === 'choosing') {
    const head = `<p class="soft">Turno ${g.turn} de ${g.turns}${g.rounds > 1 ? ` · Ronda ${g.round} de ${g.rounds}` : ''} · <span data-ends="${g.endsAt}"></span></p>`;
    return paint(view, g.options
      ? `<section class="center"><h1>Te toca dibujar</h1>${head}<p>Elige una palabra. Que no la vea nadie.</p>
         <div class="stack">${g.options.map((w, i) => `<button class="btn main big" data-choose="${i}">${esc(w)}</button>`).join('')}</div></section>`
      : `<section class="center">${cara(player(g.drawer).avatar, 'grande')}<h1>${esc(player(g.drawer).name)} está eligiendo palabra</h1>${head}</section>`);
  }
  const online = S.players.filter((p) => p.online);
  const podium = g.phase === 'end'
    ? `<section class="block"><h2>Así ha quedado</h2>${Object.entries(g.scores).sort((a, b) => b[1] - a[1])
        .map(([id, pts], i) => `<div class="row"><em>${i + 1}</em><span>${cara(player(id).avatar)} ${esc(player(id).name)}</span><strong>${pts}</strong></div>`)
        .join('') || '<p class="soft">Nadie ha puntuado.</p>'}</section>` : '';
  paint(view, `
    <h1>${g.phase === 'end' ? '¿Otra partida?' : 'Dibuja y adivina'}</h1>
    ${podium}
    <section class="block"><h2>En la casa: ${online.length}</h2>
      <div class="people">${online.map((p) => `<span>${cara(p.avatar)} ${esc(p.name)}</span>`).join('')}</div></section>
    <section class="block opts">
      <h2>Cuántas veces dibuja cada uno</h2>${seg('rounds', [[1, 'Una'], [2, 'Dos'], [3, 'Tres']])}
      <h2>Tiempo por dibujo</h2>${seg('seconds', [[60, '60 s'], [80, '80 s'], [120, '120 s']])}
      <h2>Palabras</h2>${seg('source', [['mezcla', 'Mezcla'], ['grupo', 'Solo del grupo']])}
      <p class="soft">El grupo ha añadido ${S.words.total}.</p>
    </section>
    <button class="btn main big" data-start ${online.length < 2 ? 'disabled' : ''}>${online.length < 2 ? 'Falta gente para empezar' : 'Empezar para todos'}</button>`);
}

// ---- Dibuja: partida ----
function renderPlay() {
  const g = S.pic;
  const drawing = g.drawer === S.me;
  if (mount(`play-${g.turnId}`, `
    <div class="bar"><strong id="who"></strong><span class="clock" id="clock"></span></div>
    <div id="mask" class="mask"></div>
    <div class="sheet"><canvas id="canvas" class="${drawing ? 'mine' : ''}"></canvas><div id="cover" class="cover" hidden></div></div>
    ${drawing
      ? `<div class="tools">
          <div class="colors">${COLORS.map((c, i) => `<button data-color="${c}" style="--c:${c}" aria-label="${COLOR_NAMES[i]}"></button>`).join('')}</div>
          <div class="sizes">${SIZES.map((w, i) => `<button data-size="${w}" aria-label="${['Trazo fino', 'Trazo medio', 'Trazo grueso'][i]}"><i style="--d:${[6, 13, 24][i]}px"></i></button>`).join('')}
            <button data-undo class="txt">Deshacer</button><button data-clear class="txt">Borrar</button></div>
        </div>`
      : `<form id="gform" class="guess"><input id="guess" placeholder="¿Qué es?" aria-label="Tu respuesta" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="60"><button class="btn main">Probar</button></form>`}
    <div id="chat" class="chat"></div>`)) {
    lienzo.attach($('#canvas'));
    if (drawing) {
      enableDrawing($('#canvas'));
      markBrush();
    } else {
      $('#gform').onsubmit = onGuess;
      $('#guess').onfocus = () => document.body.classList.add('typing');
      $('#guess').onblur = () => document.body.classList.remove('typing');
    }
  }
  $('#who').textContent = drawing ? 'Dibujas tú' : `Dibuja ${player(g.drawer).name}`;
  const clock = $('#clock');
  clock.dataset.ends = g.endsAt;
  clock.hidden = g.phase !== 'drawing';
  paint($('#mask'), g.word ? `<b>${esc(g.word)}</b>` : maskHtml(g.mask));
  paint($('#chat'), chatHtml(g.chat, player));
  const cover = $('#cover');
  cover.hidden = g.phase !== 'reveal';
  if (g.phase === 'reveal') {
    paint(cover, `<p>Era</p><h1>${esc(g.word)}</h1>${Object.entries(g.gains).sort((a, b) => b[1] - a[1]).slice(0, 6)
      .map(([id, n]) => `<div>${cara(player(id).avatar)} ${esc(player(id).name)} <strong>+${n}</strong></div>`).join('') || '<div>No lo ha adivinado nadie</div>'}`);
  }
  const input = $('#guess');
  if (input) {
    const done = g.guessed.includes(S.me);
    $('#gform').classList.toggle('done', done);
    input.disabled = done || g.phase !== 'drawing';
    input.placeholder = done ? '¡Lo tienes! Espera a los demás' : '¿Qué es?';
  }
}

async function onGuess(e) {
  e.preventDefault();
  const input = $('#guess');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  const r = await send('guess', { text });
  if (!r) return;
  if (r.result === 'casi') toast(`¡Casi! «${text}» está a una letra`);
  if (r.result === 'ok') {
    chime([784, 1047]);
    input.blur();
  }
}

// ---- Dibujar con el dedo ----
let outbox = [];
let sending = false;
let strokeId = Date.now() % 1e9;

function enableDrawing(canvas) {
  let active = null;
  let lastX, lastY;
  const allowed = () => S && S.pic.phase === 'drawing' && S.pic.drawer === S.me;
  const add = (e) => {
    const r = canvas.getBoundingClientRect();
    const cl = (n) => Math.max(0, Math.min(1000, Math.round(n)));
    const x = cl(((e.clientX - r.left) / r.width) * 1000);
    const y = cl(((e.clientY - r.top) / r.height) * 1000);
    if (lastX !== undefined && Math.hypot(x - lastX, y - lastY) < 3) return;
    lastX = x;
    lastY = y;
    queue({ s: strokeId, c: brush.c, w: brush.w, p: [x, y] });
  };
  canvas.onpointerdown = (e) => {
    if (active !== null || !allowed()) return;
    e.preventDefault();
    active = e.pointerId;
    canvas.setPointerCapture(active);
    strokeId++;
    lastX = undefined;
    add(e);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== active || !allowed()) return;
    const many = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (many.length ? many : [e]).forEach(add);
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (e.pointerId === active) active = null;
  };
}

function queue(op) {
  lienzo.apply(op);
  const last = outbox[outbox.length - 1];
  if (last && op.p && last.s === op.s && last.p.length < 1000) last.p.push(...op.p);
  else outbox.push(op);
}

// De uno en uno, para que los trazos lleguen siempre en orden.
setInterval(async () => {
  if (sending || !outbox.length || !S) return;
  sending = true;
  const ops = outbox.splice(0, 100);
  const turnId = canvasTurn;
  try {
    await post({ token, action: 'draw', turnId, ops });
  } catch (e) {
    if (!e.shown && turnId === canvasTurn) outbox = ops.concat(outbox);
    await new Promise((r) => setTimeout(r, 400));
  }
  sending = false;
}, 45);

function markBrush() {
  view.querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.color === brush.c));
  view.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.size === brush.w));
}

// ---- Trivia ----
function renderTrivia() {
  mount('trivia', '');
  const { current: c, history, left, enabled, from, to } = S.trivia;
  let now;
  if (!c) {
    now = `<section class="block"><h2>Ahora no hay pregunta</h2><p>${!enabled ? 'La trivia automática está apagada.'
      : left ? `Hoy ${left === 1 ? 'queda una' : `quedan ${left}`}. Saltan por sorpresa, cada una o dos horas.` : `Por hoy no hay más. Vuelven mañana a partir de las ${from}:00.`}</p></section>`;
  } else if (c.status === 'new') {
    now = `<section class="block ask"><h2>Pregunta de ${esc(c.cat.toLowerCase())}</h2>
      <p>Al abrirla tendrás 20 segundos. Cuanto antes aciertes, más puntos.</p>
      <button class="btn main big" data-open>Abrir pregunta</button>
      <p class="soft">Se cierra en <span data-long="1" data-ends="${c.closesAt}"></span></p></section>`;
  } else {
    const can = c.status === 'open' && serverNow() < c.deadline;
    now = `<section class="block ask"><h2>${esc(c.cat)}</h2><p class="q">${esc(c.q)}</p>
      ${can ? `<span class="clock" data-ends="${c.deadline}"></span>` : ''}
      <div class="stack">${c.options.map((o, i) => `<button class="btn opt" data-answer="${i}" aria-pressed="${c.choice === i}" ${can ? '' : 'disabled'}>${esc(o)}</button>`).join('')}</div>
      ${can ? '' : `<p>${c.status === 'answered' ? 'Respuesta guardada.' : 'Se acabó el tiempo.'} La solución sale cuando hayan contestado todos, o en <span data-long="1" data-ends="${c.closesAt}"></span>.</p>`}
      <p class="soft">Han contestado ${c.answered} de ${S.players.length}</p></section>`;
  }
  const past = history.map((h) => `<section class="past"><h3>${esc(h.q)}</h3>
      <p><strong>${esc(h.options[h.correct])}</strong> ${esc(h.fact)}</p>
      <p class="${h.mine && h.mine.points ? 'good' : 'soft'}">${h.mine ? (h.mine.points ? `Acertaste: +${h.mine.points}` : `Dijiste «${esc(h.options[h.mine.choice])}»`) : 'No contestaste'}
      · ${h.winners.length ? `Acertaron ${h.winners.map((w) => esc(player(w).name)).join(', ')}` : 'No acertó nadie'}</p></section>`).join('');
  paint(view, `<h1>Trivia</h1>${now}${past ? `<section class="block"><h2>Anteriores</h2>${past}</section>` : ''}`);
}
// Bloquea las opciones cuando vence tu tiempo.
setInterval(() => {
  const c = S && S.trivia.current;
  if (tab === 'trivia' && c && c.status === 'open' && serverNow() >= c.deadline) renderTrivia();
}, 500);

// ---- Búsqueda del tesoro ----
let editing = false;
function renderTreasure() {
  const t = S.tesoro;
  const key = t.phase === 'prep' ? `tesoro-prep-${editing}` : `tesoro-${t.phase}`;
  const race = byRace(t).map((r) => `<div class="row ${r.id === S.me ? 'me' : ''}">${cara(player(r.id).avatar)}<span>${esc(player(r.id).name)}</span><strong>${r.step} de ${r.total}</strong></div>`).join('');

  if (t.phase === 'prep' && editing) {
    if (mount(key, `<h1>Tu escondite</h1>
      <form id="pform" class="block">
        <label for="place">¿Dónde está exactamente?</label>
        <p class="soft">Habitación o zona, mueble, altura, qué hay al lado. Cuanto más detalle, mejor pista. Solo lo ves tú.</p>
        <textarea id="place" rows="6" maxlength="600" required></textarea>
        <label for="clue">Pista (opcional)</label>
        <p class="soft">Si la dejas vacía, la escribe Claude a partir del sitio.</p>
        <textarea id="clue" rows="3" maxlength="400"></textarea>
        <button class="btn main">Guardar</button>
        <button type="button" class="btn quiet" data-cancel>Cancelar</button>
      </form>`)) {
      const m = t.mine || {};
      $('#place').value = m.place || '';
      $('#clue').value = m.clue || '';
      $('#pform').onsubmit = async (e) => {
        e.preventDefault();
        if (!(await send('paperSave', { place: $('#place').value, clue: $('#clue').value }))) return;
        editing = false;
        render();
      };
    }
    return;
  }

  if (t.phase === 'running') {
    mount(key, `<h1>Búsqueda del tesoro</h1><section id="hunt" class="block ask"></section>
      <form id="tform" class="guess"><input id="tword" placeholder="Palabra del papel" aria-label="Palabra del papel" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="40"><button class="btn main">Probar</button></form>
      <section class="block"><h2>Cómo van</h2><div id="race"></div></section>`) && ($('#tform').onsubmit = onTreasureWord);
    const h = t.hunt;
    $('#tform').hidden = !h.clue;
    paint($('#hunt'), h.clue
      ? `<h2>Pista ${h.step + 1} de ${h.total}</h2><p class="q">${esc(h.clue)}</p><p class="soft">Cuando encuentres el papel, escribe su palabra y déjalo donde estaba para los demás.</p>`
      : `<h2>¡Los has encontrado todos!</h2><p>Has acabado en el puesto ${t.finished.indexOf(S.me) + 1}. No des pistas a nadie.</p>`);
    return paint($('#race'), race);
  }

  mount(key, '');
  if (t.phase === 'done') {
    return paint(view, `<h1>Búsqueda terminada</h1><section class="block">${race}</section>`);
  }
  const m = t.mine;
  let mine;
  if (m && m.locked) {
    mine = `<section class="block"><h2>Tu papel está guardado</h2><p>Lo escribiste desde otro móvil o navegador, así que aquí no se enseña.</p><button class="btn quiet" data-delpaper>Borrarlo y empezar otra vez</button></section>`;
  } else if (m) {
    mine = `<section class="block"><h2>Escribe esta palabra en tu papel</h2><p class="secret">${esc(m.word.toUpperCase())}</p>
      <p>${esc(m.place)}</p>
      <p class="soft">${m.clue ? `Pista${m.clueBy === 'claude' ? ' de Claude' : ''}: ${esc(m.clue)}` : 'Pista pendiente: la escribirá Claude.'}</p>
      <button class="btn" data-editpaper>Cambiar</button><button class="btn quiet" data-delpaper>Borrar mi papel</button></section>`;
  } else if (t.papers.length < t.max) {
    mine = `<section class="block"><h2>¿Escondes uno de los papeles?</h2><p>La app te dará la palabra que tienes que escribir en él.</p><button class="btn main big" data-editpaper>Yo escondo uno</button></section>`;
  } else mine = '<section class="block"><p>Ya están los cinco papeles escondidos. Solo queda esperar a que empiece.</p></section>';
  paint(view, `<h1>Búsqueda del tesoro</h1>
    <p>Hay cinco papeles escondidos. Cada uno lleva una palabra: escríbela aquí y te da la pista del siguiente.</p>${mine}
    <section class="block"><h2>Papeles: ${t.papers.length} de ${t.max}</h2>${papersHtml(t, player)}</section>`);
}

async function onTreasureWord(e) {
  e.preventDefault();
  const input = $('#tword');
  if (!input.value.trim()) return;
  const r = await send('treasureWord', { text: input.value });
  if (!r) return;
  if (r.result === 'no') return toast('Esa palabra no es. Espera 10 segundos para probar otra.');
  input.value = '';
  if (r.result === 'luego') return toast('Es de otro papel. Recuérdala: te hará falta más adelante.');
  if (r.points) {
    chime([784, 1047]);
    toast(`¡Bien! +${r.points} puntos`);
  }
}

// ---- Palabras ----
function renderWords() {
  if (mount('palabras', `<h1>Palabras del grupo</h1>
    <p>Bromas internas, amigos, sitios, anécdotas. Los demás no ven las tuyas.</p>
    <form id="wform" class="block"><label for="words">Una por línea, o separadas por comas</label>
      <textarea id="words" rows="5"></textarea><button class="btn main">Añadir</button></form>
    <section class="block"><h2 id="wcount"></h2><div id="wlist" class="words"></div></section>`)) {
    $('#wform').onsubmit = async (e) => {
      e.preventDefault();
      const r = await send('addWords', { text: $('#words').value });
      if (!r) return;
      $('#words').value = '';
      toast(`Añadidas: ${r.added}${r.skipped ? `. Ya estaban: ${r.skipped}` : ''}`);
    };
  }
  const { mine, total } = S.words;
  $('#wcount').textContent = `Tuyas: ${mine.length} · Entre todos: ${total}`;
  paint($('#wlist'), mine.map((w) => `<button data-remove="${w.id}" aria-label="Quitar ${esc(w.text)}">${esc(w.text)} <i>×</i></button>`).join('') || '<p class="soft">Todavía no has añadido ninguna.</p>');
}

// ---- Ranking ----
function renderRanking() {
  mount('ranking', '');
  paint(view, `<h1>Ranking</h1><section class="block">
    ${byScore(S.players).map((p, i) => `<div class="row ${p.id === S.me ? 'me' : ''} ${p.online ? '' : 'off'}"><em>${i + 1}</em>${cara(p.avatar)}<span>${esc(p.name)}<small>Dibujo ${p.pic} · Trivia ${p.triv} · Tesoro ${p.tes}</small></span><strong>${total(p)}</strong></div>`).join('')}
  </section>${['choosing', 'drawing', 'reveal'].includes(S.pic.phase) ? '<button class="btn quiet" data-stop>Terminar la partida para todos</button>' : ''}`);
}

// ---- Toques ----
view.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b || !S) return;
  const d = b.dataset;
  if (d.opt) {
    opts[d.opt] = d.opt === 'source' ? d.v : +d.v;
    renderLobby();
  } else if ('start' in d) send('start', opts);
  else if (d.choose) send('choose', { index: +d.choose });
  else if (d.color) { brush.c = d.color; markBrush(); }
  else if (d.size) { brush.w = +d.size; markBrush(); }
  else if ('undo' in d) { if (lienzo.strokes.length) queue({ u: 1 }); }
  else if ('clear' in d) { if (lienzo.strokes.length) queue({ x: 1 }); }
  else if ('editpaper' in d) { editing = true; renderTreasure(); }
  else if ('cancel' in d) { editing = false; renderTreasure(); }
  else if ('delpaper' in d) { if (confirm('¿Borrar tu papel? Al crearlo de nuevo cambiará la palabra.')) send('paperRemove'); }
  else if ('open' in d) send('triviaOpen');
  else if (d.answer) send('triviaAnswer', { seq: S.trivia.current.seq, choice: +d.answer });
  else if (d.remove) send('removeWord', { id: d.remove });
  else if ('stop' in d && confirm('¿Terminar la partida para todos?')) send('stop');
});
document.addEventListener('pointerdown', unlockAudio);

// El teclado del iPhone tapa la página en vez de encogerla: usamos la altura visible real.
if (window.visualViewport) {
  const fit = () => {
    document.documentElement.style.setProperty('--vh', `${visualViewport.height}px`);
    if (document.body.classList.contains('typing')) scrollTo(0, 0);
  };
  visualViewport.addEventListener('resize', fit);
  fit();
}

token ? start() : renderJoin();
