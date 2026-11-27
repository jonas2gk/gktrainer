'use strict';

/* ================= Navegação e eventos ================= */
function renderData() {
  renderDashboard();
  renderHistory();
  renderGames();
  renderHealth();
  renderNutrition();
  refreshIcons();
}

function showView(id) {
  const view = VIEWS.find((v) => v.id === id) || VIEWS[0];
  state.view = view.id;
  document.querySelectorAll('.view').forEach((s) => { s.hidden = s.id !== `view-${view.id}`; });
  $('pageTitle').textContent = view.label;
  renderNav();
  refreshIcons();
  window.scrollTo(0, 0);
}

function navigate(id) {
  showView(id);
  try { history.replaceState(null, '', `#${state.view}`); } catch { /* ambientes isolados */ }
}

async function setPhase(phase) {
  if (!PHASES[phase] || phase === state.phase) return;
  try {
    await DB.put('settings', { key: 'phase', value: phase });
    state.phase = phase;
    renderPhase();
    renderHealth();
    refreshIcons();
    toast(`Fase alterada: ${PHASES[phase].label}`);
  } catch (err) {
    console.error(err);
    toast('Não foi possível salvar a fase.');
  }
}

let checkQueue = Promise.resolve();
function toggleCheck(key) {
  // Fila evita que toques rápidos sobrescrevam uns aos outros
  checkQueue = checkQueue.then(async () => {
    const today = dateKey();
    const next = { ...(state.daily[today] || normalizeDaily({ date: today })) };
    next[key] = !next[key];
    await DB.put('daily', next);
    state.daily[today] = next;
    state.selectedDay = null;
    renderDashboard();
    renderNutrition();
    refreshIcons();
    const btn = document.querySelector(`[data-check="${key}"]`);
    if (btn && state.view === 'dashboard') btn.focus({ preventScroll: true });
  }).catch((err) => { console.error(err); toast('Não foi possível salvar o checklist.'); });
  return checkQueue;
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (d.go) navigate(d.go);
    else if (d.phaseKey) setPhase(d.phaseKey);
    else if (d.check) {
      if (d.auto) toast('Marcado automaticamente: há treino registrado hoje.');
      else toggleCheck(d.check);
    } else if (d.day) {
      state.selectedDay = d.day;
      renderHeatmap(buildDayIndex());
    } else if (d.type) {
      if (d.type === state.type) return;
      if (state.editingId) resetForm();
      state.type = d.type;
      state.focus.clear();
      renderTypeTabs();
      renderFormChoices();
      updatePreview();
      refreshIcons();
    } else if (d.focus) {
      const had = state.focus.has(d.focus);
      if (state.type === 'cardio') state.focus.clear();
      if (had) state.focus.delete(d.focus); else state.focus.add(d.focus);
      renderFormChoices();
    } else if (d.addTag) addTag(d.addTag);
    else if (d.removeTag) { state.tags = state.tags.filter((t) => t !== d.removeTag); renderTags(); }
    else if (d.filterTag) { $('flTag').value = `#${d.filterTag}`; state.limit = 20; renderHistory(); }
    else if (d.edit) startEdit(d.edit);
    else if (d.delete) deleteWorkout(d.delete);
  });

  $('workoutForm').addEventListener('submit', saveWorkout);
  $('workoutForm').addEventListener('input', updatePreview);
  $('btnCancelEdit').addEventListener('click', () => resetForm());
  $('btnAddTag').addEventListener('click', () => { addTag($('fTags').value); $('fTags').value = ''; $('fTags').focus(); });
  $('fTags').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    addTag(e.target.value);
    e.target.value = '';
  });
  // Teclados Android nem sempre enviam keydown para a vírgula
  $('fTags').addEventListener('input', (e) => {
    if (e.target.value.includes(',')) { addTag(e.target.value); e.target.value = ''; }
  });

  ['flType', 'flFocus', 'flPeriod', 'flTag'].forEach((id) => $(id).addEventListener('change', () => { state.limit = 20; renderHistory(); }));
  $('flSearch').addEventListener('input', () => { state.limit = 20; renderHistory(); });
  $('btnClearFilters').addEventListener('click', () => {
    ['flType', 'flFocus', 'flPeriod', 'flTag'].forEach((id) => { $(id).value = 'all'; });
    $('flSearch').value = '';
    state.limit = 20;
    renderHistory();
  });
  $('btnMore').addEventListener('click', () => { state.limit += 20; renderHistory(); });

  $('btnExport').addEventListener('click', exportJSON);
  $('btnImport').addEventListener('click', () => $('fileImport').click());
  $('fileImport').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) await importJSON(file);
  });

  window.addEventListener('hashchange', () => showView(location.hash.slice(1)));

  // Atualiza o app na virada do dia ou ao voltar para a aba
  const checkDay = () => {
    const today = dateKey();
    if (today === state.today) return;
    if ($('fDate').value === state.today && !state.editingId) $('fDate').value = today;
    $('fDate').max = today;
    rollGameDates(today);
    rollHealthDates(state.today, today);
    rollNutritionDates(state.today, today);
    state.today = today;
    state.selectedDay = null;
    renderData();
  };
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    try { await loadState(); renderPhase(); checkDay(); renderData(); } catch (err) { console.error(err); }
  });
  setInterval(checkDay, 60000);
}

/* ================= Inicialização ================= */
async function init() {
  state.today = dateKey();
  try {
    await DB.open();
    await loadState();
    $('dbStatus').textContent = 'Dados salvos localmente';
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (err) {
    console.error(err);
    DB.conn = null;
    $('dbStatus').textContent = 'Modo temporário';
    $('storageWarning').hidden = false;
  }
  bindEvents();
  bindGameEvents();
  bindHealthEvents();
  bindNutritionEvents();
  renderPlaceholders();
  renderTypeTabs();
  resetForm();
  resetGames();
  setupHealth();
  setupNutrition();
  renderPhase();
  showView(location.hash.slice(1) || 'dashboard');
  renderData();
}

init();
