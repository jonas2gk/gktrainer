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

const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const recordId = (v) => typeof v === 'string' && v ? v.slice(0, 80) : uid();

function normalizePain(p) {
  if (!p || typeof p !== 'object' || !isDateKey(p.date) || !BODY_REGIONS.includes(p.region)) return null;
  const level = numberIn(p.level, 0, 10);
  if (level === null) return null;
  return {
    id: recordId(p.id), date: p.date, region: p.region,
    side: BODY_SIDES.includes(p.side) ? p.side : 'Central',
    level: Math.round(level),
    moment: PAIN_MOMENTS.includes(p.moment) ? p.moment : PAIN_MOMENTS[0],
    notes: text(p.notes, 1000), createdAt: Number(p.createdAt) || Date.now()
  };
}

function normalizeSleep(s) {
  if (!s || typeof s !== 'object' || !isDateKey(s.date)) return null;
  const hours = numberIn(s.hours, 0, 16);
  const [quality, fatigue, soreness] = [s.quality, s.fatigue, s.soreness].map((v) => numberIn(v, 1, 5));
  if ([hours, quality, fatigue, soreness].includes(null)) return null;
  return { date: s.date, hours, quality: Math.round(quality), fatigue: Math.round(fatigue), soreness: Math.round(soreness), notes: text(s.notes, 1000) };
}

function normalizeTest(t) {
  if (!t || typeof t !== 'object' || !isDateKey(t.date) || !Object.hasOwn(MOBILITY_TESTS, t.test)) return null;
  const def = MOBILITY_TESTS[t.test];
  const read = (v) => numberIn(v, def.min, def.max);
  const out = {
    id: recordId(t.id), date: t.date, test: t.test,
    left: def.sides ? read(t.left) : null,
    right: def.sides ? read(t.right) : null,
    value: def.sides ? null : read(t.value),
    notes: text(t.notes, 500), createdAt: Number(t.createdAt) || Date.now()
  };
  return out.left === null && out.right === null && out.value === null ? null : out;
}

function normalizeRehab(r) {
  if (!r || typeof r !== 'object' || !isDateKey(r.startDate) || !BODY_REGIONS.includes(r.region)) return null;
  const stage = numberIn(r.stage, 0, REHAB_STAGES.length - 1);
  return {
    id: recordId(r.id), title: text(r.title, 80), region: r.region,
    side: BODY_SIDES.includes(r.side) ? r.side : 'Central',
    startDate: r.startDate,
    stage: stage === null ? 0 : Math.round(stage),
    // Uma lista de critérios cumpridos por etapa
    checks: REHAB_STAGES.map((s, i) => s.criteria.map((_, j) => !!(r.checks && Array.isArray(r.checks[i]) && r.checks[i][j] === true))),
    status: ['active', 'done', 'closed'].includes(r.status) ? r.status : 'active',
    endDate: isDateKey(r.endDate) ? r.endDate : null,
    createdAt: Number(r.createdAt) || Date.now()
  };
}

function normalizeIntake(n) {
  if (!n || typeof n !== 'object' || !isDateKey(n.date)) return null;
  const ids = (v) => Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 80)))].slice(0, 100) : [];
  const water = numberIn(n.water, 0, 20000);
  return { date: n.date, water: water === null ? 0 : Math.round(water), supplements: ids(n.supplements), meals: ids(n.meals) };
}

function normalizeSupplement(s) {
  if (!s || typeof s !== 'object' || !text(s.name, 40)) return null;
  return { id: recordId(s.id), name: text(s.name, 40), dose: text(s.dose, 40), time: text(s.time, 40), createdAt: Number(s.createdAt) || Date.now() };
}

function normalizeMeal(m) {
  if (!m || typeof m !== 'object' || !text(m.title, 60) || !MEAL_MOMENTS.includes(m.moment)) return null;
  return { id: recordId(m.id), moment: m.moment, title: text(m.title, 60), items: text(m.items, 500), createdAt: Number(m.createdAt) || Date.now() };
}

function normalizeBody(b) {
  if (!b || typeof b !== 'object' || !isDateKey(b.date)) return null;
  const weight = numberIn(b.weight, 20, 250);
  if (weight === null) return null;
  return { date: b.date, weight, fat: numberIn(b.fat, 2, 70), waist: numberIn(b.waist, 30, 200), notes: text(b.notes, 500) };
}

function normalizeSetting(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.key === 'phase') return PHASES[s.value] ? { key: 'phase', value: s.value } : null;
  const goal = s.key === 'waterGoal' ? numberIn(s.value, 500, 10000) : null;
  return goal === null ? null : { key: 'waterGoal', value: Math.round(goal) };
}

const NORMALIZERS = {
  matches: normalizeMatch, takers: normalizeTaker,
  pain: normalizePain, sleep: normalizeSleep, mobility: normalizeTest, rehab: normalizeRehab,
  intake: normalizeIntake, supplements: normalizeSupplement, meals: normalizeMeal, body: normalizeBody
};
const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

function setStoreState(store, records) {
  if (DATE_KEYED.includes(store)) {
    state[store] = Object.fromEntries(records.map((r) => [r.date, r]));
    return;
  }
  const order = {
    takers: (a, b) => a.name.localeCompare(b.name, 'pt-BR'),
    rehab: (a, b) => b.startDate.localeCompare(a.startDate) || b.createdAt - a.createdAt,
    supplements: (a, b) => a.createdAt - b.createdAt,
    meals: (a, b) => MEAL_MOMENTS.indexOf(a.moment) - MEAL_MOMENTS.indexOf(b.moment) || a.createdAt - b.createdAt
  };
  state[store] = [...records].sort(order[store] || newestFirst);
}

const storeRecords = (store) => DATE_KEYED.includes(store) ? Object.values(state[store]) : state[store];

async function loadState() {
  if (!DB.conn) return;
  const [workouts, daily, settings, ...rest] = await Promise.all(STORES.map((s) => DB.getAll(s)));
  DATA_STORES.forEach((s, i) => setStoreState(s, rest[i].map(NORMALIZERS[s]).filter(Boolean)));
  state.workouts = workouts.map(normalizeWorkout).filter(Boolean);
  sortWorkouts();
  state.daily = {};
  daily.map(normalizeDaily).filter(Boolean).forEach((d) => { state.daily[d.date] = d; });
  const phase = settings.find((s) => s.key === 'phase');
  state.phase = phase && PHASES[phase.value] ? phase.value : 'season';
  const goal = settings.map(normalizeSetting).find((s) => s && s.key === 'waterGoal');
  state.waterGoal = goal ? goal.value : DEFAULT_WATER_GOAL;
}
