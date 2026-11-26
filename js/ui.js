'use strict';

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
}

/* Modal de confirmação: resolve com o valor do botão escolhido ou null */
function ask(title, text, actions) {
  const dlg = $('modal');
  $('modalTitle').textContent = title;
  $('modalText').textContent = text;
  const box = $('modalActions');
  box.innerHTML = '';
  if (typeof dlg.showModal !== 'function') {
    return Promise.resolve(window.confirm(`${title}\n\n${text}`) ? actions[actions.length - 1].value : null);
  }
  return new Promise((resolve) => {
    let result = null;
    [{ label: 'Cancelar', value: null }, ...actions].forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.label;
      b.className = 'rounded-xl px-4 py-2 text-sm font-semibold ' +
        (a.danger ? 'bg-red-500 text-white' : a.value ? 'bg-accent text-slate-950' : 'border border-slate-700');
      b.onclick = () => { result = a.value; dlg.close(); };
      box.appendChild(b);
    });
    dlg.addEventListener('close', () => resolve(result), { once: true });
    dlg.showModal();
  });
}
