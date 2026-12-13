// ════════════════════════════════
//  DATA
// ════════════════════════════════
const CLASS_META = {
  Guerreiro: { color:'#3d1a0a', deco:'⚔', hpColor:'#4a7c3f' },
  Mago:      { color:'#0a0d2e', deco:'✦', hpColor:'#8b7300' },
  Ladino:    { color:'#0a1a0a', deco:'🗡', hpColor:'#8b1a1a' },
  Clérigo:   { color:'#2e1a00', deco:'✝', hpColor:'#4a7c3f' },
  Bardo:     { color:'#2e0a2e', deco:'♪', hpColor:'#8b7300' },
  Ranger:    { color:'#0a1e14', deco:'🏹', hpColor:'#3a6a30' },
  Paladino:  { color:'#1a1000', deco:'🛡', hpColor:'#4a7c3f' },
  Druida:    { color:'#0f1a06', deco:'🌿', hpColor:'#3a6a30' },
  Bárbaro:   { color:'#2e0a0a', deco:'💢', hpColor:'#8b1a1a' },
  Feiticeiro:{ color:'#1a0a2e', deco:'🔮', hpColor:'#6a2a8b' },
};

const ATTR_SHORT = { for:'FOR',des:'DES',con:'CON',int:'INT',sab:'SAB',car:'CAR' };
const ATTR_FULL  = { for:'Força',des:'Destreza',con:'Constituição',int:'Inteligência',sab:'Sabedoria',car:'Carisma' };

const SKILLS_BY_CLASS = {
  Guerreiro: ['Atletismo +7','Intimidação +4','Percepção +2','História +3'],
  Mago:      ['Arcanismo +8','História +7','Investigação +5','Percepção +2'],
  Ladino:    ['Furtividade +7','Acrobacia +6','Enganação +5','Percepção +4'],
  Clérigo:   ['Religião +6','Percepção +5','Medicina +5','Persuasão +3'],
  Bardo:     ['Persuasão +7','Performance +7','Percepção +5','Enganação +4'],
  Ranger:    ['Sobrevivência +6','Percepção +6','Furtividade +5','Natureza +4'],
  Paladino:  ['Persuasão +6','Religião +5','Atletismo +5','Medicina +3'],
  Druida:    ['Natureza +6','Percepção +5','Medicina +5','Sobrevivência +4'],
  Bárbaro:   ['Atletismo +7','Intimidação +5','Percepção +3','Sobrevivência +3'],
  Feiticeiro:['Arcanismo +6','Persuasão +5','Enganação +5','Percepção +2'],
};

// Default characters
let fichas = JSON.parse(localStorage.getItem('grimoire_fichas') || 'null') || [
  { id:1, nome:'Aldric Ironveil',   raca:'Humano',   classe:'Guerreiro', alinhamento:'Leal e Bom',     nivel:8, hp:82, hpmax:100, ca:18, campanha:'A Queda de Dawnfall', for:18,des:14,con:16,int:10,sab:12,car:13, criado:'há 2 dias', destaque:true  },
  { id:2, nome:'Seraphine do Caos', raca:'Elfa',     classe:'Mago',      alinhamento:'Caótica Neutra',  nivel:6, hp:27, hpmax:60,  ca:13, campanha:'Segredos de Valdris',  for:8, des:16,con:12,int:20,sab:14,car:13, criado:'há 5 dias', destaque:true  },
  { id:3, nome:'Vex das Sombras',   raca:'Meio-Elfo',classe:'Ladino',    alinhamento:'Neutro',          nivel:5, hp:9,  hpmax:50,  ca:16, campanha:'A Queda de Dawnfall',  for:10,des:20,con:12,int:14,sab:11,car:16, criado:'há 5 dias', destaque:false },
  { id:4, nome:'Brother Matthias',  raca:'Anão',     classe:'Clérigo',   alinhamento:'Leal e Bom',     nivel:7, hp:74, hpmax:74,  ca:17, campanha:'A Cripta Esquecida',    for:14,des:10,con:16,int:12,sab:18,car:12, criado:'há 1 sem.', destaque:true  },
  { id:5, nome:'Lyra Silverstring', raca:'Halfling', classe:'Bardo',     alinhamento:'Caótico e Bom',   nivel:4, hp:22, hpmax:38,  ca:14, campanha:'Segredos de Valdris',  for:8, des:16,con:12,int:14,sab:12,car:20, criado:'há 1 sem.', destaque:false },
];
let nextId = fichas.length ? Math.max(...fichas.map(f=>f.id))+1 : 1;
let selectedId = null;
let editingId  = null;
let ctxTargetId= null;
let currentFilter = 'all';
let currentSearch  = '';

