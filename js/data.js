'use strict';

/* ================= Validação de dados ================= */
function numberIn(v, min, max) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function normalizeWorkout(w) {
  if (!w || typeof w !== 'object' || !TYPES[w.type] || !isDateKey(w.date)) return null;
  const duration = numberIn(w.duration, 1, 600);
  const pse = numberIn(w.pse, 1, 10);
  if (duration === null || pse === null) return null;
  const list = (v) => Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 40)))].slice(0, 20) : [];
  return {
    id: typeof w.id === 'string' && w.id ? w.id.slice(0, 80) : uid(),
    type: w.type, date: w.date,
    duration: Math.round(duration), pse: Math.round(pse),
    focus: list(w.focus).filter((f) => TYPES[w.type].focus.includes(f)),
    tags: list(w.tags),
    notes: typeof w.notes === 'string' ? w.notes.slice(0, 2000) : '',
    distance: numberIn(w.distance, 0.01, 500),
    rounds: numberIn(w.rounds, 1, 200),
    work: numberIn(w.work, 1, 3600),
    rest: numberIn(w.rest, 0, 3600),
    pain: numberIn(w.pain, 0, 10),
    phase: PHASES[w.phase] ? w.phase : 'season',
    createdAt: Number(w.createdAt) || Date.now()
  };
}

function normalizeDaily(d) {
  if (!d || typeof d !== 'object' || !isDateKey(d.date)) return null;
  const out = { date: d.date };
  CHECK_ITEMS.forEach((i) => { out[i.key] = d[i.key] === true; });
  return out;
}

async function loadState() {
  if (!DB.conn) return;
  const [workouts, daily, settings, matches, takers] = await Promise.all(STORES.map((s) => DB.getAll(s)));
  state.matches = matches.map(normalizeMatch).filter(Boolean);
  sortMatches();
  state.takers = takers.map(normalizeTaker).filter(Boolean);
  sortTakers();
  state.workouts = workouts.map(normalizeWorkout).filter(Boolean);
  sortWorkouts();
  state.daily = {};
  daily.map(normalizeDaily).filter(Boolean).forEach((d) => { state.daily[d.date] = d; });
  const phase = settings.find((s) => s.key === 'phase');
  state.phase = phase && PHASES[phase.value] ? phase.value : 'season';
}
