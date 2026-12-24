// v1.2.5 ウェブ版（iPhone）だけ：Google ドライブへの自動バックアップ（2026-12-22、鱗雲さんと決めた）
//
// ・ドライブの「蛇喰鷲書房_バックアップ」フォルダに、引き継ぎファイルと同じ中身を置く（オールインワン型）。
//   許可は drive.file（書房が作ったファイルにしか触れない）。
// ・1日1つ、30日分（端末ごと）。名前は「蛇喰鷲書房_バックアップ_日付_端末.json」。端末ごとに分けるのは、
//   新しい iPhone が書きはじめたときに、前の iPhone のその日の分を上書きしないため。
// ・送るのは、書く手を止めて1分たったとき（書き続けていても10分に1回は送る）。
//   ウェブ版がもらえる通行証は1時間ほどで切れて、裏では更新できない。そこで、書房を開いたときに
//   Google のページへ行って「ログイン画面なし」で通行証をもらい直し、すぐ戻ってくる（Android の Vivaldi で
//   2026-12-21・22 に確かめた。drive-test/ の実験）。送りそびれた分は、そのときに送る。
// ・戻すときは「合わせる」（引き継ぎファイルの読み込みと同じ。同じ章は新しい方を残す）。戻す前の中身も
//   「蛇喰鷲書房_戻す前_日時_端末.json」としてドライブに残す（端末ごとに3つ）。
// ・本棚が空のとき（新しい端末）は、何も送らない（前の端末のバックアップを空で上書きしないため）。
//
// 画面（設定の欄・本棚のお知らせ・戻す画面）は renderer.js の「ウェブ版：ドライブにバックアップ」。
// テスト（android-test/web125backup.py）では、Google とドライブを偽物にして、window.__shoboBackupIdle で「1分」を短くする。
(function () {
'use strict';
if (!window.SHOBO_WEB || !window.api) return;

const CLIENT = '1066309210962-nqi750dt3sgjspf89f555ce5ga1qrult.apps.googleusercontent.com';   // Google Cloud「shobo」のウェブ用クライアント shobo-web
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER = '蛇喰鷲書房_バックアップ', FOLDER_MIME = 'application/vnd.google-apps.folder';
const KEEP_DAYS = 30, KEEP_BEFORE = 3;
const IDLE = window.__shoboBackupIdle || 60e3, MAX_WAIT = 10 * 60e3, QUIET_GAP = 20 * 60e3;
const K = { st: 'ss.webBk', tok: 'ss.webBkTok', go: 'ss.webBkGo', dev: 'ss.webBkDev' };
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const put = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const lit = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const pad = n => String(n).padStart(2, '0');
const day = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const err = (msg, code) => Object.assign(new Error(msg), { code });

let dev = get(K.dev, null); if (!dev) { dev = Math.random().toString(36).slice(2, 8); put(K.dev, dev); }
const st = () => get(K.st, null) || {};
const save = o => { put(K.st, Object.assign(st(), o)); emit(); };
const subs = [];
function emit() { for (const f of subs) { try { f(); } catch (e) {} } }

// ---- 通行証（アクセストークン） ----
function token() { const t = get(K.tok, null); return t && t.exp - Date.now() > 90e3 ? t.v : null; }
const here = () => location.origin + location.pathname.replace(/[^/]*$/, '');   // https://rinnun.github.io/shobo/ （Google に登録したリダイレクト URI）
function go(purpose, quiet) {
  const s = Math.random().toString(36).slice(2) + Date.now().toString(36);
  put(K.go, { s, purpose, quiet: !!quiet, at: Date.now() });
  const q = new URLSearchParams({ client_id: CLIENT, redirect_uri: here(), response_type: 'token', scope: SCOPE, include_granted_scopes: 'true', state: s });
  const mail = st().email; if (mail) q.set('login_hint', mail);   // アカウントが2つ以上あっても選ばずに済むように（2026-12-21 の実験で必要だった）
  if (quiet) q.set('prompt', 'none');
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + q;
  B.leaving = true;
  if (window.__shoboBackupGo) window.__shoboBackupGo(url); else location.assign(url);
}
// Google から戻ってきたところ（#access_token=… か #error=…）
let back = null;
(function readReturn() {
  const h = location.hash; if (!/[#&](access_token|error)=/.test(h)) return;
  const p = new URLSearchParams(h.slice(1)), g = get(K.go, null); put(K.go, null);
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (!g || p.get('state') !== g.s || Date.now() - g.at > 30 * 60e3) return;   // 頼んでいない返事は使わない
  if (p.get('access_token')) {
    put(K.tok, { v: p.get('access_token'), exp: Date.now() + (+p.get('expires_in') || 3600) * 1000 });
    back = { purpose: g.purpose, quiet: g.quiet, ok: true };
    save({ needLogin: false, lastErr: '' });
  } else {
    back = { purpose: g.purpose, quiet: g.quiet, ok: false, error: p.get('error') || 'error' };
    if (g.quiet && st().email) save({ needLogin: true });
  }
})();

async function call(url, opt = {}) {
  const t = token(); if (!t) throw err('Google とのつながりが切れています', 'NEED_LOGIN');
  let r;
  try { r = await fetch(url.startsWith('http') ? url : API + url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + t }, opt.headers || {}) })); }
  catch (e) { throw err('インターネットにつながっていません', 'OFFLINE'); }
  if (r.status === 401) { put(K.tok, null); throw err('Google とのつながりが切れています', 'NEED_LOGIN'); }
  if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) {} throw err('ドライブとやり取りできませんでした（' + r.status + (m ? '：' + m : '') + '）', 'DRIVE'); }
  return r;
}
const json = async (url, opt) => (await call(url, opt)).json();
async function whoami() { const j = await json('/about?fields=user(displayName,emailAddress)'); return { email: j.user.emailAddress || '', name: j.user.displayName || '' }; }
async function folder() {
  const s = st();
  if (s.folderId) { try { const f = await json('/files/' + s.folderId + '?fields=id,trashed'); if (!f.trashed) return f.id; } catch (e) { if (e.code !== 'DRIVE') throw e; } }
  const q = `name=${lit(FOLDER)} and mimeType=${lit(FOLDER_MIME)} and trashed=false`;
  const f = (await json('/files?fields=files(id)&q=' + encodeURIComponent(q))).files[0];
  const id = f ? f.id : (await json('/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER, mimeType: FOLDER_MIME }) })).id;
  save({ folderId: id }); return id;
}
async function files(fid) {
  const q = `${lit(fid)} in parents and trashed=false`;
  const j = await json('/files?pageSize=500&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size,appProperties)&q=' + encodeURIComponent(q));
  return j.files.filter(f => f.appProperties && /^(daily|before)$/.test(f.appProperties.kind));
}
async function upload(fid, name, text, props, id) {
  const bd = 'shobo' + Date.now().toString(36), meta = id ? { appProperties: props } : { name, parents: [fid], mimeType: 'application/json', appProperties: props };
  const body = `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${text}\r\n--${bd}--`;
  return json(UP + '/files' + (id ? '/' + id : '') + '?uploadType=multipart&fields=id,modifiedTime', { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body });
}
const trash = id => call('/files/' + id + '?fields=id', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });

// ---- バックアップ ----
let busy = null;
async function send(kind) {
  const b = await window.api.bundleData();
  if (!b.works || !b.chapters) return { skipped: 'empty' };   // 空の本棚では送らない
  const fid = await folder(), now = new Date(), list = await files(fid);
  const props = { kind, dev, day: day(now), works: String(b.works), chapters: String(b.chapters), chars: String(b.chars) };
  const text = JSON.stringify(b.data);
  if (kind === 'daily') {
    const same = list.find(f => f.appProperties.kind === 'daily' && f.appProperties.dev === dev && f.appProperties.day === props.day);
    await upload(fid, `蛇喰鷲書房_バックアップ_${props.day}_${dev}.json`, text, props, same && same.id);
    const mine = list.filter(f => f.appProperties.kind === 'daily' && f.appProperties.dev === dev && f.appProperties.day !== props.day).sort((x, y) => x.appProperties.day < y.appProperties.day ? 1 : -1);
    for (const f of mine.slice(KEEP_DAYS - 1)) { try { await trash(f.id); } catch (e) {} }
  } else {
    await upload(fid, `蛇喰鷲書房_戻す前_${props.day}_${pad(now.getHours())}${pad(now.getMinutes())}_${dev}.json`, text, props);
    const mine = list.filter(f => f.appProperties.kind === 'before' && f.appProperties.dev === dev);
    for (const f of mine.slice(KEEP_BEFORE - 1)) { try { await trash(f.id); } catch (e) {} }
  }
  return { works: b.works, chapters: b.chapters, chars: b.chars };
}
async function backupNow(why) {
  if (busy) return busy;
  busy = (async () => {
    const started = Date.now();
    try {
      const r = await send('daily');
      if (r.skipped) { save({ pending: 0 }); return r; }
      // 送っている間に書いたら、また送る
      const s = st(); save({ lastAt: Date.now(), lastInfo: r, lastErr: '', pending: (s.pending || 0) > started ? s.pending : 0, needLogin: false });
      return r;
    } catch (e) {
      if (e.code === 'NEED_LOGIN') save({ lastErr: '' }); else save({ lastErr: e.message, lastErrAt: Date.now() });
      throw e;
    } finally { busy = null; arm(); }
  })();
  return busy;
}
// 書いたら覚えておいて、手を止めて1分たったら送る
let tIdle = null, firstDirty = 0;
function dirty() {
  if (!st().email) return;
  const now = Date.now(); if (!st().pending) save({ pending: now }); else put(K.st, Object.assign(st(), { pending: now }));
  if (!firstDirty) firstDirty = now;
  clearTimeout(tIdle);
  const wait = Math.max(0, Math.min(IDLE, firstDirty + MAX_WAIT - now));
  tIdle = setTimeout(fire, wait);
}
function fire() {
  tIdle = null; firstDirty = 0;
  if (!st().pending || !st().email) return;
  if (!token()) return;   // 通行証が切れていたら、次に開いたときに送る
  backupNow('idle').catch(() => {});
}
function arm() { if (st().pending && !tIdle && !busy && token()) { clearTimeout(tIdle); tIdle = setTimeout(fire, IDLE); } }
// 書き込む道具を包む（どこで書いても「書いた」と分かるように）
const WRITES = ['writeChapter', 'createChapter', 'renameChapter', 'trashChapter', 'moveChapters', 'createWork', 'renameWork', 'trashWork', 'restoreTrash',
  'setCover', 'setFace', 'setShiori', 'setOrder', 'setHidden', 'writeMemo', 'savePlot', 'createPlot', 'clearPlot', 'pickPlotFile', 'importFiles', 'writeProgress'];
for (const n of WRITES) {
  const f = window.api[n]; if (typeof f !== 'function') continue;
  window.api[n] = async function () { const r = await f.apply(this, arguments); if (!applying) dirty(); return r; };
}
let applying = false;

// ---- 戻す ----
async function list() {
  const fid = await folder();
  return (await files(fid)).map(f => ({ id: f.id, kind: f.appProperties.kind, at: Date.parse(f.modifiedTime) || 0, day: f.appProperties.day, mine: f.appProperties.dev === dev,
    works: +f.appProperties.works || 0, chapters: +f.appProperties.chapters || 0, chars: +f.appProperties.chars || 0 })).sort((a, b) => b.at - a.at);
}
async function restore(id) {
  const b = await window.api.bundleData();
  if (b.works && b.chapters) await send('before');   // 戻す前の中身を残す
  const data = await json('/files/' + id + '?alt=media');
  applying = true;
  try { return await window.api.applyBundle(data); } finally { applying = false; dirty(); }
}

// ---- つなぐ・やめる ----
async function afterLogin() {
  const me = await whoami(); const s = st();
  save({ email: me.email, name: me.name, connectedAt: s.email === me.email && s.connectedAt ? s.connectedAt : Date.now(), folderId: s.email === me.email ? s.folderId : '' });
  return me;
}
async function disconnect() {
  const t = get(K.tok, null);
  if (t) { try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(t.v) }); } catch (e) {} }
  put(K.tok, null); put(K.st, null); clearTimeout(tIdle); emit();
}