function save() { localStorage.setItem('grimoire_fichas', JSON.stringify(fichas)); }

function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
}

// ════════════════════════════════
//  HELPERS
// ════════════════════════════════
function mod(v){ return Math.floor((v-10)/2); }
function modStr(v){ const m=mod(v); return (m>=0?'+':'')+m; }
function hpColor(hp,max){
  const p = hp/max;
  if(p>=.65) return '#4a7c3f';
  if(p>=.3)  return '#8b7300';
  return '#8b1a1a';
}
function hpPct(hp,max){ return Math.round(Math.min(100,Math.max(0,hp/max*100))); }

function showToast(msg){
  const t=document.getElementById('toast');
  if(!t) return; 
  t.textContent=msg; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'),2200);
}

function on(id, callback){
  const el=document.getElementById(id);
  if(el) callback(el);
}

// ════════════════════════════════
//  RENDER CAROUSEL — Seção 1: Destaques
// ════════════════════════════════
function renderCarousel(){
  const inner = document.getElementById('carousel-inner');
  const indicators = document.getElementById('carousel-indicators');
  const wrapper = document.getElementById('carouselDestaque');
  if(!inner || !indicators) return;

  inner.innerHTML = '';
  indicators.innerHTML = '';

  const destaques = fichas.filter(f => f.destaque === true);

  if(!destaques.length){
    wrapper.style.display = 'none';
    return;
  }
  wrapper.style.display = '';

  destaques.forEach((f, index) => {
    const meta = (Object.hasOwn(CLASS_META,f.classe) && CLASS_META[f.classe]) || { color:'#1a1208', deco:'⚔' };
    const pct  = hpPct(f.hp, f.hpmax);

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('data-bs-target', '#carouselDestaque');
    dot.setAttribute('data-bs-slide-to', index);
    if(index === 0) dot.classList.add('active');
    indicators.appendChild(dot);

    const slide = document.createElement('div');
    slide.className = 'carousel-item' + (index === 0 ? ' active' : '');
    // O botão Ver Ficha agora chama openDetail(f.id) para abrir o painel
    slide.innerHTML = `
      <div class="carousel-slide-bg" style="background:${meta.color}">
        <div class="carousel-slide-deco">${meta.deco}</div>
        <div class="carousel-slide-content">
          <span class="card-class-badge">${escapeHtml([f.classe,f.nivel].filter(Boolean).join(' · '))}</span>
          <h2 class="carousel-slide-name">${escapeHtml(f.nome)}</h2>
          <p class="carousel-slide-meta">${escapeHtml([f.raca,f.alinhamento].filter(Boolean).join(' • '))}</p>
          <div ${Number(f.hpmax)>0 && String(f.hp).trim() && Number.isFinite(Number(f.hp)) ? '' : 'hidden'} class="hp-bar" style="max-width:240px"><div class="hp-fill" style="width:${pct}%;background:${hpColor(f.hp,f.hpmax)}"></div></div>
          <button type="button" class="btn btn-gold mt-2">📜 Ver Ficha</button>
        </div>
      </div>`;
    slide.querySelector('button').addEventListener('click', () => openDetail(f.id));
    inner.appendChild(slide);
  });
}

