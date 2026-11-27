'use strict';

/* ================= Nutrição ================= */
const intakeOf = (date = dateKey()) => state.intake[date] || normalizeIntake({ date });
const liters = (ml) => `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`;
const editButton = (attr, id, label) => `<button type="button" ${attr}="${esc(id)}" class="p-2 rounded-lg text-slate-400 hover:bg-slate-800" aria-label="${esc(label)}">${icon('pencil', 'w-4 h-4')}</button>`;
const checkBox = (attr, id, on, name) => `
  <button type="button" ${attr}="${esc(id)}" aria-pressed="${on}" aria-label="Marcar ${esc(name)}"
    class="h-10 w-10 shrink-0 rounded-lg grid place-items-center border ${on ? 'bg-accent border-accent text-slate-950' : 'border-slate-700 text-slate-600'}">${icon('check', 'w-5 h-5')}</button>`;

/* Usa a mesma fila do checklist: água e creatina alteram o mesmo registro diário */
function queueNutrition(fn) {
  checkQueue = checkQueue.then(fn).catch((err) => { console.error(err); toast('Não foi possível salvar. Tente novamente.'); });
  return checkQueue;
}

function redrawNutrition() {
  // Devolve o foco ao botão recriado, para quem navega pelo teclado
  const el = document.activeElement;
  const attr = el && ['data-supp', 'data-meal', 'data-creatine'].find((a) => el.hasAttribute(a));
  const value = attr && el.getAttribute(attr);
  renderNutrition();
  refreshIcons();
  if (!attr) return;
  const again = [...$('view-nutricao').querySelectorAll(`[${attr}]`)].find((b) => b.getAttribute(attr) === value);
  if (again) again.focus({ preventScroll: true });
}

async function putNutrition(store, record) {
  await DB.put(store, record);
  const key = keyOf(store);
  setStoreState(store, storeRecords(store).filter((r) => r[key] !== record[key]).concat(record));
}

/* Marca "Água" no checklist ao alcançar a meta e desmarca se voltar a ficar abaixo.
   Uma marcação manual feita antes de atingir a meta é preservada. */
async function syncWaterCheck(date, wasMet, isMet) {
  if (wasMet === isMet) return;
  const next = { ...(state.daily[date] || normalizeDaily({ date })), water: isMet };
  await DB.put('daily', next);
  state.daily[date] = next;
}

function addWater(amount) {
  queueNutrition(async () => {
    const date = dateKey();
    const now = intakeOf(date);
    const water = Math.min(20000, Math.max(0, now.water + amount));
    if (water === now.water) return;
    const wasMet = now.water >= state.waterGoal;
    await putNutrition('intake', { ...now, water });
    await syncWaterCheck(date, wasMet, water >= state.waterGoal);
    renderDashboard();
    redrawNutrition();
    if (!wasMet && water >= state.waterGoal) toast('Meta de água atingida!');
  });
}

function saveWaterGoal() {
  const goal = numberIn($('wGoal').value, 500, 10000);
  if (goal === null) return toast('A meta deve ficar entre 500 e 10.000 ml.');
  $('wGoal').blur();
  queueNutrition(async () => {
    const date = dateKey();
    const { water } = intakeOf(date);
    const wasMet = water >= state.waterGoal;
    const value = Math.round(goal);
    await DB.put('settings', { key: 'waterGoal', value });
    state.waterGoal = value;
    await syncWaterCheck(date, wasMet, water >= value);
    renderDashboard();
    redrawNutrition();
    toast('Meta de água salva.');
  });
}

/* Marca ou desmarca um suplemento ou refeição no dia */
function toggleIntake(field, id) {
  queueNutrition(async () => {
    const now = intakeOf();
    const list = now[field].includes(id) ? now[field].filter((x) => x !== id) : [...now[field], id];
    await putNutrition('intake', { ...now, [field]: list });
    redrawNutrition();
  });
}

async function deleteNutrition(store, id, title, description) {
  const ok = await ask(title, description, [{ label: 'Excluir', value: 'yes', danger: true }]);
  if (!ok) return false;
  try {
    await DB.delete(store, id);
    setStoreState(store, storeRecords(store).filter((r) => r[keyOf(store)] !== id));
    redrawNutrition();
    toast('Registro excluído.');
    return true;
  } catch (err) {
    console.error(err);
    toast('Não foi possível excluir.');
    return false;
  }
}

