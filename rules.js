// Gramática aritmética restrita. Nomes entre colchetes podem conter espaços.
function calculateFormula(source, lookup) {
  if (source.length > 240) throw Error('Fórmula muito longa.');
  const tokens = source.replaceAll('−', '-').match(/\[[^\]]+\]|\d+(?:[.,]\d+)?|[\p{L}_][\p{L}\p{N}_]*|[^\s]/gu) || [];
  let pos = 0;
  const functions = new Map([['PISO', Math.floor], ['TETO', Math.ceil], ['ARRED', Math.round], ['ABS', Math.abs]]);
  function factor() {
    const token = tokens[pos++];
    if (token === '-') return -factor();
    if (token === '+') return factor();
    if (!token) throw Error('Expressão incompleta.');
    if (/^\d/.test(token)) return Number(token.replace(',', '.'));
    if (token === '(' || tokens[pos] === '(') {
      const fn = token === '(' ? null : functions.get(token.toUpperCase());
      if (token !== '(') {
        if (!fn) throw Error('Função desconhecida: ' + token);
        pos++;
      }
      const value = sum();
      if (tokens[pos++] !== ')') throw Error('Falta fechar parênteses.');
      return fn ? fn(value) : value;
    }
    return lookup(token.startsWith('[') ? token.slice(1, -1) : token);
  }
  function product() {
    let value = factor();
    while (['*','×','/','÷'].includes(tokens[pos])) {
      const op = tokens[pos++];
      const right = factor();
      if (op === '/' || op === '÷') {
        if (!right) throw Error('Divisão por zero.');
        value /= right;
      } else value *= right;
    }
    return value;
  }
  function sum() {
    let value = product();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const right = product();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }
  const value = sum();
  if (pos !== tokens.length) throw Error('Confira os operadores e parênteses.');
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) throw Error('Resultado fora do limite.');
  return Number(value.toFixed(10));
}

function computeRules(system, values = {}) {
  const attrs = system.atributos || [];
  const skills = system.pericias || [];
  const resources = system.recursos || [];
  const formulas = system.formulas || [];
  const normalize = name => name.trim().toUpperCase();
  const refs = new Map();
  const results = new Map();
  const visiting = new Set();
  const base = item => values[item.id] ?? item.valorInicial;
  function register(name, item) {
    const key = normalize(name);
    refs.set(key, refs.has(key) && refs.get(key) !== item ? null : item);
  }
  for (const attr of attrs) {
    register(attr.nome, attr);
    register(attr.sigla, attr);
    results.set(attr, base(attr));
  }
  for (const item of [...skills, ...formulas]) register(item.nome, item);
  function resolve(item) {
    if (results.has(item)) return results.get(item);
    if (visiting.has(item)) throw Error('Referência circular em ' + item.nome + '.');
    visiting.add(item);
    const value = item.formula ? calculateFormula(item.formula, name => {
      const key = normalize(name);
      if (key === 'BASE' && !formulas.includes(item)) return resources.includes(item) ? item.maximo : base(item);
      if (key === 'ATR' && skills.includes(item)) {
        const attr = attrs.find(a => a.id === item.atributoId);
        if (!attr) throw Error('Selecione um atributo para ' + item.nome + '.');
        return base(attr);
      }
      if (refs.get(key) === null) throw Error('Nome ambíguo: ' + name + '. Use uma sigla distinta.');
      if (!refs.has(key)) throw Error('Referência desconhecida: ' + name);
      return resolve(refs.get(key));
    }) : resources.includes(item) ? item.maximo : base(item);
    visiting.delete(item);
    results.set(item, value);
    return value;
  }
  const sections = [];
  function section(nome, items) {
    if (!items.length) return;
    sections.push({ nome, campos: items.map(item => ({
      key: item.id, nome: item.nome, valor: String(resolve(item)), formula: item.formula
    })) });
  }
  section('Atributos', attrs);
  section('Perícias', skills);
  section('Valores calculados', formulas);
  if (resources.length) sections.push({ nome: 'Recursos', campos: resources.map(item => {
    const max = resolve(item);
    if (!(max > 0)) throw Error('O máximo de ' + item.nome + ' deve ser positivo.');
    return { key: item.id, nome: item.nome, valor: String(Math.min(base(item), max)), max, cor: item.cor, formula: item.formula };
  }) });
  return sections;
}
