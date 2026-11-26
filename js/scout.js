'use strict';

/* ================= Quadra e gol ================= */
/* Meia quadra de futsal (20 × 20 m) vista pelo goleiro: o seu gol fica embaixo */
function courtSVG(shots, { pick = false, current = null } = {}) {
  const marker = (s) => {
    const cx = s.x, cy = 20 - s.y;
    const title = `<title>${esc(`${RESULTS[s.result]} · ${SITUATIONS[s.situation]}`)}</title>`;
    if (s.result === 'goal') return `<rect x="${cx - 0.4}" y="${cy - 0.4}" width=".8" height=".8" transform="rotate(45 ${cx} ${cy})" fill="#f87171" stroke="#020617" stroke-width=".08">${title}</rect>`;
    if (s.result === 'save') return `<circle cx="${cx}" cy="${cy}" r=".45" fill="#34d399" stroke="#020617" stroke-width=".08">${title}</circle>`;
    return `<circle cx="${cx}" cy="${cy}" r=".4" fill="none" stroke="#cbd5e1" stroke-width=".18">${title}</circle>`;
  };
  const spot = current && current.x !== null
    ? `<circle cx="${current.x}" cy="${20 - current.y}" r=".55" fill="#facc15" stroke="#020617" stroke-width=".15"/>` : '';
  return `<svg class="court ${pick ? 'pick' : ''}" viewBox="-0.5 -0.5 21 22" role="img" aria-label="${pick ? 'Quadra: toque para marcar a origem do chute' : 'Mapa da origem das finalizações'}">
    <g fill="none" stroke="#7dd3fc" stroke-opacity=".65" stroke-width=".1">
      <rect x="0" y="0" width="20" height="20"/>
      <path d="M2.42 20 A6 6 0 0 1 8.42 14 L11.58 14 A6 6 0 0 1 17.58 20"/>
      <path d="M7 0 A3 3 0 0 0 13 0"/>
    </g>
    <g fill="#7dd3fc"><circle cx="10" cy="14" r=".15"/><circle cx="10" cy="10" r=".15"/></g>
    <rect x="8.5" y="20" width="3" height=".9" fill="#e2e8f0" fill-opacity=".25" stroke="#e2e8f0" stroke-width=".15"/>
    ${shots.filter((s) => s.x !== null).map(marker).join('')}${spot}
  </svg>`;
}

const zoneButtons = (action, selected) => ZONES.map((name, i) =>
  `<button type="button" class="zone" data-g="${action}" data-value="${i}" aria-pressed="${selected === i}">${name}</button>`).join('');

/* Grade somente leitura; a intensidade acompanha o volume de cada zona */
function zoneHeat(counts, content) {
  const max = Math.max(1, ...counts);
  return counts.map((n, i) => `<div class="zone" ${n ? `style="background: rgb(var(--accent) / ${(0.15 + 0.35 * (n / max)).toFixed(2)})"` : ''} title="${ZONES[i]}"><span class="sr-only">${ZONES[i]}: </span>${content(i, n)}</div>`).join('');
}

const resultButtons = (action, selected) => Object.entries(RESULTS).map(([k, l]) =>
  `<button type="button" data-g="${action}" data-value="${k}" aria-pressed="${selected === k}" class="chip text-center">${l}</button>`).join('');

/* ================= Defesas e gols sofridos ================= */
const currentMatch = () => state.matches.find((m) => m.id === game.matchId) || state.matches[0] || null;
const emptyShot = () => ({ result: null, zone: null, x: null, y: null });

function selectMatch(id) {
  game.matchId = id;
  resetShotForm();
}

/* keep: mantém período e situação "jogo corrido" para agilizar o registro ao vivo */
function resetShotForm(keep = false) {
  const period = keep ? $('sPeriod').value : '1T';
  game.shot = emptyShot();
  game.editingShot = null;
  $('shotForm').reset();
  $('sPeriod').innerHTML = options(Object.entries(PERIODS), period);
  $('sSituation').innerHTML = options(Object.entries(SITUATIONS), 'open');
  $('sBody').innerHTML = options([['', 'Não informar'], ...BODY_PARTS.map((b) => [b, b])], '');
  $('shotFormTitle').textContent = 'Nova finalização';
  $('btnSaveShot').textContent = 'Registrar finalização';
  $('btnCancelShot').hidden = true;
  renderShotControls();
}

