'use strict';

/* ================= Jogos & Scout: configuração e validação ================= */
const VENUES = { home: 'Em casa', away: 'Fora', neutral: 'Neutro' };
const RESULTS = { save: 'Defesa', goal: 'Gol', out: 'Fora', post: 'Trave' };
const PERIODS = { '1T': '1º tempo', '2T': '2º tempo', PR: 'Prorrogação' };
const SITUATIONS = {
  open: 'Jogo corrido', counter: 'Contra-ataque', set: 'Bola parada', flying: 'Goleiro-linha',
  penalty: 'Pênalti (6 m)', tenmeter: 'Tiro livre de 10 m'
};
const MARKS = { penalty: SITUATIONS.penalty, tenmeter: SITUATIONS.tenmeter };
const BODY_PARTS = ['Mãos', 'Pés / pernas', 'Cruz', 'Espacato', 'Tronco / rosto', 'Saída do gol'];
const FEET = { right: 'Destro', left: 'Canhoto', both: 'Ambidestro', unknown: 'Não sei' };
// Zonas 0 a 8, da esquerda para a direita e de cima para baixo, na visão do goleiro
const ZONES = ['Alto esquerdo', 'Alto centro', 'Alto direito', 'Meio esquerdo', 'Meio centro', 'Meio direito',
  'Baixo esquerdo', 'Baixo centro', 'Baixo direito'];

const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const recordId = (v) => typeof v === 'string' && v ? v.slice(0, 80) : uid();
const has = (map, key) => Object.prototype.hasOwnProperty.call(map, key);
function intIn(v, min, max) {
  const n = numberIn(v, min, max);
  return n === null ? null : Math.round(n);
}
// A zona só existe quando a bola foi no gol
const zoneFor = (result, zone) => result === 'save' || result === 'goal' ? intIn(zone, 0, 8) : null;

function normalizeShot(s) {
  if (!s || typeof s !== 'object' || !has(RESULTS, s.result)) return null;
  const situation = has(SITUATIONS, s.situation) ? s.situation : 'open';
  const x = numberIn(s.x, 0, 20), y = numberIn(s.y, 0, 20);
  return {
    id: recordId(s.id), result: s.result, situation,
    period: has(PERIODS, s.period) ? s.period : '1T',
    minute: intIn(s.minute, 0, 60),
    x: x === null || y === null ? null : x, // metros a partir da lateral esquerda
    y: x === null || y === null ? null : y, // metros a partir da linha de fundo
    zone: zoneFor(s.result, s.zone),
    body: s.result === 'save' && BODY_PARTS.includes(s.body) ? s.body : '',
    takerId: has(MARKS, situation) ? text(s.takerId, 80) : '',
    createdAt: Number(s.createdAt) || Date.now()
  };
}

function normalizeMatch(m) {
  if (!m || typeof m !== 'object' || !isDateKey(m.date) || !text(m.opponent, 60)) return null;
  return {
    id: recordId(m.id), date: m.date, opponent: text(m.opponent, 60), competition: text(m.competition, 60),
    venue: has(VENUES, m.venue) ? m.venue : 'home',
    goalsFor: intIn(m.goalsFor, 0, 99), goalsAgainst: intIn(m.goalsAgainst, 0, 99),
    minutes: intIn(m.minutes, 0, 120), rating: numberIn(m.rating, 0, 10),
    notes: text(m.notes, 2000),
    shots: (Array.isArray(m.shots) ? m.shots : []).map(normalizeShot).filter(Boolean),
    createdAt: Number(m.createdAt) || Date.now()
  };
}

function normalizeKick(k) {
  if (!k || typeof k !== 'object' || !isDateKey(k.date) || !has(RESULTS, k.result)) return null;
  return {
    id: recordId(k.id), date: k.date, result: k.result, mark: has(MARKS, k.mark) ? k.mark : 'penalty',
    zone: zoneFor(k.result, k.zone), createdAt: Number(k.createdAt) || Date.now()
  };
}

function normalizeTaker(t) {
  if (!t || typeof t !== 'object' || !text(t.name, 60)) return null;
  return {
    id: recordId(t.id), name: text(t.name, 60), team: text(t.team, 60),
    number: intIn(t.number, 0, 99), foot: has(FEET, t.foot) ? t.foot : 'unknown',
    notes: text(t.notes, 1000),
    kicks: (Array.isArray(t.kicks) ? t.kicks : []).map(normalizeKick).filter(Boolean),
    createdAt: Number(t.createdAt) || Date.now()
  };
}

const sortMatches = () => state.matches.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
const sortTakers = () => state.takers.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

function shotStats(shots) {
  const saves = shots.filter((s) => s.result === 'save').length;
  const goals = shots.filter((s) => s.result === 'goal').length;
  const onTarget = saves + goals;
  return { total: shots.length, saves, goals, onTarget, pct: onTarget ? Math.round((saves / onTarget) * 100) : null };
}
const pctText = (v) => v === null ? '—' : `${v}%`;
