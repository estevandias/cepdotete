'use strict';

const $ = selector => document.querySelector(selector);
const cep = $('#cepInput');
const uf = $('#uf');
const city = $('#city');
const street = $('#street');
const result = $('#result');
const feedback = $('#feedback');
const storageKey = 'cepdotete.recentes.v1';
const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
for (const state of states) uf.add(new Option(state, state));

let current = null;
let lastList = [];
let historyItems = [];
let toastTimer;
const digits = value => value.replace(/\D/g, '');
const mask = value => value.replace(/^(\d{5})(\d+)$/, '$1-$2');
const join = (parts, separator = ', ') => parts.filter(Boolean).join(separator);
const cityUF = row => join([row.city, row.uf], ' – ');
const address = row => join([row.street, row.unit, row.note, row.area, cityUF(row), 'CEP ' + row.cep]);

function element(tag, text, style) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (style) node.className = style;
  return node;
}

function icon(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '#' + id);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function button(text, glyph, onClick, style) {
  const node = element('button', text, style);
  node.type = 'button';
  if (glyph) node.prepend(icon(glyph));
  node.addEventListener('click', onClick);
  return node;
}

function reset() {
  current?.abort();
  current = null;
  document.querySelectorAll('button.busy').forEach(b => {
    b.disabled = false;
    b.classList.remove('busy');
  });
  feedback.removeAttribute('aria-busy');
  feedback.textContent = '';
  document.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  result.hidden = true;
  result.replaceChildren();
  $('main').classList.remove('has-result');
  lastList = [];
}

function switchMode(byStreet) {
  reset();
  $('#cepForm').hidden = byStreet;
  $('#streetForm').hidden = !byStreet;
  $('#byCep').setAttribute('aria-pressed', String(!byStreet));
  $('#byStreet').setAttribute('aria-pressed', String(byStreet));
}

$('#byCep').onclick = () => switchMode(false);
$('#byStreet').onclick = () => switchMode(true);
[cep, city, street, uf].forEach(input => input.addEventListener('input', reset));
cep.addEventListener('input', () => {
  const text = cep.value;
  const pos = cep.selectionStart;
  const raw = digits(text);
  // Preserve invalid pastes for correction instead of looking up a truncated number.
  if (/^[\d.\s-]*$/.test(text) && raw.length <= 8) {
    const offset = digits(text.slice(0, pos)).length;
    const caret = offset + Number(offset > 5);
    cep.value = mask(raw);
    cep.setSelectionRange(caret, caret);
  }
  $('#clear').hidden = !cep.value;
});
$('#clear').onclick = () => {
  reset();
  cep.value = '';
  $('#clear').hidden = true;
  cep.focus();
};

function invalid(input, text) {
  feedback.textContent = text;
  input.setAttribute('aria-invalid', 'true');
  input.focus();
}

function normalize(data, source) {
  if (!data || typeof data !== 'object') return null;
  const field = key => typeof data[key] === 'string' ? data[key].trim() : '';
  const via = source === 'ViaCEP';
  const code = digits(field('cep'));
  const row = {
    cep: mask(code), city: field(via ? 'localidade' : 'city'), uf: field(via ? 'uf' : 'state'),
    street: field(via ? 'logradouro' : 'street'), area: field(via ? 'bairro' : 'neighborhood'),
    note: field('complemento'), unit: field('unidade'), ddd: field('ddd'), ibge: field('ibge'), source
  };
  return code.length === 8 && row.city && states.includes(row.uf) ? row : null;
}

try {
  const saved = JSON.parse(sessionStorage.getItem(storageKey));
  if (Array.isArray(saved)) historyItems = saved.filter(item =>
    item && /^\d{5}-\d{3}$/.test(item.cep) && states.includes(item.uf) &&
    ['ViaCEP', 'BrasilAPI'].includes(item.source) &&
    ['cep','city','street','area','note','unit','ddd','ibge'].every(k => typeof item[k] === 'string')
  ).slice(0, 10);
} catch { /* Browsers can disable tab storage. Keep a memory-only list. */ }

