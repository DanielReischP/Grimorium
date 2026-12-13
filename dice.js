// Notação NdF, com um modificador inteiro opcional.
function parseDice(value) {
  const match = /^\s*(\d*)d(\d+)(?:\s*([+-])\s*(\d+))?\s*$/i.exec(value);
  if (!match) return null;
  const count = Number(match[1] || 1);
  const faces = Number(match[2]);
  const bonus = Number((match[3] || '') + (match[4] || '0'));
  if (count < 1 || count > 100 || faces < 2 || faces > 1000 || !Number.isSafeInteger(Math.abs(bonus) + count * faces)) return null;
  return { count, faces, bonus };
}

function rollDice({ count, faces, bonus }, random = Math.random) {
  const values = Array.from({ length: count }, () => 1 + Math.floor(random() * faces));
  return { values, total: values.reduce((sum, value) => sum + value, bonus) };
}

async function animateDice(tray, values, faces) {
  tray.replaceChildren();
  const animations = [];
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const visible = values.slice(0, 4);
  visible.forEach((value, index) => {
    const cube = document.createElement('div');
    cube.className = 'dice-cube';
    for (let side = 0; side < 6; side++) {
      const face = document.createElement('span');
      face.textContent = (value - 1 + side) % faces + 1;
      cube.append(face);
    }
    tray.append(cube);
    if (!motion || !cube.animate) return;
    const direction = index % 2 ? -1 : 1;
    const spin = (x, y, angle) =>
      `translate(${direction * x}px,${y}px) rotateX(${angle - 12}deg) rotateY(${direction * angle + 18}deg)`;
    const animation = cube.animate([
      { transform: spin(-160, -42, 720), easing: 'ease-in' },
      { transform: spin(-76, 12, 360), offset: .38, easing: 'ease-out' },
      { transform: spin(-41, -16, 206), offset: .56, easing: 'ease-in' },
      { transform: spin(-14, 12, 72), offset: .76, easing: 'ease-out' },
      { transform: spin(-6, -4, 28), offset: .88 },
      { transform: spin(0, 0, 0) }
    ], { duration: 880, delay: index * 65, fill: 'backwards' });
    animations.push(animation.finished);
  });
  if (values.length > visible.length) tray.append('+' + (values.length - visible.length));
  await Promise.allSettled(animations);
}

function diceHistoryKey(id) {
  return 'grimoire_rolls_' + id;
}

function setupDiceHistory(dialog, sheet) {
  const key = diceHistoryKey(sheet.id);
  const list = dialog.querySelector('ol');
  const clear = dialog.querySelector('.dice-clear');
  const warning = dialog.querySelector('[role="status"]');
  function read() {
    const records = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(records)) throw new Error('Histórico inválido');
    return records;
  }
  function render() {
    try {
      const records = read();
      list.replaceChildren();
      for (const record of records) {
        const row = document.createElement('li');
        const heading = document.createElement('strong');
        heading.textContent = record.field + ' · Total ' + record.total;
        const time = document.createElement('small');
        time.textContent = new Date(record.date).toLocaleString('pt-BR');
        row.append(heading, time, record.expression + ' → [' + record.values.join(', ') + ']');
        list.append(row);
      }
      clear.hidden = !records.length;
      if (!records.length) list.append('Nenhuma rolagem nesta ficha.');
    } catch {
      warning.textContent = 'Não foi possível ler o histórico.';
    }
  }
  clear.onclick = () => {
    if (!confirm('Limpar todas as rolagens de ' + sheet.nome + '?')) return;
    try {
      localStorage.removeItem(key);
      warning.textContent = '';
      render();
    } catch {
      warning.textContent = 'Não foi possível limpar o histórico.';
    }
  };
  render();
  return record => {
    try {
      const records = [record, ...read()].slice(0, 100);
      localStorage.setItem(key, JSON.stringify(records));
      warning.textContent = '';
    } catch {
      warning.textContent = 'Rolagem não salva. Verifique o armazenamento do navegador.';
    }
    return render;
  };
}

function openDice(sheet, expression = '1d20', fieldName = '') {
  const dialog = document.createElement('dialog');
  dialog.className = 'dice-dialog';
  dialog.setAttribute('aria-labelledby', 'dice-title');
  dialog.innerHTML = `<h2 id="dice-title"></h2>
    <form><label>Expressão de dados<input class="form-input" name="expression" required autocomplete="off"></label>
    <p>Use de 1 a 100 dados com 2 a 1000 faces. Ex.: 2d6 + 3.</p>
    <div class="dice-actions"><button class="btn btn-gold" type="submit">Rolar</button>
    <button class="btn btn-ghost" type="button">Fechar</button></div></form>
    <div class="dice-tray" aria-hidden="true"></div>
    <output aria-live="polite"></output>
    <div role="status"></div>
    <details class="dice-history"><summary>Histórico de rolagens</summary>
      <ol></ol>
      <button type="button" class="btn btn-ghost dice-clear">Limpar histórico</button>
    </details>`;
  const saveRoll = setupDiceHistory(dialog, sheet);
  const form = dialog.querySelector('form');
  const input = form.elements.expression;
  const output = dialog.querySelector('output');
  dialog.querySelector('h2').textContent = [sheet.nome, fieldName || 'Rolagem de dados'].join(' · ');
  input.value = expression;
  const tray = dialog.querySelector('.dice-tray');
  const submit = form.querySelector('[type="submit"]');
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const dice = parseDice(input.value);
    if (!dice) {
      tray.replaceChildren();
      output.textContent = 'Expressão inválida. Tente d20, 2d6 + 3 ou 1d8 - 1.';
      input.focus();
      return;
    }
    const { values, total } = rollDice(dice);
    const refreshHistory = saveRoll({
      date: new Date().toISOString(), field: fieldName || 'Teste avulso',
      expression: input.value.trim(), values, total
    });
    dialog.querySelector('.dice-clear').disabled = true;
    submit.disabled = input.readOnly = true;
    output.textContent = 'Rolando…';
    await animateDice(tray, values, dice.faces);
    refreshHistory();
    dialog.querySelector('.dice-clear').disabled = false;
    submit.disabled = input.readOnly = false;
    const modifier = dice.bonus ? (dice.bonus > 0 ? ' + ' : ' − ') + Math.abs(dice.bonus) : '';
    output.textContent = 'Total ' + total + '   ·   [' + values.join(', ') + ']' + modifier;
  };
  form.querySelector('[type="button"]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once:true });
  document.body.append(dialog);
  dialog.showModal();
  if (fieldName) form.requestSubmit();
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-roll-sheet]');
  if (!button) return;
  const sheet = fichas.find(item => String(item.id) === button.dataset.rollSheet);
  if (sheet) openDice(sheet, button.dataset.expression, button.dataset.field);
});