function renderShotControls() {
  const s = game.shot, match = currentMatch();
  const onTarget = !s.result || s.result === 'save' || s.result === 'goal';
  $('shotResults').innerHTML = resultButtons('shot-result', s.result);
  $('shotZones').innerHTML = zoneButtons('shot-zone', s.zone);
  $('shotZoneWrap').hidden = !onTarget;
  $('sSaveWrap').hidden = s.result !== 'save';
  $('sTakerWrap').hidden = !has(MARKS, $('sSituation').value);
  $('shotCourt').innerHTML = courtSVG(match ? match.shots.filter((x) => x.id !== game.editingShot) : [], { pick: true, current: s });
}

function renderTakerSelect(selected = $('sTaker').value) {
  $('sTaker').innerHTML = options([['', 'Não identificado'], ...state.takers.map((t) => [t.id, t.team ? `${t.name} (${t.team})` : t.name])], selected);
}

/* Cobranças têm posição fixa: preenche a marca de 6 m ou 10 m */
function changeSituation() {
  const value = $('sSituation').value;
  if (has(MARKS, value)) Object.assign(game.shot, { x: 10, y: value === 'penalty' ? 6 : 10 });
  renderShotControls();
}

function pickSpot(svg, event) {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const clamp = (v) => Math.round(Math.min(20, Math.max(0, v)) * 10) / 10;
  game.shot.x = clamp(point.x);
  game.shot.y = clamp(20 - point.y);
  renderShotControls();
}

function renderScout() {
  const match = currentMatch();
  game.matchId = match ? match.id : null;
  $('scoutEmpty').hidden = !!match;
  $('scoutBody').hidden = !match;
  renderTakerSelect();
  if (!match) return;
  $('scoutMatch').innerHTML = options(state.matches.map((m) => [m.id, matchLabel(m)]), match.id);
  const st = shotStats(match.shots);
  $('scoutStats').innerHTML = statCards([['Defesas', st.saves], ['Gols sofridos', st.goals], ['Aproveitamento', pctText(st.pct)], ['Finalizações', st.total]]);
  const mismatch = match.goalsAgainst !== null && st.goals > match.goalsAgainst;
  $('scoutWarning').hidden = !mismatch;
  $('scoutWarning').textContent = mismatch ? `O scout tem ${plural(st.goals, 'gol', 'gols')}, mas a ficha indica ${match.goalsAgainst} do adversário. Confira o placar.` : '';

  const order = Object.keys(PERIODS);
  const shots = [...match.shots].sort((a, b) => order.indexOf(b.period) - order.indexOf(a.period) || (b.minute ?? -1) - (a.minute ?? -1) || b.createdAt - a.createdAt);
  const color = { save: 'text-emerald-300', goal: 'text-red-300', out: 'text-slate-300', post: 'text-slate-300' };
  $('shotList').innerHTML = shots.length ? shots.map((s) => {
    const taker = state.takers.find((t) => t.id === s.takerId);
    const info = [PERIODS[s.period], s.minute !== null ? `${s.minute}'` : '', SITUATIONS[s.situation], s.zone !== null ? ZONES[s.zone] : '', s.body, taker ? taker.name : ''].filter(Boolean);
    return `<li class="flex items-center gap-2 rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="min-w-0 flex-1"><p class="text-sm font-bold ${color[s.result]}">${RESULTS[s.result]}</p>
      <p class="text-xs text-slate-400 break-words">${esc(info.join(' · '))}</p></div>
      ${iconButton('edit-shot', s.id, 'pencil', 'Editar lance')}${iconButton('delete-shot', s.id, 'trash-2', 'Excluir lance', true)}
    </li>`;
  }).join('') : emptyItem('Nenhum lance registrado nesta partida.');
  renderShotControls();
}

