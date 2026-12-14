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
    header.append(element('span', 'gm-system', campaign.sistema), element('span', 'gm-status', campaign.status));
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

  const attributeList = document.getElementById('attribute-list');
  const addAttributeButton = document.getElementById('add-attribute');

  function addAttribute(attr) {
    const row = document.getElementById('attribute-template').content.firstElementChild.cloneNode(true);
    const [name, code, initial] = row.querySelectorAll('input');
    row.dataset.id = attr?.id ?? crypto.randomUUID();
    name.value = attr?.nome ?? '';
    code.value = attr?.sigla ?? '';
    initial.value = attr?.valorInicial ?? 0;
    row.querySelector('button').addEventListener('click', () => {
      row.remove();
      addAttributeButton.focus();
    });
    attributeList.append(row);
    return name;
  }

  addAttributeButton.addEventListener('click', () => addAttribute().focus());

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

  function openEditor(type, item, source) {
    activeEditor = { type, item, source };
    editorTrigger = document.activeElement;
    form.reset();
    attributeList.replaceChildren();
    document.getElementById('system-attributes').hidden = type !== 'sistemas';
    if (type === 'sistemas') {
      for (const attr of (item ?? source)?.atributos ?? []) addAttribute(attr);
    }
    saveError.textContent = '';
    const isCampaign = type === 'campanhas';
    const name = form.elements.nome;
    name.setCustomValidity('');
    name.value = source ? ('Cópia de ' + source.nome).slice(0, name.maxLength) : item?.nome ?? '';
    name.labels[0].querySelector('span').textContent = isCampaign ? 'Nome da campanha' : type === 'sistemas' ? 'Nome do sistema' : 'Título';
    form.elements.descricao.value = (source ?? item)?.descricao ?? '';
    form.elements.sistema.value = item?.sistema ?? '';
    form.elements.status.value = item?.status ?? 'Planejada';
    form.elements.data.value = item?.data ?? '';
    form.elements.campanhaId.replaceChildren(...data.campanhas.map(campaign => new Option(campaign.nome, campaign.id)));
    if (item?.campanhaId || campaignFilter) form.elements.campanhaId.value = item?.campanhaId ?? campaignFilter;

    for (const field of form.querySelectorAll('[data-fields]')) {
      field.hidden = !field.dataset.fields.split(' ').includes(type);
      field.querySelector('input, select').disabled = field.hidden;
    }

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
      record.sistema = fields.sistema.trim() || 'Sistema livre';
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
      const atributos = readAttributes();
      if (!atributos) return;
      const error = saveSystem(item, { ...(item ?? activeEditor.source), ...record, atributos });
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