// ════════════════════════════════
//  RENDER CARDS
// ════════════════════════════════
function getFiltered(){
  let list=[...fichas];
  if(currentSearch) list=list.filter(f=>
    f.nome.toLowerCase().includes(currentSearch)||
    f.classe.toLowerCase().includes(currentSearch)||
    (f.campanha||'').toLowerCase().includes(currentSearch)
  );
  if(currentFilter==='active') list=list.filter(f=>String(f.hp).trim() && Number(f.hpmax)>0 && f.hp/f.hpmax>0.3);
  if(currentFilter==='low')    list=list.filter(f=>String(f.hp).trim() && Number(f.hpmax)>0 && f.hp/f.hpmax<=0.3);
  return list;
}

function renderCards(){
  const grid=document.getElementById('cards-grid');
  const list=getFiltered();
  grid.innerHTML='';

  // update stats
  document.getElementById('qs-fichas').textContent=fichas.length;
  document.getElementById('badge-fichas').textContent=fichas.length;
  const levels = fichas.filter(f => String(f.nivel ?? '').trim() && Number.isFinite(Number(f.nivel)));
  if(levels.length){
    const avg=Math.round(levels.reduce((sum,f)=>sum+Number(f.nivel),0)/levels.length);
    document.getElementById('qs-nivel').textContent=avg;
  } else {
    document.getElementById('qs-nivel').textContent='—';
  }
  document.getElementById('section-label').textContent=`${list.length} ficha${list.length!==1?'s':''} encontrada${list.length!==1?'s':''}`;

  if(!list.length){
    const empty=document.createElement('div');
    empty.className='empty-state w-100'; 
    empty.innerHTML=`<div class="empty-state-icon">📜</div><div class="empty-state-text">Nenhuma ficha encontrada</div>`;
    grid.appendChild(empty);
  }

  list.forEach(f=>{
    const meta = (Object.hasOwn(CLASS_META,f.classe) && CLASS_META[f.classe]) ||{color:'#1a1208',deco:'⚔',hpColor:'#4a7c3f'};
    const pct=hpPct(f.hp,f.hpmax);
    const col=hpColor(f.hp,f.hpmax);

    const colWrap=document.createElement('div');
    colWrap.className='col-12 col-sm-6 col-lg-4 mb-3';

    const card=document.createElement('div');
    card.className='sheet-card'+(f.id===selectedId?' selected':'');
    card.dataset.id=f.id;
    card.innerHTML=`
      <div class="card-banner">
        <div class="card-banner-bg" style="background:${meta.color}"></div>
        <div class="card-banner-deco">${meta.deco}</div>
        <div class="card-class-badge">${escapeHtml(f.classe)}</div>
        <div class="card-level">${escapeHtml(f.nivel)}</div>
      </div>
      <div class="card-body">
        <div class="card-name">${escapeHtml(f.nome)}</div>
        <div class="card-meta">${escapeHtml([f.raca,f.alinhamento].filter(Boolean).join(' • '))}</div>
        <div ${Number(f.hpmax)>0 && String(f.hp).trim() && Number.isFinite(Number(f.hp)) ? '' : 'hidden'} class="hp-bar"><div class="hp-fill" style="width:${pct}%;background:${col}"></div></div>
        <div class="card-attrs">
          ${sheetSections(f).flatMap(section => section.campos).filter(field => field.valor && !["classe","raca","nivel","alinhamento"].includes(field.key)).slice(0,3).map(field => `<span class="attr-chip">${escapeHtml(field.nome)} ${escapeHtml(field.valor)}</span>`).join("")}
        </div>
      </div>
      <div class="card-footer">
        <span class="card-campaign">${f.campanha?'⚔ '+escapeHtml(f.campanha):''}</span>
        <span class="card-date">${escapeHtml(f.criado||'agora')}</span>
      </div>`;
    card.addEventListener('click', ()=>openDetail(f.id));
    card.addEventListener('contextmenu', e=>{ e.preventDefault(); openCtx(e,f.id); });

    colWrap.appendChild(card);
    grid.appendChild(colWrap);
  });

  const addColWrap=document.createElement('div');
  addColWrap.className='col-12 col-sm-6 col-lg-4 mb-3';
  const addCard=document.createElement('div');
  addCard.className='sheet-card card-add';
  addCard.innerHTML=`<div class="card-add-icon">✦</div><div class="card-add-label">Nova Ficha</div><div style="font-size:10px;color:rgba(122,104,72,.4);font-style:italic">Clique para criar</div>`;
  addCard.addEventListener('click',()=>openModalFicha());
  addColWrap.appendChild(addCard);
  grid.appendChild(addColWrap);
}