// ---- 開いたとき ----
// つないでいて、通行証がなく、つなぎ直しが要るなら、画面を出す前に Google へ行ってすぐ戻ってくる
function quietAtStart() {
  const s = st();
  if (back || !s.email || s.needLogin || token() || navigator.onLine === false) return false;
  if (Date.now() - (s.quietAt || 0) < QUIET_GAP) return false;
  put(K.st, Object.assign(s, { quietAt: Date.now() }));
  go('quiet', true); return true;
}

const B = window.shoboBackup = {
  leaving: false,
  get back() { return back; },
  state: () => { const s = st(); return { email: s.email || '', name: s.name || '', lastAt: s.lastAt || 0, lastInfo: s.lastInfo || null, lastErr: s.lastErr || '', lastErrAt: s.lastErrAt || 0, needLogin: !!s.needLogin, pending: s.pending || 0, connectedAt: s.connectedAt || 0, online: !!token() }; },
  connected: () => !!st().email,
  connect: purpose => go(purpose || 'connect', false),
  afterLogin, backupNow, list, restore, disconnect, dirty,
  onChange: f => subs.push(f),
  dev
};
quietAtStart();
// 戻ってきたあと、送りそびれた分があれば送る
if (back && back.ok) setTimeout(() => { if (st().email && st().pending) backupNow('start').catch(() => {}); }, 4000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && tIdle && st().pending && token()) { clearTimeout(tIdle); fire(); } });
})();
