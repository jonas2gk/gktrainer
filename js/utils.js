'use strict';

/* ================= Utilidades ================= */
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (name, cls = 'w-5 h-5') => `<i data-lucide="${name}" class="${cls}"></i>`;
const refreshIcons = () => { if (window.lucide) window.lucide.createIcons(); };
const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
const isDateKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && dateKey(parseKey(k)) === k;
const fmtDate = (k, opts = { day: '2-digit', month: 'short', year: 'numeric' }) => parseKey(k).toLocaleDateString('pt-BR', opts);
const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const workoutXP = (w) => Math.round(w.duration * (1 + w.pse / 10));
const sortWorkouts = () => state.workouts.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

function paceText(minutes, km) {
  if (!(minutes > 0) || !(km > 0)) return '—';
  const total = Math.round((minutes * 60) / km);
  return `${Math.floor(total / 60)}:${pad(total % 60)} /km`;
}
