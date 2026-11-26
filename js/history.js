'use strict';

/* ================= Treinos: histórico ================= */
function setOptions(select, options) {
  const current = select.value;
  select.innerHTML = options.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  select.value = options.some(([v]) => v === current) ? current : 'all';
}

function renderFilterOptions() {
  setOptions($('flType'), [['all', 'Todas modalidades'], ...Object.entries(TYPES).map(([k, t]) => [k, t.label])]);
  const type = $('flType').value;
  const focus = type === 'all' ? Object.values(TYPES).flatMap((t) => t.focus) : TYPES[type].focus;
  setOptions($('flFocus'), [['all', 'Todos os focos'], ...focus.map((f) => [f, f])]);
  const tags = [...new Set(state.workouts.flatMap((w) => w.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  // Prefixo evita conflito entre uma tag chamada "all" e a opção geral
  setOptions($('flTag'), [['all', 'Todas as tags'], ...tags.map((t) => [`#${t}`, `#${t}`])]);
}

function renderHistory() {
  renderFilterOptions();
  const type = $('flType').value, focus = $('flFocus').value, period = $('flPeriod').value, tag = $('flTag').value;
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = plain($('flSearch').value.trim());
  const since = period === 'all' ? '' : addDays(dateKey(), -(Number(period) - 1));
  const list = state.workouts.filter((w) =>
    (type === 'all' || w.type === type) &&
    (focus === 'all' || w.focus.includes(focus)) &&
    (tag === 'all' || w.tags.includes(tag.slice(1))) &&
    w.date >= since &&
    (!query || plain([w.notes, ...w.tags, ...w.focus, TYPES[w.type].label].join(' ')).includes(query)));

  const minutes = list.reduce((s, w) => s + w.duration, 0);
  $('histCount').textContent = `${plural(list.length, 'sessão', 'sessões')} · ${minutes} min`;
  $('btnMore').hidden = list.length <= state.limit;
  $('historyList').innerHTML = list.length ? list.slice(0, state.limit).map((w) => {
    const extra = [];
    if (w.distance) extra.push(`${w.distance.toLocaleString('pt-BR')} km`, paceText(w.duration, w.distance));
    if (w.rounds) extra.push(`${w.rounds} tiros`);
    if (w.work !== null) extra.push(`${w.work}s esforço`);
    if (w.rest !== null) extra.push(`${w.rest}s pausa`);
    if (w.pain !== null) extra.push(`Dor ${w.pain}/10`);
    return `
    <li class="rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="flex items-start gap-3">
        <span class="mt-0.5 text-accent">${icon(TYPES[w.type].icon)}</span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold">${TYPES[w.type].label} · ${fmtDate(w.date)}</p>
          <p class="text-xs text-slate-400">${w.duration} min · PSE ${w.pse} · ${w.duration * w.pse} UA · <span class="text-accent font-semibold">+${workoutXP(w)} XP</span></p>
        </div>
        <button type="button" data-edit="${esc(w.id)}" class="p-2 rounded-lg text-slate-400 hover:bg-slate-800" aria-label="Editar treino">${icon('pencil', 'w-4 h-4')}</button>
        <button type="button" data-delete="${esc(w.id)}" class="p-2 rounded-lg text-red-400 hover:bg-red-500/10" aria-label="Excluir treino">${icon('trash-2', 'w-4 h-4')}</button>
      </div>
      <div class="mt-2 flex flex-wrap gap-1">
        ${w.focus.map((f) => `<span class="text-[11px] rounded-full bg-accent/15 text-accent px-2 py-0.5">${esc(f)}</span>`).join('')}
        ${w.tags.map((t) => `<button type="button" data-filter-tag="${esc(t)}" class="text-[11px] rounded-full bg-slate-800 text-slate-300 px-2 py-0.5">#${esc(t)}</button>`).join('')}
        <span class="text-[11px] rounded-full border border-slate-700 text-slate-500 px-2 py-0.5">${PHASES[w.phase].short}</span>
      </div>
      ${extra.length ? `<p class="mt-2 text-xs text-slate-400">${extra.join(' · ')}</p>` : ''}
      ${w.notes ? `<p class="mt-2 text-sm text-slate-300 whitespace-pre-wrap break-words">${esc(w.notes)}</p>` : ''}
    </li>`;
  }).join('') : `<li class="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">${state.workouts.length ? 'Nenhum treino corresponde aos filtros.' : 'Seu histórico aparecerá aqui após o primeiro treino.'}</li>`;
  refreshIcons();
}

async function deleteWorkout(id) {
  const w = state.workouts.find((x) => x.id === id);
  if (!w) return;
  const ok = await ask('Excluir treino?', `${TYPES[w.type].label} de ${fmtDate(w.date)}. O XP, o streak e o heatmap serão recalculados.`, [{ label: 'Excluir', value: 'yes', danger: true }]);
  if (!ok) return;
  try {
    await DB.delete('workouts', id);
    state.workouts = state.workouts.filter((x) => x.id !== id);
    if (state.editingId === id) resetForm();
    renderData();
    toast('Treino excluído.');
  } catch (err) {
    console.error(err);
    toast('Não foi possível excluir.');
  }
}
