'use strict';

/* ================= Renderização: dashboard ================= */
function renderDashboard() {
  const days = buildDayIndex();
  const today = dateKey();
  const streak = calcStreak(days);
  const xp = totalXP(days);
  const lvl = calcLevel(xp);
  const pct = Math.round((lvl.into / lvl.need) * 100);

  $('streakNow').textContent = streak.current;
  $('streakBest').textContent = plural(streak.best, 'dia', 'dias');
  $('streakUnit').textContent = streak.current === 1 ? 'dia' : 'dias';
  $('streakMsg').textContent = streak.todayActive ? 'Hoje já está garantido. Boa!' :
    streak.current ? 'Registre um treino ou mobilidade hoje para manter a sequência.' : 'Comece uma nova sequência hoje.';
  $('levelNum').textContent = lvl.level;
  $('levelTitle').textContent = lvl.title;
  $('xpBar').style.width = `${pct}%`;
  $('xpProgress').setAttribute('aria-valuenow', pct);
  $('xpLevelText').textContent = `${lvl.into} / ${lvl.need} XP para o nível ${lvl.level + 1}`;
  $('xpTotalText').textContent = `${xp.toLocaleString('pt-BR')} XP total`;

  renderChecklist(days.get(today));
  renderHeatmap(days);
  renderWeek();
  renderRecent();
}

function renderChecklist(day) {
  const done = day ? day.done : {};
  const trained = !!(day && day.workouts.length);
  $('checkCount').textContent = `${day ? day.count : 0}/4`;
  $('checklist').innerHTML = CHECK_ITEMS.map((i) => {
    const on = !!done[i.key];
    const auto = i.key === 'training' && trained;
    return `
      <button type="button" data-check="${i.key}" aria-pressed="${on}" ${auto ? 'data-auto="1"' : ''}
        class="flex items-center gap-3 rounded-xl border p-3 text-left ${on ? 'border-accent bg-accent/10' : 'border-slate-700 hover:bg-slate-800'}">
        <span class="h-7 w-7 shrink-0 rounded-lg grid place-items-center ${on ? 'bg-accent text-slate-950' : 'bg-slate-800 text-slate-400'}">${icon(on ? 'check' : i.icon, 'w-4 h-4')}</span>
        <span class="min-w-0"><span class="block text-sm font-semibold">${i.label}</span>
        <span class="block text-[11px] text-slate-500">${auto ? 'Automático' : on ? 'Feito · +10 XP' : 'Pendente'}</span></span>
      </button>`;
  }).join('');
}

const heatLevel = (v) => v <= 0 ? 0 : v < 30 ? 1 : v < 60 ? 2 : v < 100 ? 3 : 4;

function renderHeatmap(days) {
  const today = dateKey();
  const start = addDays(today, -89);
  const offset = parseKey(start).getDay();
  const weeks = Math.ceil((offset + 90) / 7);
  const cols = `1.75rem repeat(${weeks}, minmax(0, 1fr))`;
  const weekday = ['', 'Seg', '', 'Qua', '', 'Sex', ''];
  let cells = '';
  let activeCount = 0, minutes = 0;

  for (let row = 0; row < 7; row++) {
    cells += `<span class="text-[10px] text-slate-500 self-center">${weekday[row]}</span>`;
    for (let col = 0; col < weeks; col++) {
      const index = col * 7 + row - offset;
      if (index < 0 || index > 89) { cells += '<span></span>'; continue; }
      const key = addDays(start, index);
      const d = days.get(key);
      if (d && d.active) activeCount++;
      if (d) minutes += d.minutes;
      const label = `${fmtDate(key)}: volume ${d ? d.volume : 0}`;
      cells += `<button type="button" data-day="${key}" class="heat h${heatLevel(d ? d.volume : 0)} ${state.selectedDay === key ? 'selected' : ''}" title="${label}" aria-label="${label}"></button>`;
    }
  }
  $('heatmap').style.gridTemplateColumns = cols;
  $('heatmap').innerHTML = cells;

  let months = '<span></span>', last = -1;
  for (let col = 0; col < weeks; col++) {
    const key = addDays(start, Math.max(0, col * 7 - offset));
    const m = parseKey(key).getMonth();
    // Evita rótulos sobrepostos quando a primeira coluna é o fim de um mês
    const crowded = col === 0 && parseKey(addDays(key, 14)).getMonth() !== m;
    months += `<span class="whitespace-nowrap">${m !== last && !crowded ? fmtDate(key, { month: 'short' }).replace('.', '') : ''}</span>`;
    last = m;
  }
  $('heatMonths').style.gridTemplateColumns = cols;
  $('heatMonths').innerHTML = months;
  $('heatSummary').textContent = `${plural(activeCount, 'dia ativo', 'dias ativos')} · ${minutes.toLocaleString('pt-BR')} min`;

  const sel = state.selectedDay && state.selectedDay >= start ? state.selectedDay : today;
  const d = days.get(sel);
  const checks = d ? CHECK_ITEMS.filter((i) => d.done[i.key]).map((i) => i.label).join(', ') : '';
  $('heatDetail').textContent = `${fmtDate(sel)}: ${d ? `${plural(d.workouts.length, 'treino', 'treinos')}, ${d.minutes} min, volume ${d.volume}, ${d.xp} XP${checks ? ` (${checks})` : ''}` : 'sem atividade registrada'}.`;
}

function renderWeek() {
  const today = dateKey();
  const since = addDays(today, -6);
  const week = state.workouts.filter((w) => w.date >= since && w.date <= today);
  const minutes = week.reduce((s, w) => s + w.duration, 0);
  const load = week.reduce((s, w) => s + w.duration * w.pse, 0);
  const avg = week.length ? (week.reduce((s, w) => s + w.pse, 0) / week.length).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—';
  $('weekStats').innerHTML = [['Sessões', week.length], ['Minutos', minutes], ['PSE média', avg], ['Carga (UA)', load.toLocaleString('pt-BR')]]
    .map(([k, v]) => `<div class="rounded-xl bg-slate-950 border border-slate-800 p-3"><p class="text-xs text-slate-500">${k}</p><p class="text-2xl font-black">${v}</p></div>`).join('');
  $('weekSplit').innerHTML = Object.entries(TYPES).map(([key, t]) => {
    const m = week.filter((w) => w.type === key).reduce((s, w) => s + w.duration, 0);
    const pct = minutes ? Math.round((m / minutes) * 100) : 0;
    return `<div><div class="flex justify-between text-xs mb-1"><span>${t.label}</span><span class="text-slate-400">${m} min · ${pct}%</span></div>
      <div class="h-2 rounded-full bg-slate-800"><div class="bar h-full rounded-full bg-accent" style="width:${pct}%"></div></div></div>`;
  }).join('');
}

function renderRecent() {
  const items = state.workouts.slice(0, 5);
  $('recentList').innerHTML = items.length ? items.map((w) => `
    <li class="flex items-center gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3">
      <span class="text-accent">${icon(TYPES[w.type].icon)}</span>
      <span class="min-w-0 flex-1"><span class="block text-sm font-semibold truncate">${esc(w.focus.join(', ') || TYPES[w.type].label)}</span>
      <span class="block text-xs text-slate-500">${fmtDate(w.date)} · ${w.duration} min · PSE ${w.pse}</span></span>
      <span class="text-xs font-bold text-accent">+${workoutXP(w)} XP</span>
    </li>`).join('') : '<li class="text-sm text-slate-500">Nenhum treino registrado ainda.</li>';
}
