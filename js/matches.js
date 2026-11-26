'use strict';

/* ================= Jogos & Scout: estado, abas e ficha da partida ================= */
const GAME_TABS = [
  { id: 'matches', label: 'Partidas', icon: 'clipboard-list' },
  { id: 'scout', label: 'Scout', icon: 'hand' },
  { id: 'map', label: 'Mapa', icon: 'map' },
  { id: 'takers', label: 'Pênaltis', icon: 'crosshair' }
];

const game = {
  tab: 'matches', matchId: null, editingMatch: null,
  shot: null, editingShot: null,
  takerId: null, editingTaker: null, kick: null
};

/* Fila única: gravações rápidas não sobrescrevem umas às outras */
let gameQueue = Promise.resolve();
function queueGame(fn) {
  gameQueue = gameQueue.then(fn).catch((err) => { console.error(err); toast('Não foi possível salvar. Tente novamente.'); });
  return gameQueue;
}

async function storeRecord(store, record) {
  await DB.put(store, record);
  state[store] = state[store].filter((x) => x.id !== record.id).concat(record);
  if (store === 'matches') sortMatches(); else sortTakers();
}

async function removeRecord(store, id) {
  await DB.delete(store, id);
  state[store] = state[store].filter((x) => x.id !== id);
}

const options = (entries, selected) => entries.map(([v, l]) => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(l)}</option>`).join('');
const statCards = (items) => items.map(([k, v]) => `<div class="rounded-xl bg-slate-900 border border-slate-800 p-3"><p class="text-xs text-slate-500">${k}</p><p class="text-2xl font-black">${v}</p></div>`).join('');
const emptyItem = (msg) => `<li class="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">${msg}</li>`;
const iconButton = (action, id, name, label, danger) =>
  `<button type="button" data-g="${action}" data-id="${esc(id)}" class="p-2 rounded-lg ${danger ? 'text-red-400 hover:bg-red-500/10' : 'text-slate-400 hover:bg-slate-800'}" aria-label="${label}">${icon(name, 'w-4 h-4')}</button>`;
const matchLabel = (m) => `${fmtDate(m.date, { day: '2-digit', month: '2-digit', year: '2-digit' })} · ${m.opponent}`;

/* Placar: o valor da ficha prevalece; sem ele, usa os gols do scout */
function score(m) {
  const against = m.goalsAgainst ?? (m.shots.length ? shotStats(m.shots).goals : null);
  const done = m.goalsFor !== null && against !== null;
  return { against, outcome: !done ? '' : m.goalsFor > against ? 'V' : m.goalsFor < against ? 'D' : 'E' };
}

function renderGames() {
  $('gameTabs').innerHTML = GAME_TABS.map((t) => `
    <button type="button" data-g="tab" data-value="${t.id}" aria-pressed="${game.tab === t.id}"
      class="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-lg py-2 text-xs sm:text-sm font-semibold ${game.tab === t.id ? 'bg-accent text-slate-950' : 'text-slate-400 hover:bg-slate-800'}">
      ${icon(t.icon, 'w-4 h-4')}${t.label}
    </button>`).join('');
  GAME_TABS.forEach((t) => { $(`panel-${t.id}`).hidden = game.tab !== t.id; });
  renderMatches();
  renderScout();
  renderMap();
  renderTakers();
  refreshIcons();
}

function renderMatches() {
  const list = state.matches;
  const outcomes = list.map((m) => score(m).outcome);
  const count = (o) => outcomes.filter((x) => x === o).length;
  const stats = shotStats(list.flatMap((m) => m.shots));
  const conceded = list.reduce((sum, m) => sum + (score(m).against || 0), 0);
  $('matchStats').innerHTML = statCards([
    ['Partidas', list.length], ['V · E · D', `${count('V')} · ${count('E')} · ${count('D')}`],
    ['Aproveitamento de defesas', pctText(stats.pct)], ['Gols sofridos (placar)', conceded]
  ]);

  const badge = { V: 'bg-emerald-500/20 text-emerald-300', E: 'bg-slate-700 text-slate-200', D: 'bg-red-500/20 text-red-300' };
  $('matchList').innerHTML = list.length ? list.map((m) => {
    const s = score(m), st = shotStats(m.shots);
    const info = [fmtDate(m.date), VENUES[m.venue], m.competition, m.minutes !== null ? `${m.minutes} min` : '', m.rating !== null ? `Nota ${m.rating.toLocaleString('pt-BR')}` : ''].filter(Boolean);
    return `
    <li class="rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1">
          <p class="font-bold break-words">${m.goalsFor ?? '—'} × ${s.against ?? '—'} <span class="font-semibold">${esc(m.opponent)}</span>
            ${s.outcome ? `<span class="ml-1 rounded-full px-2 py-0.5 text-[11px] ${badge[s.outcome]}">${{ V: 'Vitória', E: 'Empate', D: 'Derrota' }[s.outcome]}</span>` : ''}</p>
          <p class="text-xs text-slate-400 break-words">${esc(info.join(' · '))}</p>
          <p class="text-xs text-slate-400">${plural(st.saves, 'defesa', 'defesas')} · ${plural(st.goals, 'gol no scout', 'gols no scout')} · ${pctText(st.pct)}</p>
        </div>
        ${iconButton('edit-match', m.id, 'pencil', 'Editar partida')}${iconButton('delete-match', m.id, 'trash-2', 'Excluir partida', true)}
      </div>
      ${m.notes ? `<p class="mt-2 text-sm text-slate-300 whitespace-pre-wrap break-words">${esc(m.notes)}</p>` : ''}
      <button type="button" data-g="open-scout" data-id="${esc(m.id)}" class="mt-2 text-sm text-accent font-semibold">Abrir scout</button>
    </li>`;
  }).join('') : emptyItem('Nenhuma partida registrada. Preencha a ficha para começar.');
}

function resetMatchForm() {
  $('matchForm').reset();
  game.editingMatch = null;
  $('mDate').max = $('mDate').value = dateKey();
  $('mVenue').innerHTML = options(Object.entries(VENUES), 'home');
  $('matchFormTitle').textContent = 'Nova partida';
  $('btnSaveMatch').textContent = 'Salvar partida';
  $('btnCancelMatch').hidden = true;
}

function editMatch(id) {
  const m = state.matches.find((x) => x.id === id);
  if (!m) return;
  resetMatchForm();
  game.editingMatch = id;
  const values = { mOpponent: m.opponent, mDate: m.date, mVenue: m.venue, mCompetition: m.competition, mFor: m.goalsFor, mAgainst: m.goalsAgainst, mMinutes: m.minutes, mRating: m.rating, mNotes: m.notes };
  Object.entries(values).forEach(([k, v]) => { $(k).value = v ?? ''; });
  $('matchFormTitle').textContent = 'Editar partida';
  $('btnSaveMatch').textContent = 'Salvar alterações';
  $('btnCancelMatch').hidden = false;
  $('matchForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function saveMatch(event) {
  event.preventDefault();
  if (!$('mOpponent').value.trim()) return toast('Informe o adversário.');
  const date = $('mDate').value;
  if (!isDateKey(date) || date > dateKey()) return toast('Informe uma data válida, até hoje.');
  $('btnSaveMatch').disabled = true;
  queueGame(async () => {
    const previous = state.matches.find((m) => m.id === game.editingMatch);
    const match = normalizeMatch({
      id: previous ? previous.id : uid(), createdAt: previous ? previous.createdAt : Date.now(),
      shots: previous ? previous.shots : [], date,
      opponent: $('mOpponent').value, venue: $('mVenue').value, competition: $('mCompetition').value,
      goalsFor: $('mFor').value, goalsAgainst: $('mAgainst').value,
      minutes: $('mMinutes').value, rating: $('mRating').value, notes: $('mNotes').value
    });
    await storeRecord('matches', match);
    if (!previous) { game.matchId = match.id; resetShotForm(); }
    resetMatchForm();
    renderGames();
    toast(previous ? 'Partida atualizada.' : 'Partida salva. Abra o scout para registrar os lances.');
  }).finally(() => { $('btnSaveMatch').disabled = false; });
}

async function deleteMatch(id) {
  const m = state.matches.find((x) => x.id === id);
  if (!m) return;
  const ok = await ask('Excluir partida?', `${m.opponent}, ${fmtDate(m.date)}. ${plural(m.shots.length, 'lance será apagado', 'lances serão apagados')} junto.`, [{ label: 'Excluir', value: 'yes', danger: true }]);
  if (!ok) return;
  queueGame(async () => {
    await removeRecord('matches', id);
    if (game.editingMatch === id) resetMatchForm();
    if (game.matchId === id) { game.matchId = null; resetShotForm(); }
    renderGames();
    toast('Partida excluída.');
  });
}

function resetGames() {
  Object.assign(game, { matchId: null, takerId: null });
  resetMatchForm();
  resetShotForm();
  resetTakerForm();
  resetKickForm();
}

function rollGameDates(today) {
  ['mDate', 'kDate'].forEach((id) => {
    if ($(id).value === state.today && !(id === 'mDate' && game.editingMatch)) $(id).value = today;
    $(id).max = today;
  });
}

function bindGameEvents() {
  $('view-jogos').addEventListener('click', (e) => {
    const court = e.target.closest('#shotCourt svg');
    if (court) return pickSpot(court, e);
    const el = e.target.closest('button[data-g]');
    if (!el) return;
    const { g, id, value } = el.dataset;
    if (g === 'tab') { game.tab = value; renderGames(); }
    else if (g === 'open-scout') { selectMatch(id); game.tab = 'scout'; renderGames(); window.scrollTo(0, 0); }
    else if (g === 'edit-match') editMatch(id);
    else if (g === 'delete-match') deleteMatch(id);
    else if (g === 'shot-result') { game.shot.result = value; renderShotControls(); }
    else if (g === 'shot-zone') { game.shot.zone = game.shot.zone === Number(value) ? null : Number(value); renderShotControls(); }
    else if (g === 'edit-shot') editShot(id);
    else if (g === 'delete-shot') deleteShot(id);
    else if (g === 'select-taker') selectTaker(id);
    else if (g === 'edit-taker') editTaker(id);
    else if (g === 'delete-taker') deleteTaker(id);
    else if (g === 'kick-result') { game.kick.result = value; renderKickControls(); }
    else if (g === 'kick-zone') { game.kick.zone = game.kick.zone === Number(value) ? null : Number(value); renderKickControls(); }
    else if (g === 'delete-kick') deleteKick(id);
    // Os botões são recriados a cada renderização: devolve o foco a quem foi acionado
    if (/^(tab|shot-|kick-)/.test(g)) {
      const again = $('view-jogos').querySelector(`[data-g="${g}"][data-value="${value}"]`);
      if (again) again.focus({ preventScroll: true });
    }
  });

  $('matchForm').addEventListener('submit', saveMatch);
  $('btnCancelMatch').addEventListener('click', resetMatchForm);
  $('shotForm').addEventListener('submit', saveShot);
  $('btnCancelShot').addEventListener('click', () => { resetShotForm(); renderScout(); refreshIcons(); });
  $('btnClearSpot').addEventListener('click', () => { game.shot.x = game.shot.y = null; renderShotControls(); });
  $('scoutMatch').addEventListener('change', (e) => { selectMatch(e.target.value); renderScout(); refreshIcons(); });
  $('sSituation').addEventListener('change', changeSituation);
  ['mapMatch', 'mapResult', 'mapSituation'].forEach((id) => $(id).addEventListener('change', () => { renderMap(); refreshIcons(); }));
  $('takerForm').addEventListener('submit', saveTaker);
  $('btnCancelTaker').addEventListener('click', resetTakerForm);
  $('kickForm').addEventListener('submit', saveKick);
}
