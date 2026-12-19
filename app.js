/* おなかログ：画面 */
'use strict';

const MOVICOL_STEP = 0.5; // モビコール量の刻み(g)。1包の単位に合わせて変更
const HARDNESS = ['コロコロ', 'かため', '普通', 'やわらかめ', '水っぽい'];
const AMOUNT = ['少なめ', '普通', '多め'];
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const BY_KEY = 'onaka.by';
const CHILD_KEY = 'onaka.child';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');

/* ---------- 日付ユーティリティ（?today=YYYY-MM-DD で今日を差し替え可：動作確認用） ---------- */
const TODAY_OVERRIDE = new URLSearchParams(location.search).get('today');
function now() {
  const n = new Date();
  if (TODAY_OVERRIDE && /^\d{4}-\d{2}-\d{2}$/.test(TODAY_OVERRIDE)) {
    const [y, m, d] = TODAY_OVERRIDE.split('-').map(Number);
    return new Date(y, m - 1, d, n.getHours(), n.getMinutes(), 0, 0);
  }
  return n;
}
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const keyToDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
const diffDays = (a, b) => Math.round((keyToDate(dayKey(a)) - keyToDate(dayKey(b))) / 86400000); // a - b
const toInput = (d) => `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
const fmtG = (g) => (Math.round(g * 10) / 10).toFixed(1);

/* ---------- 状態 ---------- */
const state = {
  children: [], poops: [], doses: [],
  childId: localStorage.getItem(CHILD_KEY) || '',
  month: null, selDay: null, view: 'cal', by: localStorage.getItem(BY_KEY) || '',
  loaded: false,
};
let client;

const child = () => state.children.find((c) => c.id === state.childId) || state.children[0];
const myPoops = () => state.poops.filter((p) => p.child_id === child().id);
const myDoses = () => state.doses.filter((p) => p.child_id === child().id);
const truthy = (v) => v === true || v === 'TRUE' || v === 'true' || v === 1;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- モビコール状態 ---------- */
function movicolStatus(c) {
  const ds = state.doses.filter((d) => d.child_id === c.id).sort((a, b) => new Date(b.at) - new Date(a.at));
  if (!ds.length) return { level: 'none', title: 'まだモビコールの記録がありません', sub: '' };
  const last = new Date(ds[0].at);
  const interval = Number(c.interval_days) || 3;
  const due = addDays(last, interval);
  const left = diffDays(due, now());
  const sub = `最後 ${md(last)}(${WD[last.getDay()]}) ${fmtG(ds[0].grams)}g`;
  if (left >= 2) return { level: 'ok', title: `次は${md(due)}(${WD[due.getDay()]})`, sub };
  if (left === 1) return { level: 'tomorrow', title: '明日はモビコールの日', sub };
  if (left === 0) return { level: 'today', title: '今日はモビコールの日', sub };
  return { level: 'overdue', title: `${-left}日遅れています`, sub: `予定は${md(due)}(${WD[due.getDay()]}) ／ ${sub}` };
}

/* ---------- 描画 ---------- */
function render() {
  if (!state.loaded) return;
  const c = child();
  document.documentElement.style.setProperty('--accent', c.color || '#3f9b8c');
  renderTabs();
  renderBanner(c);
  document.querySelectorAll('#view-switch button').forEach((b) => b.classList.toggle('on', b.dataset.view === state.view));
  $('#main').innerHTML = state.view === 'cal' ? calendarHtml() : reportHtml();
  $('#btn-dose').hidden = !truthy(c.movicol);
  $('#demo-note').hidden = !client.isMock;
}

function renderTabs() {
  $('#tabs').innerHTML = state.children
    .map((c) => `<button class="tab ${c.id === child().id ? 'on' : ''}" role="tab" data-id="${esc(c.id)}">${esc(c.name)}</button>`)
    .join('');
}

function renderBanner(c) {
  const w = $('#banner-wrap');
  if (!truthy(c.movicol)) { w.innerHTML = ''; return; }
  const s = movicolStatus(c);
  w.innerHTML = `<div class="banner ${s.level}" data-level="${s.level}"><div class="t">${esc(s.title)}</div>${s.sub ? `<div class="s">${esc(s.sub)}</div>` : ''}</div>`;
}

function calendarHtml() {
  const m = state.month;
  const first = new Date(m.getFullYear(), m.getMonth(), 1);
  const start = addDays(first, -first.getDay());
  const poopBy = {}, doseBy = {};
  myPoops().forEach((p) => { (poopBy[dayKey(new Date(p.at))] ||= []).push(p); });
  myDoses().forEach((p) => { (doseBy[dayKey(new Date(p.at))] ||= []).push(p); });
  const showDose = truthy(child().movicol);
  const todayK = dayKey(now());
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    if (i >= 35 && d.getMonth() !== m.getMonth()) break;
    const k = dayKey(d);
    const ps = (poopBy[k] || []).slice().sort((a, b) => new Date(a.at) - new Date(b.at));
    let dots = ps.slice(0, 6).map((p) => `<span class="dot ${truthy(p.toilet) ? 'toilet' : ''}"></span>`).join('');
    if (ps.length > 6) dots += `<span class="more">+${ps.length - 6}</span>`;
    const dose = showDose && doseBy[k] ? '<span class="mv">モ</span>' : '';
    cells += `<button class="cell ${d.getMonth() !== m.getMonth() ? 'out' : ''} ${k === todayK ? 'today' : ''} ${k === state.selDay ? 'sel' : ''}" data-day="${k}" data-count="${ps.length}">
      <span class="d">${d.getDate()}</span><span class="dots">${dots}</span>${dose}</button>`;
  }
  const legend = `<div class="legend"><span><span class="dot toilet"></span>トイレでできた</span><span><span class="dot"></span>それ以外</span>${showDose ? '<span><span class="mv">モ</span> モビコール</span>' : ''}</div>`;
  return `<div class="cal-head"><button data-nav="-1" aria-label="前の月">‹</button><div class="ttl">${m.getFullYear()}年${m.getMonth() + 1}月</div><button data-nav="1" aria-label="次の月">›</button></div>
    <div class="dow">${WD.map((w) => `<div>${w}</div>`).join('')}</div><div class="grid">${cells}</div>${legend}${dayListHtml(poopBy, doseBy)}`;
}

function dayListHtml(poopBy, doseBy) {
  const k = state.selDay;
  const d = keyToDate(k);
  const items = [];
  (poopBy[k] || []).forEach((p) => items.push({ t: new Date(p.at), kind: 'poop', r: p }));
  if (truthy(child().movicol)) (doseBy[k] || []).forEach((p) => items.push({ t: new Date(p.at), kind: 'dose', r: p }));
  items.sort((a, b) => a.t - b.t);
  const rows = items.map((it) => {
    if (it.kind === 'poop') {
      const p = it.r;
      return `<button class="rec" data-edit="poops" data-id="${esc(p.id)}"><span class="tm">${hhmm(it.t)}</span><span><div class="kind">うんち</div><div class="detail">${HARDNESS[p.hardness - 1] || ''}・${AMOUNT[p.amount - 1] || ''}${p.by ? '・' + esc(p.by) : ''}${p.memo ? '・' + esc(p.memo) : ''}</div></span>${truthy(p.toilet) ? '<span class="badge">トイレ</span>' : ''}</button>`;
    }
    const p = it.r;
    return `<button class="rec" data-edit="doses" data-id="${esc(p.id)}"><span class="tm">${hhmm(it.t)}</span><span><div class="kind">モビコール</div><div class="detail">${p.by ? esc(p.by) : ''}${p.memo ? '・' + esc(p.memo) : ''}</div></span><span class="badge mv">${fmtG(p.grams)}g</span></button>`;
  }).join('');
  return `<div class="day-title">${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})の記録</div>${rows || '<div class="empty">この日の記録はありません</div>'}`;
}

/* ---------- レポート ---------- */
function reportData() {
  const today = now();
  const ps = myPoops(), ds = myDoses();
  const periods = [];
  for (let p = 0; p < 6; p++) {
    const end = addDays(today, -14 * (5 - p));
    const start = addDays(end, -13);
    const sk = dayKey(start), ek = dayKey(end);
    const inP = (r) => { const k = dayKey(new Date(r.at)); return k >= sk && k <= ek; };
    const pp = ps.filter(inP), dd = ds.filter(inP);
    periods.push({
      label: md(start), poops: pp.length, toilet: pp.filter((x) => truthy(x.toilet)).length,
      grams: dd.reduce((s, x) => s + Number(x.grams || 0), 0), doses: dd.length,
    });
  }
  return periods;
}

function barChart(periods, getVal, getSub, color, unit, subColor) {
  const W = 340, H = 150, padL = 8, padR = 8, top = 22, bot = 26;
  const max = Math.max(1, ...periods.map(getVal));
  const bw = (W - padL - padR) / periods.length;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
  s += `<line x1="${padL}" x2="${W - padR}" y1="${H - bot}" y2="${H - bot}" stroke="#e5e5ea"/>`;
  periods.forEach((p, i) => {
    const v = getVal(p), x = padL + i * bw + bw * 0.18, w = bw * 0.64;
    const h = (v / max) * (H - top - bot);
    const y = H - bot - h;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(h, 0)}" rx="4" fill="${color}" opacity="${subColor ? 0.28 : 1}"/>`;
    if (getSub) {
      const hs = (getSub(p) / max) * (H - top - bot);
      s += `<rect x="${x}" y="${H - bot - hs}" width="${w}" height="${Math.max(hs, 0)}" rx="4" fill="${subColor}"/>`;
    }
    s += `<text x="${x + w / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="#1d1d1f">${unit === 'g' ? fmtG(v) : v}</text>`;
    s += `<text x="${x + w / 2}" y="${H - 9}" text-anchor="middle" font-size="10" fill="#6e6e73">${p.label}</text>`;
  });
  return s + '</svg>';
}

