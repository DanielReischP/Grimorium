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

// Pontos dos sólidos centrados na origem. O eixo Z aponta para o jogador.
function diceShape(faces) {
  return [2, 4, 6, 8, 10, 12, 20].reduce((best, n) =>
    Math.abs(n - faces) <= Math.abs(best - faces) ? n : best);
}

const diceMeshes = new Map();
function diceMesh(shape) {
  if (diceMeshes.has(shape)) return diceMeshes.get(shape);
  const phi = (1 + Math.sqrt(5)) / 2;
  const points = [];
  const signs = [-1, 1];
  for (const x of signs) {
    if (shape === 8) points.push([x,0,0], [0,x,0], [0,0,x]);
    for (const y of signs) {
      for (const z of signs) {
        if (shape === 6 || shape === 12 || (shape === 4 && x*y*z === 1)) points.push([x,y,z]);
      }
      if (shape === 12 || shape === 20) {
        const a = shape === 12 ? x / phi : x;
        points.push([0,a,y*phi], [a,y*phi,0], [y*phi,0,a]);
      }
    }
  }
  if (shape === 10) {
    // Trapézoedro pentagonal. A altura alternada mantém as quatro pontas coplanares.
    const h = Math.tan(Math.PI / 10) ** 2;
    points.push([0,0,1], [0,0,-1]);
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5;
      points.push([Math.cos(angle), Math.sin(angle), i % 2 ? h : -h]);
    }
  }

  const dot = (a,b) => a.reduce((sum,v,i) => sum + v*b[i], 0);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const unit = a => { const length = Math.hypot(...a); return a.map(v => v/length); };
  const cross = ([x,y,z],[a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
  const radius = Math.max(...points.map(p => Math.hypot(...p)));
  const polygons = [];
  const seen = new Set();
  // Cada plano que deixa todos os outros vértices do mesmo lado define uma face.
  for (let i = 0; i < points.length; i++) {
    for (let j = i+1; j < points.length; j++) {
      for (let k = j+1; k < points.length; k++) {
        const origin = points[i];
        let normal = unit(cross(sub(points[j],origin), sub(points[k],origin)));
        if (dot(normal,origin) < 0) normal = normal.map(v => -v);
        const distances = points.map(p => dot(normal,sub(p,origin)));
        if (distances.some(d => d > 1e-6)) continue;
        const ids = points.map((_,n) => n).filter(n => Math.abs(distances[n]) < 1e-6);
        if (seen.has(ids.join())) continue;
        seen.add(ids.join());
        const center = origin.map((_,axis) => ids.reduce((s,n) => s+points[n][axis],0)/ids.length);
        const up = unit(sub(origin,center));
        const right = cross(up,normal);
        const angle = n => {
          const p = sub(points[n],center);
          return Math.atan2(dot(p,up),dot(p,right));
        };
        ids.sort((a,b) => angle(a)-angle(b));
        polygons.push({ ids, normal, up, right });
      }
    }
  }
  let { right, up, normal } = polygons[0];
  if (shape === 6) {
    up = unit(sub(up,right));
    right = cross(up,normal);
  }
  const mesh = polygons.map(({ids}) => ids.map(id =>
    [right,up,normal].map(axis => dot(points[id],axis)/radius)));
  diceMeshes.set(shape,mesh);
  return mesh;
}

function drawDie(ctx, shape, faces, value, turn) {
  ctx.clearRect(0,0,240,240);
  ctx.save();
  ctx.translate(120,120);
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (shape === 2) {
    const flip = Math.cos(turn * 1.5);
    ctx.rotate(turn / 2);
    ctx.fillStyle = '#97541a';
    ctx.beginPath();
    ctx.ellipse(0,0,92,Math.abs(flip)*84+9,0,0,2*Math.PI);
    ctx.fill();
    ctx.scale(1,Math.max(.001,Math.abs(flip)));
    const gold = ctx.createLinearGradient(-60,-80,60,80);
    gold.addColorStop(0,'#fff1ab');
    gold.addColorStop(.5,'#df9726');
    gold.addColorStop(1,'#ffdf78');
    ctx.fillStyle = gold;
    ctx.strokeStyle = '#824512';
    ctx.lineWidth = 4;
    for (const r of [91,77,69]) {
      ctx.beginPath();
      ctx.arc(0,0,r,0,2*Math.PI);
      if (r === 91) ctx.fill();
      ctx.stroke();
    }
    ctx.font = 'bold 98px Georgia';
    ctx.fillStyle = '#613211';
    ctx.fillText(flip >= 0 ? value : 3-value,0,5);
  } else {
    const xAngle = turn + (shape === 6 ? -.27 : .08);
    const yAngle = turn * 1.5 + (shape === 6 ? .32 : -.07);
    const rotate = ([x,y,z]) => {
      const a = y*Math.cos(xAngle)-z*Math.sin(xAngle);
      const b = y*Math.sin(xAngle)+z*Math.cos(xAngle);
      return [x*Math.cos(yAngle)+b*Math.sin(yAngle), a, b*Math.cos(yAngle)-x*Math.sin(yAngle)];
    };
    diceMesh(shape).forEach((polygon,index) => {
      const vertices = polygon.map(rotate);
      const [a,b,c] = vertices;
      const u = b.map((v,i) => v-a[i]), v = c.map((n,i) => n-a[i]);
      const nx = u[1]*v[2]-u[2]*v[1], ny = u[2]*v[0]-u[0]*v[2], nz = u[0]*v[1]-u[1]*v[0];
      if (nz <= 0) return;
      const length = Math.hypot(nx,ny,nz);
      const light = 26 + 18*(nz + .7*ny - .5*nx)/length;
      ctx.beginPath();
      for (const [x,y] of vertices) ctx.lineTo(112*x,-112*y);
      ctx.closePath();
      ctx.fillStyle = `hsl(354 68% ${light}%)`;
      ctx.fill();
      ctx.strokeStyle = '#f5cb80';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (nz/length < .48 || (index && turn === 0)) return;
      const center = [0,1].map(i => vertices.reduce((sum,p) => sum+p[i],0)*112/vertices.length);
      ctx.save();
      if (index) ctx.globalAlpha = Math.min(1, Math.abs(turn), (nz/length-.48)*5);
      ctx.translate(center[0],-center[1]);
      if (shape === 4) {
        ctx.save();
        ctx.scale(.82,.82);
        ctx.translate(-center[0],center[1]);
        ctx.beginPath();
        for (const [x,y] of vertices) ctx.lineTo(112*x,-112*y);
        ctx.closePath();
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
      ctx.scale(1,nz/length);
      ctx.fillStyle = '#fff5cd';
      const size = shape === 20 ? 44 : shape === 10 ? 47 : 60;
      ctx.font = 'bold ' + size + 'px Georgia';
      ctx.fillText((value-1+index)%faces+1,0,shape === 20 ? 7 : 2,shape === 20 ? 51 : 72);
      ctx.restore();
    });
  }
  ctx.restore();
}

async function animateDice(tray, values, faces) {
  tray.replaceChildren();
  const shape = diceShape(faces);
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const visible = values.slice(0,4);
  const animations = visible.map((value,index) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 240;
    canvas.className = 'dice-model';
    tray.append(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!motion) return drawDie(ctx,shape,faces,value,0);
    const start = performance.now() + index*55;
    const direction = index % 2 ? -1 : 1;
    return new Promise(resolve => {
      function frame(now) {
        const t = Math.min(1,Math.max(0,(now-start)/950));
        const remaining = (1-t)**1.65;
        const bounce = Math.abs(Math.sin(t*3*Math.PI))*(1-t)*(shape === 2 ? 50 : 34);
        canvas.style.transform = `translate(${-direction*118*remaining}px,${-bounce}px)`;
        drawDie(ctx,shape,faces,value,direction*4*Math.PI*remaining);
        if (t < 1 && canvas.isConnected) requestAnimationFrame(frame);
        else resolve();
      }
      frame(performance.now());
    });
  });
  if (values.length > visible.length) tray.append('+' + (values.length-visible.length));
  await Promise.all(animations);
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
        if (record.extras) {
          const extras = document.createElement('small');
          extras.textContent = record.extras;
          row.append(extras);
        }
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

function signedDiceValue(value) {
  return (value < 0 ? '− ' : '+ ') + Math.abs(value).toLocaleString('pt-BR', { maximumFractionDigits: 12 });
}

function setupDiceExtras(form, sheet) {
  const select = form.querySelector('.dice-select');
  const selected = form.querySelector('.dice-selected');
  const summary = form.querySelector('.dice-preview');
  const choices = new Map();
  const active = new Set();
  for (const section of sheetSections(sheet)) {
    const group = document.createElement('optgroup');
    group.label = section.nome;
    for (const field of section.campos) {
      const raw = String(field.valor ?? '').trim();
      if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw)) continue;
      const value = Number(raw.replace(',', '.'));
      if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) continue;
      const option = new Option(field.nome + ' (' + signedDiceValue(value) + ')', String(choices.size));
      choices.set(option, { value, label: section.nome + ' · ' + field.nome });
      group.append(option);
    }
    if (group.childElementCount) select.append(group);
  }
  if (!choices.size) {
    select.disabled = true;
    select.options[0].text = 'Nenhum campo numérico na ficha';
  }

  function read() {
    const items = Array.from(active, option => choices.get(option));
    const sum = Number(items.reduce((acc, item) => acc + item.value, 0).toFixed(12));
    const text = items.map(item => signedDiceValue(item.value) + ' (' + item.label + ')').join(' ');
    return { sum, text };
  }

  function preview() {
    const dice = parseDice(form.elements.expression.value);
    const { sum } = read();
    summary.textContent = dice && active.size
      ? 'Rolagem final: ' + dice.count + 'd' + dice.faces + ' ' + signedDiceValue(dice.bonus + sum)
      : '';
  }
  form.elements.expression.addEventListener('input', preview);
  select.onchange = () => {
    const option = select.selectedOptions[0];
    const item = choices.get(option);
    if (!item || active.has(option)) return;
    active.add(option);
    select.selectedIndex = 0;
    option.disabled = true;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = item.label + ' ' + signedDiceValue(item.value) + '  ×';
    chip.setAttribute('aria-label', 'Remover ' + item.label);
    chip.onclick = () => {
      option.disabled = false;
      active.delete(option);
      chip.remove();
      preview();
      select.focus();
    };
    selected.append(chip);
    preview();
  };
  return read;
}

