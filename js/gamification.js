'use strict';

/* ================= Regras de gamificação ================= */
function buildDayIndex() {
  const days = new Map();
  const get = (k) => {
    if (!days.has(k)) days.set(k, { workouts: [], checks: {} });
    return days.get(k);
  };
  state.workouts.forEach((w) => get(w.date).workouts.push(w));
  Object.values(state.daily).forEach((d) => { get(d.date).checks = d; });
  days.forEach((day) => {
    const trained = day.workouts.length > 0;
    day.done = {
      training: trained || !!day.checks.training,
      mobility: !!day.checks.mobility,
      creatine: !!day.checks.creatine,
      water: !!day.checks.water
    };
    day.count = Object.values(day.done).filter(Boolean).length;
    day.minutes = day.workouts.reduce((s, w) => s + w.duration, 0);
    day.active = day.done.training || day.done.mobility;
    day.volume = day.minutes + (!trained && day.done.training ? 30 : 0) +
      10 * ['mobility', 'creatine', 'water'].filter((k) => day.done[k]).length;
    day.xp = day.workouts.reduce((s, w) => s + workoutXP(w), 0) + day.count * 10 + (day.count === 4 ? 20 : 0);
  });
  return days;
}

function calcStreak(days) {
  const today = dateKey();
  const isActive = (k) => !!(days.get(k) && days.get(k).active);
  // O streak continua vivo se ontem foi ativo e hoje ainda não terminou
  let cursor = isActive(today) ? today : addDays(today, -1);
  let current = 0;
  while (isActive(cursor)) { current++; cursor = addDays(cursor, -1); }
  const keys = [...days.keys()].filter((k) => k <= today && isActive(k)).sort();
  let best = 0, run = 0, prev = null;
  keys.forEach((k) => {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  });
  return { current, best, todayActive: isActive(today) };
}

function calcLevel(xp) {
  let level = 1, need = 200, rest = xp;
  while (rest >= need) { rest -= need; level++; need += 100; }
  const titles = [[1, 'Iniciante'], [3, 'Reserva'], [6, 'Titular'], [10, 'Paredão'], [15, 'Muralha'], [22, 'Lenda']];
  const title = titles.filter(([min]) => level >= min).pop()[1];
  return { level, title, into: rest, need };
}

const totalXP = (days) => [...days.values()].reduce((s, d) => s + d.xp, 0);