// ════════════════════════════════
//  DETAIL PANEL
// ════════════════════════════════
function openDetail(id){
  const f=fichas.find(x=>x.id===id); if(!f) return;
  selectedId=id;
  const meta = (Object.hasOwn(CLASS_META,f.classe) && CLASS_META[f.classe]) ||{color:'#3d1a0a',deco:'⚔'};

  document.getElementById('detail-header-bg').style.background=meta.color;
  document.getElementById('detail-header-deco').textContent=meta.deco;
  document.getElementById('detail-avatar').textContent=meta.deco;
  document.getElementById('detail-name').textContent=f.nome;
  document.getElementById('detail-meta').textContent=`${[f.classe,f.nivel,f.raca,f.alinhamento].filter(Boolean).join(' · ')}`;

  document.getElementById('detail-body').innerHTML = renderSheetSections(f);

  document.getElementById('detail-panel').classList.add('open');
  document.getElementById('detail-edit').onclick=()=>{ closeDetail(); openModalFicha(id); };
  document.getElementById('detail-roll').dataset.rollSheet = id;
  
  // Update button "Ver Completa" para ir à página detalhe
  const btnFull = document.getElementById('detail-full');
  if(btnFull) {
    btnFull.onclick = () => { window.location.href = `detalhe.html?id=${id}`; };
  }

  renderCards();
}

function closeDetail(){
  const panel=document.getElementById('detail-panel');
  if(panel) panel.classList.remove('open');
  selectedId=null;
  if(document.getElementById('cards-grid')) renderCards();
}

// ════════════════════════════════
//  PÁGINA DE DETALHE (detalhe.html)
// ════════════════════════════════
function renderDetalhePagina(){
  const container=document.getElementById('detalhe-container');
  if(!container) return;

  const params=new URLSearchParams(window.location.search);
  const id=parseInt(params.get('id'));
  const f=fichas.find(x=>x.id===id);

  if(!f){
    container.innerHTML=`
      <div class="text-center py-5">
        <div style="font-size:48px;opacity:.3">⚠</div>
        <h2 style="font-family:var(--font-display);color:var(--gold2);margin-top:12px">Ficha não encontrada</h2>
        <p style="color:var(--faded)">O pergaminho que buscas não existe neste grimório.</p>
        <a href="index.html#fichas" class="btn btn-gold-outline mt-3">Voltar para as Fichas</a>
      </div>`;
    return;
  }

  const meta = (Object.hasOwn(CLASS_META,f.classe) && CLASS_META[f.classe]) ||{color:'#1a1208',deco:'⚔'};
  const pct=hpPct(f.hp,f.hpmax);
  const col=hpColor(f.hp,f.hpmax);

  const crumb=document.getElementById('crumb-nome');
  if(crumb) crumb.textContent=f.nome;
  document.title=`${f.nome} | Grimorium`;

  container.innerHTML=`
    <div class="detalhe-pagina-header" style="background:${meta.color}">
      <div class="detalhe-pagina-deco">${meta.deco}</div>
      <div class="detalhe-pagina-avatar">${meta.deco}</div>
      <h1 class="detalhe-pagina-nome">${escapeHtml(f.nome)}</h1>
      <div class="detalhe-pagina-meta">${escapeHtml([f.classe,f.nivel].filter(Boolean).join(' · '))} ${escapeHtml([f.raca,f.alinhamento].filter(Boolean).join(' • '))}</div>
    </div>

    <button type="button" class="btn btn-gold" data-roll-sheet="${escapeHtml(f.id)}">🎲 Rolar dados</button>
    <div class="sheet-full-sections">${renderSheetSections(f)}</div>
    <a class="btn btn-gold" href="index.html?editar=${encodeURIComponent(f.id)}#fichas">Editar ficha</a>`;
}