function reportHtml() {
  const periods = reportData();
  const cur = periods[5];
  const c = child();
  const hasDose = truthy(c.movicol);
  const accent = c.color || '#3f9b8c';
  let html = `<div class="card"><h3>直近14日</h3><div class="stats" id="stats">
    <div class="stat"><div class="v" data-k="poops">${cur.poops}<small>回</small></div><div class="l">うんち</div></div>
    <div class="stat"><div class="v" data-k="toilet">${cur.toilet}<small>回</small></div><div class="l">トイレでできた</div></div>`;
  if (hasDose) html += `<div class="stat"><div class="v" data-k="grams">${fmtG(cur.grams)}<small>g</small></div><div class="l">モビコール総量</div></div>
    <div class="stat"><div class="v" data-k="doses">${cur.doses}<small>回</small></div><div class="l">モビコール回数</div></div>`;
  html += `</div></div>`;
  html += `<div class="card"><h3>うんち回数（2週間ごと・濃い色＝トイレ）</h3>${barChart(periods, (p) => p.poops, (p) => p.toilet, accent, '', accent)}</div>`;
  if (hasDose) html += `<div class="card"><h3>モビコール総量（g・2週間ごと）</h3>${barChart(periods, (p) => p.grams, null, '#7a6cd8', 'g', null)}</div>`;
  html += `<div class="note" style="margin:10px 2px">横軸は各2週間の開始日。右端が直近14日です。</div>`;
  return html;
}

