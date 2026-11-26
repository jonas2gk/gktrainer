'use strict';

/* ================= Saúde: base compartilhada ================= */
const optionList = (values) => values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
const decimal = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const emptyItem = (msg) => `<li class="rounded-xl border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">${msg}</li>`;
const deleteButton = (attr, id, label) => `<button type="button" ${attr}="${esc(id)}" class="p-2 rounded-lg text-red-400 hover:bg-red-500/10" aria-label="${label}">${icon('trash-2', 'w-4 h-4')}</button>`;

function setupHealth() {
  ['pRegion', 'rRegion'].forEach((id) => { $(id).innerHTML = optionList(BODY_REGIONS); });
  ['pSide', 'rSide'].forEach((id) => { $(id).innerHTML = optionList(BODY_SIDES); });
  $('pMoment').innerHTML = optionList(PAIN_MOMENTS);
  $('painFilter').innerHTML = '<option value="all">Todas as regiões</option>' + optionList(BODY_REGIONS);
  setupSleep();
  setupTests();
  resetHealthForms();
}

function resetHealthForms() {
  resetPainForm();
  resetRehabForm();
  resetSleepForm();
  resetTestForm();
}

/* Na virada do dia, leva para hoje os campos que estavam em "hoje" */
function rollHealthDates(previous, today) {
  ['pDate', 'rDate', 'sDate', 'mDate'].forEach((id) => {
    const input = $(id);
    input.max = today;
    if (input.value !== previous || (id === 'pDate' && state.painEditingId)) return;
    input.value = today;
    if (id === 'sDate') fillSleepForm();
  });
}

function validDate(key) {
  if (isDateKey(key) && key <= dateKey()) return true;
  toast('Informe uma data válida, até hoje.');
  return false;
}

/* Grava no banco, atualiza o estado e redesenha. Retorna true se deu certo. */
async function saveHealth(store, record) {
  try {
    await DB.put(store, record);
    const key = store === 'sleep' ? 'date' : 'id';
    setHealthState(store, healthRecords(store).filter((r) => r[key] !== record[key]).concat(record));
    renderHealth();
    refreshIcons();
    return true;
  } catch (err) {
    console.error(err);
    toast('Não foi possível salvar. Tente novamente.');
    return false;
  }
}

async function removeHealth(store, id, title, description) {
  const ok = await ask(title, description, [{ label: 'Excluir', value: 'yes', danger: true }]);
  if (!ok) return false;
  try {
    await DB.delete(store, id);
    const key = store === 'sleep' ? 'date' : 'id';
    setHealthState(store, healthRecords(store).filter((r) => r[key] !== id));
    renderHealth();
    refreshIcons();
    toast('Registro excluído.');
    return true;
  } catch (err) {
    console.error(err);
    toast('Não foi possível excluir.');
    return false;
  }
}

/* Evita envio duplicado por toque repetido */
function onSubmit(formId, handler) {
  $(formId).addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.target.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    try { await handler(); } finally { button.disabled = false; }
  });
}

function renderHealthTabs() {
  $('healthTabs').innerHTML = HEALTH_TABS.map((t) => `
    <button type="button" role="tab" aria-selected="${state.healthTab === t.id}" aria-controls="health-${t.id}" aria-label="${t.label}" data-health-tab="${t.id}"
      class="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-lg py-2 text-[11px] sm:text-sm font-semibold ${state.healthTab === t.id ? 'bg-accent text-slate-950' : 'text-slate-400 hover:bg-slate-800'}">
      ${icon(t.icon, 'w-4 h-4')}<span class="sm:hidden">${t.short}</span><span class="hidden sm:inline">${t.label}</span>
    </button>`).join('');
  document.querySelectorAll('.health-panel').forEach((p) => { p.hidden = p.id !== `health-${state.healthTab}`; });
}

function renderHealthSummary() {
  const since = addDays(dateKey(), -6);
  const pains = painPoints().filter((p) => p.date >= since && p.date <= dateKey());
  const nights = Object.values(state.sleep).filter((s) => s.date >= since && s.date <= dateKey());
  const rehab = activeRehab();
  const lastTest = state.mobility[0];
  const average = (list, fn) => list.reduce((sum, x) => sum + fn(x), 0) / list.length;
  const cards = [
    ['Dor máx. · 7 dias', pains.length ? `${Math.max(...pains.map((p) => p.level))}/10` : '—', pains.length ? plural(pains.length, 'registro', 'registros') : 'Sem registros'],
    ['Sono médio · 7 dias', nights.length ? `${decimal(average(nights, (s) => s.hours))} h` : '—', nights.length ? `Recuperação ${Math.round(average(nights, recoveryScore))}/100` : 'Sem registros'],
    ['Retorno', rehab ? `Etapa ${rehab.stage + 1}/${REHAB_STAGES.length}` : '—', rehab ? REHAB_STAGES[rehab.stage].name : 'Nenhum protocolo ativo'],
    ['Último teste', lastTest ? fmtDate(lastTest.date, { day: '2-digit', month: 'short' }) : '—', lastTest ? MOBILITY_TESTS[lastTest.test].label : 'Sem registros']
  ];
  $('healthSummary').innerHTML = cards.map(([label, value, hint]) => `
    <div class="card !p-3 min-w-0"><p class="text-xs text-slate-500">${label}</p><p class="text-2xl font-black">${value}</p><p class="text-xs text-slate-400 truncate">${esc(hint)}</p></div>`).join('');
}

function renderHealth() {
  renderHealthTabs();
  renderHealthSummary();
  renderPain();
  renderRehab();
  renderSleep();
  renderTests();
}

function bindHealthEvents() {
  $('view-saude').addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (d.healthTab) { state.healthTab = d.healthTab; renderHealthTabs(); refreshIcons(); }
    else if (d.painDay) showPainDay(d.painDay);
    else if (d.painEdit) editPain(d.painEdit);
    else if (d.painDelete) deletePain(d.painDelete);
    else if (d.rehabAction) rehabAction(d.rehabAction);
    else if (d.rehabCheck) toggleCriterion(Number(d.rehabCheck));
    else if (d.rehabDelete) deleteRehab(d.rehabDelete);
    else if (d.sleepEdit) editSleep(d.sleepEdit);
    else if (d.sleepDelete) deleteSleep(d.sleepDelete);
    else if (d.testDelete) deleteTest(d.testDelete);
  });
  bindPainEvents();
  bindRehabEvents();
  bindSleepEvents();
  bindTestEvents();
}