// ════════════════════════════════
//  MODAL FICHA
// ════════════════════════════════
// Fichas antigas recebem seções ao serem abertas. A gravação acontece apenas ao salvar.
function sheetSections(f) {
  if (Array.isArray(f.secoes)) return f.secoes;
  const field = (key, nome, valor) => ({ key, nome, valor: String(valor ?? '') });
  const stats = Object.entries(ATTR_FULL).map(([key, nome]) => field(key, nome, f[key]));
  const modifiers = Object.entries(ATTR_FULL).map(([key, nome]) => field('', nome, modStr(f[key])));
  const skills = Object.hasOwn(SKILLS_BY_CLASS, f.classe) ? SKILLS_BY_CLASS[f.classe] : [];
  return [
    { nome: 'Identidade', campos: [field('raca','Raça',f.raca), field('classe','Classe',f.classe), field('alinhamento','Alinhamento',f.alinhamento), field('nivel','Nível',f.nivel)] },
    { nome: 'Pontos vitais', campos: [field('hp','HP atual',f.hp), field('hpmax','HP máximo',f.hpmax), field('ca','Armadura',f.ca), field('','Iniciativa',modStr(f.des))] },
    { nome: 'Atributos', campos: stats },
    { nome: 'Modificadores', campos: modifiers },
    { nome: 'Perícias', campos: skills.map(skill => {
      const split = skill.lastIndexOf(' ');
      return field('', skill.slice(0, split), skill.slice(split + 1));
    }) }
  ];
}

function renderSheetSections(f) {
  const sections = sheetSections(f).map(section => `<section class="attr-block">
    <h3 class="attr-block-title">${escapeHtml(section.nome)}</h3>
    <dl class="sheet-fields">${section.campos.map(field => {
      const roll = parseDice(field.valor) ? ` <button type="button" class="dice-field" data-roll-sheet="${escapeHtml(f.id)}" data-expression="${escapeHtml(field.valor)}" data-field="${escapeHtml(field.nome)}">Rolar</button>` : '';
      return `<div><dt>${escapeHtml(field.nome)}</dt><dd>${escapeHtml(field.valor)}${roll}</dd></div>`;
    }).join('')}</dl>
  </section>`);
  if (f.campanha) sections.push(`<section class="attr-block"><h3 class="attr-block-title">Campanha</h3>${escapeHtml(f.campanha)}</section>`);
  return sections.join('');
}

function addSheetField(container, field = {}) {
  const row = document.createElement('div');
  row.className = 'sheet-field-editor';
  row.dataset.key = field.key || '';
  row.innerHTML = '<label>Característica<input class="form-input" placeholder="Ex.: Sanidade" required></label><label>Valor ou descrição<textarea class="form-input" rows="2"></textarea></label><button type="button" class="btn btn-ghost">Remover campo</button>';
  row.querySelector('input').value = field.nome ?? '';
  row.querySelector('textarea').value = field.valor ?? '';
  row.querySelector('button').onclick = () => row.remove();
  container.append(row);
  return row;
}

function addSheetSection(section = { nome:'', campos:[] }) {
  const block = document.createElement('fieldset');
  block.className = 'sheet-section-editor';
  block.innerHTML = '<label>Nome da seção<input class="form-input" placeholder="Ex.: Habilidades" required></label><div class="sheet-edit-fields"></div><button type="button" class="btn btn-gold-outline">Adicionar campo</button> <button type="button" class="btn btn-ghost">Remover seção</button>';
  block.querySelector('input').value = section.nome;
  const container = block.querySelector('.sheet-edit-fields');
  section.campos.forEach(field => addSheetField(container, field));
  const [add, remove] = block.querySelectorAll(':scope > button');
  add.onclick = () => addSheetField(container).querySelector('input').focus();
  remove.onclick = () => block.remove();
  document.getElementById('sheet-sections').append(block);
  return block;
}

