'use strict';

/* ================= Saúde: testes de mobilidade ================= */
function setupTests() {
  $('mTest').innerHTML = Object.entries(MOBILITY_TESTS).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('');
}

function updateTestFields() {
  const def = MOBILITY_TESTS[$('mTest').value];
  $('mHow').textContent = def.how;
  $('mSides').hidden = !def.sides;
  $('mSingle').hidden = def.sides;
  document.querySelectorAll('#testForm [data-unit]').forEach((el) => { el.textContent = def.unit; });
  ['mLeft', 'mRight', 'mValue'].forEach((id) => {
    $(id).min = def.min;
    $(id).max = def.max;
    $(id).step = 'any';
    $(id).value = '';
  });
}

function resetTestForm() {
  const test = $('mTest').value;
  $('testForm').reset();
  if (test) $('mTest').value = test;
  $('mDate').max = dateKey();
  $('mDate').value = dateKey();
  updateTestFields();
}

async function saveTest() {
  if (!validDate($('mDate').value)) return;
  const record = normalizeTest({
    id: uid(), date: $('mDate').value, test: $('mTest').value,
    left: $('mLeft').value, right: $('mRight').value, value: $('mValue').value, notes: $('mNotes').value
  });
  if (!record) return toast('Informe ao menos um resultado.');
  if (!await saveHealth('mobility', record)) return;
  resetTestForm();
  toast('Teste salvo.');
}

function deleteTest(id) {
  const t = state.mobility.find((x) => x.id === id);
  if (t) return removeHealth('mobility', id, 'Excluir teste?', `${MOBILITY_TESTS[t.test].label} de ${fmtDate(t.date)}.`);
}

function testResult(t) {
  const def = MOBILITY_TESTS[t.test];
  const show = (v) => v === null ? '—' : `${decimal(v)} ${def.unit}`;
  return def.sides ? `E ${show(t.left)} · D ${show(t.right)}` : show(t.value);
}

/* Compara o valor mais recente de um campo com o anterior */
function trendLine(records, field, def, prefix) {
  const [now, before] = records.filter((r) => r[field] !== null);
  if (!now) return '';
  let change = '<span class="text-slate-500">primeiro registro</span>';
  if (before) {
    const diff = Math.round((now[field] - before[field]) * 10) / 10;
    const better = def.better === 'up' ? diff > 0 : diff < 0;
    change = diff === 0 ? '<span class="text-slate-500">sem mudança</span>'
      : `<span class="${better ? 'text-accent' : 'text-red-400'}">${diff > 0 ? '+' : '−'}${decimal(Math.abs(diff))} ${better ? 'melhora' : 'piora'}</span>`;
  }
  return `<p class="text-sm">${prefix}<strong>${decimal(now[field])} ${def.unit}</strong> <span class="text-xs">${change}</span></p>`;
}

function renderTests() {
  const cards = Object.entries(MOBILITY_TESTS).map(([key, def]) => {
    const records = state.mobility.filter((t) => t.test === key);
    if (!records.length) return '';
    let body = def.sides
      ? trendLine(records, 'left', def, 'E: ') + trendLine(records, 'right', def, 'D: ')
      : trendLine(records, 'value', def, '');
    const both = records.find((r) => r.left !== null && r.right !== null);
    if (def.sides && both) body += `<p class="mt-1 text-xs text-slate-500">Diferença entre lados: ${decimal(Math.abs(both.left - both.right))} ${def.unit} (${fmtDate(both.date, { day: '2-digit', month: 'short' })})</p>`;
    return `<div class="rounded-xl bg-slate-950 border border-slate-800 p-3"><p class="text-xs text-slate-400 mb-1">${def.label}</p>${body}</div>`;
  }).join('');
  $('testLatest').innerHTML = cards || '<p class="text-sm text-slate-500">Faça o primeiro teste para ter uma referência.</p>';

  $('btnMoreTests').hidden = state.mobility.length <= state.testLimit;
  $('testList').innerHTML = state.mobility.length ? state.mobility.slice(0, state.testLimit).map((t) => `
    <li class="flex items-start gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3">
      <div class="min-w-0 flex-1">
        <p class="text-sm font-bold">${MOBILITY_TESTS[t.test].label}</p>
        <p class="text-xs text-slate-400">${fmtDate(t.date)} · ${testResult(t)}</p>
        ${t.notes ? `<p class="mt-1 text-sm text-slate-300 break-words">${esc(t.notes)}</p>` : ''}
      </div>
      ${deleteButton('data-test-delete', t.id, 'Excluir teste')}
    </li>`).join('') : emptyItem('Nenhum teste registrado.');
}

function bindTestEvents() {
  onSubmit('testForm', saveTest);
  $('mTest').addEventListener('change', updateTestFields);
  $('btnMoreTests').addEventListener('click', () => { state.testLimit += 10; renderTests(); refreshIcons(); });
}
