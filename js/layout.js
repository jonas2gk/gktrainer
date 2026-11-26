'use strict';

/* ================= Renderização: geral ================= */
function renderNav() {
  const btn = (v, mobile) => `
    <button type="button" data-go="${v.id}" ${state.view === v.id ? 'aria-current="page"' : ''}
      class="nav-btn rounded-xl ${mobile ? 'min-w-0 flex flex-col items-center gap-0.5 py-2 text-[10px]' : 'flex items-center gap-3 px-3 py-2.5 text-sm text-left'} font-semibold">
      ${icon(v.icon)}<span class="${mobile ? 'truncate max-w-full' : ''}">${mobile ? v.short : v.label}</span>
    </button>`;
  $('sideNav').innerHTML = VIEWS.map((v) => btn(v, false)).join('');
  $('bottomNav').innerHTML = VIEWS.map((v) => btn(v, true)).join('');
}

function renderPhase() {
  const p = PHASES[state.phase];
  document.body.dataset.phase = state.phase;
  $('phaseBadge').textContent = p.label;
  $('phaseSelector').innerHTML = Object.entries(PHASES).map(([key, v]) => `
    <button type="button" data-phase-key="${key}" aria-pressed="${state.phase === key}"
      class="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] sm:text-xs font-semibold leading-tight ${state.phase === key ? 'bg-accent text-slate-950' : 'text-slate-400 hover:bg-slate-800'}">
      ${icon(v.icon, 'w-4 h-4 shrink-0')}<span>${v.label}</span>
    </button>`).join('');
  $('phaseBanner').innerHTML = `${icon(p.icon, 'w-5 h-5 shrink-0 text-accent')}<p><strong class="text-accent">${p.label}.</strong> ${p.tip}</p>`;
  $('painWrap').hidden = state.phase !== 'injured' && $('fPain').value === '';
}

function renderPlaceholders() {
  VIEWS.filter((v) => v.modules).forEach((v) => {
    $(`view-${v.id}`).innerHTML = `
      <div class="card mb-4 flex items-center gap-4">
        <div class="h-12 w-12 shrink-0 rounded-xl bg-accent/15 text-accent grid place-items-center">${icon(v.icon, 'w-6 h-6')}</div>
        <div><h2 class="font-bold text-lg">${v.label}</h2><p class="text-sm text-slate-400">${v.desc}</p></div>
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        ${v.modules.map((m) => `
          <article class="card border-dashed">
            <div class="flex items-start justify-between gap-2">
              <h3 class="font-semibold">${m}</h3>
              <span class="shrink-0 text-[10px] font-bold uppercase rounded-full bg-slate-800 text-slate-400 px-2 py-1">Em breve</span>
            </div>
            <div class="mt-4 space-y-2" aria-hidden="true">
              <div class="h-3 w-3/4 rounded bg-slate-800"></div><div class="h-3 w-1/2 rounded bg-slate-800"></div><div class="h-16 rounded-xl bg-slate-800/60"></div>
            </div>
          </article>`).join('')}
      </div>`;
  });
}
