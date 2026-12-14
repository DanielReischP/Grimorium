(() => {
  document.body.insertAdjacentHTML('beforeend', `<div class="modal-overlay" id="modal-custom">
  <div class="grimorium-modal custom-modal">
    <div class="modal-header">
      <span style="font-size:18px">🎨</span>
      <div class="modal-title">Customizar Interface</div>
      <button class="modal-close" aria-label="Fechar" id="modal-custom-close">✕</button>
    </div>
    <div class="modal-body">

      <div class="custom-section">
        <div class="custom-section-title">Tema de Cor</div>
        <div class="theme-grid">
          <button type="button" class="theme-swatch active" data-theme="" style="background:linear-gradient(135deg,#1a1208,#b8860b)"><span>Clássico</span></button>
          <button type="button" class="theme-swatch" data-theme="shadow" style="background:linear-gradient(135deg,#0d0d18,#7b68ee)"><span>Sombra</span></button>
          <button type="button" class="theme-swatch" data-theme="blood" style="background:linear-gradient(135deg,#1a0808,#cc2200)"><span>Sangue</span></button>
          <button type="button" class="theme-swatch" data-theme="forest" style="background:linear-gradient(135deg,#0a140a,#4a8b2a)"><span>Floresta</span></button>
          <button type="button" class="theme-swatch" data-theme="ocean" style="background:linear-gradient(135deg,#0a0e1a,#1a6b8b)"><span>Oceano</span></button>
        </div>
      </div>

      <div class="custom-section">
        <div class="custom-section-title">Cores Personalizadas</div>
        <div class="color-row">
          <span class="color-label">Cor de Destaque (Ouro)</span>
          <input type="color" class="color-input" id="c-gold" value="#b8860b">
        </div>
        <div class="color-row">
          <span class="color-label">Cor de Perigo (Vermelho)</span>
          <input type="color" class="color-input" id="c-red" value="#8b1a1a">
        </div>
        <div class="color-row">
          <span class="color-label">Fundo Principal</span>
          <input type="color" class="color-input" id="c-bg" value="#1a1208">
        </div>
      </div>

      <div class="custom-section">
        <div class="custom-section-title">Tipografia</div>
        <div class="font-option">
          <span class="color-label">Fonte dos Títulos</span>
          <select class="font-select" id="font-display-sel">
            <option value="'Cinzel', serif">Cinzel (Clássica)</option>
            <option value="'IM Fell English', serif">IM Fell English</option>
            <option value="Georgia, serif">Georgia</option>
            <option value="'Times New Roman', serif">Times New Roman</option>
          </select>
        </div>
        <div class="font-option">
          <span class="color-label">Fonte do Corpo</span>
          <select class="font-select" id="font-body-sel">
            <option value="'Crimson Text', serif">Crimson Text</option>
            <option value="Georgia, serif">Georgia</option>
            <option value="'IM Fell English', serif">IM Fell English</option>
            <option value="Palatino, serif">Palatino</option>
          </select>
        </div>
      </div>

      <div class="custom-section">
        <div class="custom-section-title">Layout & Espaçamento</div>
        <div class="range-row">
          <span class="range-label">Largura Sidebar</span>
          <input type="range" class="range-input" id="r-sidebar" min="160" max="280" value="220">
          <span class="range-val" id="r-sidebar-val">220px</span>
        </div>
        <div class="range-row">
          <span class="range-label">Largura de referência</span>
          <input type="range" class="range-input" id="r-cards" min="240" max="480" value="320">
          <span class="range-val" id="r-cards-val">200px</span>
        </div>
        <div class="range-row">
          <span class="range-label">Espaço entre cards</span>
          <input type="range" class="range-input" id="r-gap" min="6" max="28" value="14">
          <span class="range-val" id="r-gap-val">14px</span>
        </div>
      </div>

      <div class="form-footer">
        <button class="btn btn-ghost" id="custom-reset">↺ Resetar</button>
        <button class="btn btn-primary" id="custom-apply">✦ Aplicar</button>
      </div>
    </div>
  </div>
</div>`);
  const key = 'grimorium_appearance_v1';
  const byId = id => document.getElementById(id);
  const modal = byId('modal-custom');
  const swatches = [...modal.querySelectorAll('.theme-swatch')];
  const colors = ['gold', 'red', 'bg'];
  const fonts = ['display', 'body'];
  const ranges = ['sidebar', 'cards', 'gap'];
  const body = document.body;
  const style = body.style;
  let applied = {};
  try { applied = JSON.parse(localStorage.getItem(key)) || {}; } catch {}

  function chooseTheme(theme) {
    for (const button of swatches) {
      const active = button.dataset.theme === theme;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      if (button.dataset.theme) body.classList.toggle('theme-' + button.dataset.theme, active);
    }
    style.removeProperty('--gold2');
    for (const color of colors) {
      style.removeProperty('--' + color);
      byId('c-' + color).value = getComputedStyle(body).getPropertyValue('--' + color).trim();
    }
  }

  function restore(settings) {
    chooseTheme(swatches.some(b => b.dataset.theme === settings.theme) ? settings.theme : '');
    for (const color of colors) {
      const input = byId('c-' + color);
      if (settings[color] && settings[color] !== input.value) {
        input.value = settings[color];
        style.setProperty('--' + color, input.value);
        if (color === 'gold') style.setProperty('--gold2', input.value);
      }
    }
    for (const font of fonts) {
      const input = byId('font-' + font + '-sel');
      input.value = settings[font] || input.options[0].value;
      if (input.selectedIndex < 0) input.selectedIndex = 0;
      style.setProperty('--font-' + font, input.value);
    }
    for (const range of ranges) {
      const input = byId('r-' + range);
      input.value = settings[range] ?? input.defaultValue;
      input.oninput();
    }
    style.setProperty('--sidebar-w', byId('r-sidebar').value + 'px');
    style.setProperty('--sheet-gap', byId('r-gap').value + 'px');
    style.setProperty('--sheet-width', byId('r-cards').value + 'px');
  }

  for (const range of ranges) {
    const input = byId('r-' + range);
    input.oninput = () => { byId(input.id + '-val').textContent = input.value + 'px'; };
  }
  for (const button of swatches) button.onclick = () => chooseTheme(button.dataset.theme);
  restore(applied);
  function close() {
    modal.classList.remove('open');
    restore(applied);
  }
  function save(settings) {
    applied = settings;
    close();
    try {
      localStorage.setItem(key, JSON.stringify(settings));
      showToast(settings.theme === undefined ? 'Tema restaurado.' : 'Aparência salva.');
    } catch { showToast('Aparência aplicada apenas nesta página.'); }
  }
  byId('custom-apply').onclick = () => {
    const settings = { theme: modal.querySelector('.theme-swatch.active').dataset.theme };
    for (const color of colors) settings[color] = byId('c-' + color).value;
    for (const font of fonts) settings[font] = byId('font-' + font + '-sel').value;
    for (const range of ranges) settings[range] = byId('r-' + range).value;
    save(settings);
  };
  byId('custom-reset').onclick = () => save({});
  byId('modal-custom-close').onclick = close;
  modal.onclick = event => { if (event.target === modal) close(); };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && modal.classList.contains('open')) close();
  });
  for (const button of document.querySelectorAll('[data-action="custom"]')) {
    button.onclick = () => {
      modal.classList.add('open');
      modal.querySelector('.theme-swatch.active').focus();
    };
  }
})();
