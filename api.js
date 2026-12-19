/* おなかログ：データ層。ApiClient（Apps Script）と MockClient（localStorage・デモ用） */
'use strict';

const CONFIG_KEY = 'onaka.config';
const MOCK_KEY = 'onaka.mock.v1';

function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

/* ---------- 設定（#setup= フラグメント） ---------- */
function b64ToUtf8(b64) {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(norm);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function consumeSetupFragment() {
  const m = /[#&]setup=([^&]+)/.exec(location.hash || '');
  if (!m) return false;
  try {
    const cfg = JSON.parse(b64ToUtf8(decodeURIComponent(m[1])));
    if (cfg && cfg.url && cfg.key) {
      localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: cfg.url, key: cfg.key }));
    }
  } catch (e) {
    console.warn('setup fragment invalid', e);
  }
  history.replaceState(null, '', location.pathname + location.search);
  return true;
}

function loadConfig() {
  try {
    const c = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null');
    return c && c.url && c.key ? c : null;
  } catch (e) {
    return null;
  }
}

/* ---------- ApiClient ---------- */
class ApiClient {
  constructor(cfg) {
    this.url = cfg.url;
    this.key = cfg.key;
    this.isMock = false;
  }
  async load() {
    const u = this.url + (this.url.includes('?') ? '&' : '?') + 'action=all&key=' + encodeURIComponent(this.key);
    const res = await fetch(u, { method: 'GET', redirect: 'follow' });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'load failed');
    return { children: json.children || [], poops: json.poops || [], doses: json.doses || [] };
  }
  async _post(action, table, record) {
    // text/plain にしてCORSプリフライトを避ける
    const res = await fetch(this.url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ key: this.key, action, table, record }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'save failed');
    return json.record || record;
  }
  add(table, record) { return this._post('add', table, record); }
  update(table, record) { return this._post('update', table, record); }
  delete(table, id) { return this._post('delete', table, { id }); }
}

/* ---------- MockClient ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function genDemoData() {
  const rnd = mulberry32(20261219);
  const children = [
    { id: 'demo-c1', name: 'あかね', color: '#3f9b8c', movicol: true, interval_days: 3, default_g: 3 },
    { id: 'demo-c2', name: 'そら', color: '#e0805f', movicol: false, interval_days: 3, default_g: 3 },
  ];
  const poops = [];
  const doses = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = 56;
  for (let i = days; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    children.forEach((c, ci) => {
      const n = rnd() < 0.18 ? 0 : rnd() < 0.7 ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const at = new Date(d);
        at.setHours(6 + Math.floor(rnd() * 15), Math.floor(rnd() * 60), 0, 0);
        const progress = (days - i) / days; // 後半ほどトイレ成功が増える
        const toilet = ci === 0 ? rnd() < 0.15 + progress * 0.5 : rnd() < 0.8;
        poops.push({
          id: uuid(), child_id: c.id, at: at.toISOString(),
          hardness: 1 + Math.floor(rnd() * 4), amount: 1 + Math.floor(rnd() * 3),
          toilet, memo: '', by: rnd() < 0.5 ? 'パパ' : 'ママ', created_at: at.toISOString(),
        });
      }
    });
  }
  // 1人目：3日おき、最後は昨日
  for (let i = 1; i <= days; i += 3) {
    const at = new Date(today);
    at.setDate(at.getDate() - i);
    at.setHours(19, 30, 0, 0);
    doses.push({ id: uuid(), child_id: 'demo-c1', at: at.toISOString(), grams: 3, memo: '', by: 'ママ', created_at: at.toISOString() });
  }
  return { children, poops, doses };
}

class MockClient {
  constructor() {
    this.isMock = true;
    const reset = new URLSearchParams(location.search).get('reset') === '1';
    let data = null;
    if (!reset) {
      try { data = JSON.parse(localStorage.getItem(MOCK_KEY) || 'null'); } catch (e) { data = null; }
    }
    this.data = data || genDemoData();
    this._save();
  }
  _save() { localStorage.setItem(MOCK_KEY, JSON.stringify(this.data)); }
  async load() { return JSON.parse(JSON.stringify(this.data)); }
  async add(table, record) {
    this.data[table].push(JSON.parse(JSON.stringify(record)));
    this._save();
    return record;
  }
  async update(table, record) {
    const i = this.data[table].findIndex((r) => r.id === record.id);
    if (i < 0) throw new Error('not found');
    this.data[table][i] = Object.assign({}, this.data[table][i], record);
    this._save();
    return record;
  }
  async delete(table, id) {
    this.data[table] = this.data[table].filter((r) => r.id !== id);
    this._save();
    return { id };
  }
  resetDemo() {
    this.data = genDemoData();
    this._save();
  }
}

function createClient() {
  const demo = new URLSearchParams(location.search).get('demo') === '1';
  const cfg = loadConfig();
  if (demo || !cfg) return new MockClient();
  return new ApiClient(cfg);
}
