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

/* ---------- 手描きアイコン（素のSVG） ---------- */
const svg = (size, box, body) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`;
const POOP_PATH = 'M12.6 2.2c.5 2 2.9 2.2 3.6 4.1.3.9.2 1.6-.1 2.2 2 .3 3.4 1.8 3.2 3.700-.1.5-.2.900-.5 1.300 1.900.6 3.200 2.100 3.200 4 0 2.600-2.400 4.300-5 4.300H7c-2.600 0-5-1.700-5-4.300 0-1.900 1.300-3.400 3.200-4-.3-.4-.4-.8-.5-1.300-.2-1.900 1.200-3.400 3.200-3.700-.3-1 0-2.200 1.100-2.900 1.400-.9 3-1.400 3.600-3.400z';
// にっこりうんち
const poopIcon = (size) => svg(size, 24, `<path d="${POOP_PATH}" fill="#bfe6c4" stroke="#4f8a5e" stroke-width="1.5" stroke-linejoin="round"/><circle cx="8.8" cy="15.4" r="1.2" fill="#3f5c45"/><circle cx="15.2" cy="15.4" r="1.2" fill="#3f5c45"/><path d="M9.8 17.8q2.2 1.9 4.4 0" fill="none" stroke="#3f5c45" stroke-width="1.4" stroke-linecap="round"/><circle cx="6.3" cy="17.6" r="1.2" fill="#f7b7a8"/><circle cx="17.7" cy="17.6" r="1.2" fill="#f7b7a8"/>`);
// カレンダーの印：トイレ＝濃い色、それ以外＝薄い色
const poopMark = (toilet) => `<span class="dot ${toilet ? 'toilet' : ''}">${svg(13, 24, `<path d="${POOP_PATH}" fill="${toilet ? '#4f8a5e' : '#e3f1df'}" stroke="${toilet ? '#4f8a5e' : '#93b89a'}" stroke-width="2" stroke-linejoin="round"/>`)}</span>`;
// モビコール（コップと薬の粒）
const doseIcon = (size) => svg(size, 24, `<path d="M5 6.500h14l-1.600 13.200a2 2 0 0 1-2 1.800H8.600a2 2 0 0 1-2-1.800z" fill="#fff" stroke="#6d5aa8" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.200 12q2.900-1.600 5.800 0t5.800 0l-.9 7.500a1 1 0 0 1-1 .9H8.100a1 1 0 0 1-1-.9z" fill="#c9bcef"/><circle cx="10" cy="3.200" r="1.2" fill="#8b79c4"/><circle cx="14.200" cy="2.600" r="1" fill="#8b79c4"/>`);
// トイレ
const toiletIcon = (size) => svg(size, 24, `<rect x="4" y="2.500" width="6" height="10" rx="2" fill="#dcecf8" stroke="#4f7393" stroke-width="1.5"/><path d="M4.500 11.500h16c0 4-2.600 6.300-5.500 7l.8 3H7.500l.3-3.800c-2-1.300-3.300-3.4-3.3-6.200z" fill="#fff" stroke="#4f7393" stroke-width="1.5" stroke-linejoin="round"/>`);
const alertIcon = (size) => svg(size, 24, `<path d="M10.3 3.8a2 2 0 0 1 3.4 0l8 13.700a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3z" fill="#e0503f" stroke="#a83428" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 9v4.500" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.3" fill="#fff"/>`);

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
/* 時間帯：朝 4:00-10:59／昼 11:00-15:59／夜 16:00-翌3:59（深夜は前日の夜） */
function slotOf(d) {
  const h = d.getHours();
  if (h < 4) { const p = addDays(d, -1); return { day: p, name: '夜', end: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 4) }; }
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (h < 11) return { day, name: '朝', end: new Date(day.getTime() + 11 * 3600e3) };
  if (h < 16) return { day, name: '昼', end: new Date(day.getTime() + 16 * 3600e3) };
  return { day, name: '夜', end: new Date(day.getTime() + 28 * 3600e3) };
}