/* ---------- ボトムシート ---------- */
function closeSheet() { $('#sheet-root').innerHTML = ''; }
function openSheet(cls, inner) {
  $('#sheet-root').innerHTML = `<div class="backdrop" data-close="1"></div><div class="sheet ${cls}" role="dialog"><div class="grab"></div>${inner}</div>`;
}

function segHtml(key, labels, val) {
  return `<div class="seg" data-seg="${key}">${labels.map((l, i) => `<button type="button" data-v="${i + 1}" class="${val === i + 1 ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}

function openPoopSheet(rec) {
  const editing = !!rec;
  const f = editing
    ? { ...rec, toilet: truthy(rec.toilet) }
    : { id: uuid(), child_id: child().id, at: now().toISOString(), hardness: 3, amount: 2, toilet: false, memo: '' };
  const paint = () => {
    openSheet('poop', `<h2>${editing ? 'うんちを編集' : 'うんちを記録'}</h2>
      <div class="field"><label for="f-at">日時</label><input id="f-at" type="datetime-local" value="${toInput(new Date(f.at))}"></div>
      <div class="field"><div class="lbl">かたさ</div>${segHtml('hardness', HARDNESS, f.hardness)}</div>
      <div class="field"><div class="lbl">量</div>${segHtml('amount', AMOUNT, f.amount)}</div>
      <div class="field"><button type="button" class="toggle ${f.toilet ? 'on' : ''}" id="f-toilet"><span>トイレでできた</span><span class="sw"></span></button></div>
      <div class="field"><label for="f-memo">メモ</label><input id="f-memo" type="text" value="${esc(f.memo)}" placeholder="任意"></div>
      <div class="btn-row">${editing ? '<button type="button" class="ghost danger" id="f-del">削除</button>' : ''}<button type="button" class="primary" id="f-save">${editing ? '更新する' : '記録する'}</button></div>`);
    bindCommon(f, paint);
    document.querySelectorAll('.sheet [data-seg]').forEach((seg) => seg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      readFields(f); f[seg.dataset.seg] = Number(b.dataset.v); paint();
    }));
    $('#f-toilet').addEventListener('click', () => { readFields(f); f.toilet = !f.toilet; paint(); });
    $('#f-save').addEventListener('click', () => {
      readFields(f);
      const rec2 = { ...f, by: editing ? f.by : state.by, created_at: f.created_at || new Date().toISOString() };
      closeSheet();
      mutate(editing ? 'update' : 'add', 'poops', rec2);
    });
    const del = $('#f-del'); if (del) bindDelete(del, 'poops', f.id);
  };
  paint();
}

