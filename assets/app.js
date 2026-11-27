const byId = id => document.getElementById(id);
const search = byId('q');
const filters = Object.fromEntries(['ftype', 'dur', 'tier', 'tag', 'region', 'shady'].map(id => [id, byId(id)]));
const body = document.querySelector('#tbl tbody');
const headers = [...document.querySelectorAll('th[data-k]')];
const normalizeName = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const tagList = festival => (festival.tags || '').split('/').filter(Boolean);
const searchFields = ['zh', 'name', 'country', 'city', 'acc', 'tier', 'tags', 'zh_asia', 'mech', 'units', 'ddl', 'parent'];
const entries = FESTIVALS.map((festival, id) => ({
  festival, id, searchText: normalizeName(searchFields.map(key => festival[key] || '').join(' '))
}));
const unitsByFestival = new Map();
for (const unit of FESTIVALS.filter(item => item.tier === '平行单元')) {
  const key = normalizeName(unit.pmatch);
  if (!key) continue;
  if (!unitsByFestival.has(key)) unitsByFestival.set(key, []);
  unitsByFestival.get(key).push(unit);
}

function fillOptions(select, values) {
  for (const value of new Set(values.filter(Boolean))) select.add(new Option(value, value));
}
fillOptions(filters.tier, FESTIVALS.map(item => item.tier));
fillOptions(filters.region, FESTIVALS.map(item => item.region).sort());
fillOptions(filters.tag, FESTIVALS.flatMap(tagList).sort());
byId('total').textContent = FESTIVALS.length;

const tierNames = ['A类 · FIAPF认证', '奥斯卡资格', 'BAFTA资格', '欧洲电影奖资格', '加拿大银幕奖资格',
  'BAFTA Cymru资格', '平行单元', '电影联盟成员', 'Gold金牌精选', '高口碑 (Top100)', '人气/热榜', '官方精选'];
const detailFields = [
  ['ddl', '投递时间点'], ['zh_asia', '华语/亚洲片战绩'], ['mech', '评选机制'], ['units', '竞赛单元'],
  ['intro', '节展简介'], ['acc', '认证资格'], ['parent', '隶属主节'], ['unit', '单元性质'], ['stats', '关键数据'],
  ['address', '地址'], ['phone', '电话'], ['org', '主要负责人'], ['note', '备注']
];
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
}
function linkToFestival(item) {
  if (!/^https?:\/\//i.test(item.url || '')) return '';
  return '<a href="' + escapeText(item.url) + '" target="_blank" rel="noopener noreferrer">FF ↗</a>';
}
function fields(item) {
  return detailFields.filter(([key]) => item[key]).map(([key, label]) =>
    '<div><b>' + label + '</b>　' + escapeText(item[key]) + '</div>'
  ).join('');
}
function details(item) {
  const units = unitsByFestival.get(normalizeName(item.name)) || [];
  const unitList = units.map(unit =>
    '<details><summary>' + escapeText(unit.zh || unit.name) + '</summary>' + fields(unit) + linkToFestival(unit) + '</details>'
  ).join('');
  const section = units.length ? '<div><b>旗下单元 (' + units.length + ')</b>' + unitList + '</div>' : '';
  return '<tr class="det"><td colspan="11">' + (fields(item) || '<i>暂无整理信息</i>') + section + '</td></tr>';
}
function badge(label, color) {
  return '<span class="tag ' + color + '">' + escapeText(label) + '</span>';
}
function avatar(item) {
  let hue = 0;
  for (const c of (item.slug || item.name || '?')) hue = (hue * 31 + c.charCodeAt(0)) % 360;
  const letter = (item.zh || item.name || '?').trim().charAt(0).toUpperCase();
  return '<div class="av" style="background:hsl(' + hue + ',42%,52%)">' + escapeText(letter) + '</div>';
}

let sortKey = 'tier_rank';
let ascending = true;
let expanded = null;

function renderRow({ festival: f, id }) {
  const tierIndex = tierNames.indexOf(f.tier);
  const sub = [
    f.zh && f.zh !== f.name ? escapeText(f.name) : '',
    f.unit ? badge(f.unit, 't7') : '',
    f.shady ? '<span class="shady">' + escapeText(f.shady) + '</span>' : ''
  ].filter(Boolean).join(' ');
  const row = [
    '<td>' + avatar(f) + '</td>',
    '<td><b>' + escapeText(f.zh || f.name) + '</b><div class="sub">' + sub + '</div></td>',
    '<td>' + badge(f.ftype, f.ftype === '短片' ? 'short' : 'feat') + '</td>',
    '<td>' + badge(f.tier, 't' + (tierIndex < 0 ? 13 : tierIndex + 1)) + '</td>',
    '<td class="hide-s">' + tagList(f).map(tag => badge(tag, 'subject')).join('') + '</td>',
    '<td class="hide-s">' + escapeText(f.country) + '<div class="sub">' + escapeText(f.city) + '</div></td>',
    '<td>' + escapeText(f.years) + '</td>',
    '<td class="score">' + escapeText(f.score) + '</td>',
    '<td class="hide-s">' + escapeText(f.ddl) + '</td>',
    '<td class="hide-s">' + escapeText(f.dates) + '</td>',
    '<td>' + (f.url ? linkToFestival(f) + '<br>' : '') +
      '<button type="button" class="btn" data-open="' + id + '" aria-expanded="' + (id === expanded) + '">详情</button></td>'
  ].join('');
  return '<tr>' + row + '</tr>' + (id === expanded ? details(f) : '');
}

const collator = new Intl.Collator('zh-CN', { numeric: true });
function render() {
  const query = normalizeName(search.value);
  const { ftype, tier, region, tag, shady, dur } = Object.fromEntries(
    Object.entries(filters).map(([key, element]) => [key, element.value])
  );
  const rows = entries.filter(({ festival: f, searchText }) => {
    if (tier ? f.tier !== tier : f.tier === '平行单元') return false;
    if (ftype && f.ftype !== ftype || region && f.region !== region) return false;
    if (tag && !tagList(f).includes(tag) || dur && !(f.dur || []).includes(dur)) return false;
    if (shady === 'only' && !f.shady || shady === 'hide' && f.shady) return false;
    return !query || searchText.includes(query);
  });
  rows.sort((a, b) => {
    const x = a.festival[sortKey] ?? '', y = b.festival[sortKey] ?? '';
    const order = collator.compare(String(x), String(y));
    return ascending ? order : -order;
  });
  byId('cnt').textContent = rows.length;
  body.innerHTML = rows.map(renderRow).join('') || '<tr><td colspan="11">没有符合条件的记录。可以清空搜索或调整筛选条件。</td></tr>';
}

function refreshFilters() {
  expanded = null;
  render();
}
search.addEventListener('input', refreshFilters);
for (const select of Object.values(filters)) select.addEventListener('change', refreshFilters);
body.addEventListener('click', event => {
  const button = event.target.closest('[data-open]');
  if (!button) return;
  const id = Number(button.dataset.open);
  expanded = expanded === id ? null : id;
  render();
  body.querySelector('[data-open="' + id + '"]')?.focus({ preventScroll: true });
});
for (const header of headers) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sort';
  button.textContent = header.textContent;
  header.replaceChildren(button);
  header.setAttribute('aria-sort', header.dataset.k === sortKey ? 'ascending' : 'none');
  button.addEventListener('click', () => {
    ascending = header.dataset.k === sortKey ? !ascending : true;
    sortKey = header.dataset.k;
    for (const h of headers) h.setAttribute('aria-sort', h === header ? (ascending ? 'ascending' : 'descending') : 'none');
    render();
  });
}
render();
