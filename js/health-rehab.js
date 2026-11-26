'use strict';

/* ================= Saúde: protocolo de retorno ================= */
const activeRehab = () => state.rehab.find((r) => r.status === 'active');
const daysBetween = (from, to) => Math.round((parseKey(to) - parseKey(from)) / 86400000);

function resetRehabForm() {
  $('rehabForm').reset();
  $('rDate').max = dateKey();
  $('rDate').value = dateKey();
}

async function startRehab() {
  if (activeRehab() || !validDate($('rDate').value)) return;
  const record = normalizeRehab({
    id: uid(), title: $('rTitle').value, region: $('rRegion').value, side: $('rSide').value,
    startDate: $('rDate').value, stage: 0, status: 'active'
  });
  if (!record) return toast('Verifique os campos.');
  if (!await saveHealth('rehab', record)) return;
  resetRehabForm();
  toast('Protocolo iniciado.');
  if (state.phase !== 'injured') {
    const ok = await ask('Mudar a fase para "Com Lesão"?', 'Os treinos passam a pedir o nível de dor.', [{ label: 'Mudar fase', value: 'yes' }]);
    if (ok) await setPhase('injured');
  }
}

/* Fila para que toques rápidos não se sobrescrevam */
let rehabQueue = Promise.resolve();
function toggleCriterion(index) {
  rehabQueue = rehabQueue.then(async () => {
    const r = activeRehab();
    if (!r) return;
    const checks = r.checks.map((list) => [...list]);
    checks[r.stage][index] = !checks[r.stage][index];
    if (!await saveHealth('rehab', { ...r, checks })) return;
    const button = document.querySelector(`[data-rehab-check="${index}"]`);
    if (button) button.focus({ preventScroll: true });
  });
}

async function rehabAction(action) {
  await rehabQueue;
  const r = activeRehab();
  if (!r) return;
  const last = r.stage === REHAB_STAGES.length - 1;
  const complete = r.checks[r.stage].every(Boolean);
  let changes;
  if (action === 'next' && complete && !last) {
    const ok = await ask('Avançar de etapa?', `Próxima: ${REHAB_STAGES[r.stage + 1].name}. Avance somente com a orientação do profissional que acompanha você.`, [{ label: 'Avançar', value: 'yes' }]);
    if (ok) changes = { stage: r.stage + 1 };
  } else if (action === 'back' && r.stage > 0) {
    changes = { stage: r.stage - 1 };
  } else if (action === 'finish' && complete && last) {
    const ok = await ask('Concluir o retorno?', 'Confirme que houve liberação do médico ou fisioterapeuta.', [{ label: 'Fui liberado', value: 'yes' }]);
    if (ok) changes = { status: 'done', endDate: dateKey() };
  } else if (action === 'close') {
    const ok = await ask('Encerrar sem concluir?', 'O protocolo vai para o histórico.', [{ label: 'Encerrar', value: 'yes', danger: true }]);
    if (ok) changes = { status: 'closed', endDate: dateKey() };
  }
  const current = activeRehab();
  if (!changes || !current || current.id !== r.id) return;
  if (!await saveHealth('rehab', { ...current, ...changes })) return;
  if (changes.status === 'done' && state.phase === 'injured') {
    const phase = await ask('Bem-vindo de volta!', 'Para qual fase o app deve mudar?', [{ label: 'Fora de Temporada', value: 'offseason' }, { label: 'Temporada', value: 'season' }]);
    if (phase) await setPhase(phase);
  }
}

function deleteRehab(id) {
  return removeHealth('rehab', id, 'Excluir protocolo?', 'Ele sairá do histórico.');
}