function openDice(sheet, expression = '1d20', fieldName = '') {
  const dialog = document.createElement('dialog');
  dialog.className = 'dice-dialog';
  dialog.setAttribute('aria-labelledby', 'dice-title');
  dialog.innerHTML = `<h2 id="dice-title"></h2>
    <form><label>Expressão de dados<input class="form-input" name="expression" required autocomplete="off"></label>
    <p>Use de 1 a 100 dados com 2 a 1000 faces. Ex.: 2d6 + 3.</p>
    <fieldset class="dice-extras">
      <label>Somar à rolagem (opcional)
        <select class="form-input dice-select"><option value="">Escolha um campo da ficha</option></select>
      </label>
      <div class="dice-selected"></div>
      <div class="dice-preview" aria-live="polite"></div>
    </fieldset>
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
  const readExtras = setupDiceExtras(form, sheet);
  const extras = form.querySelector('.dice-extras');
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
    const { sum, text } = readExtras();
    if (Math.abs(dice.bonus) + Math.abs(sum) + dice.count * dice.faces > Number.MAX_SAFE_INTEGER) {
      output.textContent = 'Os valores selecionados ultrapassam o limite da rolagem.';
      return;
    }
    const { values, total: base } = rollDice(dice);
    const total = Number((base + sum).toFixed(12));
    const refreshHistory = saveRoll({
      date: new Date().toISOString(), field: fieldName || 'Teste avulso',
      expression: input.value.trim(), values, total, extras: text
    });
    dialog.querySelector('.dice-clear').disabled = true;
    extras.disabled = submit.disabled = input.readOnly = true;
    output.textContent = 'Rolando…';
    await animateDice(tray, values, dice.faces);
    refreshHistory();
    dialog.querySelector('.dice-clear').disabled = false;
    extras.disabled = submit.disabled = input.readOnly = false;
    const modifier = dice.bonus ? (dice.bonus > 0 ? ' + ' : ' − ') + Math.abs(dice.bonus) : '';
    output.textContent = 'Total ' + total + '   ·   [' + values.join(', ') + ']' + modifier + (text ? ' ' + text : '');
  };
  form.querySelector('[type="button"]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once:true });
  document.body.append(dialog);
  dialog.showModal();
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-roll-sheet]');
  if (!button) return;
  const sheet = fichas.find(item => String(item.id) === button.dataset.rollSheet);
  if (sheet) openDice(sheet, button.dataset.expression, button.dataset.field);
});
