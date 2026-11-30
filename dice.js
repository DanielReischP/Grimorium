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

function openDice(sheet, expression = '1d20', fieldName = '') {
  const dialog = document.createElement('dialog');
  dialog.className = 'dice-dialog';
  dialog.setAttribute('aria-labelledby', 'dice-title');
  dialog.innerHTML = `<h2 id="dice-title"></h2>
    <form><label>Expressão de dados<input class="form-input" name="expression" required autocomplete="off"></label>
    <p>Use de 1 a 100 dados com 2 a 1000 faces. Ex.: 2d6 + 3.</p>
    <div class="dice-actions"><button class="btn btn-gold" type="submit">Rolar</button>
    <button class="btn btn-ghost" type="button">Fechar</button></div></form>
    <output aria-live="polite"></output>`;
  const form = dialog.querySelector('form');
  const input = form.elements.expression;
  const output = dialog.querySelector('output');
  dialog.querySelector('h2').textContent = [sheet.nome, fieldName || 'Rolagem de dados'].join(' · ');
  input.value = expression;
  form.onsubmit = event => {
    event.preventDefault();
    const dice = parseDice(input.value);
    if (!dice) {
      output.textContent = 'Expressão inválida. Tente d20, 2d6 + 3 ou 1d8 - 1.';
      input.focus();
      return;
    }
    const { values, total } = rollDice(dice);
    const modifier = dice.bonus ? (dice.bonus > 0 ? ' + ' : ' − ') + Math.abs(dice.bonus) : '';
    output.textContent = 'Total ' + total + '   ·   [' + values.join(', ') + ']' + modifier;
  };
  dialog.querySelector('[type="button"]').onclick = () => dialog.close();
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
