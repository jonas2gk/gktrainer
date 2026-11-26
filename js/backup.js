'use strict';

/* ================= Backup ================= */
async function exportJSON() {
  try {
    await loadState();
    const payload = {
      app: 'GK Trainer', version: DB_VERSION, exportedAt: new Date().toISOString(),
      data: { workouts: state.workouts, daily: Object.values(state.daily), settings: [{ key: 'phase', value: state.phase }] }
    };
    HEALTH_STORES.forEach((s) => { payload.data[s] = healthRecords(s); });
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
      settings: (Array.isArray(data.settings) ? data.settings : []).filter((s) => s && s.key === 'phase' && PHASES[s.value]).map((s) => ({ key: 'phase', value: s.value }))
    };
    const health = HEALTH_STORES.filter((s) => Array.isArray(data[s]));
    health.forEach((s) => { clean[s] = data[s].map(HEALTH_NORMALIZERS[s]).filter(Boolean); });
    const lists = ['workouts', 'daily', ...health];
    const valid = lists.reduce((n, s) => n + clean[s].length, 0);
    const skipped = lists.reduce((n, s) => n + data[s].length, 0) - valid;
    if (skipped && !valid) throw new Error('Nenhum registro válido no arquivo.');
    const healthCount = health.reduce((n, s) => n + clean[s].length, 0);
    const healthText = health.length ? `, ${plural(healthCount, 'registro de saúde', 'registros de saúde')}` : '';
    const keepText = health.length < HEALTH_STORES.length ? ' Dados de saúde ausentes no arquivo serão mantidos.' : '';

    const mode = await ask('Importar backup',
      `Encontrados: ${plural(clean.workouts.length, 'treino', 'treinos')}, ${plural(clean.daily.length, 'checklist', 'checklists')}${healthText}${skipped ? ` (${skipped} inválidos serão ignorados)` : ''}. "Mesclar" mantém os dados atuais e atualiza os repetidos. "Substituir" apaga os dados atuais.${keepText}`,
      [{ label: 'Substituir', value: 'replace', danger: true }, { label: 'Mesclar', value: 'merge' }]);
    if (!mode) return;
    const replace = mode === 'replace';
    if (!replace) clean.settings = []; // mesclagem preserva a fase atual

    await DB.restore(clean, replace);
    if (DB.conn) {
      await loadState();
    } else {
      const byId = new Map((replace ? [] : state.workouts).map((w) => [w.id, w]));
      clean.workouts.forEach((w) => byId.set(w.id, w));
      state.workouts = [...byId.values()];
      sortWorkouts();
      if (replace) { state.daily = {}; state.phase = clean.settings[0] ? clean.settings[0].value : 'season'; }
      clean.daily.forEach((d) => { state.daily[d.date] = d; });
      health.forEach((s) => {
        const key = s === 'sleep' ? 'date' : 'id';
        const merged = new Map((replace ? [] : healthRecords(s)).map((r) => [r[key], r]));
        clean[s].forEach((r) => merged.set(r[key], r));
        setHealthState(s, [...merged.values()]);
      });
    }
    state.selectedDay = null;
    resetForm();
    resetHealthForms();
    renderPhase();
    renderData();
    toast('Backup restaurado.');
  } catch (err) {
    console.error(err);
    toast(err.message || 'Falha ao importar.');
  }
}
