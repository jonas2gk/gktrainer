'use strict';

/* ================= Saúde: diário de dor ================= */

/* Junta o diário com a dor anotada nos treinos */
function painPoints() {
  return [
    ...state.pain.map((p) => ({ date: p.date, level: p.level, label: p.region })),
    ...state.workouts.filter((w) => w.pain !== null).map((w) => ({ date: w.date, level: w.pain, label: `Treino de ${TYPES[w.type].label}` }))
  ];
}

function resetPainForm() {
  $('painForm').reset();
  state.painEditingId = null;
  $('pDate').max = dateKey();
  $('pDate').value = dateKey();
  $('painFormTitle').textContent = 'Registrar dor';
  $('painSaveLabel').textContent = 'Salvar registro';
  $('btnCancelPain').hidden = true;
  updatePainPreview();
}

function updatePainPreview() {
  const level = Number($('pLevel').value);
  $('pLevelOut').textContent = `${level}/10`;
  $('painAlert').hidden = level < 7;
}

function editPain(id) {
  const p = state.pain.find((x) => x.id === id);
  if (!p) return;
  resetPainForm();
  state.painEditingId = id;
  Object.entries({ pDate: p.date, pSide: p.side, pRegion: p.region, pLevel: p.level, pMoment: p.moment, pNotes: p.notes })
    .forEach(([k, v]) => { $(k).value = v; });
  $('painFormTitle').textContent = 'Editar registro';
  $('painSaveLabel').textContent = 'Salvar alterações';
  $('btnCancelPain').hidden = false;
  updatePainPreview();
  $('painForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function savePain() {
  if (!validDate($('pDate').value)) return;
  const previous = state.pain.find((p) => p.id === state.painEditingId);
  const record = normalizePain({
    id: previous ? previous.id : uid(), createdAt: previous ? previous.createdAt : Date.now(),
    date: $('pDate').value, side: $('pSide').value, region: $('pRegion').value,
    level: $('pLevel').value, moment: $('pMoment').value, notes: $('pNotes').value
  });
  if (!record) return toast('Verifique os campos.');
  if (!await saveHealth('pain', record)) return;
  resetPainForm();
  toast(previous ? 'Registro atualizado.' : 'Dor registrada.');
}

async function deletePain(id) {
  const p = state.pain.find((x) => x.id === id);
  if (!p) return;
  const removed = await removeHealth('pain', id, 'Excluir registro de dor?', `${p.region}, ${p.level}/10 em ${fmtDate(p.date)}.`);
  if (removed && state.painEditingId === id) resetPainForm();
}

function painOfDay(key) {
  const region = $('painFilter').value;
  const points = region === 'all' ? painPoints() : state.pain.filter((p) => p.region === region).map((p) => ({ date: p.date, level: p.level, label: p.region }));
  return points.filter((p) => p.date === key);
}

function showPainDay(key) {
  const points = painOfDay(key);
  $('painDetail').textContent = `${fmtDate(key)}: ${points.length ? points.map((p) => `${p.label} ${p.level}/10`).join(' · ') : 'sem registro'}.`;
}

function renderPainChart() {
  const today = dateKey();
  const start = addDays(today, -29);
  let bars = '';
  for (let i = 0; i < 30; i++) {
    const key = addDays(start, i);
    const points = painOfDay(key);
    const max = points.length ? Math.max(...points.map((p) => p.level)) : null;
    const label = `${fmtDate(key)}: ${max === null ? 'sem registro' : `dor ${max} de 10`}`;
    // Dor zero registrada aparece como um traço, diferente de dia sem registro
    bars += `<button type="button" data-pain-day="${key}" class="flex-1 min-w-0 h-full flex items-end" title="${label}" aria-label="${label}">
      ${max === null ? '' : `<span class="block w-full rounded-t ${max >= 7 ? 'bg-red-500' : 'bg-accent'}" style="height:${Math.max(max * 10, 3)}%"></span>`}</button>`;
  }
  $('painChart').innerHTML = bars;
  $('painChartStart').textContent = fmtDate(start, { day: '2-digit', month: 'short' });
  $('painChartNote').textContent = `${$('painFilter').value === 'all' ? 'Inclui a dor anotada nos treinos.' : 'Somente registros do diário nesta região.'} Vermelho: 7 ou mais. Toque em um dia para ver os detalhes.`;
  $('painDetail').textContent = '';
}

function renderPain() {
  renderPainChart();
  const region = $('painFilter').value;
  const list = state.pain.filter((p) => region === 'all' || p.region === region);
  $('btnMorePain').hidden = list.length <= state.painLimit;
  $('painList').innerHTML = list.length ? list.slice(0, state.painLimit).map((p) => `
    <li class="flex items-start gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3">
      <span class="h-10 w-10 shrink-0 rounded-lg grid place-items-center font-black ${p.level >= 7 ? 'bg-red-500/20 text-red-300' : 'bg-accent/15 text-accent'}">${p.level}</span>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-bold">${esc(p.region)} · ${esc(p.side)}</p>
        <p class="text-xs text-slate-400">${fmtDate(p.date)} · ${esc(p.moment)}</p>
        ${p.notes ? `<p class="mt-1 text-sm text-slate-300 whitespace-pre-wrap break-words">${esc(p.notes)}</p>` : ''}
      </div>
      <button type="button" data-pain-edit="${esc(p.id)}" class="p-2 rounded-lg text-slate-400 hover:bg-slate-800" aria-label="Editar registro">${icon('pencil', 'w-4 h-4')}</button>
      ${deleteButton('data-pain-delete', p.id, 'Excluir registro')}
    </li>`).join('') : emptyItem(state.pain.length ? 'Nenhum registro nesta região.' : 'Nenhuma dor registrada.');
}

function bindPainEvents() {
  onSubmit('painForm', savePain);
  $('pLevel').addEventListener('input', updatePainPreview);
  $('btnCancelPain').addEventListener('click', resetPainForm);
  $('painFilter').addEventListener('change', () => { state.painLimit = 10; renderPain(); refreshIcons(); });
  $('btnMorePain').addEventListener('click', () => { state.painLimit += 10; renderPain(); refreshIcons(); });
}