function renderRehab() {
  const r = activeRehab();
  $('rehabForm').hidden = !!r;
  if (!r) $('rehabActive').innerHTML = '';
  else {
    const stage = REHAB_STAGES[r.stage];
    const done = r.checks[r.stage].filter(Boolean).length;
    const complete = done === stage.criteria.length;
    const last = r.stage === REHAB_STAGES.length - 1;
    const days = Math.max(0, daysBetween(r.startDate, dateKey()));
    $('rehabActive').innerHTML = `
      <article class="card">
        <h2 class="font-bold text-lg break-words">${esc(r.title || r.region)}</h2>
        <p class="text-sm text-slate-400">${esc(r.region)} · ${esc(r.side)} · lesão em ${fmtDate(r.startDate)} · ${plural(days, 'dia', 'dias')}</p>
        <ol class="mt-4 grid grid-cols-6 gap-1" aria-label="Etapas">
          ${REHAB_STAGES.map((s, i) => `<li class="h-2 rounded-full ${i < r.stage ? 'bg-accent' : i === r.stage ? 'bg-accent/50' : 'bg-slate-800'}" title="${i + 1}. ${s.name}" ${i === r.stage ? 'aria-current="step"' : ''}><span class="sr-only">${i + 1}. ${s.name}</span></li>`).join('')}
        </ol>
      </article>
      <article class="card">
        <div class="flex items-start justify-between gap-3 mb-3">
          <h3 class="font-bold">Etapa ${r.stage + 1}: ${stage.name}</h3>
          <span class="shrink-0 text-sm text-slate-400">${done}/${stage.criteria.length}</span>
        </div>
        <div class="space-y-2">
          ${stage.criteria.map((c, i) => `
            <button type="button" data-rehab-check="${i}" aria-pressed="${r.checks[r.stage][i]}"
              class="w-full flex items-center gap-3 rounded-xl border p-3 text-left text-sm ${r.checks[r.stage][i] ? 'border-accent bg-accent/10' : 'border-slate-700 hover:bg-slate-800'}">
              <span class="h-6 w-6 shrink-0 rounded-md grid place-items-center ${r.checks[r.stage][i] ? 'bg-accent text-slate-950' : 'bg-slate-800'}">${r.checks[r.stage][i] ? icon('check', 'w-4 h-4') : ''}</span>
              <span>${c}</span>
            </button>`).join('')}
        </div>
        <div class="mt-4 flex flex-wrap gap-2">
          <button type="button" data-rehab-action="${last ? 'finish' : 'next'}" ${complete ? '' : 'disabled'} class="rounded-xl bg-accent text-slate-950 font-bold px-4 py-2 text-sm disabled:opacity-40">${last ? 'Concluir retorno' : 'Avançar etapa'}</button>
          ${r.stage > 0 ? '<button type="button" data-rehab-action="back" class="rounded-xl border border-slate-700 px-4 py-2 text-sm">Voltar etapa</button>' : ''}
          <button type="button" data-rehab-action="close" class="ml-auto text-sm text-red-400 underline">Encerrar sem concluir</button>
        </div>
        ${complete ? '' : '<p class="mt-2 text-xs text-slate-500">Marque todos os critérios para avançar. Se a dor ou o inchaço voltarem, volte uma etapa e avise o profissional.</p>'}
      </article>`;
  }
  const past = state.rehab.filter((x) => x !== r);
  const labels = { done: 'Concluído', closed: 'Encerrado', active: 'Em aberto' };
  $('rehabHistoryCard').hidden = !past.length;
  $('rehabHistory').innerHTML = past.map((x) => `
    <li class="flex items-center gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="min-w-0 flex-1">
        <p class="text-sm font-bold break-words">${esc(x.title || x.region)}</p>
        <p class="text-xs text-slate-400">${labels[x.status]} · ${fmtDate(x.startDate)}${x.endDate ? ` a ${fmtDate(x.endDate)}` : ''} · etapa ${x.stage + 1}/${REHAB_STAGES.length}</p>
      </div>
      ${deleteButton('data-rehab-delete', x.id, 'Excluir protocolo')}
    </li>`).join('');
}

function bindRehabEvents() {
  onSubmit('rehabForm', startRehab);
}
