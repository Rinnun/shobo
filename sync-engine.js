// v1.1.33 自動同期（Android だけ。PC から写さないファイル）。
// ドライブの本棚（PC の Gドライブと同じ場所）と、スマホの中の本棚を、章のファイルごとにそろえる。
//   - 章（md / txt）：前にそろえたときの中身（MD5）と比べて、変わった方を相手へ。両方で変わっていたら二つ残す
//     （あとから保存した方が元の名前、もう片方は「タイトル-競合-MMDD-HHMM」。鱗雲さんの決め）。
//   - 片方で消した章：もう片方で変わっていなければ、ゴミ箱へ（スマホは「最近消したもの」、ドライブはドライブのゴミ箱。どちらも30日戻せる）。
//   - _作品情報.json：項目ごとに合わせる（装丁は lookAt、しおりは at が新しい方。並び順は変えた方）。
//   - 章ごとのメモ（_書房の記録/memo/<作品>.json）：章ごとに新しい方。
//   - プロット：PC の版（md）は章と同じく届くので、スマホのプロットの写しを新しい版にする。スマホで直したプロットは「（スマホ MM-DD）」の名前の版として送る。
//   - 1.1.34：コイン・レベル・設定は、端末ごとの記録の写し（_書房の記録/progress/<端末ID>.json）を行き来させて、画面（renderer.js の absorbDevices）が合わせる。
// 前にそろえたときの記録は library/_書房の記録/sync/state.json（この端末だけ）。
(function () {
'use strict';
const DR = window.shoboDrive, S = window.__shoboStore, api = window.api;
if (!DR || !DR.io || !S || !api) return;
const io = DR.io;
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const cfg = () => lsGet('ss.drive', {}) || {};
const STATE = S.j(S.SYS, 'sync', 'state.json');
const SYSNAME = '_書房の記録', META = S.META;
const isCh = n => S.CH_RE.test(n) && !/^[_.]/.test(n) && !n.includes('.tmp-');
const isSyncFile = n => isCh(n) || n === META;
const PHONE_MARK = /[ 　]*[(（]スマホ[^)）]*[)）]$/;
function md5(str) {
  const b = new TextEncoder().encode(String(str)), n = b.length;
  const words = new Uint32Array((((n + 8) >>> 6) + 1) * 16);
  for (let i = 0; i < n; i++) words[i >> 2] |= b[i] << ((i % 4) * 8);
  words[n >> 2] |= 0x80 << ((n % 4) * 8);
  words[words.length - 2] = (n * 8) >>> 0; words[words.length - 1] = Math.floor(n / 0x20000000);
  const K = new Uint32Array(64), R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let o = 0; o < words.length; o += 16) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const s = R[(i >> 4) * 4 + (i % 4)];
      const t = (A + F + K[i] + words[o + g]) >>> 0;
      A = D; D = C; C = B; B = (B + ((t << s) | (t >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  return [a0, b0, c0, d0].map(v => [0, 8, 16, 24].map(s => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}

const DAY = 864e5;

async function readLocal(work, name) { return S.readText(S.j(S.wdir(work), name)); }
// 1.2.14：スマホの本棚が読めなかったら、その回はそろえずに止まる。
// 前は読めないと「空っぽ」として進み、「スマホで消した」と取り違えてドライブの作品・章をゴミ箱へ送ることがあった。
const LOCAL_READ_MSG = 'スマホの本棚を読み取れなかったので、今回はそろえるのをやめました（何も消していません）';
async function lsSync(p) {
  try { return await (S.lsStrict || S.ls)(p); }
  catch (e) { throw Object.assign(new Error(LOCAL_READ_MSG), { code: 'LOCAL_READ' }); }
}
async function localFiles() {
  const works = new Set(), files = new Map();
  for (const e of await lsSync(S.ROOT)) {
    const w = S.entName(e); if (!S.isDir(e) || /^[_.]/.test(w)) continue;
    works.add(w);
    for (const f of await lsSync(S.wdir(w))) { const n = S.entName(f); if (S.isFile(f) && isSyncFile(n)) files.set(w + '/' + n, { work: w, name: n, mtime: Number(f.mtime) || 0 }); }
  }
  return { works, files };
}
async function remoteFiles(shelfId) {
  const ws = (await io.folders(shelfId)).filter(w => !/^[_.]/.test(w.name));
  const works = new Map(); for (const w of ws) if (!works.has(w.name)) works.set(w.name, w);
  const byId = new Map([...works.values()].map(w => [w.id, w.name]));
  const files = new Map();
  for (const f of ws.length ? await io.filesIn([...works.values()].map(w => w.id)) : []) {
    const w = byId.get(f.parent); if (!w || !isSyncFile(f.name)) continue;
    const k = w + '/' + f.name; if (!files.has(k) || files.get(k).mtime < f.mtime) files.set(k, Object.assign({ work: w }, f));
  }
  return { works, files };
}
const nameAt = (cid, t) => S.conflictName(cid, t);

// ---- _作品情報.json を項目ごとに合わせる ----
function mergeMeta(l, r, b) {
  l = l || {}; r = r || {}; b = b || {};
  const out = Object.assign({}, r, l);
  const lookL = Number(l.lookAt) || 0, lookR = Number(r.lookAt) || 0, newer = lookR > lookL ? r : l;
  for (const k of ['cover', 'face', 'titleBreak']) if (newer[k] !== undefined) out[k] = newer[k];
  out.lookAt = Math.max(lookL, lookR) || undefined;
  const ca = [l.createdAt, r.createdAt].map(Number).filter(x => x > 0); if (ca.length) out.createdAt = Math.min(...ca);
  const sl = l.shiori && Number(l.shiori.at) || 0, sr = r.shiori && Number(r.shiori.at) || 0; if (sl || sr) out.shiori = sr > sl ? r.shiori : l.shiori;
  const same = (x, y) => JSON.stringify(x || null) === JSON.stringify(y || null);
  for (const k of ['order', 'hidden']) {
    const lc = !same(l[k], b[k]), rc = !same(r[k], b[k]);
    if (rc && !lc) out[k] = r[k];
    else if (lc && !rc) out[k] = l[k];
    else if (lc && rc) { const a = [...(r[k] || [])]; for (const x of l[k] || []) if (!a.includes(x)) a.push(x); out[k] = a; }
  }
  if (r.plot !== undefined) out.plot = r.plot;   // プロットの決め（どの版を使うか）は PC が持つ
  for (const k of ['share']) { const lc = !same(l[k], b[k]); out[k] = lc ? l[k] : (r[k] !== undefined ? r[k] : l[k]); }
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}
const pj = t => { try { return JSON.parse(String(t).replace(/^﻿/, '')); } catch (e) { return {}; } };
const js2 = o => JSON.stringify(o, null, 2);

// ---- 1回そろえる。dry=true なら何も変えずに「何をするか」だけ返す（初めてのときの確かめ用） ----
async function run(dry) {
  const c = cfg(); if (!c.email || !c.shelfId) throw Object.assign(new Error('本棚が選ばれていません'), { code: 'NO_SHELF' });
  await S.ready;
  let st = await S.readJson(STATE, null);
  if (!st || st.shelfId !== c.shelfId) st = { shelfId: c.shelfId, works: {}, files: {} };
  const first = !Object.keys(st.files).length;
  const rep = { at: Date.now(), first, down: [], up: [], conflicts: [], goneLocal: [], goneRemote: [], newWorksLocal: [], newWorksRemote: [], local: [] };
  const L = await localFiles(), R = await remoteFiles(c.shelfId);
  // 1.2.14 歯止め：前にそろえた作品があるのに、片方の本棚がまるごと空に見えるときは、読み違いの疑いが強いので止まる
  // （ゴミ箱へ送るのは、片方で本当に消したときだけにしたい）。
  const knownWorks = Object.keys(st.works);
  if (knownWorks.length) {
    const side = !L.works.size && R.works.size ? 'スマホ' : !R.works.size && L.works.size ? 'ドライブ' : '';
    if (side) throw Object.assign(new Error(side + 'の本棚がまるごと空に見えるので、念のためそろえるのをやめました（何も消していません）。本当に全部消したのなら、もう片方でも消してください'), { code: 'EMPTY_SIDE' });
  }
  let ops = 0; const saveSoon = async () => { if (!dry && ++ops % 15 === 0) await S.writeText(STATE, JSON.stringify(st)); };
  const lmd5 = new Map(); const lget = async k => { if (!lmd5.has(k)) { const f = L.files.get(k); const t = await readLocal(f.work, f.name); lmd5.set(k, { t, m: md5(t) }); } return lmd5.get(k); };
  const prefix = w => k => k.startsWith(w + '/');

  // 作品（フォルダ）
  for (const w of new Set([...L.works, ...R.works.keys()])) {
    const inL = L.works.has(w), inR = R.works.has(w), was = !!st.works[w];
    if (inL && !inR) {
      if (was) {   // ドライブで消された作品：スマホで変えていなければ、スマホでもゴミ箱へ
        let changed = false;
        for (const k of [...L.files.keys()].filter(prefix(w))) { const b = st.files[k]; if (!b || (await lget(k)).m !== b.l) { changed = true; break; } }
        if (!changed) {
          rep.goneLocal.push(w + '（作品）');
          if (!dry) { await S.trashWork(w); for (const k of Object.keys(st.files)) if (k.startsWith(w + '/')) delete st.files[k]; delete st.works[w]; }
          L.works.delete(w); for (const k of [...L.files.keys()].filter(prefix(w))) L.files.delete(k); continue;
        }
      }
      rep.newWorksRemote.push(w);
      if (!dry) { const f = await io.mkdir(c.shelfId, w); R.works.set(w, f); st.works[w] = f.id; }
      else R.works.set(w, { id: '(new)', name: w });
    } else if (!inL && inR) {
      if (was) {   // スマホで消した作品：ドライブで変わっていなければ、ドライブでもゴミ箱へ
        const changed = [...R.files.entries()].filter(([k]) => k.startsWith(w + '/')).some(([k, f]) => !st.files[k] || st.files[k].r !== f.md5);
        if (!changed) {
          rep.goneRemote.push(w + '（作品）');
          if (!dry) { await io.trash(R.works.get(w).id); for (const k of Object.keys(st.files)) if (k.startsWith(w + '/')) delete st.files[k]; delete st.works[w]; }
          R.works.delete(w); for (const k of [...R.files.keys()].filter(prefix(w))) R.files.delete(k); continue;
        }
      }
      rep.newWorksLocal.push(w);
      if (!dry) { await S.mkdirp(S.wdir(w)); st.works[w] = R.works.get(w).id; }
      L.works.add(w);
    } else if (!dry) st.works[w] = R.works.get(w).id;
  }

  // スマホで直したプロット：「（スマホ MM-DD）」の版として、作品のフォルダに置く（下の章と同じ道で送られる）
  for (const w of L.works) {
    const p = await S.readJson(S.plotPath(w), null);
    if (!p || !p.edited || typeof p.text !== 'string' || !p.file || p.sentAt >= p.updatedAt) continue;
    const name = String(p.file).split('/').pop(); if (!isCh(name)) continue;
    const k = w + '/' + name, cur = L.files.get(k);
    if (!cur || (await lget(k)).t !== p.text) {
      if (!dry) { await S.writeText(S.j(S.wdir(w), name), p.text); p.sentAt = p.updatedAt; await S.writeText(S.plotPath(w), JSON.stringify(p)); }
      L.files.set(k, { work: w, name, mtime: Date.now() }); lmd5.set(k, { t: p.text, m: md5(p.text) });
    }
  }

  // 章（と _作品情報.json）
  const metaLater = [];
  const used = new Set([...L.files.keys(), ...R.files.keys()]);
  const freeName = (w, n) => { let x = n, i = 2; const ext = (n.match(/\.[^.]+$/) || [''])[0], base = n.slice(0, n.length - ext.length); while (used.has(w + '/' + x)) x = `${base} (${i++})${ext}`; used.add(w + '/' + x); return x; };
  const upload = async (k, w, name, text) => {
    const f = R.files.get(k);
    const m = f && f.id ? await io.update(f.id, text, name) : await io.create(R.works.get(w).id, name, text);
    R.files.set(k, Object.assign({ work: w }, m)); return m;
  };
  const writeLocal = async (w, name, text) => {
    const k = w + '/' + name;
    if (L.files.has(k)) await S.writeChapter(w, name, text); else await S.writeText(S.j(S.wdir(w), name), text);
    rep.local.push(k);
  };
  const addAfter = async (w, orig, extra) => { const m = (await S.readMeta(w)) || { order: [] }; const o = (m.order || []).filter(x => x !== extra); const i = o.indexOf(orig); o.splice(i < 0 ? o.length : i + 1, 0, extra); m.order = o; await S.writeMeta(w, m); };
  const keys = [...new Set([...L.files.keys(), ...R.files.keys()])].filter(k => L.works.has(k.split('/')[0]) && R.works.has(k.split('/')[0]));
  // 1.2.14 歯止め：両方にある作品で、前にそろえた章が2つ以上あるのに、片方だけ章がひとつもないときも止まる
  for (const w of L.works) {
    if (!R.works.has(w)) continue;
    const isChKey = k => k.startsWith(w + '/') && k.slice(w.length + 1) !== META;
    if (Object.keys(st.files).filter(isChKey).length < 2) continue;
    const nl = [...L.files.keys()].filter(isChKey).length, nr = [...R.files.keys()].filter(isChKey).length;
    if ((!nl && nr) || (!nr && nl)) throw Object.assign(new Error(`「${w}」の章が${!nl ? 'スマホ' : 'ドライブ'}でまるごと消えて見えるので、念のためそろえるのをやめました（何も消していません）。本当に全部消したのなら、作品ごと消してください`), { code: 'EMPTY_WORK' });
  }
  for (const k of keys) {
    const [w, name] = [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)];
    if (name === META) { metaLater.push(k); continue; }
    const lf = L.files.get(k), rf = R.files.get(k), b = st.files[k];
    if (lf && rf) {
      const lo = await lget(k);
      if (b && lo.m === b.l && rf.md5 === b.r) { if (!dry) b.id = rf.id; continue; }                 // どちらも変わっていない
      if (lo.m === rf.md5) { if (!dry) st.files[k] = { id: rf.id, l: lo.m, r: rf.md5 }; continue; }   // 中身が同じ
      const lch = !b || lo.m !== b.l, rch = !b || rf.md5 !== b.r;
      if (b && !lch && rch || !b && rf.mtime >= lf.mtime) {                                               // ドライブの方が新しい → スマホへ
        rep.down.push(k);
        if (!dry) { const t = await io.text(rf.id); await writeLocal(w, name, t); st.files[k] = { id: rf.id, l: md5(t), r: rf.md5 }; }
      } else if (b && lch && !rch) {                                                                       // スマホの方が新しい → ドライブへ
        rep.up.push(k);
        if (!dry) { const m = await upload(k, w, name, lo.t); st.files[k] = { id: m.id, l: lo.m, r: m.md5 }; }
      } else {                                                                                             // 両方で変わった（または初めてで、スマホの方が新しい）→ 二つ残す
        const remoteLater = rf.mtime > lf.mtime;
        const cname = freeName(w, nameAt(name, remoteLater ? lf.mtime : rf.mtime));
        rep.conflicts.push({ work: w, name, copy: cname, kept: remoteLater ? 'drive' : 'phone' });
        if (!dry) {
          const rt = await io.text(rf.id);
          const keepT = remoteLater ? rt : lo.t, otherT = remoteLater ? lo.t : rt;
          await S.writeText(S.j(S.wdir(w), cname), otherT); rep.local.push(w + '/' + cname);
          const cm = await io.create(R.works.get(w).id, cname, otherT); R.files.set(w + '/' + cname, Object.assign({ work: w }, cm));
          st.files[w + '/' + cname] = { id: cm.id, l: md5(otherT), r: cm.md5 };
          if (remoteLater) { await writeLocal(w, name, keepT); st.files[k] = { id: rf.id, l: md5(keepT), r: rf.md5 }; }
          else { const m = await upload(k, w, name, keepT); st.files[k] = { id: m.id, l: md5(keepT), r: m.md5 }; }
          await addAfter(w, name, cname);
        }
      }
    } else if (lf && !rf) {
      const lo = await lget(k);
      if (b && lo.m === b.l) {                                                                             // ドライブで消された → スマホもゴミ箱へ
        rep.goneLocal.push(k);
        if (!dry) { await S.trashChapter(w, name); delete st.files[k]; rep.local.push(k); }
      } else {                                                                                             // スマホで作った（か、消されたあとにスマホで直した）→ ドライブへ
        rep.up.push(k);
        if (!dry) { const m = await upload(k, w, name, lo.t); st.files[k] = { id: m.id, l: lo.m, r: m.md5 }; }
      }
    } else if (!lf && rf) {
      if (b && rf.md5 === b.r) {                                                                           // スマホで消した → ドライブもゴミ箱へ
        rep.goneRemote.push(k);
        if (!dry) { await io.trash(rf.id); delete st.files[k]; }
      } else {                                                                                             // ドライブで作った → スマホへ
        rep.down.push(k);
        if (!dry) { const t = await io.text(rf.id); await writeLocal(w, name, t); st.files[k] = { id: rf.id, l: md5(t), r: rf.md5 }; }
      }
    }
    await saveSoon();
  }

  // _作品情報.json：項目ごとに合わせて、両方に同じものを置く
  for (const k of metaLater.concat([...L.works].filter(w => R.works.has(w)).map(w => w + '/' + META).filter(k => !metaLater.includes(k)))) {
    const w = k.slice(0, k.indexOf('/'));
    const lt = await S.readText(S.j(S.wdir(w), META)).catch(() => null);   // 新しく読む（上で競合の写しを足すと並び順が変わるため）
    const rf = R.files.get(k), b = st.files[k];
    if (lt == null && !rf) continue;
    if (dry) continue;
    const rt = rf ? await io.text(rf.id) : null;
    const merged = js2(mergeMeta(lt != null ? pj(lt) : null, rt != null ? pj(rt) : null, b && b.base ? pj(b.base) : null));
    if (lt == null || js2(pj(lt)) !== merged) { await S.writeMeta(w, pj(merged)); rep.local.push(k); }
    let m = rf; if (!rf || js2(pj(rt)) !== merged) m = await upload(k, w, META, merged);
    st.files[k] = { id: m.id, l: md5(merged), r: m.md5, base: merged };
  }

  // 章ごとのメモ：章ごとに新しい方
  if (!dry) {
    const sys = await io.child(c.shelfId, SYSNAME, true);
    let memoDir = sys ? await io.child(sys.id, 'memo', true) : null;
    const rmemo = new Map(); if (memoDir) for (const f of await io.filesIn([memoDir.id])) if (/\.json$/.test(f.name)) rmemo.set(f.name.replace(/\.json$/, ''), f);
    for (const w of new Set([...L.works].filter(x => R.works.has(x)))) {
      const lm = await S.readMemos(w), rf = rmemo.get(w); if (!rf && !Object.keys(lm).length) continue;
      const rm = rf ? pj(await io.text(rf.id)) : {};
      const out = Object.assign({}, rm);
      for (const [cid, v] of Object.entries(lm)) if (!out[cid] || (Number(v.updatedAt) || 0) > (Number(out[cid].updatedAt) || 0)) out[cid] = v;
      const sj = JSON.stringify(out);
      if (sj !== JSON.stringify(lm)) { await S.writeMemos(w, out); rep.local.push(w + '/(メモ)'); }
      if (!rf || sj !== JSON.stringify(rm)) {
        let dir = memoDir; if (!dir) { const sy = sys || await io.mkdir(c.shelfId, SYSNAME); dir = memoDir = await io.mkdir(sy.id, 'memo'); }
        if (rf) await io.update(rf.id, sj, w + '.json'); else await io.create(dir.id, w + '.json', sj);
      }
    }
  }

  // v1.1.34 記録の写し（_書房の記録/progress/<端末ID>.json）：この端末のものを送り、ほかの端末のものを受け取る（合わせるのは画面の absorbDevices）
  if (!dry) {
    st.prog = st.prog || {};
    const me = String(lsGet('ss.deviceId', '') || '').replace(/[^A-Za-z0-9_-]/g, '');
    const sys = await io.child(c.shelfId, SYSNAME, true);
    let pdir = sys ? await io.child(sys.id, 'progress', true) : null;
    const remote = new Map(); if (pdir) for (const f of await io.filesIn([pdir.id])) if (/^[A-Za-z0-9_-]+\.json$/.test(f.name)) remote.set(f.name, f);
    if (me) {
      const name = me + '.json', lt = await S.readText(S.j(S.SYS, 'progress', name)).catch(() => null);
      if (lt != null) {
        const lm = md5(lt), rf = remote.get(name), b = st.prog[name];
        if (!rf || !b || b.l !== lm || rf.md5 !== b.r) {
          if (!pdir) { const sy = sys || await io.mkdir(c.shelfId, SYSNAME); pdir = await io.mkdir(sy.id, 'progress'); }
          const m = rf ? await io.update(rf.id, lt, name) : await io.create(pdir.id, name, lt);
          st.prog[name] = { id: m.id, l: lm, r: m.md5 };
        }
      }
    }
    for (const [name, f] of remote) {
      if (name === me + '.json') continue;
      const b = st.prog[name]; if (b && b.r === f.md5) continue;
      const t = await io.text(f.id); await S.writeText(S.j(S.SYS, 'progress', name), t);
      st.prog[name] = { id: f.id, l: md5(t), r: f.md5 }; rep.progress = true;
    }
  }

  // プロット：PC が決めた版（_作品情報.json の plot）をスマホのプロットの写しにする
  if (!dry) for (const w of L.works) {
    const m = (await S.readMeta(w)) || {}; const pl = m.plot; if (!pl || !pl.key) continue;
    const cands = [...L.files.keys(), ...rep.local].filter(k => k.startsWith(w + '/')).map(k => k.slice(w.length + 1)).filter((n, i, a) => a.indexOf(n) === i && isCh(n) && S.plotKey(n) === pl.key);
    if (!cands.length) continue;
    let pick = null;
    if (pl.mode === 'fixed' && pl.file) pick = cands.find(n => n === String(pl.file).split('/').pop()) || null;
    if (!pick) { let best = -1; for (const n of cands) { const f = R.files.get(w + '/' + n); const t = f ? f.mtime : 0; if (t > best) { best = t; pick = n; } } }
    if (!pick) continue;
    const rf = R.files.get(w + '/' + pick), when = rf ? rf.mtime : Date.now();
    const cur = await S.readJson(S.plotPath(w), null);
    if (cur && cur.src === 'phone' && cur.edited && !(cur.sentAt >= cur.updatedAt)) continue;   // スマホで直してまだ送っていない
    if (cur && cur.file === pick && Number(cur.updatedAt) === when) continue;
    const text = await S.readText(S.j(S.wdir(w), pick)).catch(() => null); if (text == null) continue;
    await S.writeText(S.plotPath(w), JSON.stringify({ key: pl.key, file: pick, text, updatedAt: when, src: 'pc' }));
  }

  if (!dry) { st.at = rep.at; await S.writeText(STATE, JSON.stringify(st)); S.cache.clear && S.cache.clear(); }
  return rep;
}

// ---- いつそろえるか ----
let busy = null, again = false, kickT = 0;
function status(o) { lsSet('ss.drive', Object.assign(cfg(), o)); }
async function syncNow(reason) {
  if (busy) { again = true; return busy; }
  const c = cfg(); if (!c.auto || !c.shelfId || !c.email) return null;
  let rep = null, err = null, lost = false;
  const was = !!c.needLogin;
  busy = (async () => {
    try { rep = await run(false); status({ lastAt: rep.at, lastErr: '', needLogin: false, last: { down: rep.down.length, up: rep.up.length, conflicts: rep.conflicts.length, gone: rep.goneLocal.length + rep.goneRemote.length } }); }
    catch (e) {
      err = e;
      // 1.2.0：ログインが切れた（許可が返された・パスワードを変えたなど）。画面を出さずにはもらい直せないので、ログインし直してもらう
      lost = !!e && (e.code === 'NEED_CONSENT' || e.status === 401);
      status({ lastErr: (e && e.message) || 'そろえられませんでした', lastErrAt: Date.now(), needLogin: lost });
    }
  })();
  try { await busy; } finally { busy = null; }
  // 1.1.34：知らせるのは「そろえ終わった（busy を外した）」あと。先に知らせると、設定の欄が「そろえています…」のまま残っていた
  window.dispatchEvent(new CustomEvent('shobo:sync', { detail: { rep, err, reason, lost, newlyLost: lost && !was } }));
  if (again) { again = false; kick(3000); }
  return rep;
}
function kick(ms) { clearTimeout(kickT); kickT = setTimeout(() => syncNow('auto'), ms || 0); }
// 書房の中で原稿を変えたら、少し待ってから送る
for (const fn of ['writeChapter', 'createChapter', 'renameChapter', 'trashChapter', 'moveChapters', 'createWork', 'renameWork', 'trashWork', 'restoreTrash', 'setCover', 'setFace', 'setShiori', 'setOrder', 'setHidden', 'writeMemo', 'savePlot', 'createPlot', 'importFiles', 'importBundle', 'writeDeviceProgress']) {
  const orig = api[fn]; if (typeof orig !== 'function') continue;
  api[fn] = function () { const r = orig.apply(this, arguments); Promise.resolve(r).then(() => { if (cfg().auto) kick(8000); }, () => {}); return r; };
}
document.addEventListener('visibilitychange', () => { if (!cfg().auto) return; if (document.visibilityState === 'visible') kick(500); else syncNow('hide'); });
setInterval(() => { if (cfg().auto && document.visibilityState === 'visible') syncNow('timer'); }, 60000);
setTimeout(() => { if (cfg().auto) syncNow('start'); }, 2500);

window.shoboSync = {
  preview: () => run(true),
  now: () => syncNow('button'),
  start() { status({ auto: true, lastErr: '' }); return syncNow('first'); },
  stop() { status({ auto: false }); },
  async forget() { try { await S.rmrf(STATE); } catch (e) {} },   // 本棚を選び直したとき・ログアウトしたとき
  busy: () => !!busy,
  _md5: md5, _mergeMeta: mergeMeta
};
})();