function openModalFicha(id=null) {
  const modal = document.getElementById('modal-ficha');
  if (!modal) return;
  editingId = id;
  const f = fichas.find(sheet => sheet.id === id);
  document.getElementById('modal-ficha-title').textContent = f ? 'Editar ficha' : 'Nova ficha';
  document.getElementById('f-nome').value = f?.nome ?? '';
  document.getElementById('f-campanha').value = f?.campanha ?? '';
  document.getElementById('f-destaque').checked = !!f?.destaque;
  document.getElementById('sheet-sections').replaceChildren();
  document.getElementById('classic-sheet').hidden = !!f;
  const sections = f ? sheetSections(f) : [];
  sections.forEach(addSheetSection);
  modal.classList.add('open');
  modal.querySelector('.grimorium-modal').scrollTop = 0;
  document.getElementById('f-nome').focus();
}

function closeModalFicha() {
  document.getElementById('modal-ficha')?.classList.remove('open');
  editingId = null;
}

function saveModalFicha() {
  const modal = document.getElementById('modal-ficha');
  for (const input of modal.querySelectorAll('input[required]')) {
    input.value = input.value.trim();
    if (!input.reportValidity()) return;
  }
  const secoes = Array.from(modal.querySelectorAll('.sheet-section-editor'), block => ({
    nome: block.querySelector('input').value,
    campos: Array.from(block.querySelectorAll('.sheet-field-editor'), row => ({
      key: row.dataset.key, nome: row.querySelector('input').value, valor: row.querySelector('textarea').value
    }))
  }));
  const old = fichas.find(sheet => sheet.id === editingId);
  const record = { ...old, id: old?.id ?? nextId, criado: old?.criado ?? 'agora', secoes,
    nome: document.getElementById('f-nome').value,
    campanha: document.getElementById('f-campanha').value.trim(),
    destaque: document.getElementById('f-destaque').checked };
  const fields = secoes.flatMap(section => section.campos);
  for (const key of ['classe','raca','alinhamento','nivel','hp','hpmax','ca',...Object.keys(ATTR_FULL)]) {
    record[key] = fields.find(field => field.key === key)?.valor ?? '';
  }
  const updated = old ? fichas.map(sheet => sheet === old ? record : sheet) : [...fichas, record];
  try { localStorage.setItem('grimoire_fichas', JSON.stringify(updated)); }
  catch { showToast('Não foi possível salvar. O editor continua aberto.'); return; }
  fichas = updated;
  if (!old) nextId++;
  closeModalFicha();
  renderCarousel();
  renderCards();
  showToast('Ficha salva.');
}

on('add-sheet-section', button => {
  button.onclick = () => addSheetSection().querySelector('input').focus();
});

on('classic-sheet', button => {
  button.onclick = () => {
    const base = { classe:'Guerreiro', raca:'', alinhamento:'', nivel:1, hp:10, hpmax:10, ca:10 };
    for (const key of Object.keys(ATTR_FULL)) base[key] = 10;
    sheetSections(base).forEach(addSheetSection);
    button.hidden = true;
  };
});

// ════════════════════════════════
//  CONTEXT MENU & CUSTOMIZATION
// ════════════════════════════════
function openCtx(e,id){
  ctxTargetId=id;
  const menu=document.getElementById('ctx-menu');
  menu.style.left=e.clientX+'px'; menu.style.top=e.clientY+'px';
  menu.classList.add('open');
}
function closeCtx(){ const m=document.getElementById('ctx-menu'); if(m) m.classList.remove('open'); }