function movicolStatus(c) {
  const ds = state.doses.filter((d) => d.child_id === c.id).sort((a, b) => new Date(b.at) - new Date(a.at));
  if (!ds.length) return { level: 'none', title: 'まだ記録なし', sub: '' };
  const last = new Date(ds[0].at);
  const interval = Number(c.interval_days) || 3;
  const slot = slotOf(new Date(last.getTime() + interval * 86400e3)); /* 前回から interval×24時間後 */
  const left = diffDays(slot.day, now());
  const lastSlot = slotOf(last);
  const sub = `前回 ${md(last)}${lastSlot.name}・${fmtG(ds[0].grams)}g`;
  const dueS = `${md(slot.day)}(${WD[slot.day.getDay()]})${slot.name}`;
  if (now() >= slot.end) return { level: 'overdue', title: left < 0 ? `${-left}日遅れ` : `${slot.name}の分がまだ`, sub: `目安は${dueS}` };
  if (left >= 2) return { level: 'ok', title: dueS, sub };
  if (left === 1) return { level: 'tomorrow', title: `明日の${slot.name}`, sub };
  return { level: 'today', title: `今日の${slot.name}`, sub };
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
    .map((c) => `<button class="tab ${c.id === child().id ? 'on' : ''}" role="tab" data-id="${esc(c.id)}" style="--c:${esc(c.color || '#3f9b8c')}">${esc(c.name)}</button>`)
    .join('');
}

function poopSince(c) {
  const ps = state.poops.filter((p) => p.child_id === c.id).sort((a, b) => new Date(b.at) - new Date(a.at));
  if (!ps.length) return { level: 'none', title: 'まだ記録なし', sub: '' };
  const last = new Date(ps[0].at);
  const n = diffDays(now(), last);
  const title = n <= 0 ? '今日' : n === 1 ? '昨日' : `${n}日前`;
  return { level: n >= 3 ? 'warn' : 'ok', title, sub: `${md(last)} ${hhmm(last)}` };
}

