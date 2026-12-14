const sheetAppearance = (() => {
  const key = 'grimorium_appearance_v1';
  const colors = {
    gold: 'Destaque', red: 'Botões principais', bg: 'Fundo da página',
    bg2: 'Painéis', 'card-bg': 'Pergaminho dos cartões', parch: 'Texto dos painéis'
  };
  const ranges = {
    sidebar: ['Largura do menu',160,280,220,'sidebar-w'],
    cards: ['Largura de referência',240,480,320,'sheet-width'],
    gap: ['Espaço entre cartões',6,28,14,'sheet-gap'],
    radius: ['Cantos dos cartões',0,24,5,'card-radius']
  };
  const fonts = {
    display: ["'Cinzel', serif", "'IM Fell English', serif", 'Georgia, serif', "'Times New Roman', serif", 'Garamond, serif', 'Verdana, sans-serif'],
    body: ["'Crimson Text', serif", 'Georgia, serif', "'IM Fell English', serif", 'Palatino, serif', 'Arial, sans-serif', 'Verdana, sans-serif']
  };
  const dialog = document.createElement('dialog');
  dialog.id = 'modal-custom';
  dialog.setAttribute('aria-labelledby','appearance-title');
  dialog.innerHTML = `
    <header><h2 id="appearance-title">✦ Aparência</h2>
      <button aria-label="Fechar sem aplicar" id="modal-custom-close">✕</button>
    </header>
    <div class="appearance-work">
      <div class="appearance-controls">
        <div class="appearance-tabs" aria-label="Ajustes de aparência"></div>
        <div class="appearance-scroll">
          <section data-panel="Temas">
            <h3>Temas do Grimorium</h3>
            <div class="theme-grid">
              <button type="button" class="theme-swatch active" data-theme="" style="background:linear-gradient(135deg,#1a1208,#b8860b)"><span>Clássico</span></button>
          <button type="button" class="theme-swatch" data-theme="shadow" style="background:linear-gradient(135deg,#0d0d18,#7b68ee)"><span>Sombra</span></button>
          <button type="button" class="theme-swatch" data-theme="blood" style="background:linear-gradient(135deg,#1a0808,#cc2200)"><span>Sangue</span></button>
          <button type="button" class="theme-swatch" data-theme="forest" style="background:linear-gradient(135deg,#0a140a,#4a8b2a)"><span>Floresta</span></button>
          <button type="button" class="theme-swatch" data-theme="ocean" style="background:linear-gradient(135deg,#0a0e1a,#1a6b8b)"><span>Oceano</span></button>
            </div>
            <h3>Meus temas</h3>
            <div id="my-themes"></div>
            <div class="theme-create">
              <input id="theme-name" maxlength="40" placeholder="Nome do tema" aria-label="Nome do tema">
              <button id="theme-save">Salvar tema</button>
            </div>
            <p>Guarde a combinação atual neste navegador. Confirme as alterações em Aplicar.</p>
          </section>
          <section data-panel="Cores" hidden>
            <h3>Paleta personalizada</h3>
            <div id="appearance-colors"></div>
            <p>Escolha uma cor ou digite o código hexadecimal.</p>
          </section>
          <section data-panel="Fontes" hidden>
            <h3>Tipografia</h3>
            <label>Títulos<select id="font-display-sel"></select></label>
            <label>Texto<select id="font-body-sel"></select></label>
            <p>As fontes disponíveis dependem do dispositivo e da conexão.</p>
          </section>
          <section data-panel="Layout" hidden>
            <h3>Menu e cartões</h3>
            <div id="appearance-ranges"></div>
            <p>A largura se adapta ao espaço disponível. Em telas pequenas, o menu lateral é recolhido.</p>
          </section>
          <div id="theme-message" role="status"></div>
        </div>
      </div>
      <aside class="appearance-sample" aria-label="Prévia ao vivo">
        <div class="sample-title">✦ Prévia ao vivo</div>
        <div class="sample-card">
          <div class="sample-banner">☽ &nbsp; Grimorium</div>
          <div class="sample-paper"><strong>Lyra Silverstring</strong>
            <div>Barda · Nível 4</div>
            <div class="sample-stat">Agilidade <b>+3</b></div>
          </div>
        </div>
        <div class="sample-panel">Diário de campanha</div>
        <div class="sample-action">⚄ Rolar dados</div>
      </aside>
    </div>
    <footer><button id="custom-reset">Restaurar padrão</button>
      <button id="custom-cancel">Cancelar</button>
      <button id="custom-apply">Aplicar</button>
    </footer>`;
  document.body.append(dialog);
  const byId = id => document.getElementById(id);
  const message = byId('theme-message');
  const swatches = [...dialog.querySelectorAll('.theme-swatch')];
  const panels = [...dialog.querySelectorAll('[data-panel]')];
  const sample = dialog.querySelector('.appearance-sample');
  let body = document.body;
  let style = body.style;
  let onSheetApply = null;
  let followSite = false;
  let applied = {};
  let saved = [];
  try { applied = JSON.parse(localStorage.getItem(key)) || {}; } catch {}

  function switchPanel(active) {
    for (const panel of panels) {
      panel.hidden = panel !== active;
      panel.tabButton.setAttribute('aria-pressed',String(!panel.hidden));
    }
    message.textContent = '';
    dialog.querySelector('.appearance-scroll').scrollTop = 0;
  }
  for (const panel of panels) {
    const tab = document.createElement('button');
    tab.textContent = panel.dataset.panel;
    tab.onclick = () => switchPanel(panel);
    panel.tabButton = tab;
    dialog.querySelector('.appearance-tabs').append(tab);
  }

  const defaults = {};
  const hexColor = /^#[0-9a-f]{6}$/i;
  function setColor(target, name, value, standard) {
    target.setProperty('--' + name, value === standard ? '' : value);
    if (name === 'gold') {
      for (const shade of ['gold2','gold3']) target.setProperty('--' + shade, value === standard ? '' : value);
    }
    if (name === 'card-bg' || name === 'red') {
      const [r,g,b] = value.slice(1).match(/../g).map(n => parseInt(n,16));
      const light = (r*299 + g*587 + b*114) > 140000;
      target.setProperty(name === 'red' ? '--action-text' : '--card-ink',light ? '#241809' : '#fff5dd');
    }
  }
  function paint(name, value) {
    const input = byId('c-' + name);
    input.value = value;
    byId('hex-' + name).value = input.value;
    setColor(style, name, input.value, defaults[name]);
  }

  function decorate(node, settings) {
    const target = node.style;
    node.classList.toggle('sheet-palette', !!settings);
    for (const swatch of swatches) {
      const theme = swatch.dataset.theme;
      if (theme) node.classList.toggle('theme-' + theme,settings?.theme === theme);
    }
    for (const name of [...Object.keys(colors),'gold2','gold3','action-text','card-ink',
        'font-body','font-display','sheet-width','sheet-gap','card-radius']) target.removeProperty('--' + name);
    if (!settings) return;
    const computed = getComputedStyle(node);
    for (const name of Object.keys(colors)) {
      const value = settings[name];
      if (hexColor.test(value)) setColor(target,name,value,computed.getPropertyValue('--' + name).trim());
    }
    for (const [name,options] of Object.entries(fonts)) {
      if (options.includes(settings[name])) target.setProperty('--font-' + name,settings[name]);
    }
    for (const [name,[,min,max,,property]] of Object.entries(ranges)) {
      const size = Number(settings[name]);
      if (name !== 'sidebar' && size >= min && size <= max) target.setProperty('--' + property,size + 'px');
    }
  }
  for (const [name,label] of Object.entries(colors)) {
    const row = document.createElement('div');
    row.className = 'palette-line';
    row.innerHTML = '<label for="c-'+name+'">'+label+'</label><input type="color" id="c-'+name+'"><input maxlength="7" id="hex-'+name+'" aria-label="Código de '+label+'">';
    byId('appearance-colors').append(row);
    const [picker,hex] = row.querySelectorAll('input');
    picker.oninput = () => paint(name,picker.value);
    hex.oninput = () => {
      const value = hex.value.startsWith('#') ? hex.value : '#' + hex.value;
      if (hexColor.test(value)) paint(name,value);
    };
    hex.onblur = () => { hex.value = picker.value; };
  }
  for (const [name,options] of Object.entries(fonts)) {
    const input = byId('font-' + name + '-sel');
    for (const value of options) input.add(new Option(value.split(',')[0].replaceAll("'",""),value));
    input.onchange = () => {
      style.setProperty('--font-' + name,input.value);
      input.style.fontFamily = input.value;
    };
  }
  for (const [name,[title,min,max,value,property]] of Object.entries(ranges)) {
    const row = document.createElement('label');
    row.innerHTML = title + '<span id="r-'+name+'-val"></span><input type="range" id="r-'+name+'" min="'+min+'" max="'+max+'" value="'+value+'">';
    byId('appearance-ranges').append(row);
    const input = row.querySelector('input');
    input.oninput = () => {
      const size = input.value + 'px';
      row.querySelector('span').textContent = size;
      style.setProperty('--' + property,size);
    };
  }

  function chooseTheme(theme) {
    for (const button of swatches) {
      const active = button.dataset.theme === theme;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
      if (button.dataset.theme) body.classList.toggle('theme-' + button.dataset.theme,active);
    }
    for (const name of [...Object.keys(colors),'gold2','gold3']) style.removeProperty('--' + name);
    const computed = getComputedStyle(body);
    for (const name of Object.keys(colors)) {
      defaults[name] = computed.getPropertyValue('--' + name).trim();
      paint(name,defaults[name]);
    }
  }
  function markCustom() {
    followSite = false;
    message.textContent = '';
  }
  dialog.addEventListener('input',markCustom);
  for (const swatch of swatches) swatch.onclick = () => {
    markCustom();
    chooseTheme(swatch.dataset.theme);
  };

  function restore(settings) {
    chooseTheme(swatches.some(b => b.dataset.theme === settings.theme) ? settings.theme : '');
    for (const name of Object.keys(colors)) if (hexColor.test(settings[name])) paint(name,settings[name]);
    for (const [name,options] of Object.entries(fonts)) {
      const input = byId('font-' + name + '-sel');
      input.value = options.includes(settings[name]) ? settings[name] : options[0];
      input.onchange();
    }
    for (const name of Object.keys(ranges)) {
      const input = byId('r-' + name);
      input.value = settings[name] ?? input.defaultValue;
      input.oninput();
    }
  }
  function snapshot() {
    const settings = { theme: dialog.querySelector('.theme-swatch.active').dataset.theme };
    for (const name of Object.keys(colors)) settings[name] = byId('c-' + name).value;
    for (const name of Object.keys(fonts)) settings[name] = byId('font-' + name + '-sel').value;
    for (const name of Object.keys(ranges)) settings[name] = byId('r-' + name).value;
    return settings;
  }
  function listThemes() {
    const list = byId('my-themes');
    list.replaceChildren();
    for (const entry of saved) {
      const row = document.createElement('div');
      const load = document.createElement('button');
      load.textContent = entry.name;
      load.onclick = () => {
        markCustom();
        restore(entry.settings);
        message.textContent = 'Prévia de ' + entry.name + '.';
      };
      const remove = document.createElement('button');
      remove.textContent = 'Excluir';
      remove.setAttribute('aria-label','Excluir ' + entry.name);
      remove.onclick = () => {
        saved = saved.filter(item => item !== entry);
        listThemes();
        message.textContent = 'Tema removido. Aplique para confirmar ou cancele para desfazer.';
      };
      row.append(load);
      if (!onSheetApply) row.append(remove);
      list.append(row);
    }
  }
  byId('theme-save').onclick = () => {
    const input = byId('theme-name');
    const name = input.value.trim();
    if (!name) {
      message.textContent = 'Dê um nome ao tema.';
      input.focus();
      return;
    }
    const index = saved.findIndex(entry => entry.name.toLowerCase() === name.toLowerCase());
    const entry = {name,settings:snapshot()};
    if (index < 0) saved.push(entry);
    else if (confirm('Atualizar o tema “' + saved[index].name + '”?')) saved[index] = entry;
    else return;
    input.value = '';
    listThemes();
    message.textContent = 'Tema adicionado. Clique em Aplicar para guardar.';
  };
  restore(applied);
  function close() {
    dialog.close();
    dialog.classList.remove('open');
    onSheetApply = null;
    body = document.body;
    style = body.style;
    sample.removeAttribute('style');
    sample.className = 'appearance-sample';
    restore(applied);
  }
  byId('custom-apply').onclick = () => {
    if (onSheetApply) {
      const settings = followSite ? null : snapshot();
      if (settings) delete settings.sidebar;
      if (onSheetApply(settings) === false) {
        message.textContent = 'Não foi possível salvar a ficha. Confira o armazenamento ou recarregue a página.';
        return;
      }
      close();
      return;
    }
    const next = {...snapshot(),saved};
    try { localStorage.setItem(key,JSON.stringify(next)); }
    catch { message.textContent = 'Não foi possível salvar neste navegador.'; return; }
    applied = next;
    close();
    showToast('Aparência salva.');
  };
  byId('custom-reset').onclick = () => {
    if (onSheetApply) {
      followSite = true;
      restore(applied);
      message.textContent = 'Clique em Aplicar para acompanhar o tema do site.';
      return;
    }
    restore({});
    message.textContent = 'Prévia do padrão. Seus temas serão mantidos.';
  };
  byId('modal-custom-close').onclick = byId('custom-cancel').onclick = close;
  dialog.oncancel = e => { e.preventDefault(); close(); };
  dialog.onclick = e => {
    const rect = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) close();
  };
  function open(sheet, callback) {
    const individual = !!sheet;
    onSheetApply = callback;
    followSite = false;
    dialog.classList.toggle('for-sheet',individual);
    byId('appearance-title').textContent = individual ? '✦ Aparência da ficha' : '✦ Aparência';
    byId('custom-reset').textContent = individual ? 'Usar tema do site' : 'Restaurar padrão';
    sample.querySelector('strong').textContent = individual ? sheet.nome || 'Novo personagem' : 'Lyra Silverstring';
    sample.querySelector('.sample-paper div').textContent = individual ? sheet.campanha || 'Ficha de personagem' : 'Barda · Nível 4';
    if (individual) {
      sample.classList.add('sheet-palette');
      body = sample;
      style = sample.style;
      restore(sheet.aparencia || applied);
    }
    saved = Array.isArray(applied.saved) ? applied.saved.filter(entry => typeof entry?.name === 'string' && entry.settings) : [];
    byId('theme-name').value = '';
    listThemes();
    switchPanel(panels[0]);
    dialog.classList.add('open');
    dialog.showModal();
    dialog.querySelector('.theme-swatch.active').focus();
  }
  for (const button of document.querySelectorAll('[data-action="custom"]')) button.onclick = () => open();
  return { open, decorate };
})();
