'use strict';

/* ================= Backup ================= */
async function exportJSON() {
  try {
    await loadState();
    const payload = {
      app: 'GK Trainer', version: DB_VERSION, exportedAt: new Date().toISOString(),
      data: { workouts: state.workouts, daily: Object.values(state.daily),
        settings: [{ key: 'phase', value: state.phase }, { key: 'waterGoal', value: state.waterGoal }] }
    };
    DATA_STORES.forEach((s) => { payload.data[s] = storeRecords(s); });
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    const now = new Date();
    a.href = url;
    a.download = `GK Trainer_backup_${dateKey(now)}_${pad(now.getHours())}h${pad(now.getMinutes())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup gerado.');
  } catch (err) {
    console.error(err);
    toast('Falha ao exportar o backup.');
  }
}

async function importJSON(file) {
  try {
    if (file.size > 20 * 1024 * 1024) throw new Error('Arquivo maior que 20 MB.');
    let json;
    try { json = JSON.parse(await file.text()); } catch { throw new Error('O arquivo não é um JSON válido.'); }
    const data = json && json.data;
    if (!json || json.app !== 'GK Trainer' || !data || !Array.isArray(data.workouts) || !Array.isArray(data.daily)) {
      throw new Error('Este não é um backup do GK Trainer.');
    }
    if (Number(json.version) > DB_VERSION) throw new Error('Backup criado por uma versão mais nova do app.');
    const clean = {
      workouts: data.workouts.map(normalizeWorkout).filter(Boolean),
      daily: data.daily.map(normalizeDaily).filter(Boolean),
      settings: (Array.isArray(data.settings) ? data.settings : []).map(normalizeSetting).filter(Boolean)
    };
    const present = DATA_STORES.filter((s) => Array.isArray(data[s]));
    present.forEach((s) => { clean[s] = data[s].map(NORMALIZERS[s]).filter(Boolean); });
    const lists = ['workouts', 'daily', ...present];
    const valid = lists.reduce((n, s) => n + clean[s].length, 0);
    const skipped = lists.reduce((n, s) => n + data[s].length, 0) - valid;
    if (skipped && !valid) throw new Error('Nenhum registro válido no arquivo.');
    const countText = (group, label) => {
      const found = group.filter((s) => present.includes(s));
      const n = found.reduce((sum, s) => sum + clean[s].length, 0);
      return found.length ? `, ${plural(n, `registro de ${label}`, `registros de ${label}`)}` : '';
    };
    const extraText = countText(GAME_STORES, 'jogos') + countText(HEALTH_STORES, 'saúde') + countText(NUTRITION_STORES, 'nutrição');
    const keepText = present.length < DATA_STORES.length ? ' Dados de jogos, saúde ou nutrição ausentes no arquivo serão mantidos.' : '';

    const mode = await ask('Importar backup',
      `Encontrados: ${plural(clean.workouts.length, 'treino', 'treinos')}, ${plural(clean.daily.length, 'checklist', 'checklists')}${extraText}${skipped ? ` (${skipped} inválidos serão ignorados)` : ''}. "Mesclar" mantém os dados atuais e atualiza os repetidos. "Substituir" apaga os dados atuais.${keepText}`,
      [{ label: 'Substituir', value: 'replace', danger: true }, { label: 'Mesclar', value: 'merge' }]);
    if (!mode) return;
    const replace = mode === 'replace';
    if (!replace) clean.settings = []; // mesclagem preserva a fase e a meta atuais
    // Backup antigo não tem meta de água: mantém a atual ao substituir
    else if (!clean.settings.some((s) => s.key === 'waterGoal')) clean.settings.push({ key: 'waterGoal', value: state.waterGoal });

    await DB.restore(clean, replace);
    if (DB.conn) {
      await loadState();
    } else {
      const byId = new Map((replace ? [] : state.workouts).map((w) => [w.id, w]));
      clean.workouts.forEach((w) => byId.set(w.id, w));
      state.workouts = [...byId.values()];
      sortWorkouts();
      const setting = (key) => clean.settings.find((s) => s.key === key);
      if (replace) {
        state.daily = {};
        state.phase = setting('phase') ? setting('phase').value : 'season';
        state.waterGoal = setting('waterGoal').value;
      }
      clean.daily.forEach((d) => { state.daily[d.date] = d; });
      present.forEach((s) => {
        const key = keyOf(s);
        const merged = new Map((replace ? [] : storeRecords(s)).map((r) => [r[key], r]));
        clean[s].forEach((r) => merged.set(r[key], r));
        setStoreState(s, [...merged.values()]);
      });
    }
    state.selectedDay = null;
    resetForm();
    resetGames();
    resetHealthForms();
    resetNutritionForms();
    renderPhase();
    renderData();
    toast('Backup restaurado.');
  } catch (err) {
    console.error(err);
    toast(err.message || 'Falha ao importar.');
  }
}