function renderBanner(c) {
  const w = $('#banner-wrap');
  const p = poopSince(c);
  const poopCard = `<div class="mini poop ${p.level}"><span class="b-ic">${poopIcon(22)}</span><div class="tx"><div class="l">最後のうんち</div><div class="t">${esc(p.title)}</div>${p.sub ? `<div class="s">${esc(p.sub)}</div>` : ''}</div></div>`;
  if (!truthy(c.movicol)) { w.innerHTML = `<div class="minis one">${poopCard}</div>`; return; }
  const s = movicolStatus(c);
  const doseCard = `<div class="mini banner ${s.level}" data-level="${s.level}"><span class="b-ic">${s.level === 'overdue' ? alertIcon(22) : doseIcon(22)}</span><div class="tx"><div class="l">${s.level === 'ok' ? '次のモビコール' : 'モビコール'}</div><div class="t">${esc(s.short || s.title)}</div>${s.sub ? `<div class="s">${esc(s.sub)}</div>` : ''}</div></div>`;
  w.innerHTML = `<div class="minis">${poopCard}${doseCard}</div>`;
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
    let dots = ps.slice(0, 3).map((p) => poopMark(truthy(p.toilet))).join('');
    if (ps.length > 3) dots += `<span class="more">+${ps.length - 3}</span>`;
    const dose = showDose && doseBy[k] ? `<span class="mv" role="img" aria-label="モビコール">${doseIcon(13)}</span>` : '';
    cells += `<button class="cell ${d.getMonth() !== m.getMonth() ? 'out' : ''} ${k === todayK ? 'today' : ''} ${k === state.selDay ? 'sel' : ''}" data-day="${k}" data-count="${ps.length}">
      <span class="d">${d.getDate()}</span><span class="dots">${dots}${dose}</span></button>`;
  }
  const legend = `<div class="legend"><span>${poopMark(true)}トイレでできた</span><span>${poopMark(false)}それ以外</span>${showDose ? `<span><span class="mv">${doseIcon(13)}</span>モビコール</span>` : ''}</div>`;
  return `<div class="cal-card"><div class="cal-head"><button data-nav="-1" aria-label="前の月">‹</button><div class="ttl">${m.getFullYear()}年${m.getMonth() + 1}月</div><button data-nav="1" aria-label="次の月">›</button></div>
    <div class="dow">${WD.map((w) => `<div>${w}</div>`).join('')}</div><div class="grid">${cells}</div>${legend}</div>${dayListHtml(poopBy, doseBy)}`;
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
      return `<button class="rec poop" data-edit="poops" data-id="${esc(p.id)}"><span class="r-ic">${poopIcon(24)}</span><span class="tm">${hhmm(it.t)}</span><span class="body"><span class="kind">うんち</span><span class="detail">${HARDNESS[p.hardness - 1] || ''}・${AMOUNT[p.amount - 1] || ''}${p.by ? '・' + esc(p.by) : ''}${p.memo ? '・' + esc(p.memo) : ''}</span></span>${truthy(p.toilet) ? `<span class="badge" role="img" aria-label="トイレでできた">${toiletIcon(18)}</span>` : ''}</button>`;
    }
    const p = it.r;
    return `<button class="rec dose" data-edit="doses" data-id="${esc(p.id)}"><span class="r-ic">${doseIcon(24)}</span><span class="tm">${hhmm(it.t)}</span><span class="body"><span class="kind">モビコール</span><span class="detail">${p.by ? esc(p.by) : ''}${p.memo ? '・' + esc(p.memo) : ''}</span></span><span class="badge mv">${fmtG(p.grams)}g</span></button>`;
  }).join('');
  return `<div class="day-title">${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})の記録</div>${rows || `<div class="empty">${toiletIcon(22)}この日の記録はありません</div>`}`;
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
  s += `<line x1="${padL}" x2="${W - padR}" y1="${H - bot}" y2="${H - bot}" stroke="#eadbcd" stroke-width="2" stroke-linecap="round"/>`;
  periods.forEach((p, i) => {
    const v = getVal(p), x = padL + i * bw + bw * 0.18, w = bw * 0.64;
    const h = (v / max) * (H - top - bot);
    const y = H - bot - h;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(h, 0)}" rx="${Math.min(9, h / 2)}" fill="${color}"/>`;
    if (getSub) {
      const hs = (getSub(p) / max) * (H - top - bot);
      s += `<rect x="${x}" y="${H - bot - hs}" width="${w}" height="${Math.max(hs, 0)}" rx="${Math.min(9, hs / 2)}" fill="${subColor}"/>`;
    }
    s += `<text x="${x + w / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="#5a4a42">${unit === 'g' ? fmtG(v) : v}</text>`;
    s += `<text x="${x + w / 2}" y="${H - 9}" text-anchor="middle" font-size="10" fill="#7d6a60">${p.label}</text>`;
  });
  return s + '</svg>';
}

/* 直近14日のうんちの平均間隔（日）。うんちのあった日どうしの間隔を平均。
   期間の前の最後のうんちの日も起点に含める。間隔が取れなければ null */
function poopGapAvg() {
  const today = keyToDate(dayKey(now()));
  const from = addDays(today, -13);
  const days = [...new Set(myPoops().map((p) => dayKey(new Date(p.at))))].map(keyToDate).sort((a, b) => a - b);
  const inWin = days.filter((d) => d >= from && d <= today);
  const before = days.filter((d) => d < from).pop();
  const seq = before ? [before, ...inWin] : inWin;
  if (seq.length < 2) return null;
  let sum = 0;
  for (let i = 1; i < seq.length; i++) sum += diffDays(seq[i], seq[i - 1]);
  return sum / (seq.length - 1);
}