function openCustomModal(){ const m=document.getElementById('modal-custom'); if(m) m.classList.add('open'); }
function closeCustomModal(){ const m=document.getElementById('modal-custom'); if(m) m.classList.remove('open'); }

function applyCustom(){
  const gold=document.getElementById('c-gold').value;
  const red=document.getElementById('c-red').value;
  const bg=document.getElementById('c-bg').value;
  const fd=document.getElementById('font-display-sel').value;
  const fb=document.getElementById('font-body-sel').value;
  const sw=document.getElementById('r-sidebar').value;

  const root=document.documentElement;
  root.style.setProperty('--gold', gold);
  root.style.setProperty('--gold2', gold);
  root.style.setProperty('--red',  red);
  root.style.setProperty('--bg',   bg);
  root.style.setProperty('--font-display', fd);
  root.style.setProperty('--font-body',    fb);
  root.style.setProperty('--sidebar-w',    sw+'px');
  closeCustomModal();
  showToast('🎨 Tema aplicado!');
}

function resetCustom(){
  const root=document.documentElement;
  ['--gold','--gold2','--gold3','--red','--red2','--bg','--bg2','--font-display','--font-body','--sidebar-w'].forEach(v=>root.style.removeProperty(v));
  document.body.className='';
  document.querySelectorAll('.theme-swatch').forEach(s=>s.classList.toggle('active',!s.dataset.theme));
  showToast('↺ Tema resetado!');
}