function storeRecent(row) {
  historyItems = row ? [row, ...historyItems.filter(r => r.cep !== row.cep)].slice(0, 10) : [];
  try {
    if (row) sessionStorage.setItem(storageKey, JSON.stringify(historyItems));
    else sessionStorage.removeItem(storageKey);
  } catch { /* Storage is optional. */ }
}

function toast(text) {
  clearTimeout(toastTimer);
  $('#toast').textContent = text;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 2400);
}
async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    const box = $('#manual textarea');
    box.value = text;
    $('#manual').showModal();
    box.focus();
    box.select();
  }
}

function reveal() {
  result.hidden = false;
  $('main').classList.add('has-result');
  result.focus({preventScroll: true});
  requestAnimationFrame(() => {
    if (result.hidden) return;
    const bounds = result.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight - 12) {
      result.scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
  });
}

function showAddress(row) {
  storeRecent(row);
  result.replaceChildren();
  if (lastList.length > 1) {
    result.append(button('Voltar aos resultados', null, () => showList(lastList), 'textlink back'));
  }
  const top = element('div', '', 'resultTop');
  const copyCep = button(row.cep, 'copy', () => copyText(row.cep, 'CEP copiado'), 'pill');
  copyCep.setAttribute('aria-label', 'Copiar CEP ' + row.cep);
  top.append(element('h2', row.street || row.city), copyCep);
  result.append(top);
  if (!row.street) result.append(element('p', 'A base não informa uma rua para este CEP.', 'sub'));
  const fields = element('dl');
  const details = [['Cidade e estado', cityUF(row)], ['Bairro', row.area || 'Não informado'],
    ['DDD', row.ddd], ['Trecho ou complemento', row.note], ['Unidade', row.unit], ['Código IBGE', row.ibge]];
  for (const [key, value] of details) {
    if (!value) continue;
    const group = element('div');
    group.append(element('dt', key), element('dd', value));
    fields.append(group);
  }
  const end = element('div', '', 'resultEnd');
  const actions = element('div', '', 'actions');
  const link = element('a', 'Ver no mapa');
  link.prepend(icon('map'));
  link.href = 'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(join([row.street, row.area, cityUF(row), row.cep, 'Brasil']));
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  actions.append(button('Copiar endereço', 'copy', () => copyText(address(row), 'Endereço copiado')), link);
  end.append(actions, element('small', 'Fonte · ' + row.source));
  result.append(fields, end);
  reveal();
}

function listItem(row, onClick) {
  const item = button('', null, onClick, 'simple');
  const name = element('span', row.street || row.city);
  name.append(element('small', join([row.note, row.unit, row.area, cityUF(row)], ' · ')));
  item.append(name, element('strong', row.cep), icon('chevron'));
  return item;
}

function showList(rows) {
  lastList = rows;
  const heading = rows.length >= 50 ? 'Primeiros 50 resultados' : rows.length + ' CEPs encontrados';
  result.replaceChildren(element('h2', heading),
    element('p', 'Selecione o trecho que corresponde ao imóvel.', 'sub'));
  rows.forEach(row => result.append(listItem(row, () => showAddress(row))));
  reveal();
}

async function getJSON(url, signal, timeout) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal.addEventListener('abort', cancel, {once:true});
  const timer = setTimeout(cancel, timeout);
  try {
    const response = await fetch(url, {signal:controller.signal, referrerPolicy:'no-referrer'});
    if (!response.ok) {
      if (response.status === 404 && url.startsWith('https://brasilapi.com.br/')) return {erro:true};
      throw new Error('Serviço indisponível');
    }
    return await response.json();
  } finally {
    signal.removeEventListener('abort', cancel);
    clearTimeout(timer);
  }
}