/* ---------- Suplementos ---------- */
function resetSuppForm() {
  $('suppForm').reset();
  state.suppEditingId = null;
  $('suppFormTitle').textContent = 'Novo suplemento';
  $('suppSaveLabel').textContent = 'Adicionar';
  $('btnCancelSupp').hidden = true;
}

function editSupplement(id) {
  const s = state.supplements.find((x) => x.id === id);
  if (!s) return;
  state.suppEditingId = id;
  $('nsName').value = s.name; $('nsDose').value = s.dose; $('nsTime').value = s.time;
  $('suppFormTitle').textContent = 'Editar suplemento';
  $('suppSaveLabel').textContent = 'Salvar alterações';
  $('btnCancelSupp').hidden = false;
  $('suppForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function saveSupplement() {
  const previous = state.supplements.find((s) => s.id === state.suppEditingId);
  const record = normalizeSupplement({
    id: previous ? previous.id : uid(), createdAt: previous ? previous.createdAt : Date.now(),
    name: $('nsName').value, dose: $('nsDose').value, time: $('nsTime').value
  });
  if (!record) return toast('Informe o nome do suplemento.');
  await queueNutrition(async () => {
    await putNutrition('supplements', record);
    resetSuppForm();
    redrawNutrition();
    toast('Suplemento salvo.');
  });
}

/* ---------- Refeições ---------- */
function resetMealForm() {
  $('mealForm').reset();
  state.mealEditingId = null;
  $('mealFormTitle').textContent = 'Nova refeição';
  $('mealSaveLabel').textContent = 'Adicionar';
  $('btnCancelMeal').hidden = true;
}

function editMeal(id) {
  const m = state.meals.find((x) => x.id === id);
  if (!m) return;
  state.mealEditingId = id;
  $('nmMoment').value = m.moment; $('nmTitle').value = m.title; $('nmItems').value = m.items;
  $('mealFormTitle').textContent = 'Editar refeição';
  $('mealSaveLabel').textContent = 'Salvar alterações';
  $('btnCancelMeal').hidden = false;
  $('mealForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function saveMeal() {
  const previous = state.meals.find((m) => m.id === state.mealEditingId);
  const record = normalizeMeal({
    id: previous ? previous.id : uid(), createdAt: previous ? previous.createdAt : Date.now(),
    moment: $('nmMoment').value, title: $('nmTitle').value, items: $('nmItems').value
  });
  if (!record) return toast('Informe o nome da refeição.');
  await queueNutrition(async () => {
    await putNutrition('meals', record);
    resetMealForm();
    redrawNutrition();
    toast('Refeição salva.');
  });
}

function useMealTemplate() {
  queueNutrition(async () => {
    if (state.meals.length) return; // toque repetido não duplica o modelo
    for (const [i, m] of MEAL_TEMPLATE.entries()) {
      await putNutrition('meals', normalizeMeal({ ...m, id: uid(), createdAt: Date.now() + i }));
    }
    redrawNutrition();
    toast('Modelo adicionado. Edite como quiser.');
  });
}

/* ---------- Histórico corporal ---------- */
/* Se a data escolhida já tem medida, carrega-a para edição */
function fillBodyForm() {
  const b = state.body[$('bDate').value];
  $('bWeight').value = b ? b.weight : '';
  $('bFat').value = b && b.fat !== null ? b.fat : '';
  $('bWaist').value = b && b.waist !== null ? b.waist : '';
  $('bNotes').value = b ? b.notes : '';
  $('bodyFormTitle').textContent = b ? 'Editar medida' : 'Registrar medida';
  $('bodySaveLabel').textContent = b ? 'Salvar alterações' : 'Salvar medida';
}

function resetBodyForm() {
  $('bDate').max = dateKey();
  $('bDate').value = dateKey();
  fillBodyForm();
}

async function saveBody() {
  if (!validDate($('bDate').value)) return;
  // Campo opcional preenchido fora da faixa é avisado, não descartado em silêncio
  const invalid = [['bFat', 2, 70], ['bWaist', 30, 200]].some(([id, min, max]) =>
    $(id).validity.badInput || ($(id).value !== '' && numberIn($(id).value, min, max) === null));
  if (invalid) return toast('Verifique gordura (2 a 70%) e cintura (30 a 200 cm).');
  const record = normalizeBody({ date: $('bDate').value, weight: $('bWeight').value, fat: $('bFat').value, waist: $('bWaist').value, notes: $('bNotes').value });
  if (!record) return toast('Informe um peso entre 20 e 250 kg.');
  await queueNutrition(async () => {
    await putNutrition('body', record);
    fillBodyForm();
    redrawNutrition();
    toast('Medida salva.');
  });
}

async function deleteBody(date) {
  if (!state.body[date]) return;
  if (await deleteNutrition('body', date, 'Excluir medida?', `Registro de ${fmtDate(date)}.`) && $('bDate').value === date) fillBodyForm();
}

/* ---------- Renderização ---------- */
const bodyRecords = () => Object.values(state.body).sort((a, b) => a.date.localeCompare(b.date));

function renderNutritionTabs() {
  $('nutritionTabs').innerHTML = NUTRITION_TABS.map((t) => `
    <button type="button" role="tab" aria-selected="${state.nutritionTab === t.id}" aria-controls="nutrition-${t.id}" aria-label="${t.label}" data-nutrition-tab="${t.id}"
      class="min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-lg py-2 text-[11px] sm:text-sm font-semibold ${state.nutritionTab === t.id ? 'bg-accent text-slate-950' : 'text-slate-400 hover:bg-slate-800'}">
      ${icon(t.icon, 'w-4 h-4')}<span class="sm:hidden">${t.short}</span><span class="hidden sm:inline">${t.label}</span>
    </button>`).join('');
  document.querySelectorAll('.nutrition-panel').forEach((p) => { p.hidden = p.id !== `nutrition-${state.nutritionTab}`; });
}

const creatineDone = () => !!(state.daily[dateKey()] && state.daily[dateKey()].creatine);

function renderNutritionSummary() {
  const today = intakeOf();
  const supps = state.supplements.filter((s) => today.supplements.includes(s.id)).length + (creatineDone() ? 1 : 0);
  const meals = state.meals.filter((m) => today.meals.includes(m.id)).length;
  const last = bodyRecords().filter((b) => b.date <= dateKey()).pop();
  const cards = [
    ['Água hoje', liters(today.water), `Meta ${liters(state.waterGoal)}`],
    ['Suplementos', `${supps}/${state.supplements.length + 1}`, 'Tomados hoje'],
    ['Refeições de jogo', state.meals.length ? `${meals}/${state.meals.length}` : '—', state.meals.length ? 'Cumpridas hoje' : 'Sem roteiro'],
    ['Peso', last ? `${decimal(last.weight)} kg` : '—', last ? fmtDate(last.date) : 'Sem registros']
  ];
  $('nutritionSummary').innerHTML = cards.map(([label, value, hint]) => `
    <div class="card !p-3 min-w-0"><p class="text-xs text-slate-500">${label}</p><p class="text-2xl font-black">${value}</p><p class="text-xs text-slate-400 truncate">${hint}</p></div>`).join('');
}

function renderWater() {
  const today = dateKey();
  const goal = state.waterGoal;
  const { water } = intakeOf(today);
  const pct = Math.min(100, Math.round((water / goal) * 100));
  const marked = !!(state.daily[today] && state.daily[today].water);
  $('waterNow').textContent = liters(water);
  $('waterGoalText').textContent = `de ${liters(goal)}`;
  $('waterStatus').textContent = water >= goal ? 'Meta atingida.' : `Faltam ${liters(goal - water)}.${marked ? ' "Água" já está marcada no checklist.' : ''}`;
  $('waterBar').style.width = `${pct}%`;
  $('waterProgress').setAttribute('aria-valuenow', pct);
  if (document.activeElement !== $('wGoal')) $('wGoal').value = goal;

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  $('waterWeek').innerHTML = week.map((date) => {
    const ml = intakeOf(date).water;
    const label = `${fmtDate(date)}: ${liters(ml)}`;
    return `<div class="text-center" title="${label}" role="img" aria-label="${label}">
      <div class="h-28 flex items-end rounded-lg bg-slate-950 border border-slate-800 overflow-hidden"><div class="w-full ${ml >= goal ? 'bg-accent' : 'bg-accent/40'}" style="height:${Math.min(100, (ml / goal) * 100)}%"></div></div>
      <p class="mt-1 text-[10px] text-slate-500">${fmtDate(date, { weekday: 'short' }).replace('.', '')}</p></div>`;
  }).join('');
  const met = week.filter((d) => intakeOf(d).water >= goal).length;
  $('waterWeekNote').textContent = `Meta atual atingida em ${plural(met, 'dia', 'dias')} de 7.`;
}

function suppItem(attr, id, on, name, detail, buttons = '') {
  return `
    <li class="flex items-center gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3">
      ${checkBox(attr, id, on, name)}
      <div class="min-w-0 flex-1"><p class="text-sm font-bold break-words">${esc(name)}</p><p class="text-xs text-slate-400 break-words">${esc(detail)}</p></div>
      ${buttons}
    </li>`;
}

function renderSupplements() {
  const taken = intakeOf().supplements;
  const done = state.supplements.filter((s) => taken.includes(s.id)).length + (creatineDone() ? 1 : 0);
  $('suppCount').textContent = `${done}/${state.supplements.length + 1} tomados`;
  $('suppList').innerHTML = suppItem('data-creatine', 'creatine', creatineDone(), 'Creatina', 'Ligada ao checklist do Dashboard') +
    state.supplements.map((s) => suppItem('data-supp', s.id, taken.includes(s.id), s.name,
      [s.dose, s.time].filter(Boolean).join(' · ') || 'Sem dose ou horário',
      editButton('data-supp-edit', s.id, `Editar ${s.name}`) + deleteButton('data-supp-delete', s.id, `Excluir ${esc(s.name)}`))).join('');
}

function renderMeals() {
  const done = intakeOf().meals;
  $('mealCount').textContent = state.meals.length ? `${state.meals.filter((m) => done.includes(m.id)).length}/${state.meals.length} hoje` : '';
  $('btnMealTemplate').hidden = state.meals.length > 0;
  $('mealList').innerHTML = state.meals.length ? state.meals.map((m) => `
    <li class="flex items-start gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3">
      ${checkBox('data-meal', m.id, done.includes(m.id), m.title)}
      <div class="min-w-0 flex-1">
        <p class="text-[11px] font-semibold text-accent">${m.moment}</p>
        <p class="text-sm font-bold break-words">${esc(m.title)}</p>
        ${m.items ? `<p class="text-sm text-slate-300 whitespace-pre-wrap break-words">${esc(m.items)}</p>` : ''}
      </div>
      ${editButton('data-meal-edit', m.id, `Editar ${m.title}`)}
      ${deleteButton('data-meal-delete', m.id, `Excluir ${esc(m.title)}`)}
    </li>`).join('') : emptyItem('Nenhuma refeição no roteiro.');
}

function weightChart(records) {
  const data = records.slice(-30);
  const time = (r) => parseKey(r.date).getTime();
  const weights = data.map((r) => r.weight);
  const min = Math.min(...weights), max = Math.max(...weights);
  const span = time(data[data.length - 1]) - time(data[0]);
  const x = (r) => 6 + ((time(r) - time(data[0])) / span) * 288;
  const y = (r) => max === min ? 40 : 72 - ((r.weight - min) / (max - min)) * 64;
  const date = (r) => fmtDate(r.date, { day: '2-digit', month: 'short' });
  return `
    <svg viewBox="0 0 300 80" class="w-full text-accent" role="img" aria-label="Peso de ${date(data[0])} a ${date(data[data.length - 1])}, entre ${decimal(min)} e ${decimal(max)} kg">
      <polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" points="${data.map((r) => `${x(r).toFixed(1)},${y(r).toFixed(1)}`).join(' ')}"/>
      ${data.map((r) => `<circle cx="${x(r).toFixed(1)}" cy="${y(r).toFixed(1)}" r="3" fill="currentColor"><title>${date(r)}: ${decimal(r.weight)} kg</title></circle>`).join('')}
    </svg>
    <div class="flex justify-between text-[10px] text-slate-500"><span>${date(data[0])}</span><span>${date(data[data.length - 1])}</span></div>
    <p class="mt-2 text-xs text-slate-400">Entre ${decimal(min)} e ${decimal(max)} kg nas últimas ${data.length} medidas.</p>`;
}

function renderBody() {
  const records = bodyRecords();
  $('bodyChartCard').hidden = records.length < 2;
  $('bodyChart').innerHTML = records.length < 2 ? '' : weightChart(records);
  $('btnMoreBody').hidden = records.length <= state.bodyLimit;
  const rows = records.map((r, i) => ({ r, diff: i ? Math.round((r.weight - records[i - 1].weight) * 10) / 10 : null })).reverse();
  $('bodyList').innerHTML = rows.length ? rows.slice(0, state.bodyLimit).map(({ r, diff }) => {
    const extra = [r.fat !== null ? `${decimal(r.fat)}% de gordura` : '', r.waist !== null ? `cintura ${decimal(r.waist)} cm` : ''].filter(Boolean).join(' · ');
    return `
    <li class="rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="flex items-center gap-3">
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold">${fmtDate(r.date)} · ${decimal(r.weight)} kg ${diff === null ? '' : `<span class="text-xs font-normal text-slate-400">${diff > 0 ? '+' : ''}${decimal(diff)} kg</span>`}</p>
          ${extra ? `<p class="text-xs text-slate-400">${extra}</p>` : ''}
        </div>
        ${editButton('data-body-edit', r.date, 'Editar medida')}
        ${deleteButton('data-body-delete', r.date, 'Excluir medida')}
      </div>
      ${r.notes ? `<p class="mt-2 text-sm text-slate-300 whitespace-pre-wrap break-words">${esc(r.notes)}</p>` : ''}
    </li>`;
  }).join('') : emptyItem('Nenhuma medida registrada.');
}

function renderNutrition() {
  renderNutritionTabs();
  renderNutritionSummary();
  renderWater();
  renderSupplements();
  renderMeals();
  renderBody();
}

/* ---------- Inicialização e eventos ---------- */
function resetNutritionForms() {
  resetSuppForm();
  resetMealForm();
  resetBodyForm();
}

function setupNutrition() {
  $('nmMoment').innerHTML = optionList(MEAL_MOMENTS);
  $('waterButtons').innerHTML = [-250, 250, 500, 750].map((v) => `
    <button type="button" data-water="${v}" class="rounded-xl border border-slate-700 py-3 text-sm font-semibold hover:bg-slate-800">${v > 0 ? '+' : '−'}${Math.abs(v)} ml</button>`).join('');
  resetNutritionForms();
}

function rollNutritionDates(previous, today) {
  $('bDate').max = today;
  if ($('bDate').value !== previous) return;
  $('bDate').value = today;
  fillBodyForm();
}

function bindNutritionEvents() {
  $('view-nutricao').addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (d.nutritionTab) { state.nutritionTab = d.nutritionTab; renderNutritionTabs(); refreshIcons(); }
    else if (d.water) addWater(Number(d.water));
    else if (d.creatine) toggleCheck('creatine').then(() => {
      const again = $('suppList').querySelector('[data-creatine]');
      if (again) again.focus({ preventScroll: true });
    });
    else if (d.supp) toggleIntake('supplements', d.supp);
    else if (d.meal) toggleIntake('meals', d.meal);
    else if (d.suppEdit) editSupplement(d.suppEdit);
    else if (d.mealEdit) editMeal(d.mealEdit);
    else if (d.bodyEdit) {
      $('bDate').value = d.bodyEdit;
      fillBodyForm();
      $('bodyForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (d.suppDelete) {
      const s = state.supplements.find((x) => x.id === d.suppDelete);
      if (s) deleteNutrition('supplements', s.id, 'Excluir suplemento?', s.name)
        .then((ok) => { if (ok && state.suppEditingId === s.id) resetSuppForm(); });
    } else if (d.mealDelete) {
      const m = state.meals.find((x) => x.id === d.mealDelete);
      if (m) deleteNutrition('meals', m.id, 'Excluir refeição?', m.title)
        .then((ok) => { if (ok && state.mealEditingId === m.id) resetMealForm(); });
    } else if (d.bodyDelete) deleteBody(d.bodyDelete);
  });
  $('goalForm').addEventListener('submit', (e) => { e.preventDefault(); saveWaterGoal(); });
  onSubmit('suppForm', saveSupplement);
  onSubmit('mealForm', saveMeal);
  onSubmit('bodyForm', saveBody);
  $('btnCancelSupp').addEventListener('click', resetSuppForm);
  $('btnCancelMeal').addEventListener('click', resetMealForm);
  $('bDate').addEventListener('change', fillBodyForm);
  $('btnMealTemplate').addEventListener('click', useMealTemplate);
  $('btnMoreBody').addEventListener('click', () => { state.bodyLimit += 10; renderBody(); refreshIcons(); });
}
