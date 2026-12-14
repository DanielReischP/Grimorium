const workspace = document.getElementById('campaign-workspace');

if (workspace) {
  const storageKey = 'grimorium_campaigns_v1';
  const labels = { campanhas: 'Campanhas', sessoes: 'Sessões', notas: 'Notas', fichas: 'Minhas Fichas', sistemas: 'Sistemas' };
  const singular = { campanhas: 'Campanha', sessoes: 'Sessão', notas: 'Nota', sistemas: 'Sistema' };
  const dialog = document.getElementById('campaign-dialog');
  const form = dialog.querySelector('form');
  const saveError = document.getElementById('campaign-save-error');
  let data = { campanhas: [], sessoes: [], notas: [] };
  let readError = false;
  let campaignFilter = '';
  let activeEditor;
  let activeView;
  let editorTrigger;

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!parsed || !Object.keys(data).every(key => Array.isArray(parsed[key]))) throw new Error();
      data = parsed;
    }
  } catch {
    readError = true;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, action, primary = false) {
    const control = element('button', primary ? 'gm-button gm-primary' : 'gm-button', text);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function campaignName(id) {
    return data.campanhas.find(campaign => campaign.id === id)?.nome ?? '';
  }

  function updateTotals() {
    document.getElementById('campaign-total').textContent = data.campanhas.length;
    document.getElementById('qs-campanhas').textContent = data.campanhas.length;
    document.getElementById('qs-sessoes').textContent = data.sessoes.length;
    const options = document.getElementById('campaign-options');
    options.replaceChildren(...data.campanhas.map(campaign => new Option(campaign.nome, campaign.nome)));
  }

  function setRoute() {
    const [requested, selected] = location.hash.slice(1).split('/');
    const view = Object.hasOwn(labels, requested) ? requested : 'campanhas';
    if (activeView && activeView !== view) closeDetail();
    activeView = view;
    campaignFilter = campaignName(selected) ? selected : '';

    const showSheets = view === 'fichas';
    document.getElementById('content').hidden = !showSheets;
    document.getElementById('sheet-actions').hidden = !showSheets;
    workspace.hidden = showSheets;
    document.getElementById('page-title').textContent = labels[view];
    document.getElementById('crumb-text').textContent = labels[view];
    document.title = labels[view] + ' | Grimorium';
    for (const link of document.querySelectorAll('[data-route]')) {
      const current = link.dataset.route === view;
      link.classList.toggle('active', current);
      if (current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }

    if (!showSheets) render();
    else renderCards();
  }

  function route(view, campaignId = '') {
    location.hash = campaignId ? view + '/' + campaignId : view;
  }

  function formattedDate(value) {
    if (!value) return '';
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
  }

  function linkedSheets(campaign) {
    const names = [campaign.nome, ...campaign.previousNames].map(name => name.toLocaleLowerCase('pt-BR'));
    return fichas.filter(sheet => names.includes(String(sheet.campanha ?? '').trim().toLocaleLowerCase('pt-BR')));
  }

  function campaignCard(campaign) {
    const card = element('article', 'gm-card');
    const header = element('div', 'gm-card-header');
    header.append(element('span', 'gm-system', campaignSystem(campaign)?.nome || campaign.sistema), element('span', 'gm-status', campaign.status));
    card.append(header, element('h2', '', campaign.nome));
    if (campaign.descricao) card.append(element('p', 'gm-text', campaign.descricao));

    const actions = element('div', 'gm-related');
    const sessions = data.sessoes.filter(item => item.campanhaId === campaign.id).length;
    const notes = data.notas.filter(item => item.campanhaId === campaign.id).length;
    actions.append(
      button(sessions + (sessions === 1 ? ' sessão' : ' sessões'), () => route('sessoes', campaign.id)),
      button(notes + (notes === 1 ? ' nota' : ' notas'), () => route('notas', campaign.id))
    );
    card.append(actions);

    const sheets = linkedSheets(campaign);
    if (sheets.length) {
      const details = element('details', 'gm-sheets');
      const list = element('ul');
      for (const sheet of sheets) {
        const item = element('li');
        item.append(button(sheet.nome, () => {
          route('fichas');
          setRoute();
          openDetail(sheet.id);
        }));
        list.append(item);
      }
      details.append(element('summary', '', sheets.length + (sheets.length === 1 ? ' ficha vinculada' : ' fichas vinculadas')), list);
      card.append(details);
    }
    card.append(recordActions('campanhas', campaign));
    return card;
  }

  function journalCard(type, item) {
    const card = element('article', 'gm-card');
    const meta = [campaignName(item.campanhaId), formattedDate(item.data)].filter(Boolean);
    card.append(element('div', 'gm-system', meta.join(' · ')), element('h2', '', item.nome));
    if (item.descricao) card.append(element('p', 'gm-text', item.descricao));
    card.append(recordActions(type, item));
    return card;
  }

  function recordActions(type, item) {
    const actions = element('div', 'gm-record-actions');
    const edit = button('Editar', () => openEditor(type, item));
    const remove = button('Excluir', () => deleteRecord(type, item));
    edit.setAttribute('aria-label', 'Editar ' + item.nome);
    remove.setAttribute('aria-label', 'Excluir ' + item.nome);
    actions.append(edit, remove);
    return actions;
  }

  const systemsKey = 'grimorium_systems_v1';

  function loadSystems() {
    const total = document.getElementById('system-total');
    try {
      const saved = localStorage.getItem(systemsKey);
      const library = saved === null ? { version: 1, sistemas: [] } : JSON.parse(saved);
      if (library?.version !== 1 || !Array.isArray(library.sistemas) ||
          new Set(library.sistemas.map(item => item?.id)).size !== library.sistemas.length ||
          !library.sistemas.every(item => typeof item?.id === 'string' && item.id &&
            typeof item.nome === 'string' && item.nome.trim() &&
            (item.descricao == null || typeof item.descricao === 'string') &&
            (item.formulas === undefined || (Array.isArray(item.formulas) && item.formulas.every(calc =>
              typeof calc?.nome === 'string' && typeof calc.formula === 'string' && typeof calc.id === 'string'))) &&
            (item.recursos === undefined || (Array.isArray(item.recursos) &&
              item.recursos.every(validResource))) &&
            (item.pericias === undefined || (Array.isArray(item.pericias) &&
              item.pericias.every(skill => typeof skill?.id === 'string' &&
                typeof skill.nome === 'string' && Number.isFinite(skill.valorInicial) &&
                (skill.atributoId === null || typeof skill.atributoId === 'string')))) &&
            (item.atributos === undefined || (Array.isArray(item.atributos) &&
              item.atributos.every(attr => typeof attr?.id === 'string' &&
                typeof attr.nome === 'string' && typeof attr.sigla === 'string' &&
                Number.isFinite(attr.valorInicial)))))) {
        throw new Error('Biblioteca incompatível');
      }
      if (saved === null) localStorage.setItem(systemsKey, JSON.stringify(library));
      total.textContent = library.sistemas.length;
      return library.sistemas;
    } catch {
      total.textContent = '—';
      return null;
    }
  }

  function saveSystem(original, record) {
    const systems = loadSystems();
    if (!systems) return 'Não foi possível ler a biblioteca local.';
    if (original && !systems.some(value => value.id === original.id &&
        JSON.stringify(value) === JSON.stringify(original))) {
      return 'O sistema mudou em outra aba. Feche o formulário e confira a versão atual.';
    }
    if (record && systems.some(value => value.id !== record.id &&
        value.nome.toLocaleLowerCase('pt-BR') === record.nome.toLocaleLowerCase('pt-BR'))) {
      return 'Já existe um sistema com esse nome.';
    }
    const next = systems.filter(value => value.id !== original?.id);
    if (record) next.unshift(record);
    try {
      localStorage.setItem(systemsKey, JSON.stringify({ version: 1, sistemas: next }));
    } catch {
      return 'Não foi possível salvar. Verifique o armazenamento do navegador.';
    }
    return '';
  }

  function renderSystems() {
    const systems = loadSystems();
    if (systems) {
      workspace.querySelector('header').append(button('✦ Novo sistema', () => openEditor('sistemas'), true));
    }
    if (!systems || !systems.length) {
      const empty = element('div', 'gm-empty');
      empty.append(element('p', '', systems
        ? 'Nenhum sistema cadastrado. Você pode continuar usando fichas livres em suas campanhas.'
        : 'Não foi possível abrir a biblioteca local. Verifique o armazenamento do navegador. Os dados existentes foram preservados.'));
      workspace.append(empty);
      return;
    }
    const grid = element('div', 'gm-grid');
    for (const system of systems) {
      const card = element('article', 'gm-card');
      card.append(element('h2', '', system.nome));
      if (system.descricao) card.append(element('p', 'gm-text', system.descricao));
      const calculated = new Map();
      try {
        for (const section of computeRules(system)) {
          for (const field of section.campos) calculated.set(field.key, field);
        }
      } catch (error) {
        card.append(element('p', 'gm-text', error.message));
      }
      if (system.atributos?.length) {
        const list = element('ul', 'gm-attributes');
        list.setAttribute('aria-label', 'Atributos e valores iniciais');
        for (const attr of system.atributos) {
          const row = element('li');
          row.append(element('strong', '', attr.sigla), ' · ', attr.nome, ' — ', String(attr.valorInicial));
          list.append(row);
        }
        card.append(list);
      }
      if (system.pericias?.length) {
        const list = element('ul', 'gm-attributes');
        for (const skill of system.pericias) {
          const attr = system.atributos?.find(value => value.id === skill.atributoId);
          const row = element('li');
          row.append(element('strong', '', skill.nome), attr ? ' · ' + attr.sigla : '', ' — ', calculated.get(skill.id)?.valor ?? String(skill.valorInicial));
          if (skill.formula) row.append(' (' + skill.formula + ')');
          list.append(row);
        }
        card.append(element('h3', 'gm-skill-title', 'Perícias'), list);
      }
      if (system.recursos?.length) {
        card.append(element('h3', 'gm-skill-title', 'Recursos'));
        for (const resource of system.recursos) {
          const meter = element('div', 'gm-meter');
          renderMeter(meter, { ...resource, maximo: calculated.get(resource.id)?.max ?? resource.maximo });
          if (resource.formula) meter.append(element('small', '', 'Máximo = ' + resource.formula));
          card.append(meter);
        }
      }
      if (system.formulas?.length) {
        card.append(element('h3', 'gm-skill-title', 'Fórmulas'));
        for (const calc of system.formulas) card.append(element('p', 'gm-text', calc.nome + ' = ' + calc.formula));
      }
      const actions = element('div', 'gm-record-actions');
      actions.append(
        button('Editar', () => openEditor('sistemas', system)),
        button('Duplicar', () => openEditor('sistemas', null, system)),
        button('Excluir', () => deleteRecord('sistemas', system))
      );
      card.append(actions);
      grid.append(card);
    }
    workspace.append(grid);
  }

  function render() {
    const type = activeView;
    const isCampaign = type === 'campanhas';
    const header = element('header', 'gm-intro');
    const intro = element('div');
    const headings = { campanhas: 'Suas campanhas', sessoes: 'Diário de sessões', notas: 'Notas de campanha', sistemas: 'Biblioteca de sistemas' };
    const descriptions = {
      sistemas: 'Os sistemas de RPG desta biblioteca ficam salvos apenas neste navegador.',
      campanhas: 'Reúna sessões, anotações e fichas de cada mesa.',
      sessoes: 'Registre o que aconteceu em cada encontro.',
      notas: 'Guarde pistas, ideias e lembretes da sua mesa.'
    };
    intro.append(element('h2', '', headings[type]), element('p', '', descriptions[type]));
    header.append(intro);

    workspace.replaceChildren(header);
    if (type === 'sistemas') return renderSystems();
    if (readError) {
      workspace.append(element('p', 'gm-empty', 'Os dados de campanha não puderam ser lidos neste navegador.'));
      return;
    }

    const canCreate = isCampaign || data.campanhas.length > 0;
    if (canCreate) header.append(button(type === 'sessoes' ? 'Registrar sessão' : 'Nova ' + singular[type].toLowerCase(), () => openEditor(type), true));

    if (!isCampaign && data.campanhas.length) {
      const filter = element('label', 'gm-filter', 'Filtrar por campanha');
      const select = element('select');
      select.append(new Option('Todas as campanhas', ''), ...data.campanhas.map(campaign => new Option(campaign.nome, campaign.id)));
      select.value = campaignFilter;
      select.addEventListener('change', () => route(type, select.value));
      filter.append(select);
      workspace.append(filter);
    }

    const records = data[type].filter(item => isCampaign || !campaignFilter || item.campanhaId === campaignFilter);
    if (type === 'sessoes') records.sort((first, second) => second.data.localeCompare(first.data));

    if (!records.length) {
      const empty = element('div', 'gm-empty');
      const messages = {
        campanhas: 'Crie sua primeira campanha para começar.',
        sessoes: 'Nenhuma sessão registrada aqui.',
        notas: 'Nenhuma nota criada aqui.'
      };
      empty.append(element('p', '', canCreate ? messages[type] : 'Crie uma campanha para começar.'));
      if (!canCreate) empty.append(button('Ir para campanhas', () => route('campanhas')));
      workspace.append(empty);
      return;
    }

    const grid = element('div', 'gm-grid');
    for (const item of records) grid.append(isCampaign ? campaignCard(item) : journalCard(type, item));
    workspace.append(grid);
  }

  const resourceList = document.getElementById('resource-list');
  const addResourceButton = document.getElementById('add-resource');

  function validResource(resource) {
    return typeof resource?.id === 'string' && typeof resource.nome === 'string' &&
      resource.nome.trim() && /^#[0-9a-f]{6}$/i.test(resource.cor) &&
      Number.isFinite(resource.maximo) && resource.maximo > 0 &&
      Number.isFinite(resource.valorInicial) && resource.valorInicial >= 0 &&
      (!!resource.formula || resource.valorInicial <= resource.maximo);
  }

  function renderMeter(container, resource) {
    const { nome, cor, valorInicial, maximo } = resource;
    const bar = element('progress');
    bar.max = maximo;
    bar.value = valorInicial;
    bar.style.setProperty('--meter-color', cor);
    bar.setAttribute('aria-label', nome);
    container.replaceChildren(element('strong', '', nome), ' · ' + valorInicial + ' / ' + maximo, bar);
  }

  function resourceFromRow(row) {
    const [name, color, initial, max] = row.querySelectorAll('input');
    return { id: row.dataset.id, nome: name.value.trim(), cor: color.value,
      valorInicial: initial.valueAsNumber, maximo: max.valueAsNumber,
      formula: row.querySelector('.gm-expression input').value.trim() };
  }

  function addResource(resource) {
    const row = document.getElementById('resource-template').content.firstElementChild.cloneNode(true);
    const [name, color, initial, max] = row.querySelectorAll('input');
    row.dataset.id = resource?.id ?? crypto.randomUUID();
    if (resource) {
      name.value = resource.nome;
      color.value = resource.cor;
      initial.value = resource.valorInicial;
      max.value = resource.maximo;
      row.querySelector('.gm-expression input').value = resource.formula || '';
    }
    function preview() {
      const meter = row.querySelector('.gm-meter');
      const current = resourceFromRow(row);
      if (!current.nome) current.nome = 'Prévia';
      if (current.formula) meter.textContent = 'Use “Testar fórmulas” para conferir o máximo calculado.';
      else if (validResource(current)) renderMeter(meter, current);
      else meter.textContent = 'Use um máximo positivo e um valor inicial entre zero e o máximo.';
    }
    row.addEventListener('input', preview);
    row.querySelector('button').onclick = () => {
      row.remove();
      addResourceButton.focus();
    };
    resourceList.append(row);
    preview();
    return name;
  }

  addResourceButton.onclick = () => addResource().focus();

  function readResources() {
    const resources = [];
    const names = new Set();
    for (const row of resourceList.children) {
      const resource = resourceFromRow(row);
      const key = resource.nome.toLocaleLowerCase('pt-BR');
      if (!key || names.has(key) || !validResource(resource)) {
        const nameError = !key || names.has(key);
        saveError.textContent = nameError ? 'Cada recurso precisa de um nome exclusivo neste sistema.'
          : 'Use um máximo positivo e um valor inicial entre zero e o máximo.';
        const [name, , initial, max] = row.querySelectorAll('input');
        (nameError ? name : resource.maximo <= 0 ? max : initial).focus();
        return null;
      }
      names.add(key);
      resources.push(resource);
    }
    return resources;
  }

  const attributeList = document.getElementById('attribute-list');
  const addAttributeButton = document.getElementById('add-attribute');
  const skillList = document.getElementById('skill-list');
  const addSkillButton = document.getElementById('add-skill');

  function refreshSkillOptions() {
    const options = Array.from(attributeList.children, row => {
      const [name, code] = row.querySelectorAll('input');
      return { id: row.dataset.id, label: name.value.trim() || code.value.trim() || 'Novo atributo' };
    });
    for (const select of skillList.querySelectorAll('select')) {
      const selected = select.value;
      select.replaceChildren(new Option('Nenhum', ''), ...options.map(opt => new Option(opt.label, opt.id)));
      if (options.some(opt => opt.id === selected)) select.value = selected;
    }
  }

  function addSkill(skill) {
    const row = document.getElementById('skill-template').content.firstElementChild.cloneNode(true);
    const [name, initial] = row.querySelectorAll('input');
    row.dataset.id = skill?.id ?? crypto.randomUUID();
    name.value = skill?.nome ?? '';
    initial.value = skill?.valorInicial ?? 0;
    row.querySelector('.gm-expression input').value = skill?.formula || '';
    row.querySelector('button').onclick = () => {
      row.remove();
      addSkillButton.focus();
    };
    skillList.append(row);
    refreshSkillOptions();
    row.querySelector('select').value = skill?.atributoId ?? '';
    return name;
  }

  addSkillButton.onclick = () => addSkill().focus();
  attributeList.addEventListener('change', refreshSkillOptions);

  function readSkills() {
    const names = new Set();
    const skills = [];
    for (const row of skillList.children) {
      const [name, initial] = row.querySelectorAll('input');
      const nome = name.value.trim();
      const key = nome.toLocaleLowerCase('pt-BR');
      if (!nome || names.has(key)) {
        saveError.textContent = 'Cada perícia precisa de um nome exclusivo neste sistema.';
        name.focus();
        return null;
      }
      names.add(key);
      skills.push({ id: row.dataset.id, nome, valorInicial: initial.valueAsNumber,
        formula: row.querySelector('.gm-expression input').value.trim(),
        atributoId: row.querySelector('select').value || null });
    }
    return skills;
  }

  function addAttribute(attr) {
    const row = document.getElementById('attribute-template').content.firstElementChild.cloneNode(true);
    const [name, code, initial] = row.querySelectorAll('input');
    row.dataset.id = attr?.id ?? crypto.randomUUID();
    name.value = attr?.nome ?? '';
    code.value = attr?.sigla ?? '';
    initial.value = attr?.valorInicial ?? 0;
    row.querySelector('button').addEventListener('click', () => {
      const linked = Array.from(skillList.querySelectorAll('select')).some(select => select.value === row.dataset.id);
      if (linked && !confirm('Remover o atributo? As perícias serão mantidas sem esse vínculo.')) return;
      row.remove();
      refreshSkillOptions();
      addAttributeButton.focus();
    });
    attributeList.append(row);
    return name;
  }

  addAttributeButton.addEventListener('click', () => {
    addAttribute().focus();
    refreshSkillOptions();
  });

  function readAttributes() {
    const names = new Set();
    const codes = new Set();
    const attributes = [];
    for (const row of attributeList.children) {
      const [name, code, initial] = row.querySelectorAll('input');
      const nome = name.value.trim();
      const sigla = code.value.trim().toLocaleUpperCase('pt-BR');
      const key = nome.toLocaleLowerCase('pt-BR');
      if (!nome || !sigla || names.has(key) || codes.has(sigla)) {
        saveError.textContent = 'Cada atributo precisa de um nome e uma sigla exclusivos neste sistema.';
        (!nome || names.has(key) ? name : code).focus();
        return null;
      }
      names.add(key);
      codes.add(sigla);
      attributes.push({ id: row.dataset.id, nome, sigla, valorInicial: initial.valueAsNumber });
    }
    return attributes;
  }

  const formulaList = document.getElementById('formula-list');
  const formulaPreview = document.getElementById('formula-preview');
  function addFormula(calc) {
    const row = document.getElementById('formula-template').content.firstElementChild.cloneNode(true);
    const [name, expression] = row.querySelectorAll('input');
    row.dataset.id = calc?.id ?? crypto.randomUUID();
    name.value = calc?.nome ?? '';
    expression.value = calc?.formula ?? '';
    row.querySelector('button').onclick = () => {
      row.remove();
      formulaPreview.replaceChildren();
    };
    formulaList.append(row);
    return name;
  }
  document.getElementById('add-formula').onclick = () => addFormula().focus();
  form.addEventListener('input', () => formulaPreview.replaceChildren());

  function readRules() {
    saveError.textContent = '';
    const atributos = readAttributes();
    if (!atributos) return;
    const pericias = readSkills();
    if (!pericias) return;
    const recursos = readResources();
    if (!recursos) return;
    const formulas = Array.from(formulaList.children, row => {
      const [name, expr] = row.querySelectorAll('input');
      return { id: row.dataset.id, nome: name.value.trim(), formula: expr.value.trim() };
    });
    const rules = { atributos, pericias, recursos, formulas };
    try {
      const used = new Set(['BASE','ATR', ...atributos.flatMap(a => [a.sigla,a.nome]), ...pericias.map(p => p.nome)].map(n => n.toUpperCase()));
      for (const calc of formulas) {
        if (!calc.nome || !calc.formula || used.has(calc.nome.toUpperCase())) throw Error('Informe uma fórmula e um nome exclusivo para cada cálculo.');
        used.add(calc.nome.toUpperCase());
      }
      const sections = computeRules(rules);
      for (const field of sections.flatMap(section => section.campos)) {
        if (field.max && recursos.find(r => r.id === field.key).valorInicial > field.max) {
          throw Error('O valor inicial de ' + field.nome + ' supera o máximo calculado.');
        }
      }
      formulaPreview.replaceChildren();
      for (const section of sections) {
        for (const field of section.campos) {
          if (field.formula) formulaPreview.append(element('p','gm-text',field.nome + ' = ' + (field.max ?? field.valor)));
        }
      }
      if (!formulaPreview.childElementCount) formulaPreview.textContent = 'Nenhuma fórmula cadastrada.';
      return rules;
    } catch (error) {
      saveError.textContent = error.message;
    }
  }
  document.getElementById('test-formulas').onclick = () => {
    if (form.reportValidity()) readRules();
  };

  function openEditor(type, item, source) {
    activeEditor = { type, item, source };
    editorTrigger = document.activeElement;
    form.reset();
    attributeList.replaceChildren();
    skillList.replaceChildren();
    resourceList.replaceChildren();
    formulaList.replaceChildren();
    formulaPreview.replaceChildren();
    document.getElementById('system-formulas').hidden = type !== 'sistemas';
    document.getElementById('system-resources').hidden = type !== 'sistemas';
    document.getElementById('system-skills').hidden = type !== 'sistemas';
    document.getElementById('system-attributes').hidden = type !== 'sistemas';
    if (type === 'sistemas') {
      for (const attr of (item ?? source)?.atributos ?? []) addAttribute(attr);
      for (const skill of (item ?? source)?.pericias ?? []) addSkill(skill);
      for (const resource of (item ?? source)?.recursos ?? []) addResource(resource);
      for (const calc of (item ?? source)?.formulas ?? []) addFormula(calc);
    }
    saveError.textContent = '';
    const isCampaign = type === 'campanhas';
    const name = form.elements.nome;
    name.setCustomValidity('');
    name.value = source ? ('Cópia de ' + source.nome).slice(0, name.maxLength) : item?.nome ?? '';
    name.labels[0].querySelector('span').textContent = isCampaign ? 'Nome da campanha' : type === 'sistemas' ? 'Nome do sistema' : 'Título';
    form.elements.descricao.value = (source ?? item)?.descricao ?? '';
    form.elements.sistema.value = item?.sistema ?? '';
    const systemChoice = form.elements.sistemaId;
    systemChoice.replaceChildren(new Option('Sistema livre', ''), ...systemLibrary().map(s => new Option(s.nome, s.id)));
    systemChoice.value = item?.sistemaId || '';
    if (item?.sistemaId && !systemChoice.value) {
      systemChoice.add(new Option(item.sistema + ' (fora da biblioteca)', item.sistemaId));
      systemChoice.value = item.sistemaId;
    }
    form.elements.status.value = item?.status ?? 'Planejada';
    form.elements.data.value = item?.data ?? '';
    form.elements.campanhaId.replaceChildren(...data.campanhas.map(campaign => new Option(campaign.nome, campaign.id)));
    if (item?.campanhaId || campaignFilter) form.elements.campanhaId.value = item?.campanhaId ?? campaignFilter;

    for (const field of form.querySelectorAll('[data-fields]')) {
      field.hidden = !field.dataset.fields.split(' ').includes(type);
      field.querySelector('input, select').disabled = field.hidden;
    }
    systemChoice.onchange = () => {
      form.elements.sistema.closest('label').hidden = !isCampaign || !!systemChoice.value;
    };
    systemChoice.onchange();

    document.getElementById('campaign-dialog-title').textContent =
      source ? 'Duplicar sistema' :
      item ? 'Editar ' + singular[type].toLowerCase() :
      type === 'sistemas' ? 'Novo sistema' :
      type === 'sessoes' ? 'Registrar sessão' : 'Nova ' + singular[type].toLowerCase();
    dialog.showModal();
    name.focus();
  }

  function commit(nextData) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextData));
    } catch {
      return false;
    }
    data = nextData;
    updateTotals();
    return true;
  }

  function deleteRecord(type, item) {
    const prompt = type === 'campanhas'
      ? 'Excluir “' + item.nome + '” junto com as sessões e notas da campanha? As fichas continuarão disponíveis em Minhas Fichas.'
      : 'Excluir “' + item.nome + '”?';
    if (!confirm(prompt)) return;

    if (type === 'sistemas') {
      const error = saveSystem(item, null);
      if (error) return showToast(error);
      render();
      workspace.querySelector('header button')?.focus();
      showToast('Sistema excluído.');
      return;
    }
    const next = { ...data, [type]: data[type].filter(record => record.id !== item.id) };
    if (type === 'campanhas') {
      next.sessoes = data.sessoes.filter(record => record.campanhaId !== item.id);
      next.notas = data.notas.filter(record => record.campanhaId !== item.id);
    }
    if (!commit(next)) {
      showToast('Não foi possível excluir. Verifique o armazenamento do navegador.');
      return;
    }
    render();
    workspace.querySelector('header button')?.focus();
    showToast('Registro excluído.');
  }

  form.elements.nome.addEventListener('input', () => form.elements.nome.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const { type, item } = activeEditor;
    const fields = Object.fromEntries(new FormData(form));
    const nome = fields.nome.trim();
    if (!nome) {
      form.elements.nome.setCustomValidity('Informe um nome ou título.');
      form.elements.nome.reportValidity();
      return;
    }

    const record = { ...fields, nome, descricao: fields.descricao.trim(), id: item?.id ?? crypto.randomUUID() };
    if (type === 'campanhas') {
      record.sistema = campaignSystem(record)?.nome || fields.sistema.trim() || 'Sistema livre';
      record.previousNames = [...new Set([...(item?.previousNames ?? []), item?.nome].filter(value => value && value !== nome))];
      const normalized = nome.toLocaleLowerCase('pt-BR');
      const usedName = data.campanhas.some(campaign => campaign.id !== item?.id &&
        [campaign.nome, ...campaign.previousNames].some(value => value.toLocaleLowerCase('pt-BR') === normalized));
      if (usedName) {
        form.elements.nome.setCustomValidity('Esse nome já está vinculado a outra campanha.');
        form.elements.nome.reportValidity();
        return;
      }
    }

    if (type === 'sistemas') {
      const rules = readRules();
      if (!rules) return;
      const error = saveSystem(item, { ...(item ?? activeEditor.source), ...record, ...rules });
      if (error) {
        saveError.textContent = error;
        return;
      }
    } else {
      const records = item ? data[type].map(value => value.id === item.id ? record : value) : [record, ...data[type]];
      if (!commit({ ...data, [type]: records })) {
        saveError.textContent = 'Não foi possível salvar. Verifique o armazenamento do navegador.';
        return;
      }
    }
    dialog.close();
    render();
    workspace.querySelector('header button')?.focus();
    showToast('Registro salvo.');
  });

  document.getElementById('campaign-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (editorTrigger?.isConnected) editorTrigger.focus();
  });
  window.addEventListener('hashchange', setRoute);
  window.addEventListener('storage', event => {
    if (event.key !== systemsKey && event.key !== null) return;
    if (activeView === 'sistemas') render();
    else loadSystems();
  });
  if (location.hash.split('/')[0] !== '#sistemas') loadSystems();
  updateTotals();
  setRoute();
}
