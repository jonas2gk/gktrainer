'use strict';

/* ================= Treinos: formulário ================= */
function renderTypeTabs() {
  $('typeTabs').innerHTML = Object.entries(TYPES).map(([key, t]) => `
    <button type="button" role="tab" aria-selected="${state.type === key}" data-type="${key}"
      class="flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold ${state.type === key ? 'bg-accent text-slate-950' : 'text-slate-400 hover:bg-slate-800'}">
      ${icon(t.icon, 'w-4 h-4')}${t.label}
    </button>`).join('');
}

function renderFormChoices() {
  const t = TYPES[state.type];
  $('formTitle').textContent = `${state.editingId ? 'Editar' : 'Novo'} treino de ${t.label}`;
  $('focusLegend').textContent = t.legend;
  $('focusChips').innerHTML = t.focus.map((f) => `<button type="button" class="chip" data-focus="${esc(f)}" aria-pressed="${state.focus.has(f)}">${esc(f)}</button>`).join('');
  $('cardioFields').hidden = state.type !== 'cardio';
  $('hiitFields').hidden = !(state.type === 'cardio' && state.focus.has('HIIT'));
  $('saveLabel').textContent = state.editingId ? 'Salvar alterações' : 'Salvar treino';
  $('btnCancelEdit').hidden = !state.editingId;
  renderTags();
}

function renderTags() {
  $('tagList').innerHTML = state.tags.map((t) => `
    <button type="button" data-remove-tag="${esc(t)}" class="flex items-center gap-1 rounded-full bg-accent/15 text-accent px-3 py-1 text-xs font-semibold" aria-label="Remover tag ${esc(t)}">#${esc(t)} ${icon('x', 'w-3 h-3')}</button>`).join('');
  $('tagSuggestions').innerHTML = TYPES[state.type].tags.filter((t) => !state.tags.includes(t))
    .map((t) => `<button type="button" data-add-tag="${esc(t)}" class="text-xs rounded-full border border-dashed border-slate-700 px-2 py-1 text-slate-400">+ ${esc(t)}</button>`).join('');
  refreshIcons();
}

function addTag(raw) {
  String(raw).split(',').map((t) => t.trim().replace(/^#+/, '').toLowerCase().slice(0, 30)).filter(Boolean).forEach((t) => {
    if (!state.tags.includes(t) && state.tags.length < 20) state.tags.push(t);
  });
  renderTags();
}

function updatePreview() {
  const duration = numberIn($('fDuration').value, 1, 600) || 0;
  const pse = Number($('fPse').value);
  const words = ['', 'Muito leve', 'Leve', 'Leve', 'Moderado', 'Moderado', 'Um pouco difícil', 'Difícil', 'Muito difícil', 'Quase máximo', 'Máximo'];
  $('pseOut').textContent = `${pse} · ${words[pse]}`;
  $('xpPreview').textContent = `+${duration ? workoutXP({ duration: Math.round(duration), pse }) : 0} XP`;
  $('loadPreview').textContent = `${Math.round(duration) * pse} UA`;
  $('paceOut').textContent = paceText(duration, Number($('fDistance').value));
}

function resetForm(keepDate = false) {
  const date = $('fDate').value;
  $('workoutForm').reset();
  state.editingId = null;
  state.focus.clear();
  state.tags = [];
  $('fDate').max = dateKey();
  $('fDate').value = keepDate && date ? date : dateKey();
  $('painWrap').hidden = state.phase !== 'injured';
  renderFormChoices();
  updatePreview();
  refreshIcons();
}

function startEdit(id) {
  const w = state.workouts.find((x) => x.id === id);
  if (!w) return;
  state.type = w.type;
  resetForm();
  state.editingId = id;
  state.focus = new Set(w.focus);
  state.tags = [...w.tags];
  const values = { fDate: w.date, fDuration: w.duration, fPse: w.pse, fNotes: w.notes, fDistance: w.distance, fRounds: w.rounds, fWork: w.work, fRest: w.rest, fPain: w.pain };
  Object.entries(values).forEach(([k, v]) => { $(k).value = v ?? ''; });
  $('painWrap').hidden = state.phase !== 'injured' && w.pain === null;
  renderTypeTabs();
  renderFormChoices();
  updatePreview();
  refreshIcons();
  $('workoutForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function saveWorkout(event) {
  event.preventDefault();
  if ($('fTags').value.trim()) { addTag($('fTags').value); $('fTags').value = ''; }
  if (!state.focus.size) return toast(state.type === 'cardio' ? 'Escolha HIIT ou Contínuo.' : 'Selecione ao menos um foco.');
  const date = $('fDate').value;
  if (!isDateKey(date) || date > dateKey()) return toast('Informe uma data válida, até hoje.');

  const previous = state.workouts.find((w) => w.id === state.editingId);
  const cardio = state.type === 'cardio';
  const hiit = cardio && state.focus.has('HIIT');
  const workout = normalizeWorkout({
    id: previous ? previous.id : uid(),
    createdAt: previous ? previous.createdAt : Date.now(),
    phase: previous ? previous.phase : state.phase,
    type: state.type, date,
    duration: $('fDuration').value, pse: $('fPse').value,
    focus: [...state.focus], tags: state.tags, notes: $('fNotes').value.trim(),
    distance: cardio ? $('fDistance').value : null,
    rounds: hiit ? $('fRounds').value : null,
    work: hiit ? $('fWork').value : null,
    rest: hiit ? $('fRest').value : null,
    pain: $('painWrap').hidden ? null : $('fPain').value
  });
  if (!workout) return toast('Verifique a duração (1 a 600 min).');

  $('btnSave').disabled = true;
  try {
    const levelBefore = calcLevel(totalXP(buildDayIndex())).level;
    await DB.put('workouts', workout);
    state.workouts = state.workouts.filter((w) => w.id !== workout.id).concat(workout);
    sortWorkouts();
    const levelAfter = calcLevel(totalXP(buildDayIndex())).level;
    resetForm(true);
    renderData();
    toast(levelAfter > levelBefore ? `Subiu para o nível ${levelAfter}! 🧤` : previous ? 'Treino atualizado.' : `Treino salvo: +${workoutXP(workout)} XP`);
  } catch (err) {
    console.error(err);
    toast('Não foi possível salvar. Tente novamente.');
  } finally {
    $('btnSave').disabled = false;
  }
}
