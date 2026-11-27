'use strict';

/* ================= Estudo de cobradores de pênalti ================= */
/* Sem escolha (ex.: ao reabrir o app), mostra o primeiro cobrador */
const currentTaker = () => state.takers.find((t) => t.id === game.takerId) || state.takers[0] || null;

/* Une as cobranças anotadas à mão com as registradas no scout das partidas */
function kicksOf(taker) {
  const fromMatches = state.matches.flatMap((m) => m.shots.filter((s) => s.takerId === taker.id).map((s) => ({
    id: s.id, date: m.date, result: s.result, zone: s.zone, mark: s.situation, createdAt: s.createdAt, opponent: m.opponent
  })));
  return [...taker.kicks, ...fromMatches].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

/* Só aponta preferência com amostra mínima e um lado claramente à frente */
function tendencyText(kicks) {
  const aimed = kicks.filter((k) => k.zone !== null);
  if (aimed.length < 3) return `Amostra pequena: ${plural(aimed.length, 'cobrança', 'cobranças')} com direção. Registre ao menos 3 para ver a tendência.`;
  const sides = ['seu lado esquerdo', 'centro', 'seu lado direito'].map((name, col) => ({ name, n: aimed.filter((k) => k.zone % 3 === col).length }));
  const heights = ['no alto', 'à meia altura', 'rasteiro'].map((name, row) => ({ name, n: aimed.filter((k) => Math.floor(k.zone / 3) === row).length }));
  const describe = (list) => {
    const sorted = [...list].sort((a, b) => b.n - a.n);
    return sorted[0].n > sorted[1].n ? `${sorted[0].name} (${sorted[0].n} de ${aimed.length})` : null;
  };
  const side = describe(sides), height = describe(heights);
  return `${side ? `Lado preferido: ${side}.` : 'Sem lado preferido até agora.'} ${height ? `Altura mais comum: ${height}.` : 'Sem altura predominante.'}${aimed.length < 8 ? ' Amostra ainda pequena, use com cautela.' : ''}`;
}

function renderTakers() {
  const taker = currentTaker();
  game.takerId = taker ? taker.id : null;
  $('takerList').innerHTML = state.takers.length ? state.takers.map((t) => `
    <li class="flex items-center gap-1 rounded-xl bg-slate-950 border p-2 ${t.id === game.takerId ? 'border-accent' : 'border-slate-800'}">
      <button type="button" data-g="select-taker" data-id="${esc(t.id)}" aria-pressed="${t.id === game.takerId}" class="min-w-0 flex-1 text-left p-1">
        <span class="block text-sm font-bold truncate">${t.number !== null ? `${t.number} · ` : ''}${esc(t.name)}</span>
        <span class="block text-xs text-slate-500 truncate">${esc([t.team, plural(kicksOf(t).length, 'cobrança', 'cobranças')].filter(Boolean).join(' · '))}</span>
      </button>
      ${iconButton('edit-taker', t.id, 'pencil', 'Editar cobrador')}${iconButton('delete-taker', t.id, 'trash-2', 'Excluir cobrador', true)}
    </li>`).join('') : emptyItem('Nenhum cobrador cadastrado.');

  $('takerEmpty').hidden = !!taker;
  $('takerDetail').hidden = !taker;
  if (!taker) return;
  const kicks = kicksOf(taker), st = shotStats(kicks);
  const converted = kicks.length ? `${Math.round((st.goals / kicks.length) * 100)}%` : '—';
  $('takerHeader').innerHTML = `<h2 class="font-bold text-lg break-words">${esc(taker.name)}</h2>
    <p class="text-sm text-slate-400 break-words">${esc([taker.team, taker.number !== null ? `Camisa ${taker.number}` : '', taker.foot !== 'unknown' ? FEET[taker.foot] : ''].filter(Boolean).join(' · '))}</p>
    ${taker.notes ? `<p class="mt-2 text-sm text-slate-300 whitespace-pre-wrap break-words">${esc(taker.notes)}</p>` : ''}`;
  $('takerStats').innerHTML = statCards([['Cobranças', kicks.length], ['Convertidas', converted], ['Defendidas', st.saves]]);
  $('takerTendency').textContent = tendencyText(kicks);
  const zones = ZONES.map((_, i) => kicks.filter((k) => k.zone === i));
  $('takerZones').innerHTML = zoneHeat(zones.map((z) => z.length), (i, n) => n
    ? `<strong>${plural(n, 'chute', 'chutes')}</strong><span>${plural(zones[i].filter((k) => k.result === 'goal').length, 'gol', 'gols')}</span>` : '<span class="text-slate-500">—</span>');
  $('kickList').innerHTML = kicks.length ? kicks.map((k) => `
    <li class="flex items-center gap-2 rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="min-w-0 flex-1"><p class="text-sm font-bold">${RESULTS[k.result]}${k.zone !== null ? ` · ${ZONES[k.zone]}` : ''}</p>
      <p class="text-xs text-slate-400 break-words">${esc([fmtDate(k.date), MARKS[k.mark], k.opponent ? `Scout: ${k.opponent}` : 'Observada'].join(' · '))}</p></div>
      ${k.opponent ? '' : iconButton('delete-kick', k.id, 'trash-2', 'Excluir cobrança', true)}
    </li>`).join('') : emptyItem('Nenhuma cobrança registrada.');
}

function selectTaker(id) {
  game.takerId = id;
  resetKickForm();
  renderTakers();
  refreshIcons();
}

function resetTakerForm() {
  $('takerForm').reset();
  game.editingTaker = null;
  $('tFoot').innerHTML = options(Object.entries(FEET), 'unknown');
  $('takerFormTitle').textContent = 'Novo cobrador';
  $('btnSaveTaker').textContent = 'Salvar cobrador';
  $('btnCancelTaker').hidden = true;
}

function editTaker(id) {
  const t = state.takers.find((x) => x.id === id);
  if (!t) return;
  resetTakerForm();
  game.editingTaker = id;
  Object.entries({ tName: t.name, tTeam: t.team, tNumber: t.number, tFoot: t.foot, tNotes: t.notes }).forEach(([k, v]) => { $(k).value = v ?? ''; });
  $('takerFormTitle').textContent = 'Editar cobrador';
  $('btnSaveTaker').textContent = 'Salvar alterações';
  $('btnCancelTaker').hidden = false;
  $('takerForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function saveTaker(event) {
  event.preventDefault();
  if (!$('tName').value.trim()) return toast('Informe o nome do cobrador.');
  $('btnSaveTaker').disabled = true;
  queueGame(async () => {
    const previous = state.takers.find((t) => t.id === game.editingTaker);
    const taker = normalizeTaker({
      id: previous ? previous.id : uid(), createdAt: previous ? previous.createdAt : Date.now(),
      kicks: previous ? previous.kicks : [], name: $('tName').value, team: $('tTeam').value,
      number: $('tNumber').value, foot: $('tFoot').value, notes: $('tNotes').value
    });
    await storeRecord('takers', taker);
    if (!previous) { game.takerId = taker.id; resetKickForm(); }
    resetTakerForm();
    renderGames();
    toast(previous ? 'Cobrador atualizado.' : 'Cobrador salvo.');
  }).finally(() => { $('btnSaveTaker').disabled = false; });
}

async function deleteTaker(id) {
  const t = state.takers.find((x) => x.id === id);
  if (!t) return;
  const ok = await ask('Excluir cobrador?', `${t.name} e as cobranças observadas serão apagados. Os lances das partidas continuam no scout, sem o nome.`, [{ label: 'Excluir', value: 'yes', danger: true }]);
  if (!ok) return;
  queueGame(async () => {
    await removeRecord('takers', id);
    if (game.editingTaker === id) resetTakerForm();
    if (game.takerId === id) game.takerId = null;
    renderGames();
    toast('Cobrador excluído.');
  });
}

function resetKickForm() {
  game.kick = { result: null, zone: null };
  $('kickForm').reset();
  $('kDate').max = $('kDate').value = dateKey();
  $('kMark').innerHTML = options(Object.entries(MARKS), 'penalty');
  renderKickControls();
}

function renderKickControls() {
  const k = game.kick;
  $('kickResults').innerHTML = resultButtons('kick-result', k.result);
  $('kickZones').innerHTML = zoneButtons('kick-zone', k.zone);
  $('kickZoneWrap').hidden = k.result === 'out' || k.result === 'post';
}

function saveKick(event) {
  event.preventDefault();
  if (!game.kick.result) return toast('Escolha o resultado da cobrança.');
  const date = $('kDate').value;
  if (!isDateKey(date) || date > dateKey()) return toast('Informe uma data válida, até hoje.');
  const takerId = game.takerId;
  const kick = normalizeKick({ ...game.kick, id: uid(), date, mark: $('kMark').value });
  $('btnSaveKick').disabled = true;
  queueGame(async () => {
    const taker = state.takers.find((t) => t.id === takerId);
    if (!taker) return;
    await storeRecord('takers', { ...taker, kicks: [...taker.kicks, kick] });
    // Mantém data e marca para anotar várias cobranças em sequência
    game.kick = { result: null, zone: null };
    renderKickControls();
    renderGames();
    toast('Cobrança registrada.');
  }).finally(() => { $('btnSaveKick').disabled = false; });
}

async function deleteKick(id) {
  const takerId = game.takerId;
  const ok = await ask('Excluir cobrança?', 'A tendência será recalculada.', [{ label: 'Excluir', value: 'yes', danger: true }]);
  if (!ok) return;
  queueGame(async () => {
    const taker = state.takers.find((t) => t.id === takerId);
    if (!taker) return;
    await storeRecord('takers', { ...taker, kicks: taker.kicks.filter((k) => k.id !== id) });
    renderGames();
    toast('Cobrança excluída.');
  });
}