async function lookupCode(code, signal) {
  const sources = [
    ['ViaCEP', 'https://viacep.com.br/ws/' + code + '/json/'],
    ['BrasilAPI', 'https://brasilapi.com.br/api/cep/v1/' + code]
  ];
  for (const [source, url] of sources) {
    if (signal.aborted) return [];
    try {
      const response = await getJSON(url, signal, 6500);
      if (response?.erro === true || response?.erro === 'true') return [];
      const row = normalize(response, source);
      if (row && digits(row.cep) === code) return [row];
    } catch { /* Retry an unavailable provider, never an invalid code. */ }
  }
  throw new Error('Não foi possível consultar o CEP.');
}

async function lookupStreet(params, signal) {
  const path = params.map(encodeURIComponent).join('/');
  const response = await getJSON('https://viacep.com.br/ws/' + path + '/json/', signal, 11000);
  if (!Array.isArray(response)) throw new Error('Resposta inesperada');
  return response.map(item => normalize(item, 'ViaCEP')).filter(Boolean);
}

async function search(form, params) {
  const request = new AbortController();
  current = request;
  const submit = form.querySelector('button[type=submit]');
  submit.classList.add('busy');
  submit.disabled = true;
  feedback.setAttribute('aria-busy', 'true');
  feedback.textContent = 'Consultando…';
  try {
    const rows = params ? await lookupStreet(params, request.signal) : await lookupCode(cep.value.replace('-', ''), request.signal);
    if (current !== request) return;
    feedback.textContent = '';
    if (!rows.length) {
      feedback.textContent = params ? 'Nenhum CEP encontrado. Confira a cidade ou tente apenas parte do nome da rua.' : 'CEP não encontrado. Confira os oito números e tente de novo.';
    } else if (rows.length === 1) showAddress(rows[0]);
    else showList(rows);
  } catch {
    if (current === request) feedback.textContent = 'Não foi possível consultar agora. Confira sua conexão e tente novamente.';
  } finally {
    if (current === request) {
      current = null;
      submit.disabled = false;
      submit.classList.remove('busy');
      feedback.removeAttribute('aria-busy');
    }
  }
}

$('#cepForm').onsubmit = event => {
  event.preventDefault();
  reset();
  if (!/^\d{5}-?\d{3}$/.test(cep.value)) return invalid(cep, 'Digite os 8 números do CEP. Exemplo: 01001-000.');
  cep.value = mask(digits(cep.value));
  $('#clear').hidden = false;
  search(event.currentTarget);
};
$('#streetForm').onsubmit = event => {
  event.preventDefault();
  reset();
  if (!states.includes(uf.value)) return invalid(uf, 'Selecione o estado.');
  for (const input of [city, street]) {
    const query = input.value.trim();
    if (query.length < 3 || !/[\p{L}\d]/u.test(query) || query.includes('/')) {
      return invalid(input, input === city ? 'Informe a cidade com pelo menos 3 caracteres, sem barras.' : 'Informe o nome da via com pelo menos 3 caracteres, sem barras.');
    }
  }
  search(event.currentTarget, [uf.value, city.value.trim(), street.value.trim()]);
};
$('#demo').onclick = () => {
  cep.value = '01001-000';
  $('#cepForm').requestSubmit();
};

function historyView() {
  const container = $('#visits');
  container.replaceChildren();
  $('#erase').hidden = !historyItems.length;
  if (!historyItems.length) container.append(element('p', 'Os últimos dez endereços que você abrir nesta aba aparecerão aqui.'));
  for (const row of historyItems) {
    container.append(listItem(row, () => {
      $('#historyDialog').close();
      switchMode(false);
      cep.value = row.cep;
      $('#clear').hidden = false;
      showAddress(row);
    }));
  }
}
$('#erase').onclick = () => {storeRecent(null); historyView();};
$('#recent').onclick = () => {historyView(); $('#historyDialog').showModal();};
$('#help').onclick = () => $('#guide').showModal();
document.querySelectorAll('[data-close]').forEach(el => el.onclick = () => el.closest('dialog').close());