function openDoseSheet(rec) {
  const editing = !!rec;
  const c = child();
  const f = editing
    ? { ...rec }
    : { id: uuid(), child_id: c.id, at: now().toISOString(), grams: Number(c.default_g) || 3, memo: '' };
  f.grams = Number(f.grams);
  const paint = () => {
    openSheet('dose', `<h2>${editing ? 'モビコールを編集' : 'モビコールを記録'}</h2>
      <div class="field"><label for="f-at">日時</label><input id="f-at" type="datetime-local" value="${toInput(new Date(f.at))}"></div>
      <div class="field"><div class="lbl">量</div><div class="stepper"><button type="button" id="g-minus" aria-label="減らす">−</button><div class="val" id="g-val">${fmtG(f.grams)}<small>g</small></div><button type="button" id="g-plus" aria-label="増やす">＋</button></div></div>
      <div class="field"><label for="f-memo">メモ</label><input id="f-memo" type="text" value="${esc(f.memo)}" placeholder="任意"></div>
      <div class="btn-row">${editing ? '<button type="button" class="ghost danger" id="f-del">削除</button>' : ''}<button type="button" class="primary" id="f-save">${editing ? '更新する' : '記録する'}</button></div>`);
    bindCommon(f, paint);
    $('#g-minus').addEventListener('click', () => { readFields(f); f.grams = Math.max(MOVICOL_STEP, Math.round((f.grams - MOVICOL_STEP) * 100) / 100); paint(); });
    $('#g-plus').addEventListener('click', () => { readFields(f); f.grams = Math.round((f.grams + MOVICOL_STEP) * 100) / 100; paint(); });
    $('#f-save').addEventListener('click', () => {
      readFields(f);
      const rec2 = { ...f, by: editing ? f.by : state.by, created_at: f.created_at || new Date().toISOString() };
      closeSheet();
      mutate(editing ? 'update' : 'add', 'doses', rec2);
    });
    const del = $('#f-del'); if (del) bindDelete(del, 'doses', f.id);
  };
  paint();
}

function readFields(f) {
  const at = $('#f-at'), memo = $('#f-memo');
  if (at && at.value) { const d = new Date(at.value); if (!isNaN(d)) f.at = d.toISOString(); }
  if (memo) f.memo = memo.value;
}
function bindCommon() { /* バックドロップは委譲で閉じる */ }
function bindDelete(btn, table, id) {
  let armed = false;
  btn.addEventListener('click', () => {
    if (!armed) { armed = true; btn.textContent = 'もう一度押すと削除'; btn.classList.add('confirm'); return; }
    closeSheet();
    mutate('delete', table, { id });
  });
}