// ════════════════════════════════
//  EXPORT
// ════════════════════════════════
function exportAll(){
  const blob=new Blob([JSON.stringify(fichas,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='grimoire_fichas.json'; a.click();
  showToast('⬇ Exportado!');
}

function importFile(){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json';
  inp.onchange=e=>{
    const f=e.target.files[0]; if(!f)return;
    const r=new FileReader();
    r.onload=ev=>{
      try{
        const data=JSON.parse(ev.target.result);
        if(Array.isArray(data)){
          const histories = fichas.map(f => diceHistoryKey(f.id)).filter(key => localStorage.getItem(key));
          if (histories.length && !confirm('Importar substitui as fichas e apaga os históricos de rolagens atuais. Continuar?')) return;
          fichas=data; nextId=Math.max(...fichas.map(f=>f.id),0)+1;
          save();
          histories.forEach(key => localStorage.removeItem(key));
          renderCarousel(); renderCards(); showToast('📤 Importado com sucesso!');
        }
      }catch{ showToast('⚠ Arquivo inválido!'); }
    };
    r.readAsText(f);
  };
  inp.click();
}

// ════════════════════════════════
//  EVENTS
// ════════════════════════════════
on('sidebarToggle', btn=>{
  btn.onclick=()=>{ document.getElementById('sidebar').classList.toggle('collapsed'); };
});

document.querySelectorAll('.nav-item[data-action]').forEach(item=>{
  item.addEventListener('click', ()=>{
    const action=item.dataset.action;
    
    if(action==='nova') { 
      if(document.getElementById('modal-ficha')) {
        openModalFicha(); 
      } else {
        window.location.href = 'index.html#fichas';
      }
      return; 
    }
    
    if(action==='custom') { 
      if(document.getElementById('modal-custom')) {
        openCustomModal();
      }
      return; 
    }
    
  });
});

on('btn-nova-top', btn=>{ btn.onclick=()=>openModalFicha(); });
on('btn-export',   btn=>{ btn.onclick=exportAll; });
on('btn-import',   btn=>{ btn.onclick=importFile; });

on('modal-ficha-close',  btn=>{ btn.onclick=closeModalFicha; });
on('modal-ficha-cancel', btn=>{ btn.onclick=closeModalFicha; });
on('modal-ficha-save',   btn=>{ btn.onclick=saveModalFicha; });
on('modal-ficha', modal=>{ modal.addEventListener('click',e=>{ if(e.target===e.currentTarget) closeModalFicha(); }); });

on('modal-custom-close', btn=>{ btn.onclick=closeCustomModal; });
on('custom-apply', btn=>{ btn.onclick=applyCustom; });
on('custom-reset', btn=>{ btn.onclick=resetCustom; });
on('modal-custom', modal=>{ modal.addEventListener('click',e=>{ if(e.target===e.currentTarget) closeCustomModal(); }); });

document.querySelectorAll('.theme-swatch').forEach(sw=>{
  sw.onclick=()=>{
    document.querySelectorAll('.theme-swatch').forEach(s=>s.classList.remove('active'));
    sw.classList.add('active');
    document.body.className = sw.dataset.theme ? 'theme-'+sw.dataset.theme : '';
  };
});

on('r-sidebar', el=>{ el.oninput=function(){ document.getElementById('r-sidebar-val').textContent=this.value+'px'; }; });
on('r-cards',   el=>{ el.oninput=function(){ document.getElementById('r-cards-val').textContent=this.value+'px'; }; });
on('r-gap',     el=>{ el.oninput=function(){ document.getElementById('r-gap-val').textContent=this.value+'px'; }; });

document.querySelectorAll('.tab').forEach(t=>{
  t.onclick=()=>{
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    renderCards();
  };
});

on('search-input', input=>{
  input.oninput=function(){
    currentSearch=this.value.toLowerCase().trim();
    renderCards();
  };
});

document.querySelectorAll('.filter-chip').forEach(chip=>{
  chip.onclick=()=>{
    document.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('active-filter'));
    chip.classList.add('active-filter');
    currentFilter=chip.dataset.filter||'all';
    renderCards();
  };
});

on('panel-close', btn=>{ btn.onclick=closeDetail; });

on('ctx-view', btn=>{ btn.onclick=()=>{ openDetail(ctxTargetId); closeCtx(); }; });
on('ctx-edit', btn=>{ btn.onclick=()=>{ openModalFicha(ctxTargetId); closeCtx(); }; });
on('ctx-dupe', btn=>{
  btn.onclick=()=>{
    const f=fichas.find(x=>x.id===ctxTargetId);
    if(f){ fichas.push({...f,id:nextId++,nome:f.nome+' (Cópia)',criado:'agora'}); save(); renderCards(); showToast('📋 Ficha duplicada!'); }
    closeCtx();
  };
});
on('ctx-delete', btn=>{
  btn.onclick=()=>{
    if(confirm('Excluir esta ficha permanentemente?')){
      fichas=fichas.filter(f=>f.id!==ctxTargetId);
      if(selectedId===ctxTargetId) closeDetail();
      save();
      localStorage.removeItem(diceHistoryKey(ctxTargetId));
      renderCarousel(); renderCards(); showToast('🗑 Ficha excluída.');
    }
    closeCtx();
  };
});
on('ctx-export-one', btn=>{
  btn.onclick=()=>{
    const f=fichas.find(x=>x.id===ctxTargetId);
    if(f){ const blob=new Blob([JSON.stringify(f,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=f.nome.replace(/\s+/g,'_')+'.json'; a.click(); showToast('⬇ Exportado!'); }
    closeCtx();
  };
});

document.addEventListener('click', e=>{
  if(!e.target.closest('#ctx-menu')) closeCtx();
});

document.addEventListener('keydown',e=>{
  if(document.querySelector('.dice-dialog[open]')) return;
  if(document.getElementById('campaign-dialog')?.open) return;
  if(e.key==='Escape'){ closeModalFicha(); closeCustomModal(); closeDetail(); closeCtx(); }
  if(e.key==='n'&&!document.getElementById('content')?.hidden&&!e.target.matches('input,select,textarea')) openModalFicha();
});

// ════════════════════════════════
//  INIT
// ════════════════════════════════
if(document.getElementById('detalhe-container')){
  renderDetalhePagina();
} else if(document.getElementById('cards-grid')){
  renderCarousel();
  renderCards();
  const edit = new URLSearchParams(location.search).get('editar');
  if (edit && fichas.some(f => f.id === Number(edit))) openModalFicha(Number(edit));
}
