'use strict';

/* ================= Saúde: sono e recuperação ================= */
const SLEEP_SCALES = {
  sQuality: ['Muito ruim', 'Ruim', 'Regular', 'Boa', 'Ótima'],
  sFatigue: ['Nenhum', 'Leve', 'Moderado', 'Alto', 'Muito alto'],
  sSoreness: ['Nenhuma', 'Leve', 'Moderada', 'Alta', 'Muito alta']
};

/* 0 a 100, com pesos iguais para os quatro itens */
function recoveryScore(s) {
  const parts = [Math.min(s.hours / 8, 1), (s.quality - 1) / 4, (5 - s.fatigue) / 4, (5 - s.soreness) / 4];
  return Math.round(parts.reduce((a, b) => a + b, 0) * 25);
}

function setupSleep() {
  Object.entries(SLEEP_SCALES).forEach(([id, words]) => {
    $(id).innerHTML = words.map((w, i) => `<option value="${i + 1}">${i + 1} · ${w}</option>`).join('');
  });
}

/* Se a data escolhida já tem registro, carrega-o para edição */
function fillSleepForm() {
  const s = state.sleep[$('sDate').value];
  $('sHours').value = s ? s.hours : '';
  $('sQuality').value = s ? s.quality : 3;
  $('sFatigue').value = s ? s.fatigue : 2;
  $('sSoreness').value = s ? s.soreness : 2;
  $('sNotes').value = s ? s.notes : '';
  $('sleepFormTitle').textContent = s ? 'Editar noite' : 'Registrar noite';
  $('sleepSaveLabel').textContent = s ? 'Salvar alterações' : 'Salvar noite';
}

function resetSleepForm() {
  $('sDate').max = dateKey();
  $('sDate').value = dateKey();
  fillSleepForm();
}

function editSleep(date) {
  $('sDate').value = date;
  fillSleepForm();
  $('sleepForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function saveSleep() {
  if (!validDate($('sDate').value)) return;
  const record = normalizeSleep({
    date: $('sDate').value, hours: $('sHours').value, quality: $('sQuality').value,
    fatigue: $('sFatigue').value, soreness: $('sSoreness').value, notes: $('sNotes').value
  });
  if (!record) return toast('Informe as horas de sono (0 a 16).');
  if (!await saveHealth('sleep', record)) return;
  fillSleepForm();
  toast(`Salvo. Recuperação ${recoveryScore(record)}/100.`);
}

async function deleteSleep(date) {
  if (!state.sleep[date]) return;
  if (await removeHealth('sleep', date, 'Excluir noite?', `Registro de ${fmtDate(date)}.`) && $('sDate').value === date) fillSleepForm();
}

function renderSleep() {
  const list = Object.values(state.sleep).sort((a, b) => b.date.localeCompare(a.date));
  $('btnMoreSleep').hidden = list.length <= state.sleepLimit;
  $('sleepList').innerHTML = list.length ? list.slice(0, state.sleepLimit).map((s) => {
    const score = recoveryScore(s);
    return `
    <li class="rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="flex items-center gap-3">
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold">${fmtDate(s.date)} · ${decimal(s.hours)} h</p>
          <p class="text-xs text-slate-400">Qualidade ${s.quality}/5 · Cansaço ${s.fatigue}/5 · Dor muscular ${s.soreness}/5</p>
        </div>
        <span class="text-sm font-black text-accent" title="Índice de recuperação">${score}</span>
        <button type="button" data-sleep-edit="${s.date}" class="p-2 rounded-lg text-slate-400 hover:bg-slate-800" aria-label="Editar noite">${icon('pencil', 'w-4 h-4')}</button>
        ${deleteButton('data-sleep-delete', s.date, 'Excluir noite')}
      </div>
      <div class="mt-2 h-2 rounded-full bg-slate-800"><div class="bar h-full rounded-full bg-accent" style="width:${score}%"></div></div>
      ${s.notes ? `<p class="mt-2 text-sm text-slate-300 whitespace-pre-wrap break-words">${esc(s.notes)}</p>` : ''}
    </li>`;
  }).join('') : emptyItem('Nenhuma noite registrada.');
}

function bindSleepEvents() {
  onSubmit('sleepForm', saveSleep);
  $('sDate').addEventListener('change', fillSleepForm);
  $('btnMoreSleep').addEventListener('click', () => { state.sleepLimit += 7; renderSleep(); refreshIcons(); });
}
