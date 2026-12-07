// v1.1.31 自動同期の試し（Android だけ。PC から写さないファイル）。
// Google ドライブの本棚を「見るだけ」。ドライブにもスマホの中の原稿にも書き込まない。
// 許可（アクセストークン）は Android のプラグイン ShoboDrive（DrivePlugin.java）からもらい、
// ドライブとのやり取りは fetch で Drive API v3 を直接呼ぶ。トークンは保存しない（1時間ほどで切れたら、画面を出さずにもらい直す）。
// テストでは window.__shoboDriveNative に authorize() を持つものを置くと、それを使う。
(function () {
'use strict';
if (window.SHOBO_WEB) return;   // iPhone 版（ウェブ）はまだ対象外
const C = window.Capacitor;
let native = window.__shoboDriveNative || null;
try { if (!native && C && C.isPluginAvailable && C.isPluginAvailable('ShoboDrive')) native = window.capacitorExports.registerPlugin('ShoboDrive'); } catch (e) { native = null; }
if (!native) return;

const API = 'https://www.googleapis.com/drive/v3';
const FOLDER = 'application/vnd.google-apps.folder';
const SYS = '_書房の記録';
let token = null;
const enc = encodeURIComponent;
const lit = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";   // a string inside a Drive query

// 1.1.32：手元のトークンの写しを捨てる（Google Play 開発者サービスの中のものも）
async function drop() {
  const t = token; token = null;
  if (t && native.clearToken) { try { await native.clearToken({ token: t }); } catch (e) {} }
}
async function auth(interactive) {
  const r = await native.authorize({ interactive: !!interactive });
  if (!r || !r.accessToken) throw Object.assign(new Error('許可をもらえませんでした'), { code: 'FAILED' });
  token = r.accessToken; return token;
}
async function call(url, opt, retried) {
  opt = opt || {};
  if (!token) await auth(false);
  let res;
  try { res = await fetch(url, Object.assign({}, opt, { headers: Object.assign({}, opt.headers || {}, { Authorization: 'Bearer ' + token }) })); }
  catch (e) { throw Object.assign(new Error('ドライブにつながりませんでした（電波を確かめてください）'), { code: 'OFFLINE' }); }
  // 401：トークンが切れた・無効になった。写しを捨ててから、画面を出さずにもらい直す（許可が返されていれば NEED_CONSENT）
  if (res.status === 401 && !retried) { await drop(); await auth(false); return call(url, opt, true); }
  if (res.status === 401) await drop();
  if (!res.ok && res.status !== 206) {
    let m = ''; try { m = (await res.json()).error.message; } catch (e) {}
    throw Object.assign(new Error(m || ('ドライブがエラーを返しました（' + res.status + '）')), { code: 'HTTP', status: res.status });
  }
  return res;
}
async function list(q, fields) {
  let out = [], page = '';
  do {
    const url = `${API}/files?q=${enc(q)}&fields=${enc('nextPageToken,files(' + fields + ')')}&pageSize=1000&spaces=drive` + (page ? '&pageToken=' + enc(page) : '');
    const r = await (await call(url)).json();
    out = out.concat(r.files || []); page = r.nextPageToken || '';
  } while (page);
  return out;
}
const isChapterName = n => /\.(md|txt)$/i.test(n) && !/^[_.]/.test(n) && !n.includes('.tmp-');

window.shoboDrive = {
  // ログイン（初めてなら Google の画面が出る）。ログインしたアカウントの名前とメールを返す
  // 1.1.32：手元に古い写しが残っていて断られたら、写しを捨てて、同意の画面からもう一度
  async login() {
    await auth(true);
    try { return await this.me(); }
    catch (e) { if (e.code !== 'NEED_CONSENT' && e.status !== 401) throw e; await drop(); await auth(true); return this.me(); }
  },
  // 画面を出さずに許可を確かめる（すでにログインしていれば true）
  async quiet() { try { await auth(false); return true; } catch (e) { return false; } },
  async me() { const r = await (await call(`${API}/about?fields=${enc('user(displayName,emailAddress)')}`)).json(); return { name: (r.user && r.user.displayName) || '', email: (r.user && r.user.emailAddress) || '' }; },
  // ログアウト：もらった許可を Google に返す（次に使うときはまた同意の画面が出る）
  // 1.1.32：手元にトークンがなければ（アプリを開き直したあとなど）画面を出さずにもらってから返す。返したあとは写しも捨てる
  async logout() {
    if (!token) { try { await auth(false); } catch (e) {} }
    const t = token;
    if (t) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + enc(t), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (e) {} }
    await drop();
  },
  // parent（'root' = マイドライブ）の中のフォルダ。中に「_書房の記録」があるものに shelf:true
  async folders(parent) {
    const kids = await list(`${lit(parent)} in parents and mimeType='${FOLDER}' and trashed=false`, 'id,name');
    const marks = await list(`name=${lit(SYS)} and mimeType='${FOLDER}' and trashed=false`, 'parents');
    const shelves = new Set(); marks.forEach(m => (m.parents || []).forEach(p => shelves.add(p)));
    return kids.map(k => ({ id: k.id, name: k.name, shelf: shelves.has(k.id) }))
      .sort((a, b) => (b.shelf - a.shelf) || a.name.localeCompare(b.name, 'ja'));
  },
  // 本棚の中身：作品（「_」「.」で始まらないフォルダ）と、その中の章（md / txt）。新しく書いた順
  async shelf(id) {
    const works = (await list(`${lit(id)} in parents and mimeType='${FOLDER}' and trashed=false`, 'id,name')).filter(w => !/^[_.]/.test(w.name));
    const out = [];
    for (const w of works) {
      const files = (await list(`${lit(w.id)} in parents and mimeType!='${FOLDER}' and trashed=false`, 'id,name,modifiedTime')).filter(f => isChapterName(f.name));
      const chapters = files.map(f => ({ id: f.id, name: f.name, mtime: Date.parse(f.modifiedTime) || 0 })).sort((a, b) => b.mtime - a.mtime);
      out.push({ id: w.id, name: w.name, chapters, latest: chapters.length ? chapters[0].mtime : 0 });
    }
    return out.sort((a, b) => b.latest - a.latest || a.name.localeCompare(b.name, 'ja'));
  },
  // 章の頭の方（約 n 字）。大きい章でも全部は落とさない
  async head(fileId, n) {
    n = n || 300;
    const res = await call(`${API}/files/${enc(fileId)}?alt=media`, { headers: { Range: 'bytes=0-' + (n * 4 + 64) } });
    const t = new TextDecoder('utf-8').decode(await res.arrayBuffer()).replace(/^﻿/, '').replace(/�+$/, '');
    return Array.from(t).slice(0, n).join('');
  }
};
})();