function editShot(id) {
  const match = currentMatch();
  const s = match && match.shots.find((x) => x.id === id);
  if (!s) return;
  resetShotForm();
  game.editingShot = id;
  game.shot = { result: s.result, zone: s.zone, x: s.x, y: s.y };
  $('sPeriod').value = s.period;
  $('sMinute').value = s.minute ?? '';
  $('sSituation').value = s.situation;
  $('sBody').value = s.body;
  renderTakerSelect(s.takerId);
  $('shotFormTitle').textContent = 'Editar lance';
  $('btnSaveShot').textContent = 'Salvar alterações';
  $('btnCancelShot').hidden = false;
  renderShotControls();
  $('shotForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function saveShot(event) {
  event.preventDefault();
  if (!game.shot.result) return toast('Escolha o resultado: defesa, gol, fora ou trave.');
  const matchId = game.matchId, editing = game.editingShot;
  const input = {
    ...game.shot, period: $('sPeriod').value, minute: $('sMinute').value, situation: $('sSituation').value,
    body: $('sBody').value, takerId: $('sTaker').value
  };
  $('btnSaveShot').disabled = true;
  queueGame(async () => {
    const match = state.matches.find((m) => m.id === matchId);
    if (!match) return;
    const previous = match.shots.find((s) => s.id === editing);
    const shot = normalizeShot({ ...input, id: previous ? previous.id : uid(), createdAt: previous ? previous.createdAt : Date.now() });
    const shots = previous ? match.shots.map((s) => s.id === shot.id ? shot : s) : [...match.shots, shot];
    await storeRecord('matches', { ...match, shots });
    resetShotForm(true);
    renderGames();
    toast(previous ? 'Lance atualizado.' : `Lance salvo: ${RESULTS[shot.result].toLowerCase()}.`);
  }).finally(() => { $('btnSaveShot').disabled = false; });
}

async function deleteShot(id) {
  const matchId = game.matchId;
  const ok = await ask('Excluir lance?', 'As estatísticas e o mapa serão recalculados.', [{ label: 'Excluir', value: 'yes', danger: true }]);
  if (!ok) return;
  queueGame(async () => {
    const match = state.matches.find((m) => m.id === matchId);
    if (!match) return;
    await storeRecord('matches', { ...match, shots: match.shots.filter((s) => s.id !== id) });
    if (game.editingShot === id) resetShotForm(true);
    renderGames();
    toast('Lance excluído.');
  });
}

/* ================= Mapa de finalizações ================= */
function renderMap() {
  const fill = (id, entries) => {
    const current = $(id).value;
    $(id).innerHTML = options(entries, entries.some(([v]) => v === current) ? current : 'all');
  };
  fill('mapMatch', [['all', 'Todas as partidas'], ...state.matches.map((m) => [m.id, matchLabel(m)])]);
  fill('mapResult', [['all', 'Todos os resultados'], ...Object.entries(RESULTS)]);
  fill('mapSituation', [['all', 'Todas as situações'], ...Object.entries(SITUATIONS)]);
  const matchId = $('mapMatch').value, result = $('mapResult').value, situation = $('mapSituation').value;
  const base = state.matches.filter((m) => matchId === 'all' || m.id === matchId).flatMap((m) => m.shots)
    .filter((s) => situation === 'all' || s.situation === situation);
  const shots = base.filter((s) => result === 'all' || s.result === result);
  const placed = shots.filter((s) => s.x !== null).length;
  $('mapCount').textContent = `${plural(shots.length, 'finalização', 'finalizações')} · ${placed} com posição marcada`;
  $('mapCourt').innerHTML = courtSVG(shots);

  const zones = ZONES.map((_, i) => shotStats(shots.filter((s) => s.zone === i)));
  $('mapZones').innerHTML = zoneHeat(zones.map((z) => z.onTarget), (i, n) => n ? `<strong>${zones[i].saves} D</strong><span>${zones[i].goals} G</span>` : '<span class="text-slate-500">—</span>');

  // O aproveitamento ignora o filtro de resultado, que o distorceria
  const rows = Object.entries(SITUATIONS).map(([k, label]) => [label, shotStats(base.filter((s) => s.situation === k))]).filter(([, st]) => st.total);
  $('mapBreakdown').innerHTML = rows.length ? rows.map(([label, st]) => `
    <div><div class="flex justify-between gap-2 text-xs mb-1"><span>${label}</span><span class="text-slate-400">${st.saves} D · ${st.goals} G · ${pctText(st.pct)}</span></div>
    <div class="h-2 rounded-full bg-slate-800"><div class="bar h-full rounded-full bg-accent" style="width:${st.pct || 0}%"></div></div></div>`).join('')
    : '<p class="text-sm text-slate-500">Sem lances para estes filtros.</p>';
}