function openSettings(firstTime) {
  const demoBtn = client.isMock ? '<button type="button" class="ghost" id="s-reset">デモデータをリセット</button>' : '<button type="button" class="ghost danger" id="s-clear">接続設定を消去</button>';
  openSheet('settings', `<h2>設定</h2>
    <div class="field"><div class="lbl">記録する人${firstTime ? '（最初に選んでください）' : ''}</div>
      <div class="seg" id="s-by"><button type="button" data-v="パパ" class="${state.by === 'パパ' ? 'on' : ''}">パパ</button><button type="button" data-v="ママ" class="${state.by === 'ママ' ? 'on' : ''}">ママ</button></div></div>
    <div class="field note">${client.isMock ? 'いまはデモモードです。記録はこの端末の中だけに保存されます。' : 'スプレッドシートと連携中です。'}</div>
    <div class="btn-row">${demoBtn}<button type="button" class="primary" id="s-close">閉じる</button></div>`);
  $('#s-by').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.by = b.dataset.v; localStorage.setItem(BY_KEY, state.by); openSettings(false);
  });
  $('#s-close').addEventListener('click', closeSheet);
  const r = $('#s-reset'); if (r) r.addEventListener('click', () => { client.resetDemo(); closeSheet(); reload(); toast('デモデータをリセットしました'); });
  const cl = $('#s-clear'); if (cl) cl.addEventListener('click', () => { localStorage.removeItem(CONFIG_KEY); location.reload(); });
}

/* ---------- 楽観的更新 ---------- */
async function mutate(action, table, rec) {
  const snap = { poops: state.poops, doses: state.doses, month: state.month, selDay: state.selDay };
  const list = state[table];
  if (action === 'add') state[table] = [...list, rec];
  else if (action === 'update') state[table] = list.map((r) => (r.id === rec.id ? { ...r, ...rec } : r));
  else state[table] = list.filter((r) => r.id !== rec.id);
  if (action !== 'delete' && rec.at) {
    const d = new Date(rec.at);
    state.selDay = dayKey(d);
    state.month = new Date(d.getFullYear(), d.getMonth(), 1);
  }
  render();
  try {
    if (action === 'add') await client.add(table, rec);
    else if (action === 'update') await client.update(table, rec);
    else await client.delete(table, rec.id);
    toast(action === 'delete' ? '削除しました' : '保存しました');
  } catch (e) {
    console.error(e);
    state.poops = snap.poops; state.doses = snap.doses; state.month = snap.month; state.selDay = snap.selDay;
    render();
    toast('保存できませんでした。もう一度お試しください');
  }
}

/* ---------- 読み込み・イベント ---------- */
async function reload(first) {
  try {
    const data = await client.load();
    state.children = data.children; state.poops = data.poops; state.doses = data.doses;
    if (!state.children.length) throw new Error('no children');
    if (!state.children.find((c) => c.id === state.childId)) state.childId = state.children[0].id;
    if (!state.month) { const n = now(); state.month = new Date(n.getFullYear(), n.getMonth(), 1); state.selDay = dayKey(n); }
    state.loaded = true;
    render();
    if (first && !state.by) openSettings(true);
  } catch (e) {
    console.error(e);
    if (first) $('#main').innerHTML = '<div class="loading">読み込めませんでした。電波のよい所でもう一度開いてください。</div>';
    else toast('更新できませんでした');
  }
}

function init() {
  consumeSetupFragment();
  client = createClient();
  $('#main').innerHTML = '<div class="loading">読み込み中…</div>';

  $('#tabs').addEventListener('click', (e) => {
    const b = e.target.closest('.tab'); if (!b) return;
    state.childId = b.dataset.id; localStorage.setItem(CHILD_KEY, state.childId); render();
  });
  $('#view-switch').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.view = b.dataset.view; render();
  });
  $('#main').addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) { state.month = new Date(state.month.getFullYear(), state.month.getMonth() + Number(nav.dataset.nav), 1); render(); return; }
    const cell = e.target.closest('[data-day]');
    if (cell) { state.selDay = cell.dataset.day; const d = keyToDate(state.selDay); if (d.getMonth() !== state.month.getMonth()) state.month = new Date(d.getFullYear(), d.getMonth(), 1); render(); return; }
    const ed = e.target.closest('[data-edit]');
    if (ed) {
      const rec = state[ed.dataset.edit].find((r) => r.id === ed.dataset.id);
      if (rec) (ed.dataset.edit === 'poops' ? openPoopSheet : openDoseSheet)(rec);
    }
  });
  $('#btn-poop').addEventListener('click', () => openPoopSheet());
  $('#btn-dose').addEventListener('click', () => openDoseSheet());
  $('#btn-settings').addEventListener('click', () => openSettings(false));
  $('#sheet-root').addEventListener('click', (e) => { if (e.target.dataset.close) closeSheet(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state.loaded && !$('#sheet-root').firstChild) reload(); });

  reload(true);
}

init();
