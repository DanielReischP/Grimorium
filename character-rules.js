// A ficha guarda os valores por ID. A cópia do modelo permite abrir fichas exportadas.
function systemLibrary() {
  try {
    const library = JSON.parse(localStorage.getItem('grimorium_systems_v1'));
    if (library?.version === 1 && Array.isArray(library.sistemas)) return library.sistemas.filter(s => s?.id && s.nome);
  } catch {}
  return [];
}

function campaignSystem(campaign, library = systemLibrary()) {
  return library.find(system => system.id === campaign?.sistemaId);
}

function systemForCampaign(name, library) {
  if (!name?.trim()) return;
  try {
    const campaigns = JSON.parse(localStorage.getItem('grimorium_campaigns_v1'))?.campanhas || [];
    const campaign = campaigns.find(c => [c.nome, ...(c.previousNames || [])].some(
      value => value.toLowerCase() === name.trim().toLowerCase()));
    return campaignSystem(campaign, library);
  } catch { return undefined; }
}

function characterSystem(sheet) {
  const mode = sheet.sistemaId;
  if (!mode) return;
  const library = systemLibrary();
  const system = mode === 'campanha' ? systemForCampaign(sheet.campanha, library) : library.find(s => s.id === mode);
  return system || sheet.modeloSalvo;
}

function sheetSections(sheet) {
  const manual = manualSections(sheet);
  const system = characterSystem(sheet);
  if (!system) return manual;
  try {
    const computed = computeRules(system, sheet.valoresSistema?.[system.id]);
    const free = manual.map(section => computed.some(c => c.nome === section.nome)
      ? { ...section, nome: section.nome + ' (livre)' } : section);
    return [...computed, ...free];
  } catch (error) {
    return [{nome:'Confira as regras do sistema', campos:[{nome:'Cálculo', valor:error.message}]}, ...manual];
  }
}

let saveCharacterRules;
function openCharacterRules(sheet) {
  const select = document.getElementById('f-system');
  const campaign = document.getElementById('f-campanha');
  const panel = document.getElementById('sheet-rules');
  const error = document.getElementById('sheet-rule-error');
  const library = systemLibrary();
  const drafts = structuredClone(sheet?.valoresSistema || {});
  const saved = sheet?.modeloSalvo;
  const follow = new Option('Usar sistema da campanha', 'campanha');
  select.replaceChildren(follow, new Option('Ficha livre', ''), ...library.map(s => new Option(s.nome,s.id)));
  if (saved && !library.some(s => s.id === saved.id)) select.add(new Option(saved.nome + ' (cópia salva)', saved.id));
  select.value = sheet ? sheet.sistemaId ?? '' : 'campanha';
  let active;
  let update;

  function render() {
    const linked = systemForCampaign(campaign.value, library);
    follow.text = 'Usar sistema da campanha' + (linked ? ' · ' + linked.nome : '');
    active = select.value === 'campanha' ? linked : library.find(s => s.id === select.value);
    if (!active && saved && (select.value === saved.id ||
        (select.value === 'campanha' && sheet.sistemaId === 'campanha' && campaign.value === sheet.campanha))) active = saved;
    panel.replaceChildren();
    error.textContent = '';
    if (!active) {
      if (select.value === 'campanha') panel.textContent = 'Sem sistema vinculado. Escolha uma campanha com regras ou selecione um sistema acima.';
      else if (linked) panel.textContent = 'Ficha livre. Para aplicar ' + linked.nome + ', escolha “Usar sistema da campanha”.';
      return;
    }
    const model = active;
    if (!Object.hasOwn(drafts,model.id)) drafts[model.id] = {};
    const values = drafts[model.id];
    const note = document.createElement('p');
    note.textContent = model.nome + (model === saved ? ' · Cópia salva na ficha.' : ' · Valores individuais do personagem. As seções livres são preservadas.');
    panel.append(note);
    const outputs = new Map();
    for (const [title, items] of [['Atributos',model.atributos],['Perícias · base',model.pericias],
      ['Recursos · valor atual',model.recursos],['Valores calculados',model.formulas]]) {
      if (!items?.length) continue;
      const heading = document.createElement('h4');
      heading.textContent = title;
      const grid = document.createElement('div');
      grid.className = 'rule-grid';
      panel.append(heading,grid);
      for (const item of items) {
        const box = document.createElement('label');
        box.textContent = item.nome + (item.sigla ? ' (' + item.sigla + ')' : '');
        const result = document.createElement('span');
        outputs.set(item.id, result);
        if (items !== model.formulas) {
          if (!Object.hasOwn(values,item.id) && sheet && items === model.atributos) {
            const old = manualSections(sheet).find(s => s.nome.toLowerCase() === 'atributos')?.campos
              .find(f => f.nome.toLowerCase() === item.nome.toLowerCase());
            if (old && String(old.valor).trim() && Number.isFinite(Number(old.valor))) values[item.id] = Number(old.valor);
          }
          const input = document.createElement('input');
          input.type = 'number';
          input.step = 'any';
          input.required = true;
          input.className = 'form-input';
          if (items === model.recursos) input.min = '0';
          values[item.id] ??= item.valorInicial;
          input.value = values[item.id];
          input.oninput = () => {
            values[item.id] = input.valueAsNumber;
            update();
          };
          box.append(input);
        }
        box.append(result);
        grid.append(box);
      }
    }
    update = () => {
      error.textContent = '';
      for (const node of outputs.values()) node.replaceChildren();
      try {
        const sections = computeRules(model, values);
        for (const section of sections) for (const field of section.campos) {
          const result = outputs.get(field.key);
          if (field.max) {
            const bar = document.createElement('progress');
            bar.max = field.max;
            bar.value = Number(field.valor);
            if (/^#[0-9a-f]{6}$/i.test(field.cor)) bar.style.accentColor = field.cor;
            result.append('Máximo ' + field.max, bar);
            const input = result.parentElement.querySelector('input');
            if (input.valueAsNumber > field.max) error.textContent = field.nome + ' supera o máximo de ' + field.max + '. Ajuste o valor atual.';
          } else if (field.formula) result.textContent = field.formula + ' = ' + field.valor;
        }
      } catch (e) { error.textContent = e.message; }
      return !error.textContent;
    };
    update();
  }
  select.onchange = render;
  campaign.onchange = render;
  render();
  saveCharacterRules = () => {
    if (active && !update()) {
      error.scrollIntoView({block:'center'});
      return null;
    }
    const savedValues = { ...sheet?.valoresSistema };
    if (active) savedValues[active.id] = drafts[active.id];
    return { sistemaId:select.value, modeloSalvo:active || null, valoresSistema:savedValues };
  };
}
