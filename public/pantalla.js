'use strict';
const lienzo = new Lienzo();
let S = null;
let qrFor = null;
const player = (id) => S.players.find((p) => p.id === id) || { name: 'Alguien', avatar: '👤' };
const send = (action, data = {}) =>
  post({ host: true, action, ...data }).catch((e) => {
    toast(e.shown ? e.message : 'El servidor no responde.');
    return null;
  });

lienzo.attach($('#canvas'));
connect('host=1', {
  state(s) {
    const first = !S;
    S = s;
    if (first) fillForm();
    render();
  },
  draw(m) {
    if (m.reset !== undefined) lienzo.set(m.full || []);
    else m.ops.forEach((op) => lienzo.apply(op));
  },
  notice(m) {
    chime([523, 659, 784]);
    toast(m.text);
  },
  trivia() {
    chime();
    toast('Nueva pregunta de trivia: mirad el móvil');
  },
});

function render() {
  const g = S.pic;
  const active = ['choosing', 'drawing', 'reveal'].includes(g.phase);
  const url = S.urls[0];
  $('#url').textContent = url || 'Este ordenador no está conectado a ninguna wifi';
  $('#qr').hidden = !url;
  if (url && url !== qrFor) {
    qrFor = url;
    $('#qr').src = `/qr.svg?u=${encodeURIComponent(url)}`;
  }
  $('#alt').textContent = S.urls.length > 1 ? `Si no carga, prueba con ${S.urls.slice(1).join(' o ')}` : '';
  $('#invite').classList.toggle('small', active);
  $('#game').hidden = !active;
  if (active) {
    $('#who').textContent = g.phase === 'choosing' ? `${player(g.drawer).name} está eligiendo palabra` : `Dibuja ${player(g.drawer).name}`;
    $('#clock').dataset.ends = g.endsAt;
    paint($('#mask'), g.word ? `<b>${esc(g.word)}</b>` : maskHtml(g.mask));
    paint($('#chat'), chatHtml(g.chat, player));
    $('#cover').hidden = g.phase !== 'reveal';
    if (g.phase === 'reveal') paint($('#cover'), `<p>Era</p><h1>${esc(g.word)}</h1><div>Lo han adivinado ${g.guessed.length}</div>`);
  }
  paint($('#rank'), byScore(S.players).map((p, i) => `<div class="row ${p.online ? '' : 'off'}"><em>${i + 1}</em>${cara(p.avatar)}<span>${esc(p.name)}</span><strong>${total(p)}</strong><button class="x" data-kick="${p.id}" aria-label="Quitar a ${esc(p.name)}">×</button></div>`).join('') || '<p class="soft">Aún no ha entrado nadie.</p>');

  const t = S.trivia;
  const hhmm = (ms) => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  paint($('#tstate'), t.current
    ? `<p>Pregunta abierta. Han contestado ${t.current.answered} de ${S.players.length}.</p><button class="btn quiet" data-act="triviaClose">Cerrar y ver solución</button>`
    : `<p>${t.schedule.length ? `Próximas hoy: ${t.schedule.map(hhmm).join(', ')}` : 'No quedan preguntas hoy.'}</p><button class="btn quiet" data-act="triviaLaunch">Lanzar una ahora</button>`);
  const q = S.tesoro;
  const ready = q.papers.length > 1 && q.papers.every((p) => p.ready);
  paint($('#treasure'), q.phase === 'prep'
    ? `<div>${papersHtml(q, player)}</div><button class="btn main" data-act="treasureStart" ${ready ? '' : 'disabled'}>${ready ? `Empezar con ${q.papers.length} papeles` : q.papers.length > 1 ? 'Faltan pistas' : 'Faltan papeles'}</button>${q.papers.length ? '<button class="btn quiet" data-act="treasureReset" data-wipe="1">Borrar todos los papeles</button>' : ''}`
    : `<div>${byRace(q).map((r) => `<div class="row">${cara(player(r.id).avatar)}<span>${esc(player(r.id).name)}</span><small>${r.step} de ${r.total}</small></div>`).join('')}</div>${q.phase === 'running' ? '<button class="btn quiet" data-act="treasureEnd">Terminar la búsqueda</button>' : '<button class="btn quiet" data-act="treasureReset">Preparar otra vez</button>'}`);
  paint($('#admin'), `<p>Palabras del grupo: ${S.words.total}</p>${active ? '<button class="btn quiet" data-act="stop">Terminar partida</button>' : '<p class="soft">Se empieza desde cualquier móvil.</p>'}<button class="btn quiet" data-act="resetScores">Poner puntos a cero</button>`);
}

function fillForm() {
  const f = $('#tform');
  f.enabled.checked = S.trivia.enabled;
  for (const k of ['perDay', 'from', 'to']) f[k].value = S.trivia[k];
}
$('#tform').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  if (await send('triviaConfig', { enabled: f.enabled.checked, perDay: +f.perDay.value, from: +f.from.value, to: +f.to.value })) toast('Guardado');
};
$('#sound').onclick = () => {
  unlockAudio();
  setTimeout(chime, 100);
  $('#sound').textContent = 'Sonido activado';
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { act, kick } = b.dataset;
  if (kick && confirm(`¿Quitar a ${player(kick).name}? Perderá sus puntos.`)) send('kick', { id: kick });
  if (act === 'resetScores' && !confirm('¿Poner los puntos de todos a cero?')) return;
  if (act === 'treasureEnd' && !confirm('¿Terminar la búsqueda para todos?')) return;
  if (b.dataset.wipe && !confirm('¿Borrar todos los papeles y sus escondites?')) return;
  if (act) send(act, { wipe: !!b.dataset.wipe });
});