function reportHtml() {
  const periods = reportData();
  const cur = periods[5];
  const c = child();
  const hasDose = truthy(c.movicol);
  let html = `<div class="card"><h3>直近14日</h3><div class="stats" id="stats">
    <div class="stat"><div class="v" data-k="poops">${cur.poops}<small>回</small></div><div class="l">うんち</div></div>
    <div class="stat"><div class="v" data-k="toilet">${cur.toilet}<small>回</small></div><div class="l">トイレでできた</div></div>`;
  const gap = poopGapAvg();
  html += `<div class="stat wide"><div class="v" data-k="gap">${gap === null ? '—' : `<small>平均</small>${gap.toFixed(1)}<small>日おき</small>`}</div><div class="l">うんちの間隔（うんちのあった日どうし）</div></div>`;
  if (hasDose) html += `<div class="stat dose"><div class="v" data-k="grams">${fmtG(cur.grams)}<small>g</small></div><div class="l">モビコール総量</div></div>
    <div class="stat dose"><div class="v" data-k="doses">${cur.doses}<small>回</small></div><div class="l">モビコール回数</div></div>`;
  html += `</div></div>`;
  html += `<div class="card"><h3>うんち回数（2週間ごと・濃い色＝トイレ）</h3>${barChart(periods, (p) => p.poops, (p) => p.toilet, '#cdebcf', '', '#6fae7d')}</div>`;
  if (hasDose) html += `<div class="card"><h3>モビコール総量（g・2週間ごと）</h3>${barChart(periods, (p) => p.grams, null, '#bcaeea', 'g', null)}</div>`;
  html += `<div class="note" style="margin:10px 2px">横軸は各2週間の開始日。右端が直近14日です。</div>`;
  return html;
}

/* ---------- ボトムシート ---------- */
function closeSheet() { $('#sheet-root').innerHTML = ''; }
function openSheet(cls, inner) {
  /* 同じ画面が開いていれば中身だけ差し替える（下から出る動きを繰り返さない） */
  const cur = document.querySelector('#sheet-root .sheet');
  if (cur && cur.className === `sheet ${cls}`) {
    const y = cur.scrollTop;
    cur.innerHTML = `<div class="grab"></div>${inner}`;
    cur.scrollTop = y;
    return;
  }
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
    openSheet('poop', `<h2>${poopIcon(30)}${editing ? 'うんちを編集' : 'うんちを記録'}</h2>
      <div class="field"><label for="f-at">日時</label><input id="f-at" type="datetime-local" value="${toInput(new Date(f.at))}"></div>
      <div class="field"><div class="lbl">かたさ</div>${segHtml('hardness', HARDNESS, f.hardness)}</div>
      <div class="field"><div class="lbl">量</div>${segHtml('amount', AMOUNT, f.amount)}</div>
      <div class="field"><button type="button" class="toggle ${f.toilet ? 'on' : ''}" id="f-toilet"><span class="lb">${toiletIcon(26)}トイレでできた</span><span class="sw"></span></button></div>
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
    openSheet('dose', `<h2>${doseIcon(30)}${editing ? 'モビコールを編集' : 'モビコールを記録'}</h2>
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
    window.webkit?.messageHandlers?.onaka?.postMessage('saved'); /* iOSアプリ版：ウィジェット更新 */
  } catch (e) {
    console.error(e);
    state.poops = snap.poops; state.doses = snap.doses; state.month = snap.month; state.selDay = snap.selDay;
    render();
    toast('保存できませんでした。もう一度お試しください');
  }
}

/* ---------- iOSウィジェットから記録画面を開く ---------- */
// アプリ版が window.onakaOpen('poop'|'dose', childId) を呼ぶ。読み込み前なら読み込み後に開く
let pendingOpen = null;
function flushOpen() {
  if (!pendingOpen || !state.loaded) return;
  const { kind, childId } = pendingOpen;
  pendingOpen = null;
  if (childId && state.children.find((c) => c.id === childId) && state.childId !== childId) {
    state.childId = childId; localStorage.setItem(CHILD_KEY, childId); render();
  }
  if (kind === 'dose' && child() && truthy(child().movicol)) openDoseSheet(); else openPoopSheet();
}
window.onakaOpen = (kind, childId) => { pendingOpen = { kind, childId }; if (state.by) flushOpen(); };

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
    else flushOpen();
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
