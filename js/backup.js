'use strict';

/* ================= Backup ================= */
async function exportJSON() {
  try {
    await loadState();
    const payload = {
      app: 'GK Trainer', version: DB_VERSION, exportedAt: new Date().toISOString(),
      data: {
        workouts: state.workouts, daily: Object.values(state.daily), settings: [{ key: 'phase', value: state.phase }],
        matches: state.matches, takers: state.takers
      }
    };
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
    const matches = Array.isArray(data.matches) ? data.matches : null;
    const takers = Array.isArray(data.takers) ? data.takers : null;
    const clean = {
      workouts: data.workouts.map(normalizeWorkout).filter(Boolean),
      daily: data.daily.map(normalizeDaily).filter(Boolean),
      settings: (Array.isArray(data.settings) ? data.settings : []).filter((s) => s && s.key === 'phase' && PHASES[s.value]).map((s) => ({ key: 'phase', value: s.value })),
      matches: matches && matches.map(normalizeMatch).filter(Boolean),
      takers: takers && takers.map(normalizeTaker).filter(Boolean)
    };
    const lists = ['workouts', 'daily', 'matches', 'takers'];
    const total = (source) => lists.reduce((sum, k) => sum + (Array.isArray(source[k]) ? source[k].length : 0), 0);
    const skipped = total(data) - total(clean);
    if (skipped && !total(clean)) throw new Error('Nenhum registro válido no arquivo.');

    const mode = await ask('Importar backup',
      `Encontrados: ${[
        plural(clean.workouts.length, 'treino', 'treinos'), plural(clean.daily.length, 'checklist', 'checklists'),
        clean.matches && plural(clean.matches.length, 'partida', 'partidas'), clean.takers && plural(clean.takers.length, 'cobrador', 'cobradores')
      ].filter(Boolean).join(', ')}${skipped ? ` (${skipped} inválidos serão ignorados)` : ''}. "Mesclar" mantém os dados atuais e atualiza os repetidos. "Substituir" apaga os dados atuais.${clean.matches ? '' : ' Este backup é antigo e não tem jogos: partidas e cobradores atuais serão mantidos.'}`,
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
      ['matches', 'takers'].filter((k) => clean[k]).forEach((k) => {
        const items = new Map((replace ? [] : state[k]).map((x) => [x.id, x]));
        clean[k].forEach((x) => items.set(x.id, x));
        state[k] = [...items.values()];
      });
      sortMatches();
      sortTakers();
    }
    state.selectedDay = null;
    resetForm();
    resetGames();
    renderPhase();
    renderData();
    toast('Backup restaurado.');
  } catch (err) {
    console.error(err);
    toast(err.message || 'Falha ao importar.');
  }
}
