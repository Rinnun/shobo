(function () {
'use strict';
const api = window.api;
const IS_ANDROID = api.platform === 'android';
const IS_WEB = !!api.web;   // the iPhone web version (Safari, Home Screen); otherwise it behaves like the phone build
if (IS_ANDROID) document.documentElement.classList.add('android');
// where deleted things go, in words for each platform
const TRASH_NOTE = IS_ANDROID ? '設定の「最近消したもの」に30日間残り、そこから元に戻せます。' : 'Windowsのごみ箱に入るので、元に戻せます。';
const TRASH_WORD = IS_ANDROID ? '「最近消したもの」' : 'ごみ箱';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
// plot mode state (the editor shows the work's plot instead of a chapter)
const PM = { on: false, wid: null, file: '', mtime: 0, saved: '', dirty: false, busy: false, savedAt: '' };
// search bar state
const SR = { open: false, list: [], i: -1, mute: false, last: null, t: null, layer: null, key: null };
const pad = n => String(n).padStart(2, '0');
const fmt = n => Number(n || 0).toLocaleString('ja-JP');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- catalog ---------- */
// plain-coloured spines first (all with gold bands), then the decorated ones
const COVERS = [
  { id: 'kraft', name: '生成り', price: 0, grp: 'plain' }, { id: 'ai', name: '藍', price: 0, grp: 'plain' }, { id: 'enji', name: 'えんじ', price: 0, grp: 'plain' },
  { id: 'shikkoku', name: '漆黒', price: 150, grp: 'plain' }, { id: 'hakuji', name: '白磁', price: 150, grp: 'plain' }, { id: 'hi', name: '緋', price: 150, grp: 'plain' },
  { id: 'ruri', name: '瑠璃', price: 150, grp: 'plain' }, { id: 'asagi', name: '浅葱', price: 150, grp: 'plain' }, { id: 'fukamidori', name: '深緑', price: 150, grp: 'plain' },
  { id: 'wakakusa', name: '若草', price: 150, grp: 'plain' }, { id: 'ebi', name: '葡萄', price: 150, grp: 'plain' }, { id: 'usubeni', name: '薄紅', price: 150, grp: 'plain' },
  { id: 'kurikawa', name: '栗皮', price: 150, grp: 'plain' }, { id: 'nibi', name: '鈍色', price: 150, grp: 'plain' },
  { id: 'sora', name: '空色', price: 150, grp: 'plain' }, { id: 'hakka', name: '薄荷', price: 150, grp: 'plain' },
  { id: 'mikan', name: '蜜柑', price: 150, grp: 'plain' },   // v1.1.28 友人のリクエスト（オレンジ系）。題字は焦げ茶
  { id: 'yamabuki', name: '山吹', price: 150, grp: 'plain' },   // v1.2.4 小松竹さんのリクエスト（#FFBB00）。C案：縁をあまり暗くしない。題字は焦げ茶
  // v1.2.21 新しい装丁23種（小松竹さんの「色が偏っている」を受けて。名前は鱗雲さん、2026-12-30）。絵は pc-tools/cover-art/v1221
  { id: 'usuzumi', name: '薄墨', price: 150, grp: 'plain' }, { id: 'nanohana', name: '菜の花', price: 150, grp: 'plain' },
  { id: 'aotake', name: '青竹', price: 150, grp: 'plain' }, { id: 'kunoesou', name: '薫衣草', price: 150, grp: 'plain' },
  { id: 'shion', name: '紫苑', price: 150, grp: 'plain' }, { id: 'sekichiku', name: '石竹', price: 150, grp: 'plain' },
  { id: 'hotokenoza', name: '仏の座', price: 150, grp: 'plain' }, { id: 'kiichigo', name: '木苺', price: 150, grp: 'plain' },
  { id: 'seigaiha', name: '青海波', price: 400, grp: 'deco' }, { id: 'watoji', name: '和綴じ', price: 400, grp: 'deco' }, { id: 'kosho', name: '古書', price: 500, grp: 'deco' },
  { id: 'kinpaku', name: '金箔', price: 600, grp: 'deco' }, { id: 'madousho', name: '魔導書', price: 700, grp: 'deco' },
  { id: 'seizu', name: '星図', price: 700, grp: 'deco' }, { id: 'ryurin', name: '竜鱗', price: 900, grp: 'deco' },
  { id: 'aozora', name: '青空', price: 600, grp: 'deco' }, { id: 'ramune', name: 'ラムネ', price: 600, grp: 'deco' },
  { id: 'shinokemuri', name: '死の煙', price: 800, grp: 'deco' }, { id: 'mounengaku', name: '妄念学', price: 800, grp: 'deco' },
  // v1.2.21 ボタニカル500・大理石とマーブル紙と水引600・半革装700（鱗雲さんの決め）。商店ではシリーズごとに見出しを分ける（grp）
  { id: 'tsurukusa', name: '蔓草', price: 500, grp: 'bot' }, { id: 'hanadayori', name: '花便り', price: 500, grp: 'bot' },
  { id: 'kinba', name: '金葉', price: 500, grp: 'bot' }, { id: 'shirofuji', name: '白藤', price: 500, grp: 'bot' },
  { id: 'shirodairi', name: '白大理石', price: 600, grp: 'stone' }, { id: 'kurodairi', name: '黒大理石', price: 600, grp: 'stone' },
  { id: 'benidairi', name: '紅大理石', price: 600, grp: 'stone' }, { id: 'kujaku', name: '孔雀石', price: 600, grp: 'stone' },
  { id: 'hanegushi', name: '羽根櫛', price: 600, grp: 'marble' }, { id: 'fujimikaeshi', name: '藤見返し', price: 600, grp: 'marble' },
  { id: 'tamaishi', name: '玉石', price: 600, grp: 'marble' }, { id: 'hankawa', name: '半革装', price: 700, grp: 'marble' },
  { id: 'umemusubi', name: '梅結び', price: 600, grp: 'mizuhiki' }, { id: 'awajimusubi', name: 'あわじ結び', price: 600, grp: 'mizuhiki', spBrk: 'あわじ／結び' },
  { id: 'chomusubi', name: '蝶結び', price: 600, grp: 'mizuhiki' },
  // v1.2.0 非売品：スマホで Google ドライブにログインした人に配る、自動同期の記念（鱗雲さんの案3「夜の地に三色の線」）
  { id: 'unkai', name: '雲海駆動記念', price: 0, grp: 'deco', gift: 'drive', spBrk: '雲海駆動／記念', desc: 'Googleドライブとつないだ人に配られる、同期の記念の装丁' }];
const SLIMES = [
  { id: 'green', name: '若葉', price: 0, grp: 'slime', c: ['#5cc46b', '#c9f2c4', '#22703a'] },
  { id: 'mizu', name: '水色', price: 120, grp: 'slime', c: ['#5bb8e8', '#d4f0ff', '#1d5c88'] },
  { id: 'momo', name: '桃', price: 120, grp: 'slime', c: ['#f08cb0', '#ffe0ec', '#983a60'] },
  // v1.1.28: 旧「夕焼け」「夜」は単色の「橙」「闇」に名前を変え、120に（差額は slimePriceFix で返す）。id はそのまま
  { id: 'yuyake', name: '橙', price: 120, grp: 'slime', c: ['#f39a3f', '#ffe1b8', '#974310'] },
  { id: 'yoru', name: '闇', price: 120, grp: 'slime', c: ['#6a5cc0', '#c4bcf6', '#261d5e'] },
  // v1.1.28: 黄金は金属の帯（grad）＋右の縁の照り（rim）＋十字のきらめき（spk）
  { id: 'gold', name: '黄金', price: 800, grp: 'slime', c: ['#e2b23a', '#fffbe6', '#86590a'], rim: '#ffe58a', spk: [[18, 5, 1], [5, 12, 0]],
    grad: [[2, '#ffe27a', '#a8700c'], [6, '#f2c040', '#8a5608'], [9, '#a8700e', '#5a3404'], [12, '#f0be3c', '#7a4a06'], [15, '#c88a1c', '#5a3404']] },
  // v1.1.28: 天候シリーズ（行ごとのグラデーション。[行, 基本の色, 影の色]）。星は [x, y, 色]
  { id: 'dawn', name: '黎明', price: 300, grp: 'sky', c: ['#3c6ad2', '#eef6ff', '#15306e'], stars: [[17, 3, '#fffbe8']],
    grad: [[2, '#25307e', '#0c1040'], [9, '#3c6ad2', '#15306e'], [15, '#8ec8ee', '#2e6a92']] },
  { id: 'morning', name: '朝焼け', price: 300, grp: 'sky', c: ['#e9a8c8', '#ffffff', '#8c4f78'],
    grad: [[2, '#8fb4ea', '#3a5a9a'], [8, '#e9a8c8', '#8c4f78'], [13, '#ffd9a8', '#a8703c']] },
  { id: 'sunset', name: '夕焼け', price: 300, grp: 'sky', c: ['#e2708a', '#fff0e4', '#7c2a46'],
    grad: [[2, '#8a6cc0', '#3e2c70'], [8, '#e2708a', '#7c2a46'], [13, '#f6a24c', '#94461a']] },
  { id: 'night', name: '夜', price: 300, grp: 'sky', c: ['#2e2f78', '#c8c4f0', '#121238'], stars: [[16, 3, '#fffbe8'], [7, 5, '#fffbe8'], [19, 7, '#fffbe8']],
    grad: [[2, '#1e2050', '#0a0a24'], [9, '#2e2f78', '#121238'], [15, '#6a5cc0', '#2a1f60']] }];
// looks only: a monster is fought exactly like a slime (HP = the day's goal, same reward)
const MONSTERS = [
  { id: 'ichikaku', name: '一角ウサギ', price: 1500, grp: 'monster', desc: '額に一本の角をもつウサギ。すばしこい' },
  { id: 'kelpie', name: 'ケルピー', price: 2000, grp: 'monster', desc: '水辺にあらわれる馬。たてがみは水草' },
  { id: 'mikeguma', name: '三毛クマ', price: 2000, grp: 'monster', desc: '三色の毛皮を持つクマ。ときどき、鳴き声が三重に聞こえる。' },
  { id: 'griffin', name: 'グリフォン', price: 2500, grp: 'monster', desc: '鷲の頭と翼、獅子の体' },
  { id: 'dragon', name: 'ドラゴン', price: 3000, grp: 'monster', desc: '翼ある赤き竜' },
  // v1.2.7: 隠しモンスター（売らない・値段0。条件を満たすとある日突然あらわれる。下の「夢魔・サキュバス」の節）
  { id: 'succubus', name: '夢魔・サキュバス', price: 0, grp: 'monster', gift: true, hidden: true, desc: '欲の匂いにつられて書房に棲みついた夢魔' }];
const FOES = [...SLIMES, ...MONSTERS];
// items no longer sold: still priced, so coins recomputed after a merge stay right for anyone who bought them
const RETIRED = { cover: { sakura: 150, ichimatsu: 300, yozora: 300, sumi: 500 }, slime: { metal: 500, niji: 1200 }, bgm: { journey: 100 } };
const GROUPS = { plain: ['単色', '生成り・藍・えんじは初めから持っています'], deco: ['装丁', '柄や飾りのある特別な装丁'], bot: ['ボタニカル', '草花の柄'], stone: ['石模様', '大理石と孔雀石'], marble: ['マーブル紙', '洋書の見返しのような模様'], mizuhiki: ['水引', '結び目のある装丁'], slime: ['スライム・単色', '若葉は初めから持っています'], sky: ['スライム・天候', '空の色が移ろうグラデーション'], monster: ['モンスター', '見た目だけ。強さも報酬もスライムと同じです'], sparkc: ['火花の色', '打つたびに散る火花の色です。ゾーンに入ると、選んだ色にほかの色が混ざって華やかになります'], hijutsu: ['秘術', '火花の形そのものを変える特別な品。季節限定の火花はその季節のあいだだけ買えます（買えば一年中使えます）'] };
const PLAIN_ORDER = ['hakuji', 'usuzumi', 'nibi', 'shikkoku', 'hi', 'kiichigo', 'enji', 'mikan', 'yamabuki', 'nanohana', 'kraft', 'kurikawa', 'wakakusa', 'aotake', 'fukamidori', 'hakka', 'asagi', 'sora', 'ruri', 'ai', 'kunoesou', 'shion', 'ebi', 'sekichiku', 'hotokenoza', 'usubeni'];   // v1.2.21: the shop's colour-chart order
const isMonster = id => MONSTERS.some(m => m.id === id);
const foeName = id => { const m = MONSTERS.find(x => x.id === id); if (m) return m.name; return (SLIMES.find(x => x.id === id) || SLIMES[0]).name + 'スライム'; };
const SPARKS = [
  { id: 'kin', name: '金', price: 0, c: '#ffd761', grp: 'sparkc' },
  { id: 'gin', name: '白銀', price: 100, c: '#e6ecf2', grp: 'sparkc' },
  { id: 'beni', name: '紅', price: 150, c: '#ff7f6e', grp: 'sparkc' },
  { id: 'midori', name: '翠', price: 150, c: '#86e0a6', grp: 'sparkc' },
  { id: 'ao', name: '蒼', price: 150, c: '#8fc8ff', grp: 'sparkc' },
  { id: 'murasaki', name: '紫', price: 200, c: '#c6a8ff', grp: 'sparkc' },
  { id: 'sakura', name: '桃', price: 200, c: '#ffb3cf', grp: 'sparkc' },   // 1.2.10: 名前だけ「桜」→「桃」（id はそのまま。いつか本物の桜を作るときは別の id にする）
  // 1.2.11: 形と動きが変わる火花（special）。六花は冬季限定（立冬〜節分だけ買える。買ったら一年中使える）
  { id: 'rikka', name: '六花', price: 1000, c: '#e8f3ff', grp: 'hijutsu', special: 'snow', season: 'winter', desc: '打つと雪の結晶がひらく' },
  // 1.2.11: 魔道の極み。色ではなく、火花を光の玉（玉ボケ）に変えるスイッチ。equipped.madou で入り切り。special の火花のときは効かない
  { id: 'madou', name: '魔道の極み', price: 1000, grp: 'hijutsu', opt: true, desc: '火花が、ぼんやり灯る光の玉に変わる' }];
const isSparkOpt = id => (SPARKS.find(s => s.id === id) || {}).opt;
const ZONE_PAL = ['#ffd761', '#c6a8ff', '#9fe7ff', '#ffb3cf', '#9ff0b8'];
const catalog = cat => cat === 'cover' ? COVERS : cat === 'slime' ? FOES : cat === 'bgm' ? BGMS : cat === 'script' ? SCRIPTS : SPARKS;
const CATS = ['cover', 'slime', 'bgm', 'spark', 'script'];
// v1.1.18: 本棚シェアで題を伏せる字（商店の「おまけ」）。字そのものは fakescript.js。説明の文は鱗雲さん作
const SCRIPTS = [
  { id: 'cyr', name: '異世界文字', price: 0, desc: '剣と魔法の世界の文字。', cover: 'enji' },
  { id: 'wa', name: '和風文字', price: 300, desc: '極東の民の文字。筆と墨で、流れるように続けて綴る。', cover: 'watoji' },
  { id: 'voy', name: 'ヴォイニッチ風', price: 400, desc: '誰にも読めない古写本の文字。', cover: 'kosho' },
  { id: 'moji', name: '文字化け', price: 500, desc: '捻じれてひしゃげた異界の文字。', cover: 'madousho' }];
const BGMS = [
  { id: 'none', name: '無音', price: 0, desc: '静かに書きたいときに。' },
  { id: 'rain', name: '雨の書斎', price: 0, desc: '雨音と、ときどきピアノ。' },
  { id: 'morning', name: '朝の小径', price: 100, desc: 'やわらかいアルペジオ。' },
  { id: 'stars', name: '星灯り', price: 100, desc: 'ゆっくり鳴るベルの音。' },
  { id: 'fire', name: '暖炉の書斎', price: 100, desc: '薪のはぜる音と、やわらかい和音。' },
  { id: 'forest', name: '夜の森', price: 100, desc: 'スズムシやコオロギの声と、夜風。' },
  { id: 'clock', name: '振り子時計', price: 100, desc: '振り子の音と、オルゴールのワルツ。' }];
// v1.1.16: BGM は一律100コインに。前の値段で買った曲は、差額を一度だけ返す（bgmPriceFix）
const BGM_OLD_PRICE = { morning: 200, stars: 300, journey: 400 };
// v1.1.28: 単色スライムを一律120に。旧「夕焼け」（いまの橙）と旧「夜」（いまの闇）を前の値段で買った人には差額を一度だけ返す（slimePriceFix）
const SLIME_OLD_PRICE = { yuyake: 200, yoru: 250 };
const TITLES = [[1, '見習い筆耕'], [5, '駆け出しの書き手'], [10, '物語の旅人'], [20, '言葉の狩人'], [30, '熟練の綴り手'], [45, '万字の賢者'], [65, '物語の守り人'], [90, '伝説の文豪']];
const levelOf = t => Math.floor((Math.sqrt(1 + 8 * Math.max(0, t) / 500) - 1) / 2) + 1;
const titleOf = lv => { let t = TITLES[0][1]; for (const [l, n] of TITLES) if (lv >= l) t = n; return t; };

/* ---------- state ---------- */
const S = {
  root: '', works: [], progress: null,
  view: lsGet('ss.view', 'library'), openWork: null, curWork: lsGet('ss.curWork', null), curCh: lsGet('ss.curCh', null),
  shopCat: 'cover', tidy: false, picked: new Set(), chPick: null
};
const workById = id => S.works.find(w => w.id === id);
function defaults() {
  return {
    coins: 0, totalWritten: 0, goal: 1000, dayStart: 4, daily: {}, kills: {},
    owned: { cover: ['kraft', 'ai', 'enji'], slime: ['green'], bgm: ['none', 'rain'], spark: ['kin'], script: ['cyr'] },
    zone: { count: 0, longest: 0, total: 0 }, zoneDaily: {},
    login: { last: '', streak: 0 }, loginRewards: {}, levelRewards: {},
    equipped: { slime: 'green', bgm: 'rain', spark: 'kin', madou: false }, settings: { font: 'mincho', gface: 'zen', size: 17, lh: 1.95, vol: 0.5, scene: '　＊　＊　＊', exHeading: true, exBr: false, fx: !matchMedia('(prefers-reduced-motion: reduce)').matches, plotDefault: 'auto', plotClean: true, plotFolder: 'folder', foeRandom: false, rubyFmt: 'kakuyomu', rubyCopy: 'asis' }, createdAt: Date.now()
  };
}
function withDefaults(d) {
  const b = defaults(); d = d || {};
  if (d.equipped && d.equipped.slime && !FOES.some(f => f.id === d.equipped.slime)) d = { ...d, equipped: { ...d.equipped, slime: 'green' } };
  if (d.equipped && d.equipped.bgm && !BGMS.some(f => f.id === d.equipped.bgm)) d = { ...d, equipped: { ...d.equipped, bgm: 'rain' } };
  return { ...b, ...d, owned: { ...b.owned, ...(d.owned || {}) }, equipped: { ...b.equipped, ...(d.equipped || {}) }, settings: { ...b.settings, ...(d.settings || {}) }, daily: d.daily || {}, kills: d.kills || {}, zone: { ...b.zone, ...(d.zone || {}) }, zoneDaily: d.zoneDaily || {}, dev: d.dev || {}, login: { ...b.login, ...(d.login || {}) }, loginRewards: d.loginRewards || {}, levelRewards: d.levelRewards || {} };
}
function dayKey(date) { const s = S.progress ? S.progress.dayStart : 4; const t = new Date((date || new Date()).getTime() - s * 3600e3); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
function shiftKey(k, n) { const [y, m, d] = k.split('-').map(Number); const t = new Date(y, m - 1, d + n); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
// v1.1.12: setting「空白と改行も字数に数える」(settings.countWs). The same way counts the shown numbers and the slime damage.
let COUNT_WS = false;
/* v1.1.28 ルビ。4つの書き方（カクヨム・なろう｜pixiv｜Alice+｜HTML）をどれでも読む。
   字数はルビを振った字だけを数える（記号とふりがなは数えない）。ルビボタンが入れる空の枠（｜《》など）も0字。
   ｜を省いた「漢字《かんじ》」は読まない（《》を普通のかっこに使っていても誤読しないため。鱗雲さんの決定）。 */
const RUBY_SRC = '[｜|]([^｜|《》\\n]{0,60}?)《([^《》\\n]{0,60}?)》|\\[\\[rb:[ 　]*([^\\]>\\n]{0,60}?)[ 　]*>[ 　]*([^\\]\\n]{0,60}?)[ 　]*\\]\\]|\\[#ruby=([^_#\\]\\n]{0,60}?)_([^#\\]\\n]{0,60}?)#\\]|<ruby>([^<\\n]{0,60}?)(?:<rp>[^<\\n]*<\\/rp>)?<rt>([^<\\n]{0,60}?)<\\/rt>(?:<rp>[^<\\n]*<\\/rp>)?<\\/ruby>';
const rubyRe = () => new RegExp(RUBY_SRC, 'g');
const rubyParts = a => { for (let i = 1; i < 9; i += 2) if (a[i] != null) return [a[i], a[i + 1]]; return ['', '']; };
const rubyBase = s => String(s || '').replace(rubyRe(), (...a) => rubyParts(a)[0]);
// 本文を「ふつうの文字」と「ルビ」に分ける（親字かふりがなが空のものはルビにしない＝書いたまま）
function rubySplit(s) {
  s = String(s || ''); const out = []; let at = 0, m; const re = rubyRe();
  while ((m = re.exec(s))) {
    const [b, r] = rubyParts(m); if (!b || !r) continue;
    if (m.index > at) out.push({ t: s.slice(at, m.index) });
    out.push({ b, r, src: m[0] }); at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ t: s.slice(at) });
  return out;
}
const rubyCount = s => rubySplit(s).filter(x => x.b != null).length;
const RUBY_FMTS = {
  kakuyomu: { name: 'カクヨム・なろう', ex: '｜漢字《かんじ》', make: (b, r) => `｜${b}《${r}》`, empty: ['｜', '《', '》'] },
  pixiv: { name: 'pixiv', ex: '[[rb:漢字 > かんじ]]', make: (b, r) => `[[rb:${b} > ${r}]]`, empty: ['[[rb:', ' > ', ']]'] },
  alice: { name: 'Alice+', ex: '[#ruby=漢字_かんじ#]', make: (b, r) => `[#ruby=${b}_${r}#]`, empty: ['[#ruby=', '_', '#]'] },
  html: { name: 'HTML', ex: '<ruby>漢字<rt>かんじ</rt></ruby>', make: (b, r) => `<ruby>${b}<rt>${r}</rt></ruby>`, empty: ['<ruby>', '<rt>', '</rt></ruby>'] }
};
const rubyFmt = () => (P() && RUBY_FMTS[P().settings.rubyFmt]) ? P().settings.rubyFmt : 'kakuyomu';
// 全文コピーの変換。to は RUBY_FMTS の名前か 'plain'（ルビを外す）か 'asis'（そのまま）
function rubyConvert(s, to) {
  if (to === 'asis') return String(s || '');
  return rubySplit(s).map(x => x.b == null ? x.t : to === 'plain' ? x.b : RUBY_FMTS[to].make(x.b, x.r)).join('');
}
const countChars = s => { s = rubyBase(s); return COUNT_WS ? Array.from(String(s || '').replace(/\r/g, '')).length : Array.from(String(s || '').replace(/[\s　]/g, '')).length; };
let countModeSent = null;
async function syncCountMode() {
  COUNT_WS = !!(S.progress && S.progress.settings && S.progress.settings.countWs);
  if (countModeSent !== COUNT_WS && api.setCountMode) { try { await api.setCountMode(COUNT_WS); countModeSent = COUNT_WS; } catch (e) {} }
}

const chains = new Map();
function serial(key, fn) { const prev = chains.get(key) || Promise.resolve(); const next = prev.catch(() => {}).then(fn); chains.set(key, next); return next; }
function fileErr(e, what) {
  const busy = e && /EBUSY|EPERM|EACCES/.test(String(e.code || e.message));
  toast(what + (busy ? '。ファイルが他のアプリで開かれているか、同期中の可能性があります。' : '。') );
}

/* ---------- progress persistence ---------- */
let progT = null;
/* v1.1.34 PC とスマホで記録と設定をそろえる（鱗雲さんの決め：コイン・レベル・ログインボーナス・目標字数・日付の切り替えなどはそろえる、
   見た目の設定は端末ごと）。しまうファイルは端末ごとに分ける：どの端末も自分の記録の写しを「_書房の記録/progress/<端末ID>.json」に書き、
   ほかの端末の写しを読んで mergeProgress で合わせる（何度・どの順で合わせても同じになる）。
   設定は項目ごとに「変えた時刻」（setAt）を持ち、新しい方を取る。DEVICE_SET は端末ごとの見た目の設定（そろえない）。 */
const DEVICE_SET = new Set(['font', 'gface', 'size', 'lh', 'vol', 'fx', 'pmSize', 'pmView', 'pmTag', 'chDate', 'chDesc']);
function sharedPaths(p) {
  return ['goal', 'dayStart', ...Object.keys(p.equipped || {}).map(k => 'equipped.' + k), ...Object.keys(p.settings || {}).filter(k => !DEVICE_SET.has(k)).map(k => 'settings.' + k)];
}
const getPath = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
function setPath(o, path, v) { const ks = path.split('.'), last = ks.pop(); let x = o; for (const k of ks) x = x[k] || (x[k] = {}); x[last] = v; }
let setSnap = null;
function snapSettings(p) { const o = {}; for (const k of sharedPaths(p)) o[k] = JSON.stringify(getPath(p, k)); return o; }
function stampSettings(p) {
  const cur = snapSettings(p);
  if (setSnap) { p.setAt = p.setAt || {}; for (const k of Object.keys(cur)) if (cur[k] !== setSnap[k]) p.setAt[k] = Date.now(); }
  setSnap = cur;
}
let devCopyT = 0, devCopyAt = 0;
function writeDevCopy(now) {
  if (!api.writeDeviceProgress || !S.progress) return;
  clearTimeout(devCopyT);
  const go = () => { devCopyAt = Date.now(); serial('devcopy', () => api.writeDeviceProgress(DEVICE_ID, S.progress)).catch(() => {}); };
  // PC は Gドライブが書くたびに上げるので15秒に1回まで。スマホは手元に書くだけ（送るのは自動同期）なので1秒待つだけ
  const gap = IS_ANDROID ? 1000 : 15000;
  if (now) go(); else if (Date.now() - devCopyAt > gap) devCopyT = setTimeout(go, IS_ANDROID ? 1000 : 0); else devCopyT = setTimeout(go, gap - (Date.now() - devCopyAt));
}
// ほかの端末の写しを合わせる。変わったら保存して、上の数字を描き直す
let devSeen = {};
async function absorbDevices(quiet) {
  if (!api.readDeviceProgress || !S.progress) return false;
  let list; try { list = await api.readDeviceProgress(DEVICE_ID); } catch (e) { return false; }
  let changed = false;
  for (const x of list || []) {
    if (!x || !x.data || devSeen[x.id] === x.mtime) continue;
    devSeen[x.id] = x.mtime;
    const before = JSON.stringify(S.progress);
    S.progress = mergeProgress(S.progress, x.data);
    if (JSON.stringify(S.progress) !== before) changed = true;
  }
  if (!changed) return false;
  setSnap = snapSettings(S.progress);   // 合わせて入った設定を「この端末で変えた」と数えない
  await saveProgress(true); writeDevCopy(true);
  renderHeader(); renderHP(); applySettings();
  if (S.view === 'settings') renderSettings();
  if (!quiet) checkLevel(true);
  return true;
}
function saveProgress(now) {
  clearTimeout(progT);
  if (S.progress) stampSettings(S.progress);
  writeDevCopy();
  const run = () => serial('progress', () => api.writeProgress(S.progress)).catch(e => fileErr(e, '進行データを保存できませんでした'));
  if (now) return run();
  progT = setTimeout(run, 800); return Promise.resolve();
}

/* ---------- toast & dialog ---------- */
let toastT; function toast(msg, ms) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms || 2800); }
const dlg = $('#dlg');
// A close that arrives in the first moments after opening, without anyone pressing a button,
// is treated as spurious: the dialog is shown again. (Seen in Chromium-based views right after showModal.)
const DLG_SETTLE = 400;
function openDlg(html, onBind) {
  dlg.innerHTML = html;
  const token = {}; dlg.__token = token; dlg.__openedAt = performance.now(); dlg.__userClose = false;
  dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeDlg()));
  if (onBind) onBind(dlg);
  if (!dlg.open) dlg.showModal();
  const guard = () => {
    if (dlg.__token !== token || dlg.__userClose || dlg.open) return;
    if (performance.now() - dlg.__openedAt < DLG_SETTLE) { try { dlg.showModal(); } catch (e) {} dlg.addEventListener('close', guard, { once: true }); }
  };
  dlg.addEventListener('close', guard, { once: true });
}
// closing on purpose from code (after a button press, or the back button)
function closeDlg() { dlg.__userClose = true; if (dlg.open) dlg.close(); }
function confirmDlg(title, body, okLabel, okCls, noLabel) {   // okCls・noLabel（1.2.0）：消す確かめでないときの金のボタンと「あとで」
  return new Promise(res => {
    let done = false;
    openDlg(`<div class="dlg"><h3>${esc(title)}</h3><p style="margin:0">${esc(body)}</p><div class="row"><span class="spacer"></span><button class="btn ghost" data-close>${esc(noLabel || 'やめる')}</button><button class="btn ${okCls || 'danger'}" id="dOk">${esc(okLabel)}</button></div></div>`, d => {
      d.querySelector('#dOk').addEventListener('click', () => { done = true; closeDlg(); res(true); });
      const onClose = () => {
        if (done) return;
        if (!dlg.__userClose && performance.now() - dlg.__openedAt < DLG_SETTLE) { d.addEventListener('close', onClose, { once: true }); return; }
        done = true; res(false);
      };
      d.addEventListener('close', onClose, { once: true });
    });
  });
}
async function copyText(text) { try { await api.copy(text); toast('コピーしました（' + fmt(countChars(text)) + '字）'); } catch (e) { toast('コピーできませんでした'); } }

/* ---------- slime / monster renderer ---------- */
const GW = 24, GH = 18;
function slimeColors(id, t) { const s = SLIMES.find(x => x.id === id) || SLIMES[0]; if (!s.rainbow) return s.c; const h = (t / 20) % 360; return [`hsl(${h} 75% 60%)`, `hsl(${h} 90% 88%)`, `hsl(${h} 70% 30%)`]; }
function mix(a, b, k = 0.3) { if (a.startsWith('hsl')) return a; const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join(''); }
// v1.1.28: グラデーションのスライム（天候シリーズ・黄金）は、行ごとに基本の色と影の色を grad の点のあいだで混ぜる
function slimeRow(s, y, base, dark) {
  const g = s && s.grad; if (!g) return [base, dark];
  if (y <= g[0][0]) return [g[0][1], g[0][2]];
  const last = g[g.length - 1]; if (y >= last[0]) return [last[1], last[2]];
  for (let i = 0; i < g.length - 1; i++) { const a = g[i], b = g[i + 1]; if (y >= a[0] && y <= b[0]) { const k = (y - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], k), mix(a[2], b[2], k)]; } }
  return [base, dark];
}
// Every cell edge is rounded to a whole pixel (no canvas scaling), so cells meet without the hairline seams
// that showed up as a mesh while the slime squashed and stretched.
function drawSlime(ctx, W, H, { color, t, hit, dead }) {
  ctx.clearRect(0, 0, W, H);
  const def = SLIMES.find(x => x.id === color);
  const [base, light, dark] = slimeColors(color, t);
  const cell = Math.max(1, Math.floor(Math.min(W / GW, H / GH)));
  const sq = dead ? 0 : (reduceMotion ? 0 : Math.sin(t / 260) * 0.06);
  const sx = 1 + sq, sy = 1 - sq - (dead ? 0.38 : 0);
  const cxp = W / 2 + (hit ? Math.sin(t / 18) * cell * 0.4 : 0), by = H;
  const X = v => Math.round(cxp + (v - GW * cell / 2) * sx), Y = v => Math.round(by + (v - GH * cell) * sy);
  const R = (x, y, w, h) => { const x0 = X(x), y0 = Y(y); ctx.fillRect(x0, y0, Math.max(1, X(x + w) - x0), Math.max(1, Y(y + h) - y0)); };
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cxp, Y(GH * cell - cell * 0.6), GW * cell * 0.42 * sx, cell * 0.9, 0, 0, Math.PI * 2); ctx.fill();
  const cx = 11.5, cy = 12.5;
  const inside = (x, y) => { const dx = (x - cx) / 11.2, dy = y - cy; const ry = dy < 0 ? 10.2 : 4.2; return dx * dx + (dy / ry) * (dy / ry) <= 1 && y <= 16.5; };
  for (let y = 0; y < GH; y++) {
    const [rb, rd] = slimeRow(def, y, base, dark);
    for (let x = 0; x < GW; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      let c = rb;
      if (edge) c = rd; else if (y > cy + 1.5) c = rd; else { const hx = x - (cx - 5), hy = y - (cy - 6); if (hx * hx + hy * hy <= 3.2) c = light; else if (y > cy) c = mix(rb, rd); }
      ctx.fillStyle = c; R(x * cell, y * cell, cell, cell);
    }
  }
  // v1.1.28: 黄金の右の縁の照り（行6〜13、いちばん右のマスの1つ内側）
  if (def && def.rim && !dead) { ctx.fillStyle = def.rim; for (let y = 6; y <= 13; y++) { let mx = -1; for (let x = 0; x < GW; x++) if (inside(x, y)) mx = x; if (mx > 0) R((mx - 1) * cell, y * cell, cell, cell); } }
  // v1.1.28: 星（黎明・夜）
  if (def && def.stars) for (const [x, y, c] of def.stars) { ctx.fillStyle = c; R(x * cell, y * cell, cell, cell); }
  const eyeDark = def && def.grad ? slimeRow(def, Math.round(cy - 2), base, dark)[1] : dark;
  ctx.fillStyle = dead ? eyeDark : '#1b1408';
  const eye = ex => { if (dead) { [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(([a, b]) => R((ex - 1 + a) * cell, (cy - 3 + b) * cell, cell, cell)); } else { R(ex * cell, (cy - 3) * cell, cell, cell * 2); ctx.fillStyle = '#fff'; R(ex * cell, (cy - 3) * cell, cell * 0.5, cell * 0.5); ctx.fillStyle = '#1b1408'; } };
  eye(Math.round(cx - 3.5)); eye(Math.round(cx + 3.5));
  if (!dead) R((cx - 1) * cell, cy * cell, cell * 2, cell * 0.6);
  // v1.1.28: 黄金の十字のきらめき。ときどきチカッと光る（動きを減らす設定のときは光ったまま）
  if (def && def.spk && !dead) def.spk.forEach(([x, y, big], i) => {
    const a = reduceMotion ? 1 : Math.max(0, Math.sin(t / 420 + i * 2.3)) ** 2; if (a < 0.05) return;
    ctx.globalAlpha = a; ctx.fillStyle = '#fffbe6';
    [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([u, v]) => R((x + u) * cell, (y + v) * cell, cell, cell));
    if (big) { ctx.fillStyle = '#f6d77a'; [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([u, v]) => R((x + u) * cell, (y + v) * cell, cell, cell)); }
    ctx.globalAlpha = 1;
  });
  if (hit) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
}
// Pixel art for the monsters (40×30 cells). v1.2.2: ケルピー・三毛クマ・グリフォン・ドラゴンとその倒した姿を描き直し（元データ pc-tools/monster-art/v122/）. One letter per cell; "." is empty. Colours per letter in MON_PAL.
const MON_ART = {
  // v1.1.14: 一角ウサギ (from 鱗雲さん's reference pixel art) and 三毛クマ (after 小松竹さん's three bears) — pc-tools/monster-art/v1114/
  ichikaku: [
    "........................................",
    "........................................",
    "........................................",
    ".....................OOOO...............",
    "....................OWWWO...............",
    "...................OOWWWO...............",
    "..................OWWWWOO...............",
    ".................OWWPPPO................",
    ".................OWWPPO..OOOO...........",
    "........OO......OWWPPPOOOWWWO...........",
    "........OgO.....OWWPOOWWWWWWO...........",
    "........OGgO...OWWWPOWWWPPPOO...........",
    ".........OGGO.OWWWOOWWWPPPOO............",
    "..........OGGOOWWWOWPPPPPOO.............",
    "..........OGGGOWOOWWPPOOO...............",
    "...........OGWWWWWWOPOO.................",
    "..........OWWWWWWWWOO...................",
    ".........OWWWEWWWWO..OOO.O..............",
    "........OWWWWWWWWWO.OWWWOWO.............",
    "........OPWWWWWWWWOOWWWWWWO.............",
    "........OWWWWWWWSSWWWWWWWWWO.OO.........",
    ".........OOWWWWSWWWWWWWWWWWOOWWO........",
    "...........OSSSWWWWWWWWWWWWWOWWO........",
    "...........OSWWWWWWWWSWWWWWWOSSO........",
    "...........OSWWWWWWWSWWWWWWWSOO.........",
    "............OSWWWSSSSWWWWWWWSO..........",
    "............OSOSWSSSSWWWWWWSSO..........",
    "...........OOOOOWSOOSSSSSSSSO...........",
    "...........OWWOWWSO.OOWWWSSOO...........",
    "...........OOOOOOO..OOOOOOOO............"],
  ichikaku_dead: [
    "...........BB.............BB............",
    "..........BLLBB.........BKLL............",
    "..........BLpLLBB......BKLpL............",
    "..........BLpPLLB.....BKLPpL............",
    "..........BLppPLL..y..BLPppK............",
    "...........BLppLLB.YB.KLppKB............",
    "...........BLppPKBByBBKPppB.............",
    "............BppPKKBYBBKPpKB.............",
    ".............BKPPLByBKpPKB..............",
    ".............BBKPKBYYKpKCG..............",
    ".............GCBKLYYLLKBCCB.............",
    "..........BGGCDBLLLLLLKBDCCGGB..........",
    ".........BGCCFBXLXLLLXLXBDDCCGB.........",
    "........BGCDFBKLXLLLLLXLKBDDDCGB........",
    "........BGFDFBLXLXLHLXLXKBDFDDGB........",
    "........BGFDDBJJLLLGLLLJJBDFFFGB........",
    ".........BGFDBBHJLLLKLJHBBDDFGB.........",
    ".........BGFFJJKJJHHHJHJJJBDFGB.........",
    ".........BGFDBKKKKJHJJJKKBBFFGB.........",
    ".........BGFBJKKJKKJJKKKJJBDDGB.........",
    ".........BGFFBBKJKJKKKJHJBBDDGB.........",
    ".........BGFFBBJHHJKKJJHJBCFDGB.........",
    "..........BDFDBBBJHKKHJBBDDDGB..........",
    "..........BGDFFDCBBJHBBBDDDCGB..........",
    "...........BGFFFDBBBBBBDFDFGB...........",
    "...........BGGFDIyyyyyyBFDGGB...........",
    ".............BGGBYYYYYYBGGB.............",
    "..............BBGGDDDDGGBB..............",
    "................BBGDDGBB................",
    "...................BBB.................."],
  mikeguma: [
    "..................D.....................",
    "...........DJJDBJJKJJJ..................",
    "..........JJJBBJJJJJIBB.................",
    "......DB.HJJDFFFJJJJJJJD................",
    ".....GJJDIFFFCCFBJJJJIDDDD..............",
    ".....JBJFFFFFBBFBJJJIDDDDD..............",
    ".....BJJFGDDDDCFJJJJJJJDDDDBB...........",
    "....BJJFBBBDDDBBJJJJJAADDDDFJII.........",
    "...BGGJIAKDDDDDBBJJIJBDDCCFFFJJII.......",
    "...BBAJJJHDDDDDDBBJJIJBDDFFFFJJJJG......",
    "...DJHDBIJJCFFDAJJJJJIBDDDBFFFJJJB......",
    "....BGBBBHJFFCBBJJJJJBDDDDDFFJFJJJJ.....",
    "......BCEHJJFFFJJJJIJBDDDDBJIFJJJIJD....",
    "......JEIIJJJJJJJJJJBDDFDDAJJJJJJJDD....",
    ".....IBEKJJJJJJJJJJDBDFFFCAJJJJIJJDDD...",
    "....BJJJJJIIIJJJJJBBDFFFFFFJJJJIJDDDD...",
    ".....DJJIHJHJIJJJBDDDFFCFCFBJJIJBDDDA...",
    ".....BBJJIJJJJJJBDDDDFCFFFFAJJJJFFFDB...",
    ".....BCJJJJJIJJBBDDDDFFFFCFFIIJFFFFFF...",
    "....DFFFBJJJJJBIBDDBFFFFFFBAIIFFFFFFFB..",
    "....FFFFFBJJJIBIBDBJFJKJJFFBIIBFFFFFB...",
    "...CADFFDDBJIIIIIDBJJJJJJIFBBBDFFFFFC...",
    "....DDDDDDDBBIIIIBJJJJJIJJBBBDDFFFFCCB..",
    "....DDDDDDDB.IBIIBJJJIJJJJB..DDDBCFCCB..",
    "...BDDDDBBD......JIJIIJJJAB..BDBBBBCCC..",
    "..BDDDDDBB.......GJJJJJIJB......BBBCCC..",
    "DJBJBADDA.......BJJJJJJJBBB.....DBDBCCB.",
    "JJJJJJBD.......BJABJBBJJB.....BJAJBJBDB.",
    "JBJDJBBA.......JBJBJBJBJ......DCBBABBB..",
    "...............B.B.BD..................."],
  mikeguma_dead: [
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    ".O.O........OOOO........OOOO........O.O.",
    "OyOyO......OOwOwO......OwOwOO......OgOgO",
    "OyyZOO....OOOwwVOO....OOVwVOOO....OOHgHO",
    "OyZOOyO..OyOOwVOOwO..OwOOwVOOgO..OgOOgHO",
    "OZZOyZO..OyyOVVOwVO..OwwOwVOgHO..OggOgHO",
    ".OZOyYyOOyYZOOVOwWwOOwWVOVOOgGgOOgGHOHO.",
    "..OyYYYyyYYYyOOwVWWwwWWWwOOgGHGggGGGgO..",
    "...OyYYYYYYYZO.OwWWVWWWWVO.OgGGGHGGGHO..",
    "...OyKYYYYKYZO.OwKWWWWKWVO.OgKGGGGKGHO..",
    "...OyYYYYYYYZO.OwWWWWWWWVO.OgGGGGGGGHO..",
    "...OyYYKKYYYZO.OwWWKKWWWVO.OgGGKKGGGHO..",
    "...OyYKRRKYYZO.OwWKRRKWWVO.OgGKRRKGGHO..",
    "...OyYKRRKYYZO.OwWKRRKWWVO.OgGKRRKGGHO..",
    "...OyYKPPKYZZO.OwWKPPKWWVO.OgGKPPKGGHO..",
    "...OyYYKKYYYZO.OwWWKKWWWVO.OgGGKKGGGHO..",
    "...OyYYYYYYYZO.OwVWWWWWWVO.OgGGGGGGGHO..",
    "...OyYYZYYYYZO.OwWWWVWWWVO.OgGGGGHGGHO..",
    "...OyYYYYYZYzO.OwWWWWWWVvO.OgGGGGGGGhO..",
    "...OyZZZZZZZzO.OwVVVVVVVvO.OgHHHHHHHhO..",
    "...OyZzOOyZzO..OwVvOOwVvO..OgHhOOgHhO...",
    "...OyZzOOyZzO..OwVvOOwVvO..OgHhOOgHhO...",
    "...OzOzOOzOzO..OvOvOOvOvO..OhOhOOhOhO..."],
  kelpie: [
    ".......C................................",
    ".......CC...............................",
    ".....NCNBGGGG...........................",
    ".....GIFNCPPGG..........................",
    "....LIDNJGDDDPGG........................",
    "...LCRQMKPPGGDG.........................",
    "....CRAKKKFPGIGG........................",
    "....RNNMMJNDDLDD.G......................",
    "...RNNNNCJNPPDPG........................",
    "..BFNNAAJJNPDGDPG.......................",
    "..BNA..AHJNDCLDIDG......................",
    ".......CJNKJDPDDIDGG....................",
    ".......DMNKKNDPDDPP..DQQFFF.............",
    "......FCNKKQKDPIDDDPQNMQQQFIG...........",
    ".....IGCNKQMKIDDPJJIPMMMMKMDIG..........",
    ".....I.QNKQMMPJHPPJKGQQMMMFFDLG.........",
    ".....ICQKQQMMIKKJDKKKMMQMMFFFFLG........",
    "......CMKKMQMCKKKKKKNMMMMM.BFFFL........",
    ".......MHQMMMHHHHHHHQNMMQM...BFG........",
    ".......CHFQMMHHHHHHBBQQMMB....BID.......",
    ".......BFBQMMBBHA.BFFBQMM.....BFICC.....",
    ".......BHFAMM.....AGGFAMMB....CIIIILC...",
    "........HH.QN......AHH.BMMB..CIIILIILC..",
    "........HA.QMB......HGA.MM...LIILBCLLC..",
    ".......BHA.BN.......HH..MB...LLL....BC..",
    ".......BM..BN.......HA..QN...LB.........",
    ".......NM..BN......AJ...QN...B..........",
    ".......NA..RA......MJ...RM..............",
    "......JDA.AFA.....ADA..ADA..............",
    "......AA..AAA.....AA...AA..............."],
  griffin: [
    "........................................",
    "...................................CCC..",
    ".........................C..CCLLLKKKKKB.",
    "....................CCCMMGLLLLLKKKKKB...",
    "..........C.......CMMMMMHLLLLLKKKBBB....",
    ".......M.CM......MMMMLLHKLLGLBBBBBBBBBBB",
    "....BMMLMMLB....MMMLMMMMIKIIKFGGDDGGGGB.",
    "...MMMMMLKLB...MMMLKMIIIKKKKKDDGGGGGGB..",
    "..CMMAMMMMB...CMMLKLLHKKKKKDGGGGGBBB....",
    ".BJJBMMMMMM...CMLKLLLHIIGFFBBBBDDDGB....",
    ".KJJMMMMMMKLL.CLMKLLHIKKKKKDDDDGGGGG....",
    ".JBJLLLMMMMB...MMKLGIIHKKBBGGGGGGGB.....",
    "....BKLLMMKLB.CMKLHHKKKKBBDDBBDB........",
    "....CLMMMKKLLBMMKLHIIIKABCGGGGGGB.......",
    "...CLLMMMMLKBMMKLGHKKKBBDFFBBGGB........",
    "...MLMLMLMLHMMKLLGIIBBDDDBFFB...........",
    "...MMMMMLMLLMKLFGIIIBBDDF.BBB...........",
    "..BBMLMMMMMLLKFHHIIBDD.BB...............",
    "...MLMLMMLMMDDGHIIBIABIBB...............",
    "...MMMMMLLMGIIDCGIIIIIDGII..............",
    "...BMLLMLMHLIIGIIIIIIII.BGB....BBC......",
    "....MLLLLMHLIIIIIGIIIII..BI....HFDA.....",
    "....BBKLKKMMLGGGGBIIIIIB..IB..BFDD......",
    ".....BKLGMMKKLBBGGBIIIIB..BI..BDDB......",
    ".....BIHGBKKLB.BGGBBIIIIB..BIIIBB.......",
    "......JJB.JJBB..AGG..BIII...BBB.........",
    "......JA..JJ.....GGB...IIB..............",
    ".....AJ...JJ.....HA....BIB..............",
    "...AJJJB.JJJB..BHHA...BJJI..............",
    "...AAA..BAJA...AAA....BABB.............."],
  dragon: [
    "............K....AB.......FE............",
    "........K..K.....ADC.....DCBA...........",
    ".......KJ.KK.....ADF....FACDA...........",
    ".....FKJ.KK......ACFD..FBCDDDB..ED......",
    ".....KKBKK.......ACFDEGBCDDDEDEDABA.....",
    ".....KJKKDHHE....ACFEIDCDDDEGGDACDC.....",
    "...DHIIKHIHBA....ACFIDCDDDFGGCBDDDDB....",
    "..FIGFDGIFDEFH...BCIIADDEFFBBCDDDDDDB...",
    "DIIIDLHIGFFDAAA..BCIDCDFFCADDDDDDDDDD...",
    "DEIIGGGGEDDFGC..ABCHADEFBCDDDDEFGGFFEA..",
    "DGFDDDDDFEGFDG..ABCHAEFBDDDDDFGGFDA..A..",
    ".CA...ADKHGIBA..AAFHCFBCDEFFGGGFB.......",
    ".......AKKFIFF..ABHFCEBEFDFFGGGA........",
    ".......AKKJIFCB.AFIBDCEDBAAACFGA........",
    ".......HKKFIGC..EIDCDDCCDDEEDBDD......IA",
    ".......HKKHIIGBFIFBDBBDDEEEE...A.....HFA",
    ".......HKKJGIIGIEBDBADFEDADD........EGDB",
    ".......JKKJEGIIDBDBAFGIGHDAA.........DDA",
    ".......DJKKHFIIGEDIIIIIIIIICA.......AID.",
    "........JKKJGIIIIIIGGFIIIGGGH.......FIC.",
    "........JKKKGIIIDGGHDCIIIIFGII.....HIGB.",
    "........AJKJFGIIDJKKKHGIIIDFGIIIHHIIID..",
    ".........FKKHFIIGHKKJJDIIICCEGIIIIGGDA..",
    ".........BCHJDGIGCFFBBBGIIFABDFFGFDB....",
    ".........BDCAAFIF..ADDADEGIF..BCBA......",
    ".........CFB..FID...ACD..BGID...........",
    ".........EFA..HFB....BDA..DID...........",
    "........EGD..EIF.....DD...FIG...........",
    ".......KJJB.JJJE...JJKD..JJJIA..........",
    ".......DD..DJKEB...DBE...KFKC..........."],
  kelpie_dead: [
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    ".............NN.........................",
    "............NN......NN..................",
    "...........NN......NNN..................",
    "...........NNN....NN....................",
    "............NNN...NN....................",
    ".............NN.....NN..................",
    "............NN......NN..................",
    "............N......NN...................",
    "..AAA........JJJJA......................",
    ".APPPA....AJJJJJFIF.....................",
    ".PPPPA...AJJPPPDJJIIIIA........ALL......",
    ".PMPPPA.AFJPPIIDJJJDJJJJ........ALA.....",
    ".APPPPPPNFJIIIIJJIFJJJFFJA...LL..ALA....",
    ".PPPMMMNNFJFJJJFFFFJJFDDDFA.NLGGALLA.A..",
    "APPMMMMMFFFFDJFFFFFFFDIIIFCA..AGLLB.ANA.",
    ".AMMA.AACFFCFFFFFCDDDFICCAAAABGNLBBBNN..",
    "..AA..ACFFCCFFFFCCDFFFCCANLGGNLBBGGGGA..",
    "......ACCFCCCFFCCCFFCCCALLBGGNNBGBBGAA..",
    "...PPHHAAACCCCCCCCCCCAAABBBLLBGLLLBBHKP.",
    "..APPHHAAAAACCCCAACCAAAGGGNLBBGBBBLBHHP.",
    "..APPPKKAAAAAAAAAAAAAAGBBLLBBGGBBBBBPPK.",
    "..AKKPPPPPPPPPPPPPPPPPBPPPPPPPPPPPPPKK..",
    "...AKKKKKKKKKPPPPPPPPPPPKKKKKKKKKKKKKA..",
    ".....AAAKKKKKKKKKKKKKKKKKKKKKKKKKKAA....",
    "........AQQQQQQQQQQQQQQQQQQQQQQQQA......"],
  griffin_dead: [
    "..............JJJJ......................",
    ".............JJGJ.......................",
    "..........GGJJGJ........................",
    "........G.GJGJJJ........................",
    ".......FGGFJJJJ.........H..AB...........",
    ".......FGGDJ.............GBBABA.........",
    "......GCJDDDD............AAFBBBB........",
    "......DJCDD................BADDBB.......",
    ".....AAAC...........JJ.....B.AAAA.......",
    "....FB............JJJJ........A.........",
    "..................JJJA..................",
    "................JJJHH..............JJ...",
    "...............JJJHH............I.JJ....",
    ".............IIHDHH...........HIHJJJ....",
    "................G............BGJDFH.....",
    "...........................HICCDDD......",
    "......JJ......................DD........",
    "......JJJJ..............................",
    ".......JGJI.............................",
    ".......JJJIG.........BBBBA..............",
    ".........AGBB.....BBBBFAA...............",
    "................GGGGFAAA................",
    "..................AAAAA....GJJJB........",
    "...JJ.......................JJJJJ.......",
    "...JJJ.......................JJJJJD.....",
    "...AJJJJF.....................IJHJD.....",
    "....BJGGF.C....................AADJD....",
    "....JAACJJC.......................CH....",
    "......DDDBACC.......................G...",
    "........B.C............................."],
  dragon_dead: [
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    "........................................",
    ".........T.............EGFDD............",
    "......................FHEDDD............",
    "......T............EHHGDDEEE............",
    ".....TTT..........GIGCDEEEFFHHHH........",
    "......T...T.....CGHFCEEEGIIGGGDBB.......",
    "..T...........DEEIDCEEGHGDCCDDEEEC......",
    ".TTT..........DEFGDEGHFDCEEEEEEFFFD.....",
    "..T.......M....BGEEGECDEEEFFFGGGGGGF....",
    ".......M.M...GBCICGECEFFGGGHHHFBBBBC....",
    ".......JEJGDFDCHFEDEEDDDGGGHHGCG........",
    "......J.JDEHIGGHBCCEEGFEDDEEGGEHIG......",
    "...IIIJFJGDFHIIEFGHHHGEIIHFCCEEHHIH.....",
    ".EIAIAIIGDDGGHGGIHEHHFEIIIHFDCGIGHIICGG.",
    "FHIIAIHDEHEJIDDFIIFIJJGGIHHGHGEIJFGGDCID",
    "EHHAIAGGGCIIIIIIHHEIIIDBFIGHHHD.DEGEDIIE",
    ".EC.BJJGC..IIJDDED......GJJGDD.EGIIIIIG.",
    "................................BBEEED.."]
};
const MON_PAL = {"kelpie": {"H": "#297095", "N": "#5ba6cd", "I": "#3f9377", "D": "#1b5263", "G": "#2b7c65", "C": "#0d465e", "J": "#327ba4", "K": "#3f8db7", "B": "#14374a", "Q": "#7fc1df", "P": "#84c096", "L": "#55a988", "A": "#103142", "R": "#b7e0f0", "F": "#1d5c77", "M": "#4c99c1"}, "griffin": {"F": "#784e37", "D": "#613f2f", "J": "#eeb64e", "G": "#8f5d3e", "K": "#dab086", "M": "#fcefda", "L": "#e8ccaf", "A": "#3d271d", "C": "#4d3326", "I": "#c38a52", "B": "#442c21", "H": "#a8744b"}, "dragon": {"A": "#4a1011", "B": "#551415", "C": "#611719", "D": "#751d1f", "E": "#812123", "F": "#8c2927", "G": "#a82f2d", "H": "#a03830", "I": "#ba3834", "J": "#ab5140", "K": "#d29a6b", "L": "#e2b458"}, "kelpie_dead": {"N": "#c5c0a1", "D": "#7d3016", "A": "#311a0f", "P": "#efe0c8", "I": "#c6692d", "M": "#c89e6f", "L": "#93c775", "J": "#db833f", "C": "#6f2a14", "H": "#75675a", "B": "#2e403a", "G": "#3c885f", "F": "#a94a1f", "K": "#a49284", "Q": "#564c45"}, "griffin_dead": {"J": "#f3dfc6", "D": "#c49265", "I": "#edd5b9", "H": "#e5c6a6", "G": "#dcb791", "A": "#6f4a36", "K": "#f6e3cc", "C": "#ad7b55", "B": "#926346", "F": "#d2a67c"}, "dragon_dead": {"A": "#351010", "B": "#4d1112", "C": "#581415", "D": "#62181a", "E": "#761d20", "F": "#812124", "G": "#8d2926", "H": "#ab312e", "I": "#b23a34", "J": "#c8875f", "T": "#ecc860", "M": "#e8c6a6"}};
// v1.2.2: the defeated griffin and dragon have their own colours now (they used to borrow the living ones)
MON_PAL.ichikaku = {"O": "#3e2a27", "W": "#f4e6d6", "S": "#b39b90", "P": "#d48785", "p": "#dc9696", "G": "#c4923c", "g": "#fade96", "E": "#7a1a1e", "X": "#3e2a27"};
MON_PAL.ichikaku_dead = {"D": "#6e4634", "H": "#d0a093", "A": "#37221b", "K": "#f5e4d3", "C": "#5f3e30", "J": "#dac1b0", "B": "#483027", "L": "#f8e9da", "F": "#7e5139", "I": "#e8bb72", "G": "#bf8759", "M": "#fdf6e8", "X": "#b5382c", "Y": "#c4923c", "y": "#fade96", "P": "#d48785", "p": "#e6a3a0"};  // v1.2.3: 剥製
MON_PAL.mikeguma = {"A": "#291f19", "B": "#443e40", "C": "#6c5d2a", "D": "#615e5d", "E": "#b63c32", "F": "#a79333", "G": "#84807e", "H": "#a9a094", "I": "#dbcdb1", "J": "#f6eddc", "K": "#faf5e7"};
MON_PAL.mikeguma_dead = {"O": "#291f19", "K": "#24140e", "R": "#b63c32", "P": "#f09aa2", "Y": "#a79333", "y": "#c2ad4c", "Z": "#867a2a", "z": "#6c5d2a", "W": "#f6eddc", "w": "#fffaf0", "V": "#dbcdb1", "v": "#c5b9a0", "G": "#615e5d", "g": "#84807e", "H": "#4f4b4b", "h": "#443e40"};
MON_PAL.dragon['0'] = '#2c0a0b';   // v1.2.5: 打ち下ろした翼のふち
// v1.2.7: 夢魔・サキュバス。起きている姿・ふて寝（棲みつきポイントが足りないとき）・倒した姿（読書）。元データ pc-tools/monster-art/succubus/
MON_ART.succubus = [".....................AA....AA...........", "....................ADA.....ADAA........", "...................ADA..AAA..ADBA.......", "...................ABAANLLNNAADDA.......", "..............AAA..ABBLLNGGLLABBA.......", "...........AAADHA..AABLLGKKGLLAA..AA....", ".........AADDDAA....ALNGJKKKGLLA..ADAA..", ".......AADDBBAA....ALNLJKKKKKLLA..ABDDA.", "......ADBAEEEBA...ALNLGBKKAAAABAAAACBDDA", ".....ADAEEEEADAA..ALGAAAJKPEKAKJADEECBDA", "....ADAEEECAEEDDAA.ALGPEJKKMKAGLAAEEBEBA", "...ADAEEECABEIEEDDAALGJKKKEIKALLAAEEAEEA", "..ADAAAAEEABEEEECCALLGAAAKKJAGLLAEEBAEEA", "..AA....AEABEEECECALAADBAAKJKGLLAEEABEEA", "........AAABEAAAEEALLDBAAJKJKKLLLAABEAAA", "..........AAA..AALLADAKKJKKKMKAGLA.ABEA.", "....AAA.....AAAALLADAKMKKFKKKMKALA..AA..", "...AEIIAA..ADDDAAGADAKKKKJKKKMKAGLA.....", "..AEIEA.A.ADDDDDAABAAAAKJKKAAAKAGLA.....", "...AEA..A.ADDHDDDAAADDBAEIADBAKAGLA.....", "...AA..A.ADDHDABDDAKAABAEEABBADAGLA.....", "......A..ADHDABDBAKJADDBAABBAADBALLA....", ".....A..ADDHDABBAKKJJADBABAJJADDAGLA....", ".....A..ADHDAAAAAJJFFABAAAKKJAADBALA....", "......AADHDABDHHDDDAAAAAJMKKJAGADBA.....", ".....AAADHDABDDDHHDDAAKKKJKKJAGADBAA....", "...AADBADDBAAABBDDDDDAKKKKKJAAAAADDHAA..", ".AADDBAADDBAA.AABBDDAKKKKKJAA....AABBDAA", "ADDBAAADDAAA....AAAAKKKKJJAA.......AAAAA", "AAA.A.AAA..A........AAAAAAA............."];
MON_ART.succubus_sleep = ["........................................", "........................................", "........................................", "........................................", "........................................", "........................................", "..........................LLLL..........", "............................L...........", "..............AAAAA........L............", "...........AAAAKKKAAA.....LLLL..........", "........AAAAKKKKKKGGGAAA................", ".......AMMGFKKGFGGFKGKKFAAA.............", "......AMMGGKKFGGGKKKGFGGGGAA............", ".....AMMMFKFGGGGGKGGFGGGGFFAA...........", "...AAMMMFKKGGGGGGGGFGFGGFFFFAA..........", "..AMMMMMFKGGGGGGGGGGGGKKFKKFFA..........", ".AMMAMMFGGGGGGGGGGGGGFKFKFFKFFA.........", "AMMAMMLFGGGGGGGGGGGFGFKFFFKFFFAA........", "AMMAMMFFGGGGGGGGGGGGFFFKFKFFFGFA........", "ALLMMLFFGGGCCCFFFGFFFGFFKFFFFFCCA.......", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCTTT.....", "..AAMLFCCCCCCCCCCCCCCCCCCCCCCCCA...T....", ".AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA....T...", ".AJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ....T...", "...AJAA.....................AJHA.....T..", "...AAA......................AAAA....I.I.", "...................................IIIII", "....................................III.", ".....................................I..", "........................................"];
MON_ART.succubus_dead = ["..............AAA.....AAAA..............", ".............AFHA......AFFA.............", "............AHFA..AAAA..AFBA............", "...........AFBAVAATTPPAAVABFA...........", "...........AFBAATPPPPPPTAABFA...........", "...........ABBBPTTPPPIITPPBBA...........", "............AAPTTPPIIIIPPPAA............", "............APTPPIPPPIMIPPPA............", "...........APTTIPTPPIMQMIITPA...........", "...........APPPTPPPIMRQQQMIPAAAAA.......", "...........APTTPPPIMQQQBAAMIPAQQMA......", ".....AA...APTPPIPIMQQQBAQQQPQMMAVAA.....", "...AAFA...APPIPIIBQQQQQQQQTBMAIAVAFAA...", "..AFBBA..APPIPIMQQBBQAAAATUTAPPAVABBFA..", ".AFGJBA..APIIAAAAAAQAGDUUATAIPPAVABJGFA.", ".ABGGAFAAAPPPAUUDGAAAQQQQAMPIPAAAFAGGBA.", "AFGJGGBAPPIIPARQQMAQAAAAAAIPPIPPABGGJGFA", "AGGGDBATPPAPPIAAAAAMQQQMJQAIPAPPTABDGGGA", "AGGGBAPPAAAAPPIMMJMQQDQQQQAIPAAAPPABGGGA", "AABBGAAAKSSAAPPAQQQQQJQQQMAPASSKAAAGBBAA", "...AAPASSKSKSSAAAAMQQQQMAASSKSKSSAPAA...", "...APPANLECSSKSSSAAAAMAASSKSSCELNAPPA...", "...APPALCCCECSSKSSAAAASSKSSCECCCLAPPA...", "..APAAACCCCCEEEESSSSSSSSEEEECCCCCAAAPA..", "..APAFFFACCCCCCEEEEEEEEECJJCJJCAFFFAPA..", "..AIAFAAACCCCCCCEALNNLAEJJJJJJJAAAFAIA..", "..APAFFFAACCCCCCEAECCEAECJJJJJCAFFFAPA..", "..APPAFFAACCCCCCCAECCEACCCJJJCCAFFAPPA..", ".ATPABAFALLCCCCCCALNNLACCCCJCCLAFABAPTA.", "..AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.."];
MON_PAL.succubus = {"A": "#220f2b", "B": "#46204e", "C": "#882049", "D": "#763379", "E": "#cf305d", "F": "#c4566a", "G": "#a05ca9", "H": "#b253a0", "I": "#ff5277", "J": "#ed8b85", "K": "#ffc1a3", "L": "#dda1e5", "M": "#ffe1c7", "N": "#ffe0ff", "P": "#fff8ff"};
MON_PAL.succubus_sleep = {"L": "#ddb1d2", "H": "#a55f5f", "A": "#1d0d23", "I": "#fa2c55", "C": "#89214d", "F": "#b12956", "M": "#fcf1e4", "B": "#491f3b", "D": "#a9234e", "J": "#eea269", "K": "#fa77a0", "G": "#b32a57", "T": "#7a4378"};
MON_PAL.succubus_dead = {"A": "#220f2b", "B": "#46204e", "C": "#641838", "D": "#882049", "E": "#952344", "F": "#763379", "G": "#cf305d", "H": "#b253a0", "I": "#a05ca9", "J": "#ff5277", "K": "#d29482", "L": "#eea954", "M": "#ed8b85", "N": "#ffde84", "P": "#dda1e5", "Q": "#ffc1a3", "R": "#ffe1c7", "S": "#ffefcf", "T": "#ffe0ff", "U": "#fff8ff", "V": "#fbf6fa"};
// v1.2.5: モンスターの動き（パラパラ漫画）。seq の [コマの名前, 長さ（1/1000秒）] を順に繰り返す。'n' は MON_ART の絵そのまま、ほかは frames の絵。
// 中身は pc-tools/monster-art/v125/apply.py が書き込む（手で直さず、anim.json を直して入れ直す）。
const MON_ANIM = /*MON_ANIM>*/{
  dragon: { seq: [["n",900],["low",900],["n",700],["blink",130],["n",300],["low",900],["n",800],["low",800],["n",260],["w1",90],["w2",80],["w3",80],["w4",170],["w3",80],["w2",80],["w1",90],["n",110],["w1",90],["w2",80],["w3",80],["w4",170],["w3",80],["w2",80],["w1",90],["n",900],["low",900],["n",500],["blink",130],["n",120],["blink",120],["n",600],["low",900]], frames: {
    low: ["........................................","............K...........................","........K..K............................",".......KJ.KK............................",".....FKJ.KK........AB.......FE..........",".....KKBKK.........ADC.....DCBA.........",".....KJKKDHHE......ADF....FACDA.........","...DHIIKHIHBA......ACFDEGBCDDEDEDABA....","..FIGFDGIFDEFH.....ACFIDCDDDEGGDACDC....","DIIIDLHIGFFDAAA...ACFIDCDDDFGGCBDDDDB...","DEIIGGGGEDDFGC....BCIIADDEFFBBCDDDDDDB..","DGFDDDDDFEGFDG...ABCHADEFBCDDDDEFGGFFA..",".CA...ADKHGIBA...ABCHAEFBDDDDDFGFDA..A..",".......AKKFIFF...AAFHCFBCEFFGGGFB.......",".......AKKJIFCB..ABFCEBEFDFFGGGA........",".......HKKFIGC..EIDCDDCCDDEEDBDD......IA",".......HKKHIIGBFIFBDBBDDEEEE...A.....HFA",".......HKKJGIIGIEBDBADFEDADD........EGDB",".......JKKJEGIIDBDBAFGIGHDAA........AIDA","........JKKJGIIIIIIGGFIIIGGGH.......FIC.","........JKKKGIIIDGGHDCIIIIFGII.....HIGB.","........AJKJFGIIDJKKKHGIIIDFGIIIHHIIID..",".........FKKHFIIGHKKJJDIIICCEGIIIIGGDA..",".........BCHJDGIGCFFBBBGIIFABDFFGFDB....",".........BDCAAFIF..ADDADEGIF..BCBA......",".........CFB..FID...ACD..BGID...........",".........EFA..HFB....BDA..DID...........","........EGD..EIF.....DD...FIG...........",".......KJJB.JJJE...JJKD..JJJIA..........",".......DD..DJKEB...DBE...KFKC..........."],
    blink: ["............K....AB.......FE............","........K..K.....ADC.....DCBA...........",".......KJ.KK.....ADF....FACDA...........",".....FKJ.KK......ACFD..FBCDDDB..ED......",".....KKBKK.......ACFDEGBCDDDEDEDABA.....",".....KJKKDHHE....ACFEIDCDDDEGGDACDC.....","...DHIIKHIHBA....ACFIDCDDDFGGCBDDDDB....","..FIGFDGIFDEFH...BCIIADDEFFBBCDDDDDDB...","DIIIDCHIGFFDAAA..BCIDCDFFCADDDDDDDDDD...","DEIIGGGGEDDFGC..ABCHADEFBCDDDDEFGGFFEA..","DGFDDDDDFEGFDG..ABCHAEFBDDDDDFGGFDA..A..",".CA...ADKHGIBA..AAFHCFBCDEFFGGGFB.......",".......AKKFIFF..ABHFCEBEFDFFGGGA........",".......AKKJIFCB.AFIBDCEDBAAACFGA........",".......HKKFIGC..EIDCDDCCDDEEDBDD......IA",".......HKKHIIGBFIFBDBBDDEEEE...A.....HFA",".......HKKJGIIGIEBDBADFEDADD........EGDB",".......JKKJEGIIDBDBAFGIGHDAA.........DDA",".......DJKKHFIIGEDIIIIIIIIICA.......AID.","........JKKJGIIIIIIGGFIIIGGGH.......FIC.","........JKKKGIIIDGGHDCIIIIFGII.....HIGB.","........AJKJFGIIDJKKKHGIIIDFGIIIHHIIID..",".........FKKHFIIGHKKJJDIIICCEGIIIIGGDA..",".........BCHJDGIGCFFBBBGIIFABDFFGFDB....",".........BDCAAFIF..ADDADEGIF..BCBA......",".........CFB..FID...ACD..BGID...........",".........EFA..HFB....BDA..DID...........","........EGD..EIF.....DD...FIG...........",".......KJJB.JJJE...JJKD..JJJIA..........",".......DD..DJKEB...DBE...KFKC..........."],
    w1: ["............K...........................","........K..K............................",".......KJ.KK............................",".....FKJ.KK........AB.......FE..........",".....KKBKK.........ADC.....DCBA.........",".....KJKKDHHE......ADF....FACDA.........","...DHIIKHIHBA......ACFDEGBCDDEDEDABA....","..FIGFDGIFDEFH.....ACFIDCDDDEGGDACDC....","DIIIDLHIGFFDAAA...ACFIDCDDDFGGCBDDDDB...","DEIIGGGGEDDFGC....BCIIADDEFFBBCDDDDDDB..","DGFDDDDDFEGFDG...ABCHADEFBCDDDDEFGGFFA..",".CA...ADKHGIBA...ABCHAEFBDDDDDFGFDA..A..",".......AKKFIFF...AAFHCFBCEFFGGGFB.......",".......AKKJIFCB..ABFCEBEFDFFGGGA........",".......HKKFIGC..EIDCDDCCDDEEDBDD......IA",".......HKKHIIGBFIFBDBBDDEEEE...A.....HFA",".......HKKJGIIGIEBDBADFEDADD........EGDB",".......JKKJEGIIDBDBAFGIGHDAA.........DDA",".......DJKKHFIIGEDIIIIIIIIICA.......AID.","........JKKJGIIIIIIGGFIIIGGGH.......FIC.","........JKKKGIIIDGGHDCIIIIFGII.....HIGB.","........AJKJFGIIDJKKKHGIIIDFGIIIHHIIID..",".........FKKHFIIGHKKJJDIIICCEGIIIIGGDA..",".........BCHJDGIGCFFBBBGIIFABDFFGFDB....",".........BDCAAFIF..ADDADEGIF..BCBA......",".........CFB..FID...ACD..BGID...........",".........EFA..HFB....BDA..DID...........","........EGD..EIF.....DD...FIG...........",".......KJJB.JJJE...JJKD..JJJIA..........",".......DD..DJKEB...DBE...KFKC..........."],
    w2: ["............K...........................","........K..K............................",".......KJ.KK............................",".....FKJ.KK.............................",".....KKBKK..............................",".....KJKKDHHE...........................","...DHIIKHIHBA...........................","..FIGFDGIFDEFH..........................","DIIIDLHIGFFDAAA.......AB......FE........","DEIIGGGGEDDFGC........DF....FACDA.......","DGFDDDDDFEGFDG.......ACFDGBCDDDED..E....",".CA...ADKHGIBA......ACFIDCDDDGGCBACDC...",".......AKKFIFF......BIDCDFFCADDDDDDDDB..",".......AKKJIFCB...ABCHAEBDDDDDFEFGGFEA..",".......HKKFIGC...ABHFCEBEFDFGGGFB.....IA",".......HKKHIIGBF.EIDDDCCDDEEDBG......HFA",".......HKKJGIIGIEBDBADFDADD...A.....EGDB",".......JKKJEGIIDBDBAFGIGHDAA.........DDA",".......DJKKHFIIGEDIIIIIIIIICA.......AID.","........JKKJGIIIIIIGGFIIIGGGH.......FIC.","........JKKKGIIIDGGHDCIIIIFGII.....HIGB.","........AJKJFGIIDJKKKHGIIIDFGIIIHHIIID..",".........FKKHFIIGHKKJJDIIICCEGIIIIGGDA..",".........BCHJDGIGCFFBBBGIIFABDFFGFDB....",".........BDCAAFIF..ADDADEGIF..BCBA......",".........CFB..FID...ACD..BGID...........",".........EFA..HFB....BDA..DID...........","........EGD..EIF.....DD...FIG...........",".......KJJB.JJJE...JJKD..JJJIA..........",".......DD..DJKEB...DBE...KFKC..........."],
    w3: ["........................................","............K...........................","........K..K............................",".......KJ.KK............................",".....FKJ.KK.............................",".....KKBKK..............................",".....KJKKDHHE...........................","...DHIIKHIHBA...........................","..FIGFDGIFDEFH..........................","DIIIDLHIGFFDAAA.........................","DEIIGGGGEDDFGC..........................","DGFDDDDDFEGFDG..........................",".CA...ADKHGIBA..........................",".......AKKFIFF..........ADF.....DF......",".......AKKJIFCB.......ACFEIDBCDDDED.ED..",".......HKKFIGC......ABCACDFFCABBCDDDDBIA",".......HKKHIIGBF..ABHFCEEFEFFGGGGFDA.HFA",".......HKKJGIIGIEBDBABDDEEE.BDD.....EGDB",".......JKKJEGIIDBDBAFGIGHDAA........AIDA","........JKKJGIIIIIIGGFIIIGGGH.......FIC.","........JKKKGIIIDGGHDCIIIIFGII.....HIGB.","........AJKJFGIIDJKKKHGIIIDFGIIIHHIIID..",".........FKKHFIIGHKKJJDIIICCEGIIIIGGDA..",".........BCHJDGIGCFFBBBGIIFABDFFGFDB....",".........BDCAAFIF..ADDADEGIF..BCBA......",".........CFB..FID...ACD..BGID...........",".........EFA..HFB....BDA..DID...........","........EGD..EIF.....DD...FIG...........",".......KJJB.JJJE...JJKD..JJJIA..........",".......DD..DJKEB...DBE...KFKC..........."],
    w4: ["........................................","............K...........................","........K..K............................",".......KJ.KK............................",".....FKJ.KK.............................",".....KKBKK..............................",".....KJKKDHHE...........................","...DHIIKHIHBA...........................","..FIGFDGIFDEFH..........................","DIIIDLHIGFFDAAA.........................","DEIIGGGGEDDFGC..........................","DGFDDDDDFEGFDG..........................",".CA...ADKHGIBA..........................",".......AKKFIFF..........................",".......AKKJIFCB.........................",".......HKKFIGC........................IA",".......HKKHIIGBF.....................HFA",".......HKKJGIIGIEBDBDFEDDD..........EGDB",".......JKKJEGIID0IDCDDDEEE00........AIDA","........JKKJGIII0AIBDCDBAACFGA......FIC.","........JKKKGIII0AAHCFBDEFFGGA.....HIGB.","........AJKJFGII0ABCAEFBDDDDGGFD00A0ID..",".........FKKHFIIG0BCICDFFADDDDDDDEA0DA..",".........BCHJDGIG0ACFICDEFBBCDDDDB0B....",".........BDCAAFIF..CFEICDDDGGDADC0......",".........CFB..FID..AFD0.BCDDBEDBA.......",".........EFA..HFB..AD0DA.ACD0...........","........EGD..EIF...ABDD...FEG...........",".......KJJB.JJJE...JJKD..JJJIA..........",".......DD..DJKEB...DBE...KFKC..........."] } },
  griffin: { seq: [["n",900],["low",900],["n",500],["tail",220],["n",220],["tail",220],["n",500],["low",900],["n",600],["blink",120],["n",300],["low",800],["n",300],["w1",90],["w2",80],["w3",80],["w4",170],["w3",80],["w2",80],["w1",90],["n",110],["w1",90],["w2",80],["w3",80],["w4",170],["w3",80],["w2",80],["w1",90],["n",900],["low",900],["n",400],["blink",120],["n",110],["blink",110],["n",500],["low",900]], frames: {
    low: ["........................................","........................................","........................................","........................................","..........................C..CCLLLKKKKKB","..........C..........CCCMMGLLLLLKKKKKB..",".......M.CM........CMMMMMHLLLLLKKKBBB...","....BMMLMMLB......MMMMLLHKLLGLBBBBBBBBBB","...MMMMMLKLB.....MMMLMMMMIKIIKFGDDGGGGB.","..CMMAMMMMB.....MMMLKMIIIKKKKDDGGGGGGB..",".BJJBMMMMMM....CMMLKLLHKKKKDGGGGGBBB....",".KJJMMMMMMKLL..CMLKLLHIIGFFBBBBDDDGB....",".JBJLLLMMMMB..CLMKLLHIKKKKKDDDDGGGGG....","....BKLLMMKLB.CMKLHHKKKKBBDDBBDB........","....CLMMMKKLLBMMKLHIIIKABCGGGGGGB.......","...CLLMMMMLKBMMKLGHKKKBBDFFBBGGB........","...MLMLMLMLHMMKLLGIIBBDDDBFFB...........","...MMMMMLMLLMKLFGIIIBBDDF.BBB...........","..BBMLMMMMMLLKFHHIIBDD.BB...............","...MMMMMLLMGIIDCGIIIIIDGII..............","...BMLLMLMHLIIGIIIIIIII.BGB....BBC......","....MLLLLMHLIIIIIGIIIII..BI....HFDA.....","....BBKLKKMMLGGGGBIIIIIB..IB..BFDD......",".....BKLGMMKKLBBGGBIIIIB..BI..BDDB......",".....BIHGBKKLB.BGGBBIIIIB..BIIIBB.......","......JJB.JJBB..AGG..BIII...BBB.........","......JA..JJ.....GGB...IIB..............",".....AJ...JJ.....HA....BIB..............","...AJJJB.JJJB..BHHA...BJJI..............","...AAA..BAJA...AAA....BABB.............."],
    tail: ["........................................","...................................CCC..",".........................C..CCLLLKKKKKB.","....................CCCMMGLLLLLKKKKKB...","..........C.......CMMMMMHLLLLLKKKBBB....",".......M.CM......MMMMLLHKLLGLBBBBBBBBBBB","....BMMLMMLB....MMMLMMMMIKIIKFGGDDGGGGB.","...MMMMMLKLB...MMMLKMIIIKKKKKDDGGGGGGB..","..CMMAMMMMB...CMMLKLLHKKKKKDGGGGGBBB....",".BJJBMMMMMM...CMLKLLLHIIGFFBBBBDDDGB....",".KJJMMMMMMKLL.CLMKLLHIKKKKKDDDDGGGGG....",".JBJLLLMMMMB...MMKLGIIHKKBBGGGGGGGB.....","....BKLLMMKLB.CMKLHHKKKKBBDDBBDB........","....CLMMMKKLLBMMKLHIIIKABCGGGGGGB.......","...CLLMMMMLKBMMKLGHKKKBBDFFBBGGB........","...MLMLMLMLHMMKLLGIIBBDDDBFFB...........","...MMMMMLMLLMKLFGIIIBBDDF.BBB...........","..BBMLMMMMMLLKFHHIIBDD.BB...............","...MLMLMMLMMDDGHIIBIABIBB...............","...MMMMMLLMGIIDCGIIIIIDGII.....BBC......","...BMLLMLMHLIIGIIIIIIII.BGB....HFDA.....","....MLLLLMHLIIIIIGIIIII..BI...BFDD......","....BBKLKKMMLGGGGBIIIIIB..IB..BDDB......",".....BKLGMMKKLBBGGBIIIIB..BI..IBB.......",".....BIHGBKKLB.BGGBBIIIIB..BIIB.........","......JJB.JJBB..AGG..BIII...BB..........","......JA..JJ.....GGB...IIB..............",".....AJ...JJ.....HA....BIB..............","...AJJJB.JJJB..BHHA...BJJI..............","...AAA..BAJA...AAA....BABB.............."],
    blink: ["........................................","...................................CCC..",".........................C..CCLLLKKKKKB.","....................CCCMMGLLLLLKKKKKB...","..........C.......CMMMMMHLLLLLKKKBBB....",".......M.CM......MMMMLLHKLLGLBBBBBBBBBBB","....BMMLMMLB....MMMLMMMMIKIIKFGGDDGGGGB.","...MMMMMLKLB...MMMLKMIIIKKKKKDDGGGGGGB..","..CMMKMMMMB...CMMLKLLHKKKKKDGGGGGBBB....",".BJJBMMMMMM...CMLKLLLHIIGFFBBBBDDDGB....",".KJJMMMMMMKLL.CLMKLLHIKKKKKDDDDGGGGG....",".JBJLLLMMMMB...MMKLGIIHKKBBGGGGGGGB.....","....BKLLMMKLB.CMKLHHKKKKBBDDBBDB........","....CLMMMKKLLBMMKLHIIIKABCGGGGGGB.......","...CLLMMMMLKBMMKLGHKKKBBDFFBBGGB........","...MLMLMLMLHMMKLLGIIBBDDDBFFB...........","...MMMMMLMLLMKLFGIIIBBDDF.BBB...........","..BBMLMMMMMLLKFHHIIBDD.BB...............","...MLMLMMLMMDDGHIIBIABIBB...............","...MMMMMLLMGIIDCGIIIIIDGII..............","...BMLLMLMHLIIGIIIIIIII.BGB....BBC......","....MLLLLMHLIIIIIGIIIII..BI....HFDA.....","....BBKLKKMMLGGGGBIIIIIB..IB..BFDD......",".....BKLGMMKKLBBGGBIIIIB..BI..BDDB......",".....BIHGBKKLB.BGGBBIIIIB..BIIIBB.......","......JJB.JJBB..AGG..BIII...BBB.........","......JA..JJ.....GGB...IIB..............",".....AJ...JJ.....HA....BIB..............","...AJJJB.JJJB..BHHA...BJJI..............","...AAA..BAJA...AAA....BABB.............."],
    w1: ["........................................","........................................","........................................","........................................","..........C.............................",".......M.CM...............C..CCLLLKKKKKB","....BMMLMMLB.........CCCMMGLLLLLKKKKKB..","...MMMMMLKLB.......CMMMMMHLLLLLKKKBBB...","..CMMAMMMMB......MMMLMMMMIKIIKFGGDDGGGGB",".BJJBMMMMMM.....MMMLKMIIIKKKKKDDGGGGGB..",".KJJMMMMMMKLL..CMMLKLLHKKKKKDGGGGBBB....",".JBJLLLMMMMB...CMLKLLLHIIGFBBBBDDDGB....","....BKLLMMKLB...MMKLGIHKKBBGGGGGGGB.....","....CLMMMKKLL..CKLHHKKKKBBDDBBDB........","...CLLMMMMLKBBMMKLHIIIKABCGGGGGGB.......","...MLMLMLMLHMMKLLGIIBBDDDBFFB...........","...MMMMMLMLLMKLFGIIIBBDDF.BBB...........","..BBMLMMMMMLLKFHHIIBDD.BB...............","...MLMLMMLMMDDGHIIBIABIBB...............","...MMMMMLLMGIIDCGIIIIIDGII..............","...BMLLMLMHLIIGIIIIIIII.BGB....BBC......","....MLLLLMHLIIIIIGIIIII..BI....HFDA.....","....BBKLKKMMLGGGGBIIIIIB..IB..BFDD......",".....BKLGMMKKLBBGGBIIIIB..BI..BDDB......",".....BIHGBKKLB.BGGBBIIIIB..BIIIBB.......","......JJB.JJBB..AGG..BIII...BBB.........","......JA..JJ.....GGB...IIB..............",".....AJ...JJ.....HA....BIB..............","...AJJJB.JJJB..BHHA...BJJI..............","...AAA..BAJA...AAA....BABB.............."],
    w2: ["........................................","........................................","........................................","........................................","..........C.............................",".......M.CM.............................","....BMMLMMLB............................","...MMMMMLKLB............................","..CMMAMMMMB.............................",".BJJBMMMMMM.............................",".KJJMMMMMMKLL..........CCMMG..CCLLLKKKKB",".JBJLLLMMMMB.......MMMMLLHKLLLLKKKBBB...","....BKLLMMKLB....MMMLKMIIKKKKKFGGDDGGGB.","....CLMMMKKLL...CLKLLLHIIGFFBBBDGBBB....","...CLLMMMMLKB...MMKLGIIHKBBGGGGGGGGG....","...MLMLMLMLHM.BMMKHIIIKABCGGGGGB........","...MMMMMLMLLMKKLLGIIBBDDBFFB............","..BBMLMMMMMLLKFHHIIBDD.BB...............","...MLMLMMLMMDDGHIIBIABIBB...............","...MMMMMLLMGIIDCGIIIIIDGII..............","...BMLLMLMHLIIGIIIIIIII.BGB....BBC......","....MLLLLMHLIIIIIGIIIII..BI....HFDA.....","....BBKLKKMMLGGGGBIIIIIB..IB..BFDD......",".....BKLGMMKKLBBGGBIIIIB..BI..BDDB......",".....BIHGBKKLB.BGGBBIIIIB..BIIIBB.......","......JJB.JJBB..AGG..BIII...BBB.........","......JA..JJ.....GGB...IIB..............",".....AJ...JJ.....HA....BIB..............","...AJJJB.JJJB..BHHA...BJJI..............","...AAA..BAJA...AAA....BABB.............."],
    w3: ["........................................","........................................","........................................","........................................","..........C.............................",".......M.CM.............................","....BMMLMMLB............................","...MMMMMLKLB............................","..CMMAMMMMB.............................",".BJJBMMMMMM.............................",".KJJMMMMMMKLL...........................",".JBJLLLMMMMB............................","....BKLLMMKLB...........................","....CLMMMKKLL.........CMMMMMGLLLCLLLK.CC","...CLLMMMMLKB....CMMLLMIIIKKIIKFBBBBBB..","...MLMLMLMLHM....MMLGIIKKKKFBBBBDGBB....","...MMMMMLMLL..MKLGHKKKBABCGGBBD.........","..BBMLMMMMMLLKFHHIIBDD.BBBBB............","...MLMLMMLMMDDGHIIBIABIBB...............","...MMMMMLLMGIIDCGIIIIIDGII..............","...BMLLMLMHLIIGIIIIIIII.BGB....BBC......","....MLLLLMHLIIIIIGIIIII..BI....HFDA.....","....BBKLKKMMLGGGGBIIIIIB..IB..BFDD......",".....BKLGMMKKLBBGGBIIIIB..BI..BDDB......",".....BIHGBKKLB.BGGBBIIIIB..BIIIBB.......","......JJB.JJBB..AGG..BIII...BBB.........","......JA..JJ.....GGB...IIB..............",".....AJ...JJ.....HA....BIB..............","...AJJJB.JJJB..BHHA...BJJI..............","...AAA..BAJA...AAA....BABB.............."],
    w4: ["........................................","........................................","........................................","........................................","..........C.............................",".......M.CM.............................","....BMMLMMLB............................","...MMMMMLKLB............................","..CMMAMMMMB.............................",".BJJBMMMMMM.............................",".KJJMMMMMMKLL...........................",".JBJLLLMMMMB............................","....BKLLMMKLB...........................","....CLMMMKKLL...........................","...CLLMMMMLKB...........................","...MLMLMLMLHM...........................","...MMMMMLMLL............................","..BBMLMMMMMLLMKFGIIBBDFBB...............","...MLMLMMLMMABMKLHKKKBDFFB..............","...MMMMMLLMGIAAMKLHKKKBBDGGGG...........","...BMLLMLMHLIACLMKLHIKKKKGGGGGBABC......","....MLLLLMHLIIAMMLKLHKKKKBBBDDGBADA.....","....BBKLKKMMLGGAMMMMMMMKIKKDGGGGGB......",".....BKLGMMKKLBBAACMMMMHLGLBBBBBBBB.....",".....BIHGBKKLB.BGGAAAAAAALLLKKKKB.......","......JJB.JJBB..AGG..BIII...AAA.CC......","......JA..JJ.....GGB...IIB..............",".....AJ...JJ.....HA....BIB..............","...AJJJB.JJJB..BHHA...BJJI..............","...AAA..BAJA...AAA....BABB.............."] } },
  ichikaku: { seq: [["n",700],["nose",110],["n",110],["nose",110],["n",110],["nose",110],["n",600],["low",700],["n",500],["blink",120],["n",500],["ear1",70],["ear2",110],["ear1",70],["n",90],["ear1",70],["ear2",110],["ear1",70],["n",600],["low",700],["n",400],["nose",110],["n",110],["nose",110],["n",110],["nose",110],["n",500],["crouch",160],["up1",70],["up2",140],["up1",70],["crouch",120],["n",90],["crouch",120],["up1",70],["up2",140],["up1",70],["crouch",140],["n",800],["low",700],["n",500],["blink",120],["n",110],["blink",110],["n",500],["low",700]], frames: {
    low: ["........................................","........................................","........................................","........................................",".....................OOOO...............","....................OWWWO...............","...................OOWWWO...............","..................OWWWWOO...............",".................OWWPPPO................",".................OWWPPO..OOOO...........","........OO......OWWPPPOOOWWWO...........","........OgO.....OWWPOOWWWWWWO...........","........OGgO...OWWWPOWWWPPPOO...........",".........OGGO.OWWWOOWWWPPPOO............","..........OGGOOWWWOWPPPPPOO.............","..........OGGGOWOOWWPPOOO...............","...........OGWWWWWWOPOO.................","..........OWWWWWWWWOO...................",".........OWWWEWWWWO..OOO.O..............","........OWWWWWWWWWO.OWWWOWO.............","........OPWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO.OO.........",".........OOWWWWSWWWWWWWWWWWOOWWO........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOSSO........","...........OSWWWWWWWSWWWWWWWSOO.........","............OSOSWSSSSWWWWWWSSO..........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............"],
    nose: ["........................................","........................................","........................................",".....................OOOO...............","....................OWWWO...............","...................OOWWWO...............","..................OWWWWOO...............",".................OWWPPPO................",".................OWWPPO..OOOO...........","........OO......OWWPPPOOOWWWO...........","........OgO.....OWWPOOWWWWWWO...........","........OGgO...OWWWPOWWWPPPOO...........",".........OGGO.OWWWOOWWWPPPOO............","..........OGGOOWWWOWPPPPPOO.............","..........OGGGOWOOWWPPOOO...............","...........OGWWWWWWOPOO.................","..........OWWWWWWWWOO...................",".........OWWWEWWWWO..OOO.O..............","........OPWWWWWWWWO.OWWWOWO.............","........OWWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO.OO.........",".........OOWWWWSWWWWWWWWWWWOOWWO........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOSSO........","...........OSWWWWWWWSWWWWWWWSOO.........","............OSWWWSSSSWWWWWWWSO..........","............OSOSWSSSSWWWWWWSSO..........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............"],
    blink: ["........................................","........................................","........................................",".....................OOOO...............","....................OWWWO...............","...................OOWWWO...............","..................OWWWWOO...............",".................OWWPPPO................",".................OWWPPO..OOOO...........","........OO......OWWPPPOOOWWWO...........","........OgO.....OWWPOOWWWWWWO...........","........OGgO...OWWWPOWWWPPPOO...........",".........OGGO.OWWWOOWWWPPPOO............","..........OGGOOWWWOWPPPPPOO.............","..........OGGGOWOOWWPPOOO...............","...........OGWWWWWWOPOO.................","..........OWWWWWWWWOO...................",".........OWWWSWWWWO..OOO.O..............","........OWWWWWWWWWO.OWWWOWO.............","........OPWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO.OO.........",".........OOWWWWSWWWWWWWWWWWOOWWO........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOSSO........","...........OSWWWWWWWSWWWWWWWSOO.........","............OSWWWSSSSWWWWWWWSO..........","............OSOSWSSSSWWWWWWSSO..........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............"],
    ear1: ["........................................","........................................","........................................",".....................OOOO...............","....................OWWWO...............","...................OOWWWO...............","..................OWWWWOO...............",".................OWWPPPO................",".................OWWPPO.................","........OO......OWWPPPO..OO.............","........OgO.....OWWPOOWOOWWOO...........","........OGgO...OWWWPOWWWWWWWO...........",".........OGGO.OWWWOOWWWWPPPWO...........","..........OGGOOWWWOWPPPPPPOOO...........","..........OGGGOWOOWWPPOPPOOO............","...........OGWWWWWWOPOOOO...............","..........OWWWWWWWWOO...................",".........OWWWEWWWWO..OOO.O..............","........OWWWWWWWWWO.OWWWOWO.............","........OPWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO.OO.........",".........OOWWWWSWWWWWWWWWWWOOWWO........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOSSO........","...........OSWWWWWWWSWWWWWWWSOO.........","............OSWWWSSSSWWWWWWWSO..........","............OSOSWSSSSWWWWWWSSO..........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............"],
    ear2: ["........................................","........................................","........................................",".....................OOOO...............","....................OWWWO...............","...................OOWWWO...............","..................OWWWWOO...............",".................OWWPPPO................",".................OWWPPO.................","........OO......OWWPPPO.................","........OgO.....OWWPOOOO.OO.............","........OGgO...OWWWPOWWWOWWOO...........",".........OGGO.OWWWOOWWWWWWWWO...........","..........OGGOOWWWOWPPWPPPPWO...........","..........OGGGOWOOWWPPPPPPOOO...........","...........OGWWWWWWOPOOOPOOO............","..........OWWWWWWWWOO.O.O...............",".........OWWWEWWWWO..OOO.O..............","........OWWWWWWWWWO.OWWWOWO.............","........OPWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO.OO.........",".........OOWWWWSWWWWWWWWWWWOOWWO........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOSSO........","...........OSWWWWWWWSWWWWWWWSOO.........","............OSWWWSSSSWWWWWWWSO..........","............OSOSWSSSSWWWWWWSSO..........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............"],
    crouch: ["........................................","........................................","........................................","........................................","........................................","......................OOOO..............",".....................OWWWO..............","....................OOWWWO..............","...................OWWWWOO..............","..................OWWPPPO...............",".................OWWPPO.................","........OO......OWWPPPO..OOO............","........OgO.....OWWPOOWOOWWWO...........","........OGgO...OWWWPOWWWWWWWO...........",".........OGGO.OWWWOOWWWWPPPOO...........","..........OGGOOWWWOWPPPPPPOOO...........","..........OGGGOWOOWWPPOPPOO.............","...........OGWWWWWWOPOOOO...............","..........OWWWWWWWWOO...................",".........OWWWEWWWWO..OOO.O..............","........OWWWWWWWWWO.OWWWOWO.............","........OPWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO.OO.........",".........OOWWWWSWWWWWWWWWWWOOWWO........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOSSO........","...........OSWWWWWWWSWWWWWWWSOO.........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............"],
    up1: ["........................................",".......................OOOO.............","......................OWWWO.............",".....................OOWWWO.............","...................OWWWWOO..............","..................OWWPPPO...............","..................OWWPPO................","........OO.......OWWPPPO................","........OgO......OWWPOOOOOOOO...........","........OGgO...OWWWPOWWWWWWWO...........",".........OGGO.OWWWOOWWWWPWWWO...........","..........OGGOOWWWOWPPWPPPPOO...........","..........OGGGOWOOWWPPPPPPOO............","...........OGWWWWWWOPOOOOOO.............","..........OWWWWWWWWOO.O.................",".........OWWWEWWWWO..OOO.O..............","........OWWWWWWWWWO.OWWWOWO.............","........OPWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO.OO.........",".........OOWWWWSWWWWWWWWWWWOOWWO........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOSSO........","...........OSWWWWWWWSWWWWWWWSOO.........","............OSWWWSSSSWWWWWWWSO..........","............OSOSWSSSSWWWWWWSSO..........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............","........................................","........................................"],
    up2: [".....................OOOO...............","....................OWWWO...............","...................OOWWWO...............","..................OWWWWOO...............",".................OWWPPPO.OOOO...........",".................OWWPPO.OWWWO...........","........OO......OWWPPPOOWWWWO...........","........OgO.....OWWPOOWWPPPOO...........","........OGgO...OWWWPOWWWPPOO............",".........OGGO.OWWWOOWWWPPOO.............","..........OGGOOWWWOWPPPPO...............","..........OGGGOWOOWWPPOO................","...........OGWWWWWWOPOO.................","..........OWWWWWWWWOO...................",".........OWWWEWWWWO..OOO.O..............","........OWWWWWWWWWO.OWWWOWO.............","........OPWWWWWWWWOOWWWWWWO.............","........OWWWWWWWSSWWWWWWWWWO............",".........OOWWWWSWWWWWWWWWWWO.OO.........","...........OSSSWWWWWWWWWWWWWOWWO........","...........OSWWWWWWWWSWWWWWWOWWO........","...........OSWWWWWWWSWWWWWWWOSSO........","............OSWWWSSSSWWWWWWWSOO.........","............OSOSWSSSSWWWWWWSSO..........","...........OOOOOWSOOSSSSSSSSO...........","...........OWWOWWSO.OOWWWSSOO...........","...........OOOOOOO..OOOOOOOO............","........................................","........................................","........................................"] } },
  kelpie: { seq: [["s0",340],["s1",340],["s2",340],["s3",340],["s0",340],["s1",340],["s2",340],["s3",340],["blink",130],["s0",340],["s1",340],["s2",340],["s3",340],["s0",340],["s1",340],["s2",340],["s3",340],["leg1",110],["leg3",320],["leg1",110],["s0",130],["leg1",110],["leg3",320],["leg1",110],["s0",340],["s1",340],["s2",340],["s3",340],["blink",130],["s0",110],["blink",120],["s0",340],["s1",340],["s2",340],["s3",340]], frames: {
    s0: [".......C................................",".......CC...............................",".....NCNBGGG............................",".....GIFNCPGG...........................","....LIDNJGDDPGG.........................","...LCRQMKPPGGDG.........................","....CRAKKKFPGIGG........................","....RNNMMJNDDDLDD.G.....................","...RNNNNCJNPPPDPG.......................","..BFNNAAJJNPDDGDPG......................","..BNA..AHJNDCCLDIDG.....................",".......CJNKJDPDDIDGG....................",".......DMNKKNDPDDPP..DQQFFF.............","......FCNKKQKDPIDDDPQNMQQQFIG...........",".....IGCNKQMKIDDPJJIPMMMMKMDIG..........",".....I.QNKQMMPJHPPJKGQQMMMFFDLG.........",".....ICQKQQMMIKKJDKKKMMQMMFFFFLG........","......CMKKMQMCKKKKKKNMMMMM.BFFFL........",".......MHQMMMHHHHHHHQNMMQM..BFG.........",".......CHFQMMHHHHHHBBQQMMB...BID........",".......BFBQMMBBHA.BFFBQMM....BFICC......",".......BHFAMM.....AGGFAMMB...CIIIILC....","........HH.QN......AHH.BMMB.CIIILIILC...","........HA.QMB......HGA.MM..LIILBCLLC...",".......BHA.BN.......HH..MB...LLL....BC..",".......BM..BN.......HA..QN...LB.........",".......NM..BN......AJ...QN....B.........",".......NA..RA......MJ...RM..............","......JDA.AFA.....ADA..ADA..............","......AA..AAA.....AA...AA..............."],
    s1: [".......C................................",".......CC...............................",".....NCNBGGGG...........................",".....GIFNCPPGG..........................","....LIDNJGDDPGG.........................","...LCRQMKPPGDG..........................","....CRAKKKFGIGG.........................","....RNNMMJNDLDD.G.......................","...RNNNNCJNPPDPG........................","..BFNNAAJJNPDGDPG.......................","..BNA..AHJNDCCLDIDG.....................",".......CJNKJDDPDDIDGG...................",".......DMNKKNDPDDPP..DQQFFF.............","......FCNKKQKDPIDDDPQNMQQQFIG...........",".....IGCNKQMKIDDPJJIPMMMMKMDIG..........",".....I.QNKQMMPJHPPJKGQQMMMFFDLG.........",".....ICQKQQMMIKKJDKKKMMQMMFFFFLG........","......CMKKMQMCKKKKKKNMMMMM.BFFFL........",".......MHQMMMHHHHHHHQNMMQM...BFG........",".......CHFQMMHHHHHHBBQQMMB....BID.......",".......BFBQMMBBHA.BFFBQMM.....BFICC.....",".......BHFAMM.....AGGFAMMB...CIIIILC....","........HH.QN......AHH.BMMB.CIIILIILC...","........HA.QMB......HGA.MM.LIILBCLLC....",".......BHA.BN.......HH..MB.LLL....BC....",".......BM..BN.......HA..QN.LB...........",".......NM..BN......AJ...QN..B...........",".......NA..RA......MJ...RM..............","......JDA.AFA.....ADA..ADA..............","......AA..AAA.....AA...AA..............."],
    s2: ["........................................",".......C................................",".......CC...............................",".....NCNBGGGGG..........................",".....GIFNCPPGGG.........................","....LIDNJGDDDDPGG.......................","...LCRQMKPPGGDG.........................","....CRAKKKFPGIGG........................","....RNNMMJNDLDD.G.......................","...RNNNNCJNPDPG.........................","..BFNNAAJJNDGDPG........................","..BNA..AHJNCLDIDG.......................",".......CJNKJDPDDIDGG....................",".......DMNKKNDPDDPP..DQQFFFIG...........","......FCNKKQKDPIDDDPQNMQQQFDIG..........",".....IGCNKQMKIDDPJJIPMMMMKMFDLG.........",".....I.QNKQMMPJHPPJKGQQMMMFFFFLG........",".....ICQKQQMMIKKJDKKKMMQMMFBFFFL........","......CMKKMQMCKKKKKKNMMMMM....BFG.......",".......MHQMMMHHHHHHHQNMMQM.....BID......",".......BFBQMMBBHA.BFFBQMM......BFICC....",".......BHFAMM.....AGGFAMMB.....CIIIILC..","........HH.QN......AHH.BMMB...CIIILIILC.","........HA.QMB......HGA.MM....LIILBCLLC.",".......BHA.BN.......HH..MB...LLL....BC..",".......BM..BN.......HA..QN...LB.........",".......NM..BN......AJ...QN..B...........",".......NA..RA......MJ...RM..............","......JDA.AFA.....ADA..ADA..............","......AA..AAA.....AA...AA..............."],
    s3: ["........................................",".......C................................",".......CC...............................",".....NCNBGGGG...........................",".....GIFNCPPGG..........................","....LIDNJGDDDDPGG.......................","...LCRQMKPPGGGDG........................","....CRAKKKFPGGIGG.......................","....RNNMMJNDDDLDD.G.....................","...RNNNNCJNPPDPG........................","..BFNNAAJJNPDGDPG.......................","..BNA..AHJNCLDIDG.......................",".......CJNKDPDDIDGG.....................",".......DMNKKNDPDDPP..DQQFFFIG...........","......FCNKKQKDPIDDDPQNMQQQFDIG..........",".....IGCNKQMKIDDPJJIPMMMMKMFDLG.........",".....I.QNKQMMPJHPPJKGQQMMMFFFFLG........",".....ICQKQQMMIKKJDKKKMMQMMFBFFFL........","......CMKKMQMCKKKKKKNMMMMM...BFG........",".......MHQMMMHHHHHHHQNMMQM....BID.......",".......BFBQMMBBHA.BFFBQMM.....BFICC.....",".......BHFAMM.....AGGFAMMB.....CIIIILC..","........HH.QN......AHH.BMMB...CIIILIILC.","........HA.QMB......HGA.MM.....LIILBCLLC",".......BHA.BN.......HH..MB.....LLL....BC",".......BM..BN.......HA..QN.....LB.......",".......NM..BN......AJ...QN....B.........",".......NA..RA......MJ...RM..............","......JDA.AFA.....ADA..ADA..............","......AA..AAA.....AA...AA..............."],
    blink: [".......C................................",".......CC...............................",".....NCNBGGG............................",".....GIFNCPGG...........................","....LIDNJGDDPGG.........................","...LCRQMKPPGGDG.........................","....CRJKKKFPGIGG........................","....RNNMMJNDDDLDD.G.....................","...RNNNNCJNPPPDPG.......................","..BFNNAAJJNPDDGDPG......................","..BNA..AHJNDCCLDIDG.....................",".......CJNKJDPDDIDGG....................",".......DMNKKNDPDDPP..DQQFFF.............","......FCNKKQKDPIDDDPQNMQQQFIG...........",".....IGCNKQMKIDDPJJIPMMMMKMDIG..........",".....I.QNKQMMPJHPPJKGQQMMMFFDLG.........",".....ICQKQQMMIKKJDKKKMMQMMFFFFLG........","......CMKKMQMCKKKKKKNMMMMM.BFFFL........",".......MHQMMMHHHHHHHQNMMQM..BFG.........",".......CHFQMMHHHHHHBBQQMMB...BID........",".......BFBQMMBBHA.BFFBQMM....BFICC......",".......BHFAMM.....AGGFAMMB...CIIIILC....","........HH.QN......AHH.BMMB.CIIILIILC...","........HA.QMB......HGA.MM..LIILBCLLC...",".......BHA.BN.......HH..MB...LLL....BC..",".......BM..BN.......HA..QN...LB.........",".......NM..BN......AJ...QN....B.........",".......NA..RA......MJ...RM..............","......JDA.AFA.....ADA..ADA..............","......AA..AAA.....AA...AA..............."],
    leg1: [".......C................................",".......CC...............................",".....NCNBGGG............................",".....GIFNCPGG...........................","....LIDNJGDDPGG.........................","...LCRQMKPPGGDG.........................","....CRAKKKFPGIGG........................","....RNNMMJNDDDLDD.G.....................","...RNNNNCJNPPPDPG.......................","..BFNNAAJJNPDDGDPG......................","..BNA..AHJNDCCLDIDG.....................",".......CJNKJDPDDIDGG....................",".......DMNKKNDPDDPP..DQQFFF.............","......FCNKKQKDPIDDDPQNMQQQFIG...........",".....IGCNKQMKIDDPJJIPMMMMKMDIG..........",".....I.QNKQMMPJHPPJKGQQMMMFFDLG.........",".....ICQKQQMMIKKJDKKKMMQMMFFFFLG........","......CMKKMQMCKKKKKKNMMMMM.BFFFL........",".......MHQMMMHHHHHHHQNMMQM..BFG.........",".......CHFQMMHHHHHHBBQQMMB...BID........",".......BFBQMMBBHA.BFFBQMM....BFICC......","......BHF.AMM.....AGGFAMMB...CIIIILC....","......HHA..QN......AHH.BMMB.CIIILIILC...",".....BHA...QMB......HGA.MM..LIILBCLLC...",".....BMA...BN.......HH..MB...LLL....BC..",".....NM....BN.......HA..QN...LB.........","......NA...BN......AJ...QN....B.........",".....JDA...RA......MJ...RM..............",".....AA...AFA.....ADA..ADA..............","..........AAA.....AA...AA..............."],
    leg3: [".......C................................",".......CC...............................",".....NCNBGGGGG..........................",".....GIFNCPPGGG.........................","....LIDNJGDDDDPGG.......................","...LCRQMKPPGGDG.........................","....CRAKKKFPGIGG........................","....RNNMMJNDLDD.G.......................","...RNNNNCJNPDPG.........................","..BFNNAAJJNDGDPG........................","..BNA..AHJNCLDIDG.......................",".......CJNKJDPDDIDGG....................",".......DMNKKNDPDDPP..DQQFFF.............","......FCNKKQKDPIDDDPQNMQQQFIG...........",".....IGCNKQMKIDDPJJIPMMMMKMDIG..........",".....I.QNKQMMPJHPPJKGQQMMMFFDLG.........",".....ICQKQQMMIKKJDKKKMMQMMFFFFLG........","......CMKKMQMCKKKKKKNMMMMM.BFFFL........",".......MHQMMMHHHHHHHQNMMQM....BFG.......",".......CHFQMMHHHHHHBBQQMMB.....BID......","......BHFBQMMBBHA.BFFBQMM......BFICC....",".....BHHF.AMM.....AGGFAMMB.....CIIIILC..","....BMHA...QN......AHH.BMMB...CIIILIILC.","....NMA....QMB......HGA.MM....LIILBCLLC.","....BNA....BN.......HH..MB...LLL....BC..",".....NA....BN.......HA..QN...LB.........",".....JDA...BN......AJ...QN..B...........",".....AA....RA......MJ...RM..............","..........AFA.....ADA..ADA..............","..........AAA.....AA...AA..............."] } },
  mikeguma: { seq: [["n",900],["low",900],["n",700],["blink",130],["n",500],["low",900],["n",600],["low",450],["r1",80],["r2",300],["r1",90],["n",130],["r1",80],["r2",300],["r1",90],["n",130],["r1",80],["r2",300],["r1",90],["n",1000],["low",900],["n",500],["blink",130],["n",120],["blink",120],["n",500],["low",900]], frames: {
    low: ["........................................","..................D.....................","...........DJJDBJJKJJJ..................","..........JJJBBJJJJJIBB.................","......DB.HJJDFFFJJJJJJJD................",".....GJJDIFFFCCFBJJJJIDDDD..............",".....JBJFFFFFBBFBJJJIDDDDD..............",".....BJJFGDDDDCFJJJJJJJDDDDBB...........","....BJJFBBBDDDBBJJJJJAADDDDFJII.........","...BGGJIAKDDDDDBBJJIJBDDCCFFFJJII.......","...BBAJJJHDDDDDDBBJJIJBDDFFFFJJJJG......","...DJHDBIJJCFFDAJJJJJIBDDDBFFFJJJB......","....BGBBBHJFFCBBJJJJJBDDDDDFFJFJJJJ.....","......BCEHJJFFFJJJJIJBDDDDBJIFJJJIJD....","......JEIIJJJJJJJJJJBDDFDDAJJJJJJJDD....",".....IBEKJJJJJJJJJJDBDFFFCAJJJJIJJDDD...","....BJJJJJIIIJJJJJBBDFFFFFFJJJJIJDDDD...",".....DJJIHJHJIJJJBDDDFFCFCFBJJIJBDDDA...",".....BCJJJJJIJJBBDDDDFFFFCFFIIJFFFFFF...","....DFFFBJJJJJBIBDDBFFFFFFBAIIFFFFFFFB..","....FFFFFBJJJIBIBDBJFJKJJFFBIIBFFFFFB...","...CADFFDDBJIIIIIDBJJJJJJIFBBBDFFFFFC...","....DDDDDDDBBIIIIBJJJJJIJJBBBDDFFFFCCB..","....DDDDDDDB.IBIIBJJJIJJJJB..DDDBCFCCB..","...BDDDDBBD......JIJIIJJJAB..BDBBBBCCC..","..BDDDDDBB.......GJJJJJIJB......BBBCCC..","DJBJBADDA.......BJJJJJJJBBB.....DBDBCCB.","JJJJJJBD.......BJABJBBJJB.....BJAJBJBDB.","JBJDJBBA.......JBJBJBJBJ......DCBBABBB..","...............B.B.BD..................."],
    blink: ["..................D.....................","...........DJJDBJJKJJJ..................","..........JJJBBJJJJJIBB.................","......DB.HJJDFFFJJJJJJJD................",".....GJJDIFFFCCFBJJJJIDDDD..............",".....JBJFFFFFBBFBJJJIDDDDD..............",".....BJJFGDDDDCFJJJJJJJDDDDBB...........","....BJJFBBBDDDBBJJJJJAADDDDFJII.........","...BGGJIHHDDDDDBBJJIJBDDCCFFFJJII.......","...BBAJJJHDDDDDDBBJJIJBDDFFFFJJJJG......","...DJHDBIJJCFFDAJJJJJIBDDDBFFFJJJB......","....BGBBBHJFFCBBJJJJJBDDDDDFFJFJJJJ.....","......BCEHJJFFFJJJJIJBDDDDBJIFJJJIJD....","......JEIIJJJJJJJJJJBDDFDDAJJJJJJJDD....",".....IBEKJJJJJJJJJJDBDFFFCAJJJJIJJDDD...","....BJJJJJIIIJJJJJBBDFFFFFFJJJJIJDDDD...",".....DJJIHJHJIJJJBDDDFFCFCFBJJIJBDDDA...",".....BBJJIJJJJJJBDDDDFCFFFFAJJJJFFFDB...",".....BCJJJJJIJJBBDDDDFFFFCFFIIJFFFFFF...","....DFFFBJJJJJBIBDDBFFFFFFBAIIFFFFFFFB..","....FFFFFBJJJIBIBDBJFJKJJFFBIIBFFFFFB...","...CADFFDDBJIIIIIDBJJJJJJIFBBBDFFFFFC...","....DDDDDDDBBIIIIBJJJJJIJJBBBDDFFFFCCB..","....DDDDDDDB.IBIIBJJJIJJJJB..DDDBCFCCB..","...BDDDDBBD......JIJIIJJJAB..BDBBBBCCC..","..BDDDDDBB.......GJJJJJIJB......BBBCCC..","DJBJBADDA.......BJJJJJJJBBB.....DBDBCCB.","JJJJJJBD.......BJABJBBJJB.....BJAJBJBDB.","JBJDJBBA.......JBJBJBJBJ......DCBBABBB..","...............B.B.BD..................."],
    r1: ["..................D.....................","..........JDJJDBJJKJJJ..................","......DB.HJJJBBJJJJJIBB.................",".....GJJDIFJDFFFJJJJJJJD................",".....JBJFFFFFCCFBJJJJIDDDD..............",".....BJJFGDFFBBFBJJJIDDDDD..............","....BJJFBBBDDDCFJJJJJJJDDDDBB...........","...BGGJIAKDDDDBBJJJJJAADDDDFJII.........","...BBAJJJHDDDDDBBJJIJBDDCCFFFJJII.......","...DJHDBIJJDDDDDBBJJIJBDDFFFFJJJJG......","....BGBBBHJCFFDAJJJJJIBDDDBFFFJJJB......","......BEEHJFFCBBJJJJJBDDDDDFFJFJJJJ.....","......BCEHJJFFFJJJJIJBDDDDBJIFJJJIJD....","......JEIIJJJJJJJJJJBDDFDDAJJJJJJJDD....",".....IBEKJJJJJJJJJJDBDFFFCAJJJJIJJDDD...","....BJJJJJIIIJJJJJBBDFFFFFFJJJJIJDDDD...",".....DJJIHJHJIJJJBDDDFFCFCFBJJIJBDDDA...",".....BBJJIJJJJJJBDDDDFCFFFFAJJJJFFFDB...",".....BCJJJJJIJJBBDDDDFFFFCFFIIJFFFFFF...","....DFFFBJJJJJBIBDDBFFFFFFBAIIFFFFFFFB..","....FFFFFBJJJIBIBDBJFJKJJFFBIIBFFFFFB...","...CADFFDDBJIIIIIDBJJJJJJIFBBBDFFFFFC...","....DDDDDDDBBIIIIBJJJJJIJJBBBDDFFFFCCB..","....DDDDDDDB.IBIIBJJJIJJJJB..DDDBCFCCB..","...BDDDDBBD......JIJIIJJJAB..BDBBBBCCC..","..BDDDDDBB.......GJJJJJIJB......BBBCCC..","DJBJBADDA.......BJJJJJJJBBB.....DBDBCCB.","JJJJJJBD.......BJABJBBJJB.....BJAJBJBDB.","JBJDJBBA.......JBJBJBJBJ......DCBBABBB..","...............B.B.BD..................."],
    r2: ["..................D.....................","......DB..JDJJDBJJKJJJ..................",".....GJJDHJJJBBJJJJJIBB.................",".....JBJFIFJDFFFJJJJJJJD................",".....BJJFFFFFCCFBJJJJIDDDD..............","....BJJFBGDFFBBFBJJJIDDDDD..............","...BGGJIABBDDDCFJJJJJJJDDDDBB...........","...BBAJJJKDDDDBBJJJJJAADDDDFJII.........","...DJHDBIHDDDDDBBJJIJBDDCCFFFJJII.......","....BGBBBJJDDDDDBBJJIJBDDFFFFJJJJG......",".....KAEEBJCFFDAJJJJJIBDDDBFFFJJJB......","......AEEHJFFCBBJJJJJBDDDDDFFJFJJJJ.....","......CEEHJJFFFJJJJIJBDDDDBJIFJJJIJD....","......BEEIJJJJJJJJJJBDDFDDAJJJJJJJDD....",".....KEEBJJJJJJJJJJDBDFFFCAJJJJIJJDDD...","....IBBJJJIIIJJJJJBBDFFFFFFJJJJIJDDDD...",".....DJJIHJHJIJJJBDDDFFCFCFBJJIJBDDDA...",".....BBJJIJJJJJJBDDDDFCFFFFAJJJJFFFDB...",".....BCJJJJJIJJBBDDDDFFFFCFFIIJFFFFFF...","....DFFFBJJJJJBIBDDBFFFFFFBAIIFFFFFFFB..","....FFFFFBJJJIBIBDBJFJKJJFFBIIBFFFFFB...","...CADFFDDBJIIIIIDBJJJJJJIFBBBDFFFFFC...","....DDDDDDDBBIIIIBJJJJJIJJBBBDDFFFFCCB..","....DDDDDDDB.IBIIBJJJIJJJJB..DDDBCFCCB..","...BDDDDBBD......JIJIIJJJAB..BDBBBBCCC..","..BDDDDDBB.......GJJJJJIJB......BBBCCC..","DJBJBADDA.......BJJJJJJJBBB.....DBDBCCB.","JJJJJJBD.......BJABJBBJJB.....BJAJBJBDB.","JBJDJBBA.......JBJBJBJBJ......DCBBABBB..","...............B.B.BD..................."] } }
}/*<MON_ANIM*/;
// v1.2.7: サキュバスの動き（倒した姿の読書も動く）。pc-tools/monster-art/succubus/anim.py で作った
MON_ANIM.succubus = { seq: [["n", 1200], ["t1", 300], ["n", 300], ["t2", 300], ["n", 900], ["blink", 120], ["n", 1500], ["t1", 300], ["n", 300], ["t2", 300], ["n", 600], ["w1", 80], ["w2", 90], ["w1", 80], ["n", 1200], ["wink", 450], ["n", 1400], ["t1", 300], ["n", 300], ["t2", 300], ["n", 800]], frames: {"t1": [".....................AA....AA...........", "....................ADA.....ADAA........", "...................ADA..AAA..ADBA.......", "...................ABAANLLNNAADDA.......", "..............AAA..ABBLLNGGLLABBA.......", "...........AAADHA..AABLLGKKGLLAA..AA....", ".........AADDDAA....ALNGJKKKGLLA..ADAA..", ".......AADDBBAA....ALNLJKKKKKLLA..ABDDA.", "......ADBAEEEBA...ALNLGBKKAAAABAAAACBDDA", ".....ADAEEEEADAA..ALGAAAJKPEKAKJADEECBDA", "....ADAEEECAEEDDAA.ALGPEJKKMKAGLAAEEBEBA", "...ADAEEECABEIEEDDAALGJKKKEIKALLAAEEAEEA", "..ADAAAAEEABEEEECCALLGAAAKKJAGLLAEEBAEEA", "..AA....AEABEEECECALAADBAAKJKGLLAEEABEEA", "........AAABEAAAEEALLDBAAJKJKKLLLAABEAAA", "..........AAA..AALLADAKKJKKKMKAGLA.ABEA.", "...AAA......AAAALLADAKMKKFKKKMKALA..AA..", "..AEII.AA..ADDDAAGADAKKKKJKKKMKAGLA.....", ".AEIEA..A.ADDDDDAABAAAAKJKKAAAKAGLA.....", "..AEA...A.ADDHDDDAAADDBAEIADBAKAGLA.....", "..AA...A.ADDHDABDDAKAABAEEABBADAGLA.....", "......A..ADHDABDBAKJADDBAABBAADBALLA....", ".....A..ADDHDABBAKKJJADBABAJJADDAGLA....", ".....A..ADHDAAAAAJJFFABAAAKKJAADBALA....", "......AADHDABDHHDDDAAAAAJMKKJAGADBA.....", ".....AAADHDABDDDHHDDAAKKKJKKJAGADBAA....", "...AADBADDBAAABBDDDDDAKKKKKJAAAAADDHAA..", ".AADDBAADDBAA.AABBDDAKKKKKJAA....AABBDAA", "ADDBAAADDAAA....AAAAKKKKJJAA.......AAAAA", "AAA.A.AAA..A........AAAAAAA............."], "t2": [".....................AA....AA...........", "....................ADA.....ADAA........", "...................ADA..AAA..ADBA.......", "...................ABAANLLNNAADDA.......", "..............AAA..ABBLLNGGLLABBA.......", "...........AAADHA..AABLLGKKGLLAA..AA....", ".........AADDDAA....ALNGJKKKGLLA..ADAA..", ".......AADDBBAA....ALNLJKKKKKLLA..ABDDA.", "......ADBAEEEBA...ALNLGBKKAAAABAAAACBDDA", ".....ADAEEEEADAA..ALGAAAJKPEKAKJADEECBDA", "....ADAEEECAEEDDAA.ALGPEJKKMKAGLAAEEBEBA", "...ADAEEECABEIEEDDAALGJKKKEIKALLAAEEAEEA", "..ADAAAAEEABEEEECCALLGAAAKKJAGLLAEEBAEEA", "..AA....AEABEEECECALAADBAAKJKGLLAEEABEEA", "........AAABEAAAEEALLDBAAJKJKKLLLAABEAAA", "....AAA...AAA..AALLADAKKJKKKMKAGLA.ABEA.", "...AEII.....AAAALLADAKMKKFKKKMKALA..AA..", "..AEIEAAA..ADDDAAGADAKKKKJKKKMKAGLA.....", "...AEA..A.ADDDDDAABAAAAKJKKAAAKAGLA.....", "...AA...A.ADDHDDDAAADDBAEIADBAKAGLA.....", ".......A.ADDHDABDDAKAABAEEABBADAGLA.....", "......A..ADHDABDBAKJADDBAABBAADBALLA....", ".....A..ADDHDABBAKKJJADBABAJJADDAGLA....", ".....A..ADHDAAAAAJJFFABAAAKKJAADBALA....", "......AADHDABDHHDDDAAAAAJMKKJAGADBA.....", ".....AAADHDABDDDHHDDAAKKKJKKJAGADBAA....", "...AADBADDBAAABBDDDDDAKKKKKJAAAAADDHAA..", ".AADDBAADDBAA.AABBDDAKKKKKJAA....AABBDAA", "ADDBAAADDAAA....AAAAKKKKJJAA.......AAAAA", "AAA.A.AAA..A........AAAAAAA............."], "w1": [".....................AA....AA...........", "....................ADA.....ADAA........", "...................ADA..AAA..ADBA.......", "...................ABAANLLNNAADDA.......", "...................ABBLLNGGLLABBA.......", "..............AAA..AABLLGKKGLLAA........", "...........AAADHA...ALNGJKKKGLLA..AA....", ".........AADDDAA...ALNLJKKKKKLLA..ADAA..", ".......AADDBBAA...ALNLGBKKAAAABAA.ABDDA.", "......ADBAEEEBA...ALGAAAJKPEKAKJAAACBDDA", ".....ADAEEEEADAA...ALGPEJKKMKAGLADEECBDA", "....ADAEEECAEEDDAAAALGJKKKEIKALLAAEEBEBA", "...ADAEEECABEIEEDDALLGAAAKKJAGLLAAEEAEEA", "..ADAAAAEEABEEEECCALAADBAAKJKGLLAEEBAEEA", "..AA....AEABEEECECALLDBAAJKJKKLLLEEABEEA", "........AAABEAAAELLADAKKJKKKMKAGLAABEAAA", "....AAA...AAAAAALLADAKMKKFKKKMKALA.ABEA.", "...AEIIAA..ADDDAAGADAKKKKJKKKMKAGLA.AA..", "..AEIEA.A.ADDDDDAABAAAAKJKKAAAKAGLA.....", "...AEA..A.ADDHDDDAAADDBAEIADBAKAGLA.....", "...AA..A.ADDHDABDDAKAABAEEABBADAGLA.....", "......A..ADHDABDBAKJADDBAABBAADBALLA....", ".....A..ADDHDABBAKKJJADBABAJJADDAGLA....", ".....A..ADHDAAAAAJJFFABAAAKKJAADBALA....", "......AADHDABDHHDDDAAAAAJMKKJAGADBA.....", ".....AAADHDABDDDHHDDAAKKKJKKJAGADBAA....", "...AADBADDBAAABBDDDDDAKKKKKJAAAAADDHAA..", ".AADDBAADDBAA.AABBDDAKKKKKJAA....AABBDAA", "ADDBAAADDAAA....AAAAKKKKJJAA.......AAAAA", "AAA.A.AAA..A........AAAAAAA............."], "w2": [".....................AA....AA...........", "....................ADA.....ADAA........", "...................ADA..AAA..ADBA.......", "...................ABAANLLNNAADDA.......", "...................ABBLLNGGLLABBA.......", "...................AABLLGKKGLLAA........", "..............AAA...ALNGJKKKGLLA........", "...........AAADHA..ALNLJKKKKKLLA..AA....", ".........AADDDAA..ALNLGBKKAAAABAA.ADAA..", ".......AADDBBAA...ALGAAAJKPEKAKJA.ABDDA.", "......ADBAEEEBA....ALGPEJKKMKAGLAAACBDDA", ".....ADAEEEEADAA..AALGJKKKEIKALLADEECBDA", "....ADAEEECAEEDDAAALLGAAAKKJAGLLAAEEBEBA", "...ADAEEECABEIEEDDALAADBAAKJKGLLAAEEAEEA", "..ADAAAAEEABEEEECCALLDBAAJKJKKLLLEEBAEEA", "..AA....AEABEEECELLADAKKJKKKMKAGLEEABEEA", "....AAA.AAABAAAALLADAKMKKFKKKMKALAABEAAA", "...AEIIAA.AADDDAAGADAKKKKJKKKMKAGLAABEA.", "..AEIEA.A.ADDDDDAABAAAAKJKKAAAKAGLA.AA..", "...AEA..A.ADDHDDDAAADDBAEIADBAKAGLA.....", "...AA..A.ADDHDABDDAKAABAEEABBADAGLA.....", "......A..ADHDABDBAKJADDBAABBAADBALLA....", ".....A..ADDHDABBAKKJJADBABAJJADDAGLA....", ".....A..ADHDAAAAAJJFFABAAAKKJAADBALA....", "......AADHDABDHHDDDAAAAAJMKKJAGADBA.....", ".....AAADHDABDDDHHDDAAKKKJKKJAGADBAA....", "...AADBADDBAAABBDDDDDAKKKKKJAAAAADDHAA..", ".AADDBAADDBAA.AABBDDAKKKKKJAA....AABBDAA", "ADDBAAADDAAA....AAAAKKKKJJAA.......AAAAA", "AAA.A.AAA..A........AAAAAAA............."], "wink": [".....................AA....AA...........", "....................ADA.....ADAA........", "...................ADA..AAA..ADBA.......", "...................ABAANLLNNAADDA.......", "..............AAA..ABBLLNGGLLABBA.......", "...........AAADHA..AABLLGKKGLLAA..AA....", ".........AADDDAA....ALNGJKKKGLLA..ADAA..", ".......AADDBBAA....ALNLJKKKKKLLA..ABDDA.", "......ADBAEEEBA...ALNLGBKKKKAABAAAACBDDA", ".....ADAEEEEADAA..ALGAAAJKAAKAKJADEECBDA", "....ADAEEECAEEDDAA.ALGPEJKKMKAGLAAEEBEBA", "...ADAEEECABEIEEDDAALGJKKKEIKALLAAEEAEEA", "..ADAAAAEEABEEEECCALLGAAAKKJAGLLAEEBAEEA", "..AA....AEABEEECECALAADBAAKJKGLLAEEABEEA", "........AAABEAAAEEALLDBAAJKJKKLLLAABEAAA", "..........AAA..AALLADAKKJKKKMKAGLA.ABEA.", "....AAA.....AAAALLADAKMKKFKKKMKALA..AA..", "...AEIIAA..ADDDAAGADAKKKKJKKKMKAGLA.....", "..AEIEA.A.ADDDDDAABAAAAKJKKAAAKAGLA.....", "...AEA..A.ADDHDDDAAADDBAEIADBAKAGLA.....", "...AA..A.ADDHDABDDAKAABAEEABBADAGLA.....", "......A..ADHDABDBAKJADDBAABBAADBALLA....", ".....A..ADDHDABBAKKJJADBABAJJADDAGLA....", ".....A..ADHDAAAAAJJFFABAAAKKJAADBALA....", "......AADHDABDHHDDDAAAAAJMKKJAGADBA.....", ".....AAADHDABDDDHHDDAAKKKJKKJAGADBAA....", "...AADBADDBAAABBDDDDDAKKKKKJAAAAADDHAA..", ".AADDBAADDBAA.AABBDDAKKKKKJAA....AABBDAA", "ADDBAAADDAAA....AAAAKKKKJJAA.......AAAAA", "AAA.A.AAA..A........AAAAAAA............."], "blink": [".....................AA....AA...........", "....................ADA.....ADAA........", "...................ADA..AAA..ADBA.......", "...................ABAANLLNNAADDA.......", "..............AAA..ABBLLNGGLLABBA.......", "...........AAADHA..AABLLGKKGLLAA..AA....", ".........AADDDAA....ALNGJKKKGLLA..ADAA..", ".......AADDBBAA....ALNLJKKKKKLLA..ABDDA.", "......ADBAEEEBA...ALNLGBKKKKAABAAAACBDDA", ".....ADAEEEEADAA..ALGAKKJKAAKAKJADEECBDA", "....ADAEEECAEEDDAA.ALGAAJKKMKAGLAAEEBEBA", "...ADAEEECABEIEEDDAALGJKKKEIKALLAAEEAEEA", "..ADAAAAEEABEEEECCALLGAAAKKJAGLLAEEBAEEA", "..AA....AEABEEECECALAADBAAKJKGLLAEEABEEA", "........AAABEAAAEEALLDBAAJKJKKLLLAABEAAA", "..........AAA..AALLADAKKJKKKMKAGLA.ABEA.", "....AAA.....AAAALLADAKMKKFKKKMKALA..AA..", "...AEIIAA..ADDDAAGADAKKKKJKKKMKAGLA.....", "..AEIEA.A.ADDDDDAABAAAAKJKKAAAKAGLA.....", "...AEA..A.ADDHDDDAAADDBAEIADBAKAGLA.....", "...AA..A.ADDHDABDDAKAABAEEABBADAGLA.....", "......A..ADHDABDBAKJADDBAABBAADBALLA....", ".....A..ADDHDABBAKKJJADBABAJJADDAGLA....", ".....A..ADHDAAAAAJJFFABAAAKKJAADBALA....", "......AADHDABDHHDDDAAAAAJMKKJAGADBA.....", ".....AAADHDABDDDHHDDAAKKKJKKJAGADBAA....", "...AADBADDBAAABBDDDDDAKKKKKJAAAAADDHAA..", ".AADDBAADDBAA.AABBDDAKKKKKJAA....AABBDAA", "ADDBAAADDAAA....AAAAKKKKJJAA.......AAAAA", "AAA.A.AAA..A........AAAAAAA............."]} };
MON_ANIM.succubus_sleep = { seq: [["n", 900], ["s1", 900], ["s2", 700], ["s3", 700], ["s4", 600], ["n", 900], ["s1", 900], ["s2", 700], ["s3", 700], ["s4", 300], ["tw", 160], ["s4", 400]], frames: {"s1": ["........................................", "........................................", "........................................", "................................LMMML...", "...................................L....", "..................................L.....", "..........................LLLL...L......", "..............AAAAA.........L...LLLLL...", "...........AAAAKKKAAA......L............", "........AAAAKKKKKKGGGAAA..LLLL..........", ".......AMMGFKKGFGGFKGKKFAAA.............", "......AMMGGKKFGGGKKKGFGGGGAA............", ".....AMMMFKFGGGGGKGGFGGGGFFAA...........", "...AAMMMFKKGGGGGGGGFGFGGFFFFAA..........", "..AMMMMMFKGGGGGGGGGGGGKKFKKFFA..........", ".AMMAMMFGGGGGGGGGGGGGFKFKFFKFFA.........", "AMMAMMLFGGGGGGGGGGGFGFKFFFKFFFAA........", "AMMAMMFFGGGGGGGGGGGGFFFKFKFFFGFA........", "ALLMMLFFGGGCCCFFFGFFFGFFKFFFFFCC........", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCA.......", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCTTT.....", "..AAMLFCCCCCCCCCCCCCCCCCCCCCCCCA...T....", ".AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA....T...", ".AJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ....T...", "...AJAA.....................AJHA.....T..", "...AAA......................AAAA....I.I.", "...................................IIIII", "....................................III.", ".....................................I..", "........................................"], "s2": ["........................................", "........................................", "................................LMMML...", "...................................L....", "..................................L.....", "..........................LLLL...L......", "............................L...LLLLL...", "..............AAAAA........L............", "...........AAAAKKKAAA.....LLLL..........", "........AAAAKKKKKKGGGAAA................", ".......AMMGFKKGFGGFKGKKFAAA.............", "......AMMGGKKFGGGKKKGFGGGGAA............", ".....AMMMFKFGGGGGKGGFGGGGFFAA...........", "...AAMMMFKKGGGGGGGGFGFGGFFFFAA..........", "..AMMMMMFKGGGGGGGGGGGGKKFKKFFA..........", ".AMMAMMFGGGGGGGGGGGGGFKFKFFKFFA.........", "AMMAMMLFGGGGGGGGGGGFGFKFFFKFFFAA........", "AMMAMMFFGGGGGGGGGGGGFFFKFKFFFGFA........", "ALLMMLFFGGGCCCFFFGFFFGFFKFFFFFCC........", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCA.......", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCTTT.....", "..AAMLFCCCCCCCCCCCCCCCCCCCCCCCCA...T....", ".AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA....T...", ".AJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ....T...", "...AJAA.....................AJHA.....T..", "...AAA......................AAAA....I.I.", "...................................IIIII", "....................................III.", ".....................................I..", "........................................"], "s3": ["........................................", "................................LMMML...", "...................................L....", "..................................L.....", ".................................L......", "................................LLLLL...", "........................................", "........................................", "..............AAAAA.....................", "...........AAAAKKKAAA...................", "........AAAAKKKKKKGGGAAA................", ".......AMMGFKKGFGGFKGKKFAAA.............", "......AMMGGKKFGGGKKKGFGGGGAA............", ".....AMMMFKFGGGGGKGGFGGGGFFAA...........", "...AAMMMFKKGGGGGGGGFGFGGFFFFAA..........", "..AMMMMMFKGGGGGGGGGGGGKKFKKFFA..........", ".AMMAMMFGGGGGGGGGGGGGFKFKFFKFFA.........", "AMMAMMLFGGGGGGGGGGGFGFKFFFKFFFAA........", "AMMAMMFFGGGGGGGGGGGGFFFKFKFFFGFA........", "ALLMMLFFGGGCCCFFFGFFFGFFKFFFFFCCA.......", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCTTT.....", "..AAMLFCCCCCCCCCCCCCCCCCCCCCCCCA...T....", ".AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA....T...", ".AJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ....T...", "...AJAA.....................AJHA.....T..", "...AAA......................AAAA....I.I.", "...................................IIIII", "....................................III.", ".....................................I..", "........................................"], "s4": ["........................................", "........................................", "........................................", "........................................", "........................................", "........................................", "........................................", "........................................", "..............AAAAA.....................", "...........AAAAKKKAAA...................", "........AAAAKKKKKKGGGAAA................", ".......AMMGFKKGFGGFKGKKFAAA.............", "......AMMGGKKFGGGKKKGFGGGGAA............", ".....AMMMFKFGGGGGKGGFGGGGFFAA...........", "...AAMMMFKKGGGGGGGGFGFGGFFFFAA..........", "..AMMMMMFKGGGGGGGGGGGGKKFKKFFA..........", ".AMMAMMFGGGGGGGGGGGGGFKFKFFKFFA.........", "AMMAMMLFGGGGGGGGGGGFGFKFFFKFFFAA........", "AMMAMMFFGGGGGGGGGGGGFFFKFKFFFGFA........", "ALLMMLFFGGGCCCFFFGFFFGFFKFFFFFCCA.......", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCTTT.....", "..AAMLFCCCCCCCCCCCCCCCCCCCCCCCCA...T....", ".AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA....T...", ".AJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ....T...", "...AJAA.....................AJHA.....T..", "...AAA......................AAAA....I.I.", "...................................IIIII", "....................................III.", ".....................................I..", "........................................"], "tw": ["........................................", "........................................", "........................................", "........................................", "........................................", "........................................", "........................................", "........................................", "..............AAAAA.....................", "...........AAAAKKKAAA...................", "........AAAAKKKKKKGGGAAA................", ".......AMMGFKKGFGGFKGKKFAAA.............", "......AMMGGKKFGGGKKKGFGGGGAA............", ".....AMMMFKFGGGGGKGGFGGGGFFAA...........", "...AAMMMFKKGGGGGGGGFGFGGFFFFAA..........", "..AMMMMMFKGGGGGGGGGGGGKKFKKFFA..........", ".AMMAMMFGGGGGGGGGGGGGFKFKFFKFFA.........", "AMMAMMLFGGGGGGGGGGGFGFKFFFKFFFAA........", "AMMAMMFFGGGGGGGGGGGGFFFKFKFFFGFA........", "ALLMMLFFGGGCCCFFFGFFFGFFKFFFFFCCA.......", ".ALMMLFGGCCCCCCCFFFFFFFFFFFFCCCCTTT.....", "..AAMLFCCCCCCCCCCCCCCCCCCCCCCCCA...T....", ".AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA....T...", ".AJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ....T.T.", "...AJAA.....................AJHA.....I.I", "...AAA......................AAAA....IIII", ".....................................III", "......................................I.", "........................................", "........................................"]} };
MON_ANIM.succubus_dead = { seq: [["n", 1400], ["eye", 500], ["n", 500], ["eye", 500], ["n", 900], ["nod", 260], ["n", 1300], ["g2", 70], ["g1", 140], ["g2", 70], ["n", 1500], ["eye", 500], ["n", 500], ["eye", 500], ["n", 700], ["nod", 260], ["n", 260], ["nod", 260], ["n", 1300]], frames: {"g2": ["..............AAA.....AAAA..............", ".............AFHA......AFFA.............", "............AHFA..AAAA..AFBA............", "...........AFBAVAATTPPAAVABFA...........", "...........AFBAATPPPPPPTAABFA...........", "...........ABBBPTTPPPIITPPBBA...........", "............AAPTTPPIIIIPPPAA............", "............APTPPIPPPIMIPPPA............", "...........APTTIPTPPIMQMIITPA...........", "...........APPPTPPPIMRQQQMIPAAAAA.......", "...........APTTPPPIMQQQBAAMIPAQQMA......", ".....AA...APTPPIPIMQQQBAQQQPQMMAVAA.....", "...AAFA...APPIPIIBQQQQQQQQTBMAIAVAFAA...", "..AFBBA..APPIPIMQQBBQAAAATUTAPPAVABBFA..", ".AFGJBA..APIIAAAAAAQAGDUUATAIPPAVABJGFA.", ".ABGGAFAAAPPPAUUDGAAAQQQQAMPIPAAAFAGGBA.", "AFGJGGBAPPIIPARQQMAQAAAAAAIPPIPPABGGJGFA", "AGGGDBATPPAPPIAAAAAMQQQMJQAIPAPPTABDGGGA", "AGGGBAPPAAAAPPIMMJMQQDQQQQAIPAAAPPABGGGA", "AABBGAAAKSSAAPPAQQQQQJQQQMAPASSKAAAGBBAA", "...AAPASSKSKSSAAAAMQQQQMAASSKSKSSAPAA...", "...APPANLECSSKSSSAAAAMAASSKSSCELNAPPA...", "...APPALCCCECSSKSSAAAASSKSSCECCCLAPPA...", "..APAAACCCCCEEEESSSSSSSSEEEECCCCCAAAPA..", "..APAFFFACCCCCCEEEEEEEEECJJCJJCAFFFAPA..", "..AIAFAAACCCCCCCEALNNLAEJJJJJJJAAAFAIA..", "..APAFFFAACCCCCCEAECCEAECJJJJJCAFFFAPA..", "..APPAFFAACCCCCCCAECCEACCCJJJCCAFFAPPA..", ".ATPABAFALLCCCCCCALNNLACCCCJCCLAFABAPTA.", "..AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.."], "g1": ["..............AAA.....AAAA..............", ".............AFHA......AFFA.............", "............AHFA..AAAA..AFBA............", "...........AFBAVAATTPPAAVABFA...........", "...........AFBAATPPPPPPTAABFA...........", "...........ABBBPTTPPPIITPPBBA...........", "............AAPTTPPIIIIPPPAA............", "............APTPPIPPPIMIPPPA............", "...........APTTIPTPPIMQMIITPA...........", "...........APPPTPPPIMRQQQMIPAAAAA.......", "...........APTTPPPIMQQQBAAMIPAQQMA......", ".....AA...APTPPIPIMQQQBAQQQPQMMAVAA.....", "...AAFA...APPIPIIBQQQQQQQQUBMAIAVAFAA...", "..AFBBA..APPIPIMQQBBQAAAAUUUAPPAVABBFA..", ".AFGJBA..APIIAAAAAAQAGDUUAUAIPPAVABJGFA.", ".ABGGAFAAAPPPAUUDGAAAQQQQAMPIPAAAFAGGBA.", "AFGJGGBAPPIIPARQQMAQAAAAAAIPPIPPABGGJGFA", "AGGGDBATPPAPPIAAAAAMQQQMJQAIPAPPTABDGGGA", "AGGGBAPPAAAAPPIMMJMQQDQQQQAIPAAAPPABGGGA", "AABBGAAAKSSAAPPAQQQQQJQQQMAPASSKAAAGBBAA", "...AAPASSKSKSSAAAAMQQQQMAASSKSKSSAPAA...", "...APPANLECSSKSSSAAAAMAASSKSSCELNAPPA...", "...APPALCCCECSSKSSAAAASSKSSCECCCLAPPA...", "..APAAACCCCCEEEESSSSSSSSEEEECCCCCAAAPA..", "..APAFFFACCCCCCEEEEEEEEECJJCJJCAFFFAPA..", "..AIAFAAACCCCCCCEALNNLAEJJJJJJJAAAFAIA..", "..APAFFFAACCCCCCEAECCEAECJJJJJCAFFFAPA..", "..APPAFFAACCCCCCCAECCEACCCJJJCCAFFAPPA..", ".ATPABAFALLCCCCCCALNNLACCCCJCCLAFABAPTA.", "..AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.."], "eye": ["..............AAA.....AAAA..............", ".............AFHA......AFFA.............", "............AHFA..AAAA..AFBA............", "...........AFBAVAATTPPAAVABFA...........", "...........AFBAATPPPPPPTAABFA...........", "...........ABBBPTTPPPIITPPBBA...........", "............AAPTTPPIIIIPPPAA............", "............APTPPIPPPIMIPPPA............", "...........APTTIPTPPIMQMIITPA...........", "...........APPPTPPPIMRQQQMIPAAAAA.......", "...........APTTPPPIMQQQBAAMIPAQQMA......", ".....AA...APTPPIPIMQQQBAQQQPQMMAVAA.....", "...AAFA...APPIPIIBQQQQQQQQTBMAIAVAFAA...", "..AFBBA..APPIPIMQQBBQAAAATUTAPPAVABBFA..", ".AFGJBA..APIIAAAAAAQADGUUATAIPPAVABJGFA.", ".ABGGAFAAAPPPAUUGDAAAQQQQAMPIPAAAFAGGBA.", "AFGJGGBAPPIIPARQQMAQAAAAAAIPPIPPABGGJGFA", "AGGGDBATPPAPPIAAAAAMQQQMJQAIPAPPTABDGGGA", "AGGGBAPPAAAAPPIMMJMQQDQQQQAIPAAAPPABGGGA", "AABBGAAAKSSAAPPAQQQQQJQQQMAPASSKAAAGBBAA", "...AAPASSKSKSSAAAAMQQQQMAASSKSKSSAPAA...", "...APPANLECSSKSSSAAAAMAASSKSSCELNAPPA...", "...APPALCCCECSSKSSAAAASSKSSCECCCLAPPA...", "..APAAACCCCCEEEESSSSSSSSEEEECCCCCAAAPA..", "..APAFFFACCCCCCEEEEEEEEECJJCJJCAFFFAPA..", "..AIAFAAACCCCCCCEALNNLAEJJJJJJJAAAFAIA..", "..APAFFFAACCCCCCEAECCEAECJJJJJCAFFFAPA..", "..APPAFFAACCCCCCCAECCEACCCJJJCCAFFAPPA..", ".ATPABAFALLCCCCCCALNNLACCCCJCCLAFABAPTA.", "..AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.."], "nod": ["........................................", "..............AAA.....AAAA..............", ".............AFHA......AFFA.............", "............AHFA..AAAA..AFBA............", "...........AFBAVAATTPPAAVABFA...........", "...........AFBAATPPPPPPTAABFA...........", "...........ABBBPTTPPPIITPPBBA...........", "............AAPTTPPIIIIPPPAA............", "............APTPPIPPPIMIPPPA............", "...........APTTIPTPPIMQMIITPA...........", "...........APPPTPPPIMRQQQMIPAAAAA.......", "...........APTTPPPIMQQQBAAMIPAQQMA......", "...A.AA...APTPPIPIMQQQBAQQQPQMMAVAA.A...", "..AFAFA...APPIPIIBQQQQQQQQTBMAIAVAFAFA..", ".AFGBBA..APPIPIMQQBBQAAAATUTAPPAVABBGFA.", ".ABGJBA..APIIAAAAAAQAGDUUATAIPPAVABJGBA.", "AFGJGAFAAAPPPAUUDGAAAQQQQAMPIPAAAFAGJGFA", "AGGGGGBAPPIIPARQQMAQAAAAAAIPPIPPABGGGGGA", "AGGGDBATPPAPPIAAAAAMQQQMJQAIPAPPTABDGGGA", "AABBGAAAKSSAAPPAQQQQQJQQQMAPASSKAAAGBBAA", "...AAPASSKSKSSAAAAMQQQQMAASSKSKSSAPAA...", "...APPANLECSSKSSSAAAAMAASSKSSCELNAPPA...", "...APPALCCCECSSKSSAAAASSKSSCECCCLAPPA...", "..APAAACCCCCEEEESSSSSSSSEEEECCCCCAAAPA..", "..APAFFFACCCCCCEEEEEEEEECJJCJJCAFFFAPA..", "..AIAFAAACCCCCCCEALNNLAEJJJJJJJAAAFAIA..", "..APAFFFAACCCCCCEAECCEAECJJJJJCAFFFAPA..", "..APPAFFAACCCCCCCAECCEACCCJJJCCAFFAPPA..", ".ATPABAFALLCCCCCCALNNLACCCCJCCLAFABAPTA.", "..AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.."]} };
for (const a of Object.values(MON_ANIM)) a.len = a.seq.reduce((n, f) => n + f[1], 0);
// いま出すコマの名前。動かさないとき（商店の見本・「動きを減らす」設定）は 'n'
function monFrame(id, t, still) {
  const a = MON_ANIM[id]; if (!a || still || reduceMotion) return 'n';
  let k = (t || 0) % a.len; for (const [name, ms] of a.seq) { if (k < ms) return name; k -= ms; } return 'n';
}
// v1.2.7: 絵の名前。倒した姿は id + '_dead'（動きがあるのはサキュバスの読書だけ）
// v1.2.8: サキュバスは棲みつきポイントが足りないと、倒しても読書すらしてくれず布団にこもったまま（鱗雲さん「サービスしてくれない現金なサキュバス」）
function monKey(id, dead) { if (id === 'succubus' && !sucAwake()) return 'succubus_sleep'; if (dead) return id + '_dead'; return id; }
function drawMonster(ctx, W, H, { id, t, hit, dead, still }) {
  ctx.clearRect(0, 0, W, H);
  const key = monKey(id, dead), f = monFrame(key, t, still);
  const g = f === 'n' ? MON_ART[key] : MON_ANIM[key].frames[f], pal = MON_PAL[key]; if (!g) return;
  const cols = g[0].length, rows = g.length;
  const cell = Math.max(1, Math.floor(Math.min(W / cols, H / rows)));
  const ox = Math.round((W - cols * cell) / 2 + (hit ? Math.sin(t / 18) * cell * 0.6 : 0)), oy = H - rows * cell;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(W / 2, H - cell * 0.6, cols * cell * 0.4, cell * 1.1, 0, 0, Math.PI * 2); ctx.fill();
  // v1.1.14: the defeated 三毛クマ (three little bears) keeps shivering, each bear on its own beat
  const amp = Math.max(1, Math.round(cell * 0.35));
  const shiver = dead && id === 'mikeguma' ? x => { const k = x <= 12 ? 0 : x <= 26 ? 1 : 2; return [0, 1, 0, -1][(Math.floor((t || 0) / 55) + k * 3) % 4] * amp; } : null;
  for (let y = 0; y < rows; y++) { const row = g[y]; for (let x = 0; x < cols; x++) { const ch = row[x]; if (ch === '.') continue; ctx.fillStyle = pal[ch] || '#000'; ctx.fillRect(ox + x * cell + (shiver ? shiver(x) : 0), oy + y * cell, cell, cell); } }
  if (hit) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over'; }
}
function drawFoe(ctx, W, H, o) { if (isMonster(o.color)) drawMonster(ctx, W, H, { ...o, id: o.color }); else drawSlime(ctx, W, H, o); }
class SlimeView {
  constructor(cv, opts) { this.cv = cv; this.ctx = cv.getContext('2d'); this.ctx.imageSmoothingEnabled = false; this.color = 'green'; this.dead = false; this.hitUntil = 0; this.still = !!(opts && opts.static); this.sig = null; this.loop = this.loop.bind(this); if (!this.still) requestAnimationFrame(this.loop); }
  // the canvas is drawn at the screen's own pixel density, so the pixel art stays sharp on a phone
  fit() {
    const cv = this.cv, dpr = window.devicePixelRatio || 1;
    if (!cv.clientWidth) return;
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; this.ctx.imageSmoothingEnabled = false; }
  }
  draw(t) { this.fit(); drawFoe(this.ctx, this.cv.width, this.cv.height, { color: this.color, t, hit: t < this.hitUntil, dead: this.dead, still: this.still }); }
  // v1.2.5: モンスターは絵が変わったときだけ描き直す（前は同じ絵を1秒に60回描いていた）。叩かれている間・スライム・震える三毛クマは毎回描く。
  // 念のため、同じ絵のままでも1秒に1回は描き直す（端末が画面の絵を捨てたときに戻るように）。
  picture(t) {
    if (!isMonster(this.color) || t < this.hitUntil || (this.dead && this.color === 'mikeguma')) return null;
    const cv = this.cv, key = monKey(this.color, this.dead); return [key, monFrame(key, t, this.still), cv.clientWidth, cv.clientHeight, window.devicePixelRatio, Math.floor(t / 1000)].join('|');
  }
  loop(t) {
    if (!this.cv.isConnected) return;
    if (this.cv.offsetParent !== null) { const sig = this.picture(t); if (sig === null || sig !== this.sig) this.draw(t); this.sig = sig; } else this.sig = null;
    requestAnimationFrame(this.loop);
  }
  hit() { this.hitUntil = performance.now() + 180; }
}
const mini = new SlimeView($('#miniSlime')), big = new SlimeView($('#bigSlime'));

/* ---------- header / battle ---------- */
const P = () => S.progress;
/* ---------- v1.2.7 隠しモンスター（id: succubus） ----------
   隠し要素なので README・設定の「使い方」には書かない。決めごと・数え方・調整の記録は、非公開のソースの
   pc-tools/monster-art/succubus/README.txt にある（このファイルはウェブ版として公開されるので、ここには書かない）。 */
const SUC_ID = 'succubus', SUC_NEED = 150, SUC_WIN = 1000, SUC_MIN = 5, SUC_PAD = 250;
const SUC_DESC = '近頃、書房の周辺に棲みついた夢魔。\n人の欲を糧とし、夜な夜な物書きの枕元に現れる。\nどうやら、この書房にはよほど良質な餌があるらしい。';
// v1.2.13: 言葉の一覧は版で分ける。SUC_W が今の一覧（版 SUC_VER）。前の版の一覧は、記録を今の一覧に合わせて直すためだけに残す（sucMigrate）。
const sucBlob = (b64, empty) => { try { const b = atob(b64), k = 'hebikuiwashi', u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i) ^ k.charCodeAt(i % k.length); return JSON.parse(new TextDecoder().decode(u)); } catch (e) { return empty; } };
const SUC_VER = 2;
const SUC_W = sucBlob('E0cVS1EuS5PYwI7h10dOS4/M2p7H5UpFSoHb2oPJw1VNUYHw2I3u50lZS574w47J0EdOS4Ls2ZL19EpFSoz72YL2wVVNUY7pz4D7wUlZS5DG647g6EdOS4zS8Z7i20pFSoPjzI/N8VVNUYzT6IzCxElZS5D1xI7J0UdOS4zo15PZy0pFSo3+9Y7W01VNUYDr4YPB+0lZS5/j+oDl5kdOS4P34J/rzkpFSo3o2IP/xlVNUY/O8I3B60lZS5DG643970dOS47f85/j+kpFSoPVwo3V0VVNUY7p+oDe3ElZS5Hl6I7f2kdOS43CwpHRx0pFSoLQ143D21VNUY3Z7ILQ10lZS5LN/43K2EdOS43CwpTj+kpFSoPVwoLoyFVNUY7q7YHY4klZS5Tg+Yvoy4bj2Ij07VVNUYvrx4bhw4j24ZTi2Yvr0UdOS4j285Ti+Ivr0UdOS4j23ZTj0ovrxobh40lZS5Tg0ovr+4bj1ElZS5TgzYvr+4bj+klZS5Tg0ovr+4bj+klZS5Tg+YvoyYbg+oj01FVNUYHE/ILc7ElZS5PZ84/gwUdOS4j3zZTi8ovqyobh7UlZS5Tg+Yvo1obg+oj0+lVNUYDvy0dOS47Q2p74w0pFSo3+9Yzc3VVNUYDr4YDB00lZS5LW24zQ20dOS4j30pTi8Ivrx4bg0ElZS5Ti5ovrz4bhwElZS5Lq8IDc30dOS4zS8Z/Q9UpFSo3g4Ij02pTj+kpFSo3g4IP/2FVNUYDm4oz06UlZS57px43my0dOS47l+ZDTzUpFSobg0Ij285Ti2Ivq9kdOS4j3wpTi2YHP/kdOS4765ZPZ60pFSoDt5YPy6VVNUYvryobh5Yj30FVNUYvryobh4oj2w5TiwIvr2Ibg0ElZS5Tj14vqwYbh94j26JTj2UpFSoz72Y7vy1VNUYzV8oz72UlZS5Tj2Yvq1IbgxYj305Ti00pFSobgw4j2wpTj34vr0YbhyYj30FVNUYvrwobh44j24pTiz0pFSobgxoj22pTi+EpFSoDtyo7h7pLE+ozS/UdOS4j335Tiz4vqyYbh2klZS5/H5Y3OzkdOS4zA35Lh2EpFSoP1wI3J5lVNUY7j1Yzi6ElZS5Ti4ovrzIbh+Ij22lVNUY3V3YD84klZS5Ldxo3UykdOS4j285Ti8Ivq7obgyoj22pTjw0pFSobh9Ij2wpTi8ovrwkdOS4j29pTi7Ivr0oDv6o750FVNUY3jy4Ph7ElZS5PYwozTzEdOS4PJw5LG1UpFSoDl5YPL2FVNUYDW+Y3Ew4zu0ZLG1UpFSoPm8o7nxVVNUYDuwoPn2UlZS5Ho+I7ew0dOS4j30pTiwIvr0obhw0lZS5Ti7Yvq24bg04j2w1VNUYvq+YbgzYj305Ti2UpFSoPr4oj32pTj3kpFSobgw4j245Ti6EpFSobhzYj2w5Ti8ovq20dOS4j2zZTi2Yvq9obh2klZS5DV04DryUdOS4j0/pTg4Ivr40dOS4j0/pTg4Ivoy0dOS4j0/pTg4Ivr4UdOS4j0/pTg4Ivr5EdOS4j0/pTg4Ivo7EdOS4j0/pTg4Ivo/4bj+klZS5LF2YDs10dOS47z7J/kzEpFSoPm8o3nwlVNUY3/8EdOS4z0wpDk1EpFSoL01UlZS5DUxYHJ6kdOS4351pLk1kpFSoL71I3K6FVNUY3Y0YLJ4klZS5/rwo3V6UdOS4ze1lVNUY3g84L53UlZS5L4243H8EdOS4j30JTi2Yvq64bh4UlZS5H9843MzUdOS4zA+ZLx+4HqwEdOS43GwZTg/YDX1EdOS4/K9J/MxI7f2kdOS4P20ZTg3Yvo3Ybj5oj34JTgzEpFSo3h0Yj0x57B8UpFSo3m84j0x5Pa64vo+YPC0ElZS5/kzIvoxoHZ8Yj0+JHBykpFSoHa4ozo6VVNUYDM9kdOS4zf6J/UxEpFSoDP+Y7bx1VNUY/D7Ibj14j341VNUY/b8I3k9UkoRVUZUVIySo3q5Y38+pTg0kpFSo3q5YLJ+lVNUYzT5IP884P95VVNUY3V6Y3q5UlZS5/p/47hzkdOS4P95ZLk+4zR4YDN0UlZS5L19Ivr+oD78klZS5He0ovr5I3DyklZS57S1oDr5EdOS4P35ZLO4UpFSoDT2IP35VVNUY312I3g5UlZS5PbyY7Z/4bjx4zA357B8UpFSoLX34LV65H97EpFSozlyoj345DKzEpFSozlyoze1lVNUY/gwYDb24j0/pDKzEpFSoLJ1oze0FVNUYDs0Ybjwo/N6ZDo2kpFSo3h0Yj0wpPZ84/gwUdOS4j2/JTj1IvqwYbh1Yj2w1VNUY3/8IPjxklZS5H1zYD8wUdOS4351pLk1o7E5EdOS43D4ZLt5Y3wwIDM8UlZS5Hl7IDP8oD7wY7b8VVNUY/w0oDB2Y7swZLP60pFSoDz1Y7l0ZL4243H8EdOS4j30JTi2Yvq64bh4Yj0x5Lk1ovoy4bj9klZS5Ti84vq24bg0Yj2zpTiwIvoxoP+6Y7QzFVNUY7d9oLI9oj0x5H9843MzUdOS4L005/W0ovoxoP+6Y7QzFVNUY3bwYbjx4zf6J/UxEpFSozIwYj0x5DL8oDc30dOS47F+JTg5Ivo+0dOS4j08JTg4Ivo/4bj+klZS5/Iwovo/4bj+klZS5Hrz4vo/4bj+klZS5LW3Yvo/4bj+kkoFA==', { w: [], x: [] });   // 版2（1.2.13〜）
const SUC_W1 = sucBlob('E0cVS1EuS5PYwI7h10dOS4/M2p7H5UpFSoHb2oPJw1VNUYHw2I3u50lZS574w47J0EdOS4Ls2ZL19EpFSoz72YL2wVVNUY7pz4D7wUlZS5DG647g6EdOS4zS8Z7i20pFSoPjzI/N8VVNUYzT6IzCxElZS5D1xI7J0UdOS4zo15PZy0pFSo3+9Y7W01VNUYDr4YPB+0lZS5/j+oDl5kdOS4P34J/rzkpFSo3o2IP/xlVNUY/O8I3B60lZS5DG643970dOS47f85/j+kpFSoPVwo3V0VVNUY7p+oDe3ElZS5Hl6I7f2kdOS43CwpHRx0pFSoLQ143D21VNUY3Z7ILQ10lZS5LN/43K2EdOS43CwpTj+kpFSoPVwoLoyFVNUY7q7YHY4klZS5Tg+Yvoy4bj2Ij07VVNUYvrx4bhw4j24ZTi2Yvr0UdOS4j285Ti+Ivr0UdOS4j23ZTj0ovrxobh40lZS5Tg0ovr+4bj1ElZS5TgzYvr+4bj+klZS5Tg0ovr+4bj+klZS5Tg+YvoyYbg+oj01FVNUYHE/ILc7ElZS5PZ84/gwUdOS4j3zZTi8ovqyobh7UlZS5Tg+Yvo1obg+oj0+lVNUYDvy0dOS47Q2p74w0pFSo3+9Yzc3VVNUYDr4YDB00lZS5LW24zQ20dOS4j30pTi8Ivrx4bg0ElZS5Ti5ovrz4bhwElZS5Lq8IDc30dOS4zS8Z/Q9UpFSo3g4Ij02pTj+kpFSo3g4IP/2FVNUYDm4oz06UlZS57px43my0dOS47l+ZDTzUpFSobg0Ij285Ti2Ivq9kdOS4j3wpTi2YHP/kdOS4765ZPZ60pFSoDt5YPy6VVNUY3Nwo3n1klZS5Ln9oDs10dOS43x8pHz2EpFSoD08UlZS5Dg2I/sz0dOS4zj1VVNUY/c3ozC60lZS5HtzI3szUdOS4zs1JHe8kpFSoDT0Ize4lVNUYDj2YDe6ElZS5DKzEpFSoDr8ozu3VVNUY3wwIDM8UlZS5Tjyovqwobh6oj24VVNUY716IDHzElZS5DU44354IzhwUlZS5HS24vo5o3c1UlZS5Pe7oDE34PU20lZS5/iy4voxobj3Ij05pTj+ovo10dOS4P20ZTg3YHJ6kdOS4Px85Tg3YzS8Ibj+I3V0FVNUYDs14bjx4/O8ZTg4o7J0UdOS4/N4pD880pFSo3H90lZS5DL8oDc30dOS47Y+ZLP3Uo0REcaS1EuS5/p/47g+4bjyElZS5/p/4HV+0dOS4/P5ZH/6YDh5EdOS47J6J/p/0pFSo3q5Y39z1VNUYDh5IDn4Y/N4JLOy0pFSoD27oj3+5L46EpFSoPdyIj35Z/A0EpFSozRzIP35VVNUYDr5IDN+0lZS5LQwoDr5EdOS47p2Z/j/0pFSoHY043F/pTg3Y/c3ozC60lZS5DUxYHJ6oP+9klZS57m0Ivr4oLJ1klZS57m0I/C10dOS4z8wJLYwYvo/4LJ1klZS5DKzI/C0UdOS4Pw0JTg2IzR6ILrwElZS5/iy4vow4Ha6Yz8wFVNUYvq/Ybgzoj2wJTiz4vqwkdOS47j8ZHg3EpFSoP214PgwFVNUY7l14DnzI3Y5VVNUY7f4IDu/47swZLP60pFSoPm9oPT85L4243H8EdOS4zs05LCw43wwIDM8UlZS5Lwz4350ID7wY7b8VVNUYvr0Ybhw4j26pTi+4voxoDnzIj0ypTg7EpFSobh6Yj22pTjy4vqz4bh2oj0x5H9843MzUdOS43B95DL7IvoxoP+6Y7QzFVNUYHo0o3VyIj0x5H9843MzUdOS47HwJTg3Y/D6Y3X3klZS57L24voxoLI6IPA3lU8Dg==', { w: [], x: [] });   // 版1（1.2.12）
const SUC_W0 = sucBlob('E0cKS1EuS5PYwI7h10dOS4/M2p7H5UpFSoHb2oPJw1VNUYHw2I3u50lZS574w47J0EdOS4Ls2ZL19EpFSoz72YL2wVVNUY7pz4D7wUlZS5DG647g6EdOS4zS8Z7i20pFSoPjzI/N8VVNUYzT6IzCxElZS5D1xI7J0UdOS4zo15PZy0pFSo3+9Y7W01VNUYDr4YPB+0lZS5/j+oDl5kdOS4P34J/rzkpFSo3o2IP/xlVNUY/O8I3B60lZS5DG643970dOS47f85/j+kpFSoPVwo3V0VVNUY7p+oDe3ElZS5Hl6I7f2kdOS43CwpHRx0pFSoLQ143D21VNUY3Z7ILQ10lZS5LN/43K2EdOS43CwpTj+kpFSoPVwoLoyFVNUY7q7YHY4klZS5Tg+Yvoy4bj2Ij07VVNUYvrx4bhw4j24ZTi2Yvr0UdOS4j285Ti+Ivr0UdOS4j23ZTj0ovrxobh40lZS5Tg0ovr+4bj1ElZS5TgzYvr+4bj+klZS5Tg0ovr+4bj+klZS5Tg+YvoyYbg+oj01FVNUYHE/ILc7ElZS5PZ84/gwUdOS4j3zZTi8ovqyobh7UlZS5Tg+Yvo1obg+oj0+lVNUYDvy0dOS47Q2p74w0pFSo3+9Yzc3VVNUYDr4YDB00lZS5LW24zQ20dOS4j30pTi8Ivrx4bg0ElZS5Ti5ovrz4bhwEkoRVUNUVIySoD27klZS5/p/0pFSoDy+Y30xlVNUYDr5EdOS4LT/5DM+EpFSozs/4LfwVVNUY3Nwo3n1klZS5Ln9oDs10dOS476ypTg1ovo+UdOS476ypPa64vo+UdOS437zJLxyEpFSoPm8o3nwlVNUY/98ID78oj01lVNUY3/8EdOS4z0wpDk1EpFSoL01UlZS5/02kpFSo3q+UlZS5He0kpFSoLX34LV61VNUY7l14DnzElZS5D4zo7W6UdOS47E0JDK+EpFSo3o2I7J6FVNUY/C10dOS4788pD6x0o0REcaS1EuS5/p/47g+4bjyElZS5/p/4HV+0dOS4/P5ZH/6YDh5EdOS47J6J/p/0pFSo3q5Y39z1VNUYDh5IDn4Y/N4JLOy0pFSoD27oj3+5L46EpFSoPdyIj35Z/A0EpFSozRzIP35VVNUYDr5IDN+0lZS5LQwoDr5EdOS47p2Z/j/0pFSoHY043F/pTg3Y/c3ozC60lZS5DUxYHJ6oP+9klZS57m0Ivr4oLJ1klZS57m0I/C10dOS4z8wJLYwYvo/4LJ1klZS5DKzI/C0UdOS4Pw0JTg2IzR6ILrwElZS5/iy4vow4Ha6Yz8wFVNUYvq/Ybgzoj2wJTiz4vqwkdOS47j8ZHg3EpFSoP214PgwFVNUY7l14DnzI3Y5VU8Dg==', { h: [], l: [], x: [] });   // 1.2.11 まで（言葉1点・0.2点の数え方）
const kanaH = t => String(t).replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const sucRe = list => (list && list.length) ? new RegExp(list.map(kanaH).sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null;
const SUC_LISTS = { 1: { re: sucRe(SUC_W1.w), x: sucRe(SUC_W1.x) }, 2: { re: sucRe(SUC_W.w), x: sucRe(SUC_W.x) } };
const SUC_RE = SUC_LISTS[SUC_VER].re, SUC_X = SUC_LISTS[SUC_VER].x;
// 文章の濃い場面の字数（ver を渡すと、その版の一覧で測る）
function sucScore(text, ver) {
  const L = SUC_LISTS[ver] || SUC_LISTS[SUC_VER];
  let t = String(text || '').replace(rubyRe(), (...a) => { const [b, r] = rubyParts(a); return b + r; }).replace(/<br\s*\/?>/gi, '').replace(/[ \t\u3000]/g, '').replace(/\n+/g, '\n');
  t = kanaH(t); if (L.x) t = t.replace(L.x, m => '\u0000'.repeat(m.length));
  if (!L.re) return 0;
  const pos = []; L.re.lastIndex = 0; let m; while ((m = L.re.exec(t))) pos.push(m.index);
  let lo = 0, hi = 0, total = 0, cs = 0, ce = 0;
  for (const q of pos) {
    while (pos[lo] < q - SUC_WIN) lo++;
    while (hi < pos.length && pos[hi] <= q + SUC_WIN) hi++;
    if (hi - lo < SUC_MIN) continue;
    const s0 = Math.max(0, q - SUC_PAD), e0 = Math.min(t.length, q + SUC_PAD);
    if (s0 > ce) { total += ce - cs; cs = s0; ce = e0; } else if (e0 > ce) ce = e0;
  }
  return total + ce - cs;
}
// 1.2.11 までの数え方（記録の引き継ぎだけに使う）：[はっきりした言葉の数, ふつうの言葉の数]。ルビは1語（親文字とふりがなの高い方）
const SUC0_H = sucRe(SUC_W0.h), SUC0_L = sucRe(SUC_W0.l), SUC0_X = sucRe(SUC_W0.x);
function sucRaw0(t) { t = kanaH(t); if (SUC0_X) t = t.replace(SUC0_X, '\u0000'); const n = re => re ? (t.match(re) || []).length : 0; return [n(SUC0_H), n(SUC0_L)]; }
const sucVal0 = c => c[0] + c[1] * 0.2;
function sucScore0(text) {
  let h = 0, l = 0;
  const rest = String(text || '').replace(rubyRe(), (...a) => { const [b, r] = rubyParts(a); const cb = sucRaw0(b), cr = sucRaw0(r), c = sucVal0(cb) >= sucVal0(cr) ? cb : cr; h += c[0]; l += c[1]; return '\u0000'; });
  const c = sucRaw0(rest); return [h + c[0], l + c[1]];
}
const sucKey = (wid, cid) => wid + '/' + cid;
function sucAdd(wid, cid, d) {
  const p = P(); if (!p || !wid || !cid || !d) return;
  const k = sucKey(wid, cid), r = (p.sucD || {})[k] || [0, 0];
  p.sucD = { ...(p.sucD || {}), [k]: [Math.max(0, r[0] + d), Date.now(), SUC_VER] }; saveProgress();   // v1.2.13: 3つ目は一覧の版（ない記録は版1）
}
function sucMove(from, to) {   // 章・作品の名前を変えたとき・章を別の本へ移したとき（from・to は "作品/章" か "作品/"）
  const p = P(); if (!p || !p.sucD || from === to) return; let moved = false; const o = {};
  for (const [k, r] of Object.entries(p.sucD)) { if (k === from || (from.endsWith('/') && k.startsWith(from))) { o[to + k.slice(from.length)] = [r[0], Date.now(), r[2] || 1]; o[k] = [0, Date.now(), SUC_VER]; moved = true; } else if (!(k in o)) o[k] = r; }
  if (moved) { p.sucD = o; saveProgress(); }
}
function sucWorkPts(w) {
  const p = P(); if (!p || !p.sucD || !w) return 0; let n = 0;
  for (const c of [...(w.chapters || []), ...(w.hidden || [])]) { const r = p.sucD[sucKey(w.id, c.id)]; if (r) n += r[0]; }
  return n / 100;
}
const sucMax = () => Math.max(0, ...(S.works || []).map(sucWorkPts));
const sucAwake = () => !S.worksReady || sucMax() >= SUC_NEED;   // 本棚を読み込む前は起きている扱い
function sucArrive(p, k) {
  if (!p || !S.worksReady || p.sucChk === k || p.kills[k] || p.owned.slime.includes(SUC_ID)) return;
  p.sucChk = k;
  if (sucMax() >= SUC_NEED) {
    p.owned.slime = [...p.owned.slime, SUC_ID]; p.sucArr = { day: k, seen: false };
    p.foeSeen = { ...(p.foeSeen || {}), [SUC_ID]: k };
    if (p.settings.foeRandom) p.foeOf = { day: k, id: SUC_ID, at: Date.now() };
    setTimeout(sucNotice, 600);
  }
  saveProgress();
}
// 初めてあらわれたときのお知らせ（1回だけ。ほかの窓が開いていたら閉じてから）
function sucNotice() {
  const p = P(); if (!p || !p.sucArr || p.sucArr.seen || !p.owned.slime.includes(SUC_ID)) return;
  if (dlg.open) { dlg.addEventListener('close', () => setTimeout(sucNotice, 400), { once: true }); return; }
  p.sucArr.seen = true; saveProgress(true);
  openDlg(`<div class="dlg celebrate suc-come"><canvas id="cSl" width="192" height="144" style="width:144px;height:108px;image-rendering:pixelated;margin:0 auto;display:block"></canvas><h3>夢魔・サキュバス</h3><p style="margin:0">あなたの筆に惹かれて、サキュバスがやってきた……</p><p class="muted small suc-desc">${esc(SUC_DESC).replace(/\n/g, '<br>')}</p><div><button class="btn gold" data-close>とじる</button></div></div>`,
    d => { const v = new SlimeView(d.querySelector('#cSl'), { static: true }); v.color = SUC_ID; v.draw(0); requestAnimationFrame(() => v.draw(0)); });
}
function sucDescDlg() {
  openDlg(`<div class="dlg celebrate suc-come"><canvas id="cSl" width="192" height="144" style="width:144px;height:108px;image-rendering:pixelated;margin:0 auto;display:block"></canvas><h3>夢魔・サキュバス</h3><p class="muted small suc-desc">${esc(SUC_DESC).replace(/\n/g, '<br>')}</p><div><button class="btn" data-close>とじる</button></div></div>`,
    d => { const v = new SlimeView(d.querySelector('#cSl'), { static: true }); v.color = SUC_ID; v.draw(0); requestAnimationFrame(() => v.draw(0)); });
}
// 執筆画面：開いている章の点を覚えておき、打つたびに比べる
const SUCE = { key: null, c: 0, clip: '' };
// v1.2.13: 一覧を変えても点を0に戻さない。章を開いたときに、その章の記録を今の一覧に合わせて直す（「打った割合」を引き継ぐ）。
//  ・前の版の一覧で付いた記録：新しい字数 ＝ 記録 × 今の一覧で測った字数 ÷ 前の一覧で測った字数（今の一覧で測った字数を超えない）。
//    前の一覧で0字の章は割合が出せないので、記録はそのまま。
//  ・1.2.11 までの記録（progress.suc）が残っていたら：打った割合 ＝ 記録の点 ÷ 本文を1.2.11の数え方で測った点（1を超えない）。
//    今の一覧で測った字数 × 打った割合 を足し（今の一覧で測った字数を超えない）、使った印に [0, 0, 時刻] にする（同期で広まる）。
function sucMigrate(k, text) {
  const p = P(); if (!p || !k) return;
  let r = (p.sucD || {})[k], changed = false; const now = sucScore(text);
  if (r && (Number(r[2]) || 1) < SUC_VER) {
    const before = sucScore(text, Number(r[2]) || 1);
    r = [before > 0 ? Math.min(now, Math.round(r[0] * now / before)) : r[0], Date.now(), SUC_VER];
    p.sucD = { ...(p.sucD || {}), [k]: r }; changed = true;
  }
  const o = (p.suc || {})[k];
  if (Array.isArray(o) && (o[0] > 0 || o[1] > 0)) {
    const tv = sucVal0(sucScore0(text)), rv = sucVal0(o), cur = r ? r[0] : 0;
    const est = tv > 0 ? Math.round(now * Math.min(1, rv / tv)) : 0;
    p.sucD = { ...(p.sucD || {}), [k]: [Math.max(cur, Math.min(now, cur + est)), Date.now(), SUC_VER] };
    p.suc = { ...p.suc, [k]: [0, 0, Date.now()] }; changed = true;
  }
  if (changed) saveProgress();
}
function sucBase() { SUCE.key = loaded.key; sucMigrate(loaded.key, edText.value); SUCE.c = sucScore(edText.value); }
function sucEdit(counted) {
  if (!loaded.key || PM.on) return;
  if (SUCE.key !== loaded.key) { sucBase(); return; }
  const c = sucScore(edText.value), d = c - SUCE.c; SUCE.c = c;
  if (counted && d) sucAdd(S.curWork, S.curCh, d);
}
const sucClipNorm = t => String(t || '').replace(/\r/g, '');
// v1.2.6: 「持っているものから毎日ランダム」の選び方（claude.ai のメモ「蛇喰鷲書房_討伐対象の出方」）
// 前は hashN('foe'+日付) % 数 で、日付の1の位が1つ進むと順番も1つ進むため、ほぼ順番に回っていた（3体なら3日に1回同じ子）。
// いまは重み付きのランダム：
//  ・久しぶりボーナス：N＝持っている数、gap＝最後に出てからの日数。重み × (1 + (max(0, gap−N) ÷ (N/2))²)
//  ・曜日ボーナス：月 一角ウサギ／火 ドラゴン／水 ケルピー／金 グリフォン／土 三毛クマ は、その曜日だけ重み ×1.4（気のせいくらいの弱さ）
//  ・買ったばかりの子：買った日から「2N日出ていない」扱いで数える
// 使う乱数は日付から作る（同じ記録なら PC とスマホで同じ子になる）。記録は progress の
//  foeSeen {id: 最後に出た日}、foeBought {id: 買った日}、foeStart（この仕組みが始まった日。記録のない子はこの日に出たものとして数える）。
const FOE_WEEKDAY = { 1: 'ichikaku', 2: 'dragon', 3: 'kelpie', 5: 'griffin', 6: 'mikeguma' };   // getDay()：0＝日曜
const FOE_WEEKDAY_BONUS = 1.4;
const keyTime = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const keyDiff = (a, b) => Math.round((keyTime(a) - keyTime(b)) / 864e5);
// 日付の文字列から 0〜1 の数（hashN をかき混ぜて、隣の日どうしでも似ない数にする）
function dayRand(s) {
  let h = hashN(s) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function foeWeights(p, owned, k) {
  const N = owned.length, seen = p.foeSeen || {}, bought = p.foeBought || {}, start = p.foeStart || k;
  const wd = new Date(keyTime(k)).getDay();
  return owned.map(id => {
    let gap;
    if (seen[id] && (!bought[id] || seen[id] >= bought[id])) gap = keyDiff(k, seen[id]);
    else if (bought[id]) gap = keyDiff(k, bought[id]) + 2 * N;
    else gap = keyDiff(k, start);
    let w = 1 + Math.pow(Math.max(0, gap - N) / (N / 2), 2);
    if (FOE_WEEKDAY[wd] === id) w *= FOE_WEEKDAY_BONUS;
    return w;
  });
}
function pickFoe(p, owned, k) {
  const w = foeWeights(p, owned, k), sum = w.reduce((a, b) => a + b, 0);
  let r = dayRand('foe' + k) * sum;
  for (let i = 0; i < owned.length; i++) { r -= w[i]; if (r < 0) return owned[i]; }
  return owned[owned.length - 1];
}
// the day's foe: the one chosen in the shop, or (setting) a different owned one each day, fixed for that day
function foeToday() {
  const p = P(); const k = dayKey();
  sucArrive(p, k);
  if (p.sucArr && p.sucArr.day === k && p.owned.slime.includes(SUC_ID)) return SUC_ID;   // v1.2.7: あらわれた日は設定にかかわらずサキュバス
  const owned = FOES.filter(f => p.owned.slime.includes(f.id)).map(f => f.id);
  if (p.settings.foeRandom && owned.length > 1) {
    if (!p.foeStart) p.foeStart = k;
    if (!p.foeSeen) p.foeSeen = {};
    if (!p.foeOf || p.foeOf.day !== k || !owned.includes(p.foeOf.id)) { p.foeOf = { day: k, id: pickFoe(p, owned, k), at: Date.now() }; p.foeSeen[p.foeOf.id] = k; saveProgress(); }
    else if ((p.foeSeen[p.foeOf.id] || '') < k) { p.foeSeen[p.foeOf.id] = k; saveProgress(); }   // ほかの端末で決まった今日の子も記録する
    return p.foeOf.id;
  }
  return FOES.some(f => f.id === p.equipped.slime) ? p.equipped.slime : 'green';
}
function todayDamage() { return P() ? (P().daily[dayKey()] || 0) : 0; }
function streakBefore(k) { let n = 0, d = shiftKey(k, -1); while (P().kills[d]) { n++; d = shiftKey(d, -1); } return n; }
function currentStreak() { const k = dayKey(); return P().kills[k] ? streakBefore(k) + 1 : streakBefore(k); }
// level L starts at 250·L·(L−1) characters (inverse of levelOf)
const levelStart = L => 250 * L * (L - 1);
const levelReward = L => 20 + 5 * L;
function xpInfo(total) { const lv = levelOf(total); const a = levelStart(lv), b = levelStart(lv + 1); return { lv, a, b, into: total - a, need: b - total, pct: Math.max(0, Math.min(100, (total - a) / (b - a) * 100)) }; }
function renderHeader() {
  const p = P(); if (!p) return; const x = xpInfo(p.totalWritten);
  $('#lvNum').textContent = x.lv; $('#lvTitle').textContent = titleOf(x.lv); $('#coinNum').textContent = fmt(p.coins);
  $('#xpFill').style.width = x.pct + '%';
  $('#lvChip').title = `累計 ${fmt(p.totalWritten)}字　次のレベルまで あと${fmt(x.need)}字（Lv${x.lv + 1}で +${levelReward(x.lv + 1)}コイン）`;
  if (S.view === 'battle') renderLevelPanel();
}
function renderLevelPanel() {
  const p = P(); if (!p) return; const x = xpInfo(p.totalWritten);
  const nextT = TITLES.find(([l]) => l > x.lv);
  $('#lvBig').textContent = 'Lv ' + x.lv; $('#lvBigTitle').textContent = titleOf(x.lv);
  $('#lvBigFill').style.width = x.pct + '%';
  $('#lvBigNums').textContent = `${fmt(x.into)} / ${fmt(x.b - x.a)}字`;
  $('#lvBigNote').textContent = `次のレベルまで あと${fmt(x.need)}字。Lv${x.lv + 1}になると +${levelReward(x.lv + 1)}コイン。` + (nextT ? `Lv${nextT[0]}で称号「${nextT[1]}」。` : '');
}
function renderHP() {
  const p = P(); if (!p) return;
  const goal = p.goal, dmg = todayDamage(), k = dayKey(), killed = !!p.kills[k];
  const hp = Math.max(0, goal - dmg), pct = killed ? 0 : Math.max(0, hp / goal * 100);
  for (const id of ['#miniHp', '#bigHp']) { const el = $(id); el.querySelector('i').style.width = pct + '%'; el.classList.toggle('dead', killed); }
  $('#miniDmg').textContent = fmt(killed ? 0 : hp); $('#miniGoal').textContent = fmt(goal);
  // v1.1.28 詠唱中：これから入るダメージを斜線の帯で、残りを「→ n」で
  const pend = CAST && !killed ? Math.min(CAST.pending, hp) : 0;
  let pb = $('#miniHp').querySelector('.pend'); if (!pb) { pb = document.createElement('b'); pb.className = 'pend'; $('#miniHp').appendChild(pb); }
  pb.hidden = !pend; if (pend) { pb.style.left = ((hp - pend) / goal * 100) + '%'; pb.style.width = (pend / goal * 100) + '%'; }
  $('#miniState').innerHTML = CAST && CAST.pending && !killed ? `<span class="pend-t">→ ${fmt(Math.max(0, hp - CAST.pending))}</span>` : '';
  $('#sfLive').hidden = killed; $('#sfDone').hidden = !killed; $('#sfReward').textContent = killed ? '+' + p.kills[k] : ''; $('#slimeFloat').classList.toggle('done', killed);
  // 1.2.22: 報酬を減らした日は、リボンの下に「あと n字で +20」
  const short = killed ? killShort(p, k) : 0, more = Math.max(0, KILL_FULL_AT - dmg);
  $('#sfMore').hidden = !short; if (short) $('#sfMore').textContent = `あと${fmt(more)}字で +${short}`;
  if (!$('#slimeFloat').hidden) requestAnimationFrame(() => placeSlime());
  $('#bigHpNum').textContent = fmt(killed ? 0 : hp); $('#bigGoal').textContent = fmt(goal); $('#bigDmg').textContent = fmt(dmg);
  $('#bigState').textContent = killed ? '討伐済み' : '';
  const foe = foeToday();
  if (p.sucArr && !p.sucArr.seen) setTimeout(sucNotice, 600);   // v1.2.7
  mini.color = big.color = foe; mini.dead = big.dead = killed;
  $('#slimeName').textContent = killed ? `${foeName(foe)}を倒した` : `${foeName(foe)}があらわれた`;
  $('#battleNote').textContent = killed ? `今日の${isMonster(foe) ? 'モンスター' : 'スライム'}は討伐済みです（+${p.kills[k]}コイン）。${dmg > goal ? '超過 ' + fmt(dmg - goal) + '字。' : ''}${short ? `あと${fmt(more)}字書くと +${short}（目標が${fmt(KILL_FULL_AT)}字未満の日は、${fmt(KILL_FULL_AT)}字で満額）。` : 'また明日。'}` : '書いた文字数がそのままダメージになります。1日1体、倒すとコインが手に入ります。';
}
function renderBattleStats() {
  renderLevelPanel();
  const p = P(); if (!p) return;
  $('#stZoneN').textContent = p.zone.count + '回'; $('#stZoneMax').textContent = mmss(p.zone.longest); $('#stZoneSum').textContent = mmss(p.zone.total);
  $('#stStreak').textContent = currentStreak() + '日'; $('#stKills').textContent = Object.keys(p.kills).length + '体'; $('#stTotal').textContent = fmt(p.totalWritten);
  const k = dayKey(); let html = '';
  for (let i = 13; i >= 0; i--) {
    const d = shiftKey(k, -i); const w = p.daily[d] || 0; const kill = p.kills[d]; const pc = Math.min(100, Math.round(w / p.goal * 100));
    html += `<i class="${kill ? 'kill' : (w ? 'part' : '')}${i === 0 ? ' today' : ''}" style="--p:${pc}%" title="${d.slice(5).replace('-', '/')}　${fmt(w)}字${kill ? '　討伐' : ''}"></i>`;
  }
  $('#cal').innerHTML = html;
}
// 1.2.22: 目標が500字未満の日は、倒したときの報酬を20減らす。その日のうちに500字まで書けば、減らした20を渡す（鱗雲さんの決め）。
// 減らした日は progress.killFull {日: 満額} に満額を残す。kills[日] が満額に届いていなければ「まだ渡していない」。
// PC とスマホで両方 500字に届いても、kills は大きい方にそろえるので二重には出ない（コインは kills の合計から数え直す）。
const KILL_FULL_AT = 500, KILL_CUT = 20;
const killFullOf = streak => 100 + Math.min((streak - 1) * 10, 100);
function killShort(p, k) { const f = (p.killFull || {})[k], v = Number(p.kills[k]) || 0; return f && v && v < f ? f - v : 0; }
function maybeTopUp() {
  const p = P(); if (!p) return; const k = dayKey(); const s = killShort(p, k);
  if (!s || todayDamage() < KILL_FULL_AT) return;
  p.kills[k] += s; p.coins += s; saveProgress(true); renderHeader(); renderHP();
  toast(`${fmt(KILL_FULL_AT)}字に届きました　+${s} コイン（今日の討伐の報酬が満額に）`);
}
function maybeKill() {
  const p = P(); if (!p) return; const k = dayKey();
  if (p.kills[k] || todayDamage() < p.goal) return;
  const streak = streakBefore(k) + 1; const full = killFullOf(streak);
  const cut = p.goal < KILL_FULL_AT && todayDamage() < KILL_FULL_AT;   // 倒した時点で500字書けていれば満額
  const reward = cut ? full - KILL_CUT : full;
  p.kills[k] = reward; if (cut) { p.killFull = p.killFull || {}; p.killFull[k] = full; }
  p.coins += reward; saveProgress(true); renderHeader(); renderHP();
  const foe = foeToday();
  const cutNote = cut ? `<p class="muted small" style="margin:6px 0 0">目標が${fmt(KILL_FULL_AT)}字未満なので −${KILL_CUT}。<br>今日のうちに${fmt(KILL_FULL_AT)}字まで書くと、残りの ${KILL_CUT} がもらえます（あと${fmt(KILL_FULL_AT - todayDamage())}字）。</p>` : '';
  openDlg(`<div class="dlg celebrate"><canvas id="cSl" width="192" height="144" style="width:144px;height:108px;image-rendering:pixelated;margin:0 auto;display:block"></canvas><h3>討伐成功</h3><p style="margin:0">${esc(foeName(foe))}を倒しました。${streak > 1 ? `<br><span class="muted small">${streak}日連続</span>` : ''}</p><div><span class="reward"><span class="coin"></span>+${reward} コイン</span></div>${cutNote}<div><button class="btn gold" data-close>やった</button></div></div>`,
    d => { const v = new SlimeView(d.querySelector('#cSl'), { static: foe !== 'mikeguma' }); v.color = foe; v.dead = true; v.draw(0); requestAnimationFrame(() => v.draw(0)); });
}


/* ---------- floating slime (drag to move; position kept per PC) ---------- */
const sf = $('#slimeFloat');
let sfPos = lsGet('ss.slimePos', null), sfDrag = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 1.2.16: 倒したあと（.done）の枠はリボンだけの大きさ。覚えている位置・初めの位置はスライムがいるときの枠のものなので、
// リボンが今までと同じ所に見えるように、横は真ん中に、縦は上の余白（PC 6+40px、スマホ 4+30px）の分だけずらす
function sfShift(w) { if (!sf.classList.contains('done')) return [0, 0]; const full = IS_ANDROID ? 116 : 150; return [(full - w) / 2, IS_ANDROID ? 34 : 46]; }
function placeSlime(x, y) {
  const w = sf.offsetWidth || 150, h = sf.offsetHeight || 110;
  if (x == null) {
    const fw = sf.classList.contains('done') ? (IS_ANDROID ? 116 : 150) : w;
    if (sfPos) { x = sfPos.fx * window.innerWidth; y = sfPos.fy * window.innerHeight; }
    // phone: beside the chapter title (the bottom edge of the text box holds the メモ／プロット tabs)
    else if (IS_ANDROID) { const r = edText.getBoundingClientRect(), hd = $('.ed-head').getBoundingClientRect(); x = r.right - fw - 4; y = hd.top - 6; }
    else { const r = edText.getBoundingClientRect(); x = r.right - fw - 24; y = r.top + 12; }
    const [dx, dy] = sfShift(w); x += dx; y += dy;
  }
  sf.style.left = clamp(x, 4, window.innerWidth - w - 4) + 'px';
  sf.style.top = clamp(y, 4, window.innerHeight - h - 4) + 'px';
}
function showSlime(on) { if (sf.hidden === !on) return; sf.hidden = !on; if (on) requestAnimationFrame(() => placeSlime()); }
sf.addEventListener('mousedown', e => e.preventDefault()); // keep the caret in the text box
sf.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  sfDrag = { dx: e.clientX - sf.offsetLeft, dy: e.clientY - sf.offsetTop }; sf.classList.add('dragging');
  window.addEventListener('pointermove', onDragMove); window.addEventListener('pointerup', endDrag, { once: true }); window.addEventListener('pointercancel', endDrag, { once: true });
});
function onDragMove(e) { if (sfDrag) placeSlime(e.clientX - sfDrag.dx, e.clientY - sfDrag.dy); }
function endDrag() {
  window.removeEventListener('pointermove', onDragMove);
  if (!sfDrag) return; sfDrag = null; sf.classList.remove('dragging');
  const [dx, dy] = sfShift(sf.offsetWidth);   // 覚えるのはスライムがいるときの枠の位置
  sfPos = { fx: (sf.offsetLeft - dx) / window.innerWidth, fy: (sf.offsetTop - dy) / window.innerHeight }; lsSet('ss.slimePos', sfPos);
}
sf.addEventListener('dblclick', () => { sfPos = null; lsSet('ss.slimePos', null); placeSlime(); });
window.addEventListener('resize', () => { if (!sf.hidden) placeSlime(); layoutSide(); });


/* ---------- zone: 3 minutes of writing without a pause of 20 s or more ---------- */
const ZONE_AFTER = 180000, ZONE_IDLE = 20000;
const ZONE = { active: false, streakStart: 0, last: 0, enteredAt: 0 };
const mmss = ms => { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); return h ? h + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) : Math.floor(s / 60) + ':' + pad(s % 60); };
function zoneTouch() {
  const now = Date.now();
  if (!ZONE.last || now - ZONE.last > ZONE_IDLE) { if (ZONE.active) zoneEnd(); ZONE.streakStart = now; }
  ZONE.last = now;
  if (!ZONE.active && now - ZONE.streakStart >= ZONE_AFTER) zoneEnter(now);
}
function zoneEnter(now) {
  ZONE.active = true; ZONE.enteredAt = now;
  const p = P(); const k = dayKey(); p.zone.count++;
  const d = p.zoneDaily[k] || { n: 0, ms: 0 }; d.n++; p.zoneDaily[k] = d; saveProgress();
  document.body.classList.add('in-zone'); toast('ゾーンに入った'); zoneRender();
}
function zoneEnd() {
  if (!ZONE.active) return;
  const ms = Math.max(0, ZONE.last - ZONE.enteredAt);
  ZONE.active = false; document.body.classList.remove('in-zone');
  const p = P(); const k = dayKey();
  p.zone.total += ms; if (ms > p.zone.longest) { p.zone.longest = ms; if (ms > 60000) toast('ゾーン最長記録 ' + mmss(ms)); }
  const d = p.zoneDaily[k] || { n: 0, ms: 0 }; d.ms += ms; p.zoneDaily[k] = d; saveProgress();
  zoneRender();
}
function zoneRender() {
  const pill = $('#zonePill'); const now = Date.now();
  if (ZONE.active) { pill.hidden = false; pill.classList.add('on'); pill.textContent = 'ゾーン ' + mmss(now - ZONE.enteredAt); return; }
  pill.classList.remove('on');
  const streak = ZONE.last && now - ZONE.last <= ZONE_IDLE ? now - ZONE.streakStart : 0;
  if (streak >= 30000) { pill.hidden = false; pill.textContent = '集中 ' + mmss(streak) + ' / 3:00'; } else pill.hidden = true;
}
setInterval(() => { if (ZONE.active && Date.now() - ZONE.last > ZONE_IDLE) zoneEnd(); zoneRender(); }, 1000);


/* ---------- login bonus and level-up coins ---------- */
const LOGIN_TABLE = [20, 25, 30, 35, 40, 50, 100];
// the iPhone version starts with a welcome gift; kept in loginRewards so merging hand-over files keeps it counted
const GIFT_KEY = 'gift:welcome', GIFT_COINS = 150;
const giftHTML = () => `<p class="gift-line">書房へようこそ！ はじめましてのお祝い <span class="reward"><span class="coin"></span>+${GIFT_COINS} コイン</span></p>`;
function checkLogin() {
  const p = P(); if (!p) return; const k = dayKey();
  let gift = false;
  if (IS_WEB && !p.loginRewards[GIFT_KEY]) { p.loginRewards[GIFT_KEY] = GIFT_COINS; p.coins += GIFT_COINS; gift = true; }
  if (p.login.last === k) {
    if (gift) { saveProgress(true); renderHeader(); openDlg(`<div class="dlg celebrate"><h3>ようこそ</h3>${giftHTML()}<div><button class="btn gold" data-close>受け取る</button></div></div>`); }
    return;
  }
  const streak = p.login.last === shiftKey(k, -1) ? p.login.streak + 1 : 1;
  const step = (streak - 1) % 7; const reward = LOGIN_TABLE[step];
  p.login = { last: k, streak }; p.loginRewards[k] = reward; p.coins += reward; saveProgress(true); renderHeader();
  const stamps = LOGIN_TABLE.map((c, i) => `<div class="stamp${i < step ? ' got' : i === step ? ' today' : ''}"><span class="d">${i + 1}日目</span><span class="c"><span class="coin"></span>${c}</span></div>`).join('');
  openDlg(`<div class="dlg celebrate"><h3>ログインボーナス</h3><p class="muted small" style="margin:0">${streak}日連続${streak > 7 ? `（${Math.floor((streak - 1) / 7) + 1}周目）` : ''}</p><div class="stamps">${stamps}</div><div><span class="reward"><span class="coin"></span>+${reward} コイン</span></div>${gift ? giftHTML() : ''}<div><button class="btn gold" data-close>受け取る</button></div></div>`);
}
let lvBannerT = null;
function checkLevel(quiet) {
  const p = P(); if (!p) return; const lv = levelOf(p.totalWritten);
  let got = 0, from = 0;
  for (let L = 2; L <= lv; L++) if (!p.levelRewards[L]) { const c = levelReward(L); p.levelRewards[L] = c; p.coins += c; got += c; if (!from) from = L; }
  if (!got) return;
  saveProgress(true); renderHeader();
  const b = $('#lvBanner');
  $('#lvbNum').textContent = from === lv ? 'Lv ' + lv : `Lv ${from} 〜 ${lv}`;
  $('#lvbTitle').textContent = titleOf(lv); $('#lvbCoin').textContent = '+' + fmt(got) + ' コイン';
  b.hidden = false; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(lvBannerT); lvBannerT = setTimeout(() => { b.hidden = true; }, quiet ? 3200 : 3600);
}

/* ---------- writing credit ---------- */
let lastDmgFx = 0, dmgAcc = 0;
// n > 0: damage (typed or pasted), n < 0: deleted text heals the slime. Today's damage never goes below 0.
// Each device keeps its own count of what was written there (p.dev[deviceId]); the day's damage and
// the lifetime total are the sum over devices, so writing on PC and phone on the same day adds up after a merge.
const DEVICE_ID = (() => { let id = lsGet('ss.deviceId', null); if (!id) { id = (IS_ANDROID ? 'and-' : 'pc-') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); lsSet('ss.deviceId', id); } return id; })();
function adoptLegacy(p) {
  // counts made before ledgers existed belong to a shared 'legacy' bucket (same name on every device, so merges never double them)
  if (!Object.keys(p.dev).length && (p.totalWritten > 0 || Object.keys(p.daily).length)) p.dev.legacy = { daily: { ...p.daily }, total: p.totalWritten };
}
function sumLedgers(p) {
  const daily = {}; let total = 0;
  for (const L of Object.values(p.dev)) { for (const [d, v] of Object.entries(L.daily || {})) daily[d] = (daily[d] || 0) + (v || 0); total += L.total || 0; }
  p.daily = daily; p.totalWritten = total;
}
// v1.1.28: 累計（経験値・レベル・「このアプリで書いた字」）は消しても減らない（書いた分だけ足す。鱗雲さんの決定＝A案）。
// その日のダメージ（スライムのHP）は今まで通り、消すと回復する（v1.1.29 から、討伐したあとは回復しない）。
// v1.1.29: その日の討伐が済んだあとは、消しても回復しない（討伐済みの画面と今日の与ダメージを固定。鱗雲さんの希望）。
// 書き足した分は今まで通り足す（超過）。
function addCredit(n, big) {
  const p = P(); const k = dayKey();
  if (n < 0 && p.kills[k]) return;
  const L = p.dev[DEVICE_ID] || (p.dev[DEVICE_ID] = { daily: {}, total: 0 });
  const before = L.daily[k] || 0; const after = Math.max(0, before + n); const applied = after - before;
  if (!applied) return;
  L.daily[k] = after; L.total = (L.total || 0) + Math.max(0, applied); sumLedgers(p); saveProgress();
  renderHP(); renderHeader(); if (applied > 0) { mini.hit(); checkLevel(); }
  if (big) spawnDmg(applied, true);
  else { dmgAcc += applied; const now = performance.now(); if (now - lastDmgFx > 500) { spawnDmg(dmgAcc); dmgAcc = 0; lastDmgFx = now; } }
  maybeKill(); maybeTopUp();
}
function spawnDmg(n, big) { if (!n || (reduceMotion && !big)) return; const s = document.createElement('span'); s.className = 'dmg' + (n < 0 ? ' heal' : '') + (big ? ' big' : ''); s.textContent = n > 0 ? '-' + fmt(n) : '+' + fmt(-n); $('#miniWrap').appendChild(s); setTimeout(() => s.remove(), big ? 1600 : 1000); }

/* ---------- views ---------- */
async function setView(v) {
  if (S.view === 'editor' && v !== 'editor' && PM.on && PM.dirty && !await pmLeaveOK('ほかの画面へ移る')) return;
  closeTabCtx();
  if (S.view === 'editor' && v !== 'editor') { castFlush(); if (SR.open) srClose(false); saveChapter(); memoSave(); closePicker(); }
  if (v !== 'shop' && PV.id) PV.stop(true);
  S.view = v; lsSet('ss.view', v);
  document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.view === v ? 'page' : 'false'));
  for (const id of ['library', 'editor', 'battle', 'shop', 'settings']) $('#v-' + id).hidden = id !== v;
  document.body.classList.toggle('mode-editor', v === 'editor');
  if (v !== 'editor') { showSlime(false); layoutSide(); }
  if (v === 'editor' && !PM.on) S.enterEnd = true;
  if (v === 'library') renderLibrary(); if (v === 'editor') renderEditor();
  if (v === 'battle') { renderHP(); renderBattleStats(); } if (v === 'shop') renderShop(); if (v === 'settings') renderSettings();
  window.scrollTo(0, 0);
}
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', () => { if (b.dataset.view === 'library') S.openWork = null; setView(b.dataset.view); }));
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { if (g.dataset.go === 'library') S.openWork = null; setView(g.dataset.go); } });

async function refreshWorks(quiet) {
  await syncCountMode();
  try { S.works = await api.list(); S.worksReady = true; } catch (e) { fileErr(e, '保存先フォルダを読み込めませんでした'); }
  if (quiet) { S.covDirty = true; return; }   // the cover window is open: redraw when it closes
  if (S.view === 'library') renderLibrary();
}

// spine width grows with the characters written (√ so it keeps growing but slows down), capped at 120px
const spineWidth = chars => Math.round(30 + Math.min(90, Math.sqrt(Math.max(0, chars || 0)) / 5));
const hashN = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h; };
const LABELED = ['seigaiha'];
// How much of the spine height each design leaves for the title: [share of height, label padding px]
const TITLE_ROOM = { unkai: [0.72, 0], watoji: [0.74, 18], kosho: [0.44, 14], madousho: [0.55, 0], ryurin: [0.64, 14], shinokemuri: [0.55, 16], mounengaku: [0.52, 16] };
// v1.2.21: patterned designs put the title on a plain label; the mizuhiki designs keep the knot (80% of the height) clear
const PAT1221 = ['tsurukusa', 'hanadayori', 'kinba', 'shirofuji', 'shirodairi', 'kurodairi', 'benidairi', 'kujaku', 'hanegushi', 'fujimikaeshi', 'tamaishi', 'hankawa'];
const MZ1221 = ['umemusubi', 'awajimusubi', 'chomusubi'];
for (const id of PAT1221) TITLE_ROOM[id] = [0.7, 16];
for (const id of MZ1221) TITLE_ROOM[id] = [0.5, 0];
// ---- Title fitting (v1.1.2) ----
// One line first. Only when that makes the letters much smaller, break between phrases:
// after の・と・を・に・へ・は・が・や・も that follow a kanji, and where kanji meets katakana.
// The writer can also give her own breaks per work ("魔龍／帰巣録"); they are used on spines and covers.
const TITLE_ALIGN = 'stag';   // vertical titles in several columns: 'stag' = 2nd column onwards one character lower, 'center' = centred
const KANJI = '\\u4e00-\\u9fff\\u3400-\\u4dbf々〆ヶ', KATA = '\\u30a0-\\u30ff';
const RE_PART1 = new RegExp(`([${KANJI}])([のとをにへはがやも])`, 'g');
const RE_PART2 = new RegExp(`([${KANJI}])(?=[${KATA}])|([${KATA}])(?=[${KANJI}])`, 'g');
function titleParts(t) { return t.replace(RE_PART1, '$1$2\u0000').replace(RE_PART2, '$1$2\u0000').split('\u0000').filter(Boolean); }
// the writer's break, if it still matches the title (it is ignored after a rename)
function manualParts(title, brk) {
  if (!brk || !/／/.test(brk)) return null;
  const parts = brk.split('／').map(x => x.trim()).filter(Boolean);
  return parts.length > 1 && parts.join('') === String(title).replace(/\s+/g, '') ? parts : null;
}
const tfCache = new Map(); let tfEl = null;
function tfInner(kind, title, parts) {
  if (kind === 'manual') return parts.map(x => `<span class="tl">${esc(x)}</span>`).join('');
  if (kind === 'chunks') return parts.map(x => `<span>${esc(x)}</span>`).join('<wbr>');
  return esc(title);
}
// o: {title, brk, v (vertical), w, h (room in px), max, oneMin, min (font px), ls (em), al}
function fitTitleBox(o) {
  const key = JSON.stringify(o); const hit = tfCache.get(key); if (hit) return hit;
  if (!tfEl) {
    tfEl = document.createElement('div'); tfEl.setAttribute('aria-hidden', 'true'); tfEl.lang = 'ja';
    tfEl.style.cssText = 'position:fixed;left:-4000px;top:0;visibility:hidden;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden;contain:strict';
    tfEl.innerHTML = '<span></span>'; document.body.appendChild(tfEl);
  }
  const box = tfEl, tt = box.firstChild;
  box.style.width = o.w + 'px'; box.style.height = o.h + 'px'; box.style.writingMode = o.v ? 'vertical-rl' : 'horizontal-tb';
  const fits = () => tt.scrollWidth <= box.clientWidth + 0.5 && tt.scrollHeight <= box.clientHeight + 0.5 && box.scrollWidth <= box.clientWidth + 0.5 && box.scrollHeight <= box.clientHeight + 0.5;
  const cls = kind => 'tf ' + kind + (o.v && o.al && (kind === 'chunks' || kind === 'manual') ? ' al-' + o.al : '');
  // largest size (in 0.5px steps) between lo and max that fits, or null
  const tryKind = (kind, parts, lo) => {
    tt.className = cls(kind); tt.innerHTML = tfInner(kind, o.title, parts);
    tt.style.cssText = `display:block;max-width:100%;max-height:100%;font-family:var(--font-display);font-weight:800;letter-spacing:${o.ls}em`;
    const at = f => { tt.style.fontSize = f + 'px'; return fits(); };
    let a = Math.round(lo * 2), b = Math.round(o.max * 2);
    if (a > b || !at(a / 2)) return null;
    while (a < b) { const m = Math.ceil((a + b) / 2); if (at(m / 2)) a = m; else b = m - 1; }
    return a / 2;
  };
  let r = null;
  const man = manualParts(o.title, o.brk);
  if (man) { const f = tryKind('manual', man, o.min); if (f) r = { kind: 'manual', parts: man, f }; }
  if (!r) {
    const parts = titleParts(o.title);
    const f1 = tryKind('one', null, o.min), f2 = parts.length > 1 ? tryKind('chunks', parts, o.min) : null;
    if (f1 && (!f2 || f1 >= Math.max(o.oneMin, f2 / 1.3))) r = { kind: 'one', f: f1 };
    else if (f2) r = { kind: 'chunks', parts, f: f2 };
    else r = { kind: 'now', f: tryKind('now', null, o.min) || o.min };   // one phrase too long for the room: break anywhere
  }
  const res = { cls: cls(r.kind), f: r.f, inner: tfInner(r.kind, o.title, r.parts) };
  if (tfCache.size > 400) tfCache.clear();
  tfCache.set(key, res); return res;
}
// measurements made before the book fonts arrive are thrown away
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { tfCache.clear(); if (S.view === 'library') renderLibrary(); }).catch(() => {});
const LABEL_TITLE = ['seigaiha', 'watoji', 'kosho', 'ryurin', 'aozora', 'shinokemuri', 'mounengaku', ...PAT1221];
function spineHTML(id, title, w, h, brk, al) {
  id = COVERS.some(c => c.id === id) ? id : 'kraft';
  const fs = Math.max(9, Math.min(16, Math.round((w - 12) * 0.62)));
  let t = '';
  if (title) {
    const [ratio, padv] = TITLE_ROOM[id] || [0.64, LABELED.includes(id) ? 12 : 0];
    const room = Math.max(20, Math.floor(h * ratio - padv));
    const r = fitTitleBox({ title, brk: brk || '', v: true, w: Math.max(10, w - 8 - (LABEL_TITLE.includes(id) ? 6 : 0)), h: room, max: fs, oneMin: Math.min(fs, 11), min: 9, ls: 0.06, al: al || TITLE_ALIGN });
    // --tfh: the length the fit was made for. base.css keeps the title to it, so it breaks where the fit broke it (1.1.22)
    t = `<span class="sp-title ${r.cls}" style="font-size:${r.f}px;letter-spacing:.06em;--tfh:${room}px">${r.inner}</span>`;
  }
  return `<div class="spine sp-${id}${LABELED.includes(id) ? ' sp-label' : ''}" style="--w:${w}px;--h:${h}px;--fs:${fs}px"><span class="sp-deco"></span>${t}</div>`;
}
// Front cover made from the cover design: same colour / pattern, gold double frame, the title.
// face: 'ro' = vertical title, bound on the right / 'lo' = horizontal title, bound on the left
// v1.1.21: the spine's bands run across the front cover and the gold double frame is gone, so a vertical title
// sits between the bands (base.css .fcover.ro .fc-box top 15% / bottom 17%).
const COVER_LABEL = ['watoji', 'seigaiha', 'seizu', 'aozora', ...PAT1221];
// v1.2.21: the mizuhiki covers set the title small (cover width / this)
const COVER_TMAX = { umemusubi: 13.5, awajimusubi: 13.5, chomusubi: 13.5 };
// designs whose cover puts the title elsewhere: [width share, height share, minus px across, minus px down] per face
// (must match the .fc-box rules for these designs at the end of base.css)
const COVER_BOX = {
  shinokemuri: { ro: [0.333, 0.52, 0, 0], lo: [0.533, 0.235, 0, 0] },
  mounengaku: { ro: [0.28, 0.65, 0, 0], lo: [0.52, 0.30, 0, 0] },
  unkai: { ro: [0.5, 0.5, 0, 0], lo: [0.72, 0.28, 0, 0] },
  ryurin: { ro: [0.42, 0.72, 10, 16], lo: [0.64, 0.40, 14, 12] },
  kosho: { ro: [0.62, 0.35, 10, 12], lo: [0.68, 0.35, 10, 12] },
  madousho: { ro: [0.62, 0.68, 20, 12], lo: [0.68, 0.54, 20, 12] },
  hankawa: { ro: [0.58, 0.68, 12, 18], lo: [0.62, 0.54, 18, 12] } };
for (const id of MZ1221) COVER_BOX[id] = { ro: [0.62, 0.41, 0, 0], lo: [0.72, 0.34, 0, 0] };
function coverHTML(id, title, w, face, brk) {
  id = COVERS.some(c => c.id === id) ? id : 'kraft'; face = face === 'lo' ? 'lo' : 'ro';
  const v = face === 'ro', H = w * 4 / 3; let t = '';
  if (title) {
    const lab = COVER_LABEL.includes(id) ? 12 : 0, cb = (COVER_BOX[id] || {})[face];
    const bw = cb ? w * cb[0] - cb[2] : (v ? w * 0.62 : w * 0.68) - (v ? lab : lab * 1.5);
    const bh = cb ? H * cb[1] - cb[3] : (v ? H * 0.68 : H * 0.54) - (v ? lab * 1.5 : lab);
    const tm = COVER_TMAX[id], mn = Math.max(8, Math.round(w / 15)), mx = Math.max(mn, Math.round(w / (tm || 6.4)));
    const r = fitTitleBox({ title, brk: brk || '', v, w: Math.floor(bw), h: Math.floor(bh), max: mx, oneMin: tm ? mx : Math.round(w / 10), min: mn, ls: 0.1, al: v ? TITLE_ALIGN : '' });
    t = `<span class="fc-box"><span class="fc-t ${r.cls}" style="font-size:${r.f}px;letter-spacing:.1em">${r.inner}</span></span>${v ? '' : '<span class="fc-rule"></span>'}`;
  }
  return `<span class="fcover ${face} spine sp-${id}" style="--cw:${w}px"><span class="sp-deco"></span><span class="hinge"></span><span class="cv-art"></span>${t}</span>`;
}
function renderLibrary() {
  if (S.openWork && workById(S.openWork)) { $('#lib-list').hidden = true; $('#lib-work').hidden = false; renderWork(); return; }
  S.openWork = null; $('#lib-list').hidden = false; $('#lib-work').hidden = true;
  renderBkNag();
  const shelf = $('#shelf');
  if (!S.works.length) {
    shelf.innerHTML = `<div class="empty"><h3>まだ本棚は空です</h3><p class="muted">新しい作品を作るか、Driveからダウンロードしたmdファイルを取り込んでください。取り込んだ文字はダメージになりません。</p><p class="muted small">保存先：${esc(S.root)}</p><div class="row" style="justify-content:center"><button class="btn ghost" id="eImp">mdを取り込む</button><button class="btn gold" id="eNew">新しい作品</button></div></div>`;
    $('#eImp').onclick = () => openImport(null); $('#eNew').onclick = newWork; return;
  }
  const tidy = S.tidy;
  $('#libTidy').textContent = tidy ? '整理を終える' : '整理';
  $('#libTidy').setAttribute('aria-pressed', tidy);
  const arr = !tidy && S.arrange && shelfMode() === 'manual';
  if (!arr) S.arrange = false;
  const list = shelfWorks();
  shelf.innerHTML = (tidy ? '' : arr ? arrangeBarHTML() : sortBarHTML()) + (tidy ? `<div class="tidy-bar"><span class="muted small" id="tidyCount">ごみ箱へ移す作品を選んでください</span><span class="spacer"></span><button class="btn sm danger" id="tidyGo" disabled>選んだ作品をごみ箱へ</button></div>` : '')
    + `<div class="bookshelf${arr ? ' arranging' : ''}">${tidy || arr ? '' : `<button class="slot-new" id="shelfNew" title="新しい作品" aria-label="新しい作品"><span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4c-6 0-11 4-13 11l-2 5 4-2c7-2 11-7 11-14z"/><path d="M5 19l7-7"/></svg></span></button>`}${list.map(w => {
      const sw = spineWidth(w.chars), sh = 200 + hashN(w.id) % 29;
      return `<button class="spine-btn${tidy && S.picked.has(w.id) ? ' picked' : ''}${arr && S.arrSel === w.id ? ' sel' : ''}" data-w="${esc(w.id)}" style="--h:${sh}px" aria-pressed="${tidy ? S.picked.has(w.id) : 'false'}" title="${esc(w.title)}　${w.chapters.length}章・${fmt(w.chars)}字">${spineHTML(w.cover, w.title, sw, sh, w.titleBreak)}${tidy ? `<span class="pick-mark" aria-hidden="true">${S.picked.has(w.id) ? '✓' : ''}</span>` : ''}</button>`;
    }).join('')}</div><div class="row shelf-foot"><p class="shelf-hint muted small">${arr ? '' : shelfMode() === 'manual' ? (IS_ANDROID ? '「並べ替える」で、本を好きな順に並べられます。' : '背表紙をドラッグして、好きな場所に置けます。並びは引き継ぎファイルでスマホにもそろいます。') : IS_ANDROID ? '背表紙は書いた文字数に合わせて太く育ちます。' : '背表紙は書いた文字数に合わせて太く育ちます。マウスを乗せると章数と文字数が出ます。'}</p></div>`;
  if (!tidy) bindShelfBar();
  if ($('#shelfNew')) $('#shelfNew').onclick = newWork;
  if ($('#shelfShare')) $('#shelfShare').onclick = openShare;
  shelf.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.w;
    if (dragJustEnded) return;
    if (arr) { S.arrSel = S.arrSel === id ? null : id; renderLibrary(); return; }
    if (!S.tidy) return openWork(id);
    if (S.picked.has(id)) S.picked.delete(id); else S.picked.add(id);
    renderLibrary();
  }));
  if (!tidy && !arr && !IS_ANDROID && shelfMode() === 'manual') bindShelfDrag(shelf);
  if (tidy) {
    const n = S.picked.size; $('#tidyGo').disabled = !n;
    if (n) $('#tidyCount').textContent = n + '作品を選んでいます';
    $('#tidyGo').onclick = async () => {
      const ids = [...S.picked]; const names = ids.map(id => (workById(id) || {}).title).filter(Boolean);
      if (!await confirmDlg('作品をごみ箱へ', names.join('、') + ' を消します。' + TRASH_NOTE, 'ごみ箱へ移動')) return;
      let ok = 0;
      for (const id of ids) {
        try { if (S.curWork === id) { await saveChapter(); S.curWork = S.curCh = null; loaded.key = null; } await api.trashWork(id); ok++; } catch (e) { fileErr(e, '「' + id + '」をごみ箱へ移動できませんでした'); }
      }
      S.picked.clear(); S.tidy = false; await refreshWorks(); if (ok) toast(ok + '作品を' + TRASH_WORD + 'へ移しました');
    };
  }
}
$('#libTidy').addEventListener('click', () => { S.tidy = !S.tidy; S.picked.clear(); S.arrange = false; renderLibrary(); });

/* ---------- v1.1.24: shelf order (鱗雲さん 2026-11-24) ----------
   progress.shelf = { mode, order: [work folder names], at }. mode: recent (default, what it always was) / created / chars / manual.
   It travels in the hand-off file and the newer one wins (mergeProgress), so the PC and the phone show the same order.
   In manual order a work that is not in the list yet (a new one) goes first. */
const SHELF_MODES = [['recent', '最後に書いた順', 'いま書いている作品が先頭'], ['created', '作った順', '古い作品から'], ['chars', '字数順', '字数の多い作品から'], ['manual', '手で並べた順', '背表紙を動かして好きな順に。新しい作品は先頭に入ります']];
const shelfState = () => (S.progress && S.progress.shelf) || {};
const shelfMode = () => { const m = shelfState().mode; return SHELF_MODES.some(x => x[0] === m) ? m : 'recent'; };
function shelfWorks() {
  const ws = S.works.slice(), m = shelfMode();   // S.works comes newest first
  if (m === 'created') ws.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  else if (m === 'chars') ws.sort((a, b) => (b.chars || 0) - (a.chars || 0));
  else if (m === 'manual') { const ord = shelfState().order || []; const ix = id => { const i = ord.indexOf(id); return i < 0 ? -1 : i; }; ws.sort((a, b) => ix(a.id) - ix(b.id)); }
  return ws;
}
function setShelf(patch) {
  S.progress.shelf = { ...shelfState(), ...patch, at: Date.now() };
  saveProgress(); renderLibrary();
}
const SHARE_IC = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12"/><path d="M7 8l5-5 5 5"/></svg>';
function sortBarHTML() {
  const m = shelfMode(), cur = SHELF_MODES.find(x => x[0] === m);
  return `<div class="sortbar"><span class="lb muted small">並び順</span><span class="sortwrap"><button type="button" class="sortpill" id="sortPill" aria-haspopup="true" aria-expanded="false">${cur[1]}<span class="ar" aria-hidden="true">▼</span></button>`
    + `<div class="sortmenu" id="sortMenu" hidden>${SHELF_MODES.map((x, i) => (i === 3 ? '<div class="sep"></div>' : '') + `<button type="button" class="it${x[0] === m ? ' cur' : ''}" data-sort="${x[0]}"><span class="ck">${x[0] === m ? '✓' : ''}</span><span>${x[1]}</span><span class="sub">${x[2]}</span></button>`).join('')}</div></span>`
    + (IS_ANDROID && m === 'manual' ? '<button type="button" class="btn sm" id="arrGo">並べ替える</button>' : '')
    + `<button type="button" class="btn sm" id="shelfShare"${IS_ANDROID ? ' aria-label="本棚をシェア" title="本棚をシェア"' : ''}>${SHARE_IC}${IS_ANDROID ? '' : ' 本棚をシェア'}</button></div>`;
}
function arrangeBarHTML() {
  return `<div class="arr-bar"><div class="arr-top"><span class="small">並べ替え中：${S.arrSel ? '矢印で動かします' : '動かす本をタップしてください'}</span><button type="button" class="btn sm gold" id="arrDone">終わる</button></div>`
    + `<div class="movebar">${[['first', '⇤ 先頭へ'], ['left', '◀ 左へ'], ['right', '右へ ▶'], ['last', '最後へ ⇥']].map(([k, t]) => `<button type="button" class="btn sm" data-mv="${k}"${S.arrSel ? '' : ' disabled'}>${t}</button>`).join('')}</div></div>`;
}
function bindShelfBar() {
  const pill = $('#sortPill'), menu = $('#sortMenu');
  if (pill) {
    const close = () => { menu.hidden = true; pill.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); };
    const outside = e => { if (!e.target.closest('.sortwrap')) close(); };
    pill.onclick = () => { if (!menu.hidden) return close(); menu.hidden = false; pill.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', outside, true); };
    menu.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => {
      document.removeEventListener('pointerdown', outside, true);
      const mode = b.dataset.sort, st = shelfState();
      // switching to manual for the first time starts from the order on screen now
      const patch = { mode }; if (mode === 'manual' && !(st.order && st.order.length)) patch.order = shelfWorks().map(w => w.id);
      setShelf(patch);
    });
  }
  if ($('#shelfShare')) $('#shelfShare').onclick = openShare;
  if ($('#arrGo')) $('#arrGo').onclick = () => { S.arrange = true; S.arrSel = null; renderLibrary(); };
  if ($('#arrDone')) $('#arrDone').onclick = () => { S.arrange = false; S.arrSel = null; renderLibrary(); };
  document.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => {
    const ids = shelfWorks().map(w => w.id), i = ids.indexOf(S.arrSel); if (i < 0) return;
    const j = { first: 0, left: Math.max(0, i - 1), right: Math.min(ids.length - 1, i + 1), last: ids.length - 1 }[b.dataset.mv];
    if (j === i) return;
    ids.splice(i, 1); ids.splice(j, 0, S.arrSel); setShelf({ order: ids });
  });
}
// PC: drag a spine to a new place (manual order only). A short press without moving still opens the work.
let dragJustEnded = false;
function bindShelfDrag(shelf) {
  const bs = shelf.querySelector('.bookshelf'); if (!bs) return;
  bs.querySelectorAll('.spine-btn').forEach(btn => btn.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY, id = btn.dataset.w; let drag = null;
    const move = ev => {
      if (!drag) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        const r = btn.getBoundingClientRect(), cl = btn.cloneNode(true);
        cl.classList.add('drag-lift'); cl.removeAttribute('data-w'); cl.style.left = r.left + 'px'; cl.style.top = r.top + 'px'; document.body.appendChild(cl);
        const line = document.createElement('span'); line.className = 'dropline';
        btn.classList.add('drag-ghost'); drag = { cl, line, dx: x0 - r.left, dy: y0 - r.top, before: null };
      }
      drag.cl.style.left = (ev.clientX - drag.dx) + 'px'; drag.cl.style.top = (ev.clientY - drag.dy - 14) + 'px';
      // where would it go: the nearest spine on the same shelf row, left or right half
      const spines = [...bs.querySelectorAll('.spine-btn')].filter(b => b !== btn);
      let best = null, bd = Infinity;
      for (const b of spines) { const r = b.getBoundingClientRect(); if (ev.clientY < r.top - 40 || ev.clientY > r.bottom + 20) continue; const d = Math.abs(ev.clientX - (r.left + r.width / 2)); if (d < bd) { bd = d; best = { b, r }; } }
      if (!best) return;
      const after = ev.clientX > best.r.left + best.r.width / 2;
      const ref = after ? best.b.nextElementSibling : best.b;
      drag.before = after ? spines[spines.indexOf(best.b) + 1] || null : best.b;
      if (drag.line.nextElementSibling !== ref || !drag.line.parentNode) bs.insertBefore(drag.line, ref);
    };
    const up = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      if (!drag) return;
      drag.cl.remove(); drag.line.remove(); btn.classList.remove('drag-ghost');
      dragJustEnded = true; setTimeout(() => { dragJustEnded = false; }, 0);
      const ids = shelfWorks().map(w => w.id).filter(x => x !== id);
      const bi = drag.before ? ids.indexOf(drag.before.dataset.w) : ids.length;
      ids.splice(bi < 0 ? ids.length : bi, 0, id);
      setShelf({ order: ids });
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }));
}
// a renamed work keeps its place in the hand-arranged order
function shelfRename(from, to) { const st = shelfState(); if (st.order && st.order.includes(from)) { S.progress.shelf = { ...st, order: st.order.map(x => x === from ? to : x), at: Date.now() }; saveProgress(); } }
$('#libImport').addEventListener('click', () => openImport(null));
$('#libNew').addEventListener('click', newWork);
$('#libFolder').addEventListener('click', () => api.openFolder(null));
async function newWork() {
  try { const wid = await api.createWork('無題の物語'); await api.createChapter(wid, '第一章', ''); await refreshWorks(); openWork(wid); }
  catch (e) { fileErr(e, '作品を作れませんでした'); }
}
function openWork(wid) { if (S.openWork !== wid) S.chPick = null; S.openWork = wid; setView('library'); }

// v1.2.9：章を別の本へ移す（小松竹さんの要望）。作品ページの「選ぶ」→「別の本へ移す」。移すだけ（写さない）。
// 移す先の最後に並ぶ。同じ名前があれば「名前 (2)」。メモも一緒に移る。字数が動いてもダメージ・回復にはしない（原稿を打っていないので数えない）。
function openMoveDlg(wid, picked) {
  const ids = picked.map(c => c.id); if (!ids.length) return;
  const others = shelfWorks().filter(w => w.id !== wid);
  const names = picked.map(c => c.title), nameTxt = names.length > 6 ? names.slice(0, 6).join('、') + ' ほか' + (names.length - 6) + '章' : names.join('、');
  let to = null;   // 作品の id、または '' で新しい本
  openDlg(`<div class="dlg sy-pick mv-dlg"><h3>${ids.length}章を別の本へ移す</h3>
  <p class="mv-what">移す章：${esc(nameTxt)}</p>
  <ul class="mv-list" role="listbox" aria-label="移す先の本">${others.map(w => `<li role="option" tabindex="0" data-to="${esc(w.id)}" aria-selected="false"><span class="mc">${coverHTML(w.cover, w.title, 34, w.face, w.titleBreak)}</span><span class="mt">${esc(w.title)}</span><span class="mm">${w.chapters.length}章・${fmt(w.chars)}字</span></li>`).join('')}
   <li role="option" tabindex="0" class="new" data-to="" aria-selected="false"><span class="plus">＋</span><span>新しい本を作って、そこへ移す</span></li></ul>
  <div class="mv-newname" hidden><input class="input" id="mvName" maxlength="80" placeholder="新しい本の名前" spellcheck="false" aria-label="新しい本の名前"></div>
  <p class="note mv-note" style="margin:0"></p>
  <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="mvGo" disabled>移す先を選んでください</button></div></div>`, d => {
    const go = d.querySelector('#mvGo'), note = d.querySelector('.mv-note'), nb = d.querySelector('.mv-newname'), inp = d.querySelector('#mvName');
    const newTitle = () => inp.value.trim() || '無題の物語';
    const upd = () => {
      d.querySelectorAll('[data-to]').forEach(li => { const on = li.dataset.to === to; li.classList.toggle('on', on); li.setAttribute('aria-selected', on); });
      nb.hidden = to !== '';
      const dest = to === null ? '' : to === '' ? newTitle() : (workById(to) || {}).title || '';
      go.disabled = to === null; go.textContent = to === null ? '移す先を選んでください' : to === '' ? `「${dest}」を作って移す` : `「${dest}」へ移す`;
      note.innerHTML = to === null ? '移しても、スライムへのダメージや回復にはなりません。'
        : (to === '' ? `新しい本「${esc(dest)}」を作って、選んだ章をそこへ移します。` : `移した章は「${esc(dest)}」のいちばん最後に並びます（あとで▲▼で並べ替えられます）。`) + '章ごとのメモも一緒に移ります。<br>移しても、スライムへのダメージや回復にはなりません。';
    };
    d.querySelectorAll('[data-to]').forEach(li => {
      const pick = () => { to = li.dataset.to; upd(); if (to === '') setTimeout(() => inp.focus(), 0); };
      li.addEventListener('click', pick); li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    });
    inp.addEventListener('input', upd); inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go.click(); } });
    go.addEventListener('click', async () => {
      if (to === null || go.dataset.busy) return; go.dataset.busy = '1';
      const toNew = to === '', title = newTitle(); closeDlg();
      try {
        // 開いている章（またはそのメモ）を移すときは、先に保存しておく
        if (S.curWork === wid && ids.includes(S.curCh)) { await saveChapter(); await memoSave(); memo.key = null; }
        const dest = toNew ? await api.createWork(title) : to;
        const moved = await api.moveChapters(wid, ids, dest) || [];
        for (const m of moved) sucMove(sucKey(wid, m.from), sucKey(dest, m.to));
        const rp = lsGet('ss.read.' + wid, null); if (rp && moved.some(m => m.from === rp.ch)) lsSet('ss.read.' + wid, null);
        if (S.curWork === wid) { const m = moved.find(x => x.from === S.curCh); if (m) { S.curWork = dest; S.curCh = m.to; lsSet('ss.curWork', dest); lsSet('ss.curCh', m.to); loaded.key = null; } }
        S.chPick = null; await refreshWorks();
        const dw = workById(dest), dn = dw ? dw.title : title;
        if (moved.length) {
          S.mvFlash = { wid: dest, ids: moved.map(m => m.to) }; const fl = S.mvFlash;
          setTimeout(() => { if (S.mvFlash === fl) { S.mvFlash = null; document.querySelectorAll('#chList .just-moved').forEach(li => li.classList.remove('just-moved')); } }, 8000);
          openWork(dest); window.scrollTo(0, 0);
          const ren = moved.filter(m => m.to !== m.from).length;
          toast(`${moved.length}章を「${dn}」へ移しました` + (ren ? `（同じ名前があった${ren}章は「(2)」などを付けました）` : ''), ren ? 5000 : 3200);
        } else toast('移せる章がありませんでした');
      } catch (e) { fileErr(e, '章を移せませんでした'); await refreshWorks().catch(() => {}); }
    });
    upd();
  });
}
function openImport(target) {
  const w = target && workById(target);
  const into = w ? `「${esc(w.title)}」の最後に章として追加します。` : '新しい作品として取り込みます。';
  openDlg(`<div class="dlg"><h3>mdを取り込む</h3><p class="note">${into} ${IS_ANDROID ? (IS_WEB ? '次に出るメニューで「ファイルを選択」を押し、iCloud Driveや「このiPhone内」から md・txt を選びます。右上の「選択」で複数選べます。' : '次の画面で左上のメニューから「ドライブ」を選ぶと、Driveのmdを直接開けます。複数選ぶには長押しします。') : 'ファイルは保存先フォルダにコピーされ、元のファイルはそのまま残ります。'}</p>
  <div class="radio" role="radiogroup" aria-label="章の分け方">
   <label><input type="radio" name="lv" value="0" checked> <span>ファイル1つを1章にする<br><span class="muted small">ファイル名が章タイトルになります。複数選択もできます</span></span></label>
   <label><input type="radio" name="lv" value="2"> <span>「## 見出し」ごとに章に分ける<br><span class="muted small">「# 見出し」は作品名になります。書き出したmdはこの形式です</span></span></label>
   <label><input type="radio" name="lv" value="1"> <span>「# 見出し」ごとに章に分ける</span></label>
  </div>
  <div class="radio"><label><input type="checkbox" id="dClean" checked> <span>行末の &lt;br&gt; などを消す<br><span class="muted small">&lt;br&gt;、行末の「\\」や空白、「\\!」のような記号のエスケープ、&amp;nbsp; などを普通の文字に直します。行頭の全角スペースは残します</span></span></label>
   <label><input type="checkbox" id="dOver" checked> <span>同じ名前の作品・章があれば上書きする<br><span class="muted small">取り込み直しても重複しません。上書き前の章は backup に残ります</span></span></label></div>
  <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="dPick">ファイルを選ぶ</button></div></div>`, d => {
    d.querySelector('#dPick').addEventListener('click', async () => {
      const lv = Number(d.querySelector('input[name=lv]:checked').value); const clean = d.querySelector('#dClean').checked; const over = d.querySelector('#dOver').checked; closeDlg();
      try { if (S.curWork) await saveChapter(); const r = await api.importFiles(target, lv, clean, over); if (!r) return; if (S.curWork === r.wid) loaded.key = null; toast(r.count + '章を取り込みました' + (r.replaced ? `（うち${r.replaced}章を上書き）` : '')); await refreshWorks(); openWork(r.wid); }
      catch (e) { fileErr(e, '取り込めませんでした'); }
    });
  });
}

const wTitleW = t => 'min(100%, ' + (Array.from(t || '').length * 1.08 + 1.2).toFixed(2) + 'em)';   // 題の長さに合わせた幅（となりに「名前を変える」）
const W_TABS = [['ch', '章'], ['plot', 'プロット'], ['share', '本棚シェア'], ['etc', '書き出し・ほか']];
function renderWork() {
  const wid = S.openWork, w = workById(wid); const box = $('#lib-work'); if (!w) return;
  const owned = P().owned.cover; const chs = w.chapters;
  // v1.1.20: 上に表紙・題・字数と「読む」「最新話を書く」、下はタブ（章・プロット・本棚シェア・書き出し・ほか）
  const tab = W_TABS.some(t => t[0] === S.wTab) ? S.wTab : 'ch';
  const lastAt = P().settings.chDate && chs.length ? Math.max(...chs.map(c => c.mtime || 0)) : 0;
  const rp = chs.length ? lsGet('ss.read.' + wid, null) : null, rpI = rp ? chs.findIndex(c => c.id === rp.ch) : -1;
  box.innerHTML = `<div class="stack">
  <div class="row"><button class="btn sm ghost" id="wBack">‹ 本棚へ</button><span class="spacer"></span><button class="btn sm ghost" id="wFolder">フォルダを開く</button></div>
  <div class="work-top w-head"><button type="button" class="spine-stand" id="wSpine" aria-label="装丁を変える" aria-expanded="false"><span class="sp-wrap">${coverHTML(w.cover, w.title, IS_ANDROID ? 112 : 168, w.face, w.titleBreak)}</span><span class="cap">${IS_ANDROID ? '長押しで装丁を変える' : 'クリックで装丁を変える'}</span></button>
   <div class="w-info">
    <div class="w-title-row"><input class="input w-title" id="wTitle" value="${esc(w.title)}" style="width:${wTitleW(w.title)}" aria-label="作品名（フォルダ名）" spellcheck="false"><button type="button" class="btn sm ghost w-ren" id="wRen">名前を変える</button></div>
    <div class="muted small w-stat" style="font-variant-numeric:tabular-nums">${chs.length}章・${fmt(w.chars)}字${lastAt ? `　／　最後に書いた日 ${chWhen(lastAt)}` : ''}</div>
    ${chs.length ? `<div class="w-acts"><button type="button" class="btn gold w-big" id="wRead">▶ ${rpI >= 0 && (rpI > 0 || rp.f > 0.02) ? '続きから読む' : '読む'}</button><button type="button" class="btn w-big" id="wLatest">✎ 最新話を書く</button></div>
    <div class="muted small w-readnote">${rpI >= 0 && (rpI > 0 || rp.f > 0.02) ? '第' + (rpI + 1) + '章の読みかけから、本文だけを読めます。' : '「読む」は、本文だけを1章から続けて読めます。'}</div>` : ''}
   </div></div>
  <div class="w-tabs" role="tablist">${W_TABS.map(([k, n]) => `<button type="button" role="tab" data-wtab="${k}" aria-pressed="${k === tab}">${n}${k === 'ch' ? `<small>${chs.length}</small>` : ''}</button>`).join('')}</div>
  <div class="w-pane stack" data-pane="ch"${tab === 'ch' ? '' : ' hidden'}>
  <div class="row"><button class="btn sm ghost" id="wSort" title="章の表示順を切り替えます（章の番号は変わりません）">${P().settings.chDesc ? '↓ 最新話から' : '↑ 1話から'}</button><span class="spacer"></span>${chs.length ? `<button class="btn sm ghost" id="wPick" aria-pressed="${!!S.chPick}">${S.chPick ? '選ぶのをやめる' : '選ぶ'}</button>` : ''}<button class="btn sm" id="wAdd">章を追加</button><button class="btn sm" id="wImp">mdを取り込む</button></div>
  ${S.chPick ? `<div class="tidy-bar ch-pickbar"><span class="muted small" id="chPickCount"></span><button class="btn sm ghost" id="chPickAll">すべて選ぶ</button><span class="spacer"></span><button class="btn sm" id="chHide" disabled>一覧から隠す</button><button class="btn sm gold" id="chMove" disabled>別の本へ移す</button><button class="btn sm danger" id="chTrash" disabled>削除</button></div>` : ''}
  <ul class="chapters${S.chPick ? ' picking' : ''}" id="chList"></ul>
  ${w.hidden && w.hidden.length ? `<details class="hidden-files"${S.showHidden ? ' open' : ''}><summary>隠しているファイル（${w.hidden.length}）</summary><p class="note">章の一覧に出さず、文字数にも数えていないファイルです。消してはいません。</p><ul class="chapters">${w.hidden.map(h => `<li><span class="t muted">${esc(h.title)}</span><span class="spacer"></span><button class="btn sm" data-unhide="${esc(h.id)}">一覧に戻す</button></li>`).join('')}</ul><div class="row"><span class="spacer"></span><button class="btn sm ghost" id="unhideAll">すべて一覧に戻す</button></div></details>` : ''}
  </div>
  <div class="w-pane" data-pane="plot"${tab === 'plot' ? '' : ' hidden'}><div class="field plot-field wide" id="wPlot"></div></div>
  <div class="w-pane" data-pane="share"${tab === 'share' ? '' : ' hidden'}>${shareFieldHTML(w)}</div>
  <div class="w-pane stack" data-pane="etc"${tab === 'etc' ? '' : ' hidden'}>
  <div class="field"><label>書き出す</label><div class="row"><button class="btn sm gold" id="wExpCh">章ごとにmdで書き出す</button><button class="btn sm" id="wExp">1つのmdにまとめて書き出す</button><button class="btn sm" id="wCopy">作品の全文をコピー</button></div>
  <p class="note" style="margin:0">「章ごと」は、選んだフォルダの中に作品名のフォルダを作り、章を1つずつ.mdファイルで書き出します（同じ名前のファイルは上書き）。Driveのフォルダを選ぶか、書き出したフォルダをそのままDriveにアップロードしてください。</p></div>
  <div class="field"><label>作品を消す</label><div class="row"><button class="btn sm danger" id="wDel">ごみ箱へ移動</button><span class="muted small">章ごと消します。${esc(TRASH_NOTE)}</span></div></div>
  </div>
 </div>`;
  box.querySelectorAll('[data-wtab]').forEach(b => b.addEventListener('click', () => {
    S.wTab = b.dataset.wtab; box.querySelectorAll('[data-wtab]').forEach(x => x.setAttribute('aria-pressed', x === b));
    box.querySelectorAll('[data-pane]').forEach(x => { x.hidden = x.dataset.pane !== S.wTab; });
  }));
  $('#wRen').onclick = () => { const t = $('#wTitle'); t.focus(); t.select(); };
  $('#wTitle').addEventListener('input', e => { e.target.style.width = wTitleW(e.target.value); });
  $('#wTitle').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); else if (e.key === 'Escape') { e.target.value = w.title; e.target.blur(); } });
  if ($('#wRead')) $('#wRead').onclick = () => openReader(wid);
  const ul = $('#chList');
  // Display order only: newest-first shows the list reversed; chapter numbers and the saved order stay the same.
  const desc = !!P().settings.chDesc; const last = chs.length - 1;
  const when = c => P().settings.chDate && c.mtime ? `<span class="m ch-date">${chWhen(c.mtime)}</span>` : '';
  const shown = chs.map((c, i) => ({ c, i })); if (desc) shown.reverse();
  // ▲/▼ move a chapter up/down on screen; in newest-first view that is later/earlier in the story.
  const upStep = desc ? 1 : -1;
  ul.innerHTML = chs.length ? shown.map(({ c, i }) => {
    const upOff = desc ? i === last : i === 0, dnOff = desc ? i === 0 : i === last;
    if (S.chPick) return `<li class="${S.chPick.has(c.id) ? 'sel' : ''}"><label class="ch-check"><input type="checkbox" data-pick="${esc(c.id)}" ${S.chPick.has(c.id) ? 'checked' : ''}><span class="ch-no">${i + 1}</span><span class="ch-open"><span class="t">${esc(c.title)}</span><span class="m">${fmt(c.chars)}字</span>${when(c)}</span></label></li>`;
    return `<li${S.mvFlash && S.mvFlash.wid === wid && S.mvFlash.ids.includes(c.id) ? ' class="just-moved"' : ''}><span class="ch-no">${i + 1}</span><button class="ch-open" data-ch="${esc(c.id)}"><span class="t">${esc(c.title)}</span><span class="m">${fmt(c.chars)}字</span>${when(c)}</button><button class="mv" data-up="${i}" ${upOff ? 'disabled' : ''} aria-label="上へ">▲</button><button class="mv" data-dn="${i}" ${dnOff ? 'disabled' : ''} aria-label="下へ">▼</button><button class="mv" data-rm="${esc(c.id)}" aria-label="章をごみ箱へ">×</button></li>`;
  }).join('')
    : `<li><span class="muted">章がありません。「章を追加」から始めましょう。</span></li>`;
  ul.querySelectorAll('[data-ch]').forEach(b => b.addEventListener('click', () => openChapter(wid, b.dataset.ch)));
  if ($('#wPick')) $('#wPick').onclick = () => { S.chPick = S.chPick ? null : new Set(); renderWork(); };
  const hd = box.querySelector('.hidden-files'); if (hd) hd.addEventListener('toggle', () => { S.showHidden = hd.open; });
  box.querySelectorAll('[data-unhide]').forEach(b => b.addEventListener('click', async () => { try { await api.setHidden(wid, [b.dataset.unhide], false); await refreshWorks(); } catch (e) { fileErr(e, '戻せませんでした'); } }));
  if ($('#unhideAll')) $('#unhideAll').onclick = async () => { try { await api.setHidden(wid, w.hidden.map(h => h.id), false); await refreshWorks(); } catch (e) { fileErr(e, '戻せませんでした'); } };
  if (S.chPick) {
    const sel = S.chPick;
    const upd = () => {
      const n = sel.size; $('#chPickCount').textContent = n ? n + '章を選んでいます' : '章を選んでください';
      $('#chHide').disabled = $('#chTrash').disabled = $('#chMove').disabled = !n;
      $('#chPickAll').textContent = n === chs.length ? '選択を外す' : 'すべて選ぶ';
      ul.querySelectorAll('[data-pick]').forEach(cb => cb.closest('li').classList.toggle('sel', cb.checked));
    };
    ul.querySelectorAll('[data-pick]').forEach(cb => cb.addEventListener('change', () => { if (cb.checked) sel.add(cb.dataset.pick); else sel.delete(cb.dataset.pick); upd(); }));
    $('#chPickAll').onclick = () => { if (sel.size === chs.length) sel.clear(); else chs.forEach(c => sel.add(c.id)); ul.querySelectorAll('[data-pick]').forEach(cb => { cb.checked = sel.has(cb.dataset.pick); }); upd(); };
    $('#chHide').onclick = async () => {
      const ids = [...sel];
      try { if (S.curWork === wid && ids.includes(S.curCh)) { await saveChapter(); loaded.key = null; } await api.setHidden(wid, ids, true); S.chPick = null; await refreshWorks(); toast(ids.length + '章を一覧から隠しました'); }
      catch (e) { fileErr(e, '隠せませんでした'); }
    };
    $('#chMove').onclick = () => openMoveDlg(wid, chs.filter(c => sel.has(c.id)));   // v1.2.9
    $('#chTrash').onclick = async () => {
      const ids = [...sel]; const names = chs.filter(c => sel.has(c.id)).map(c => c.title);
      if (!await confirmDlg(ids.length + '章を削除', (names.length > 6 ? names.slice(0, 6).join('、') + ' ほか' + (names.length - 6) + '章' : names.join('、')) + ' を消します。' + TRASH_NOTE, '削除する')) return;
      let ok = 0;
      for (const cid of ids) {
        try { if (S.curWork === wid && S.curCh === cid) { await saveChapter(); S.curCh = null; loaded.key = null; } await api.trashChapter(wid, cid); ok++; }
        catch (e) { fileErr(e, '「' + cid + '」を削除できませんでした'); }
      }
      S.chPick = null; await refreshWorks(); if (ok) toast(ok + '章を削除しました');
    };
    upd();
  }
  const move = async (i, d) => { const ids = chs.map(c => c.id); const j = i + d; if (j < 0 || j > last) return; [ids[i], ids[j]] = [ids[j], ids[i]]; try { await api.setOrder(wid, ids); await refreshWorks(); } catch (e) { fileErr(e, '並べ替えできませんでした'); } };
  ul.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => move(+b.dataset.up, upStep)));
  ul.querySelectorAll('[data-dn]').forEach(b => b.addEventListener('click', () => move(+b.dataset.dn, -upStep)));
  $('#wSort').onclick = () => { P().settings.chDesc = !desc; saveProgress(); renderWork(); };
  if ($('#wLatest')) $('#wLatest').onclick = () => openChapter(wid, chs[last].id);
  ul.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', async () => {
    const cid = b.dataset.rm; const c = chs.find(x => x.id === cid);
    if (!await confirmDlg('章をごみ箱へ', '「' + (c ? c.title : '') + '」を消します。' + TRASH_NOTE, 'ごみ箱へ移動')) return;
    try { if (S.curWork === wid && S.curCh === cid) { await saveChapter(); S.curCh = null; loaded.key = null; } await api.trashChapter(wid, cid); await refreshWorks(); }
    catch (e) { fileErr(e, 'ごみ箱へ移動できませんでした'); }
  }));
  $('#wBack').onclick = () => { S.openWork = null; S.chPick = null; renderLibrary(); };
  bindShareField(w);
  $('#wFolder').onclick = () => api.openFolder(wid);
  $('#wTitle').addEventListener('change', async e => {
    const v = e.target.value.trim() || '無題の物語'; if (v === w.title) return;
    try { if (S.curWork === wid) { await saveChapter(); await memoSave(); memo.key = null; } const nid = await api.renameWork(wid, v); if (nid !== wid) { shelfRename(wid, nid); sucMove(wid + '/', nid + '/'); } if (S.curWork === wid) { S.curWork = nid; lsSet('ss.curWork', nid); loaded.key = null; } S.openWork = nid; await refreshWorks(); }
    catch (err) { e.target.value = w.title; fileErr(err, '作品名を変えられませんでした'); }
  });
  // the cover is changed from the spine itself (PC: click, phone: long press)
  const spine = $('#wSpine');
  const openCov = () => {
    if ($('.cov-pop')) { closeCov(); return; }
    const pop = document.createElement('div'); pop.className = 'cov-pop front';
    const thumbs = face => COVERS.filter(c => owned.includes(c.id)).map(c => `<button type="button" data-cov="${c.id}" aria-pressed="${w.cover === c.id}" aria-label="装丁：${esc(c.name)}">${coverHTML(c.id, '', 44, face)}<span class="nm">${esc(c.name)}</span></button>`).join('');
    pop.innerHTML = `<div class="ttl">表紙の向き</div><div class="segm face-seg" role="group" aria-label="表紙の向き"><button type="button" data-face="ro" aria-pressed="${w.face !== 'lo'}">縦書き・右開き</button><button type="button" data-face="lo" aria-pressed="${w.face === 'lo'}">横書き・左開き</button></div>
      <div class="ttl">題字の改行（空欄なら自動）</div><input class="input brk" id="covBrk" placeholder="例：${esc(titleParts(w.title).length > 1 ? titleParts(w.title).join('／') : Array.from(w.title).length > 3 ? Array.from(w.title).slice(0, Math.floor(Array.from(w.title).length / 2)).join('') + '／' + Array.from(w.title).slice(Math.floor(Array.from(w.title).length / 2)).join('') : w.title)}" value="${esc(manualParts(w.title, w.titleBreak) ? w.titleBreak : '')}"><p class="brk-note" id="covBrkNote">「／」を入れたところで折り返します。背表紙にも使われます。</p>
      <div class="ttl">装丁</div><div class="cover-pick">${thumbs(w.face)}</div><div class="ft">装丁は商店で増やせます。</div>`;
    pop.style.left = (spine.offsetLeft + spine.offsetWidth + 12) + 'px'; pop.style.top = spine.offsetTop + 'px';
    box.querySelector('.work-top').appendChild(pop); spine.classList.add('open'); spine.setAttribute('aria-expanded', 'true');
    // redraw only the cover itself so the window stays open while choosing
    const redraw = () => { const wrap = spine.querySelector('.sp-wrap'); if (wrap) wrap.innerHTML = coverHTML(w.cover, w.title, IS_ANDROID ? 112 : 168, w.face, w.titleBreak); };
    const bindCov = () => pop.querySelectorAll('[data-cov]').forEach(b => b.addEventListener('click', async () => {
      try { await api.setCover(wid, b.dataset.cov); w.cover = b.dataset.cov; pop.querySelectorAll('[data-cov]').forEach(x => x.setAttribute('aria-pressed', x === b)); redraw(); refreshWorks(pop.isConnected); } catch (e) { fileErr(e, '装丁を変えられませんでした'); }
    }));
    bindCov();
    pop.querySelectorAll('[data-face]').forEach(b => b.addEventListener('click', async () => {
      const f = b.dataset.face; if (f === w.face || (f === 'ro' && w.face !== 'lo')) return;
      try { await api.setFace(wid, { face: f }); w.face = f; pop.querySelectorAll('[data-face]').forEach(x => x.setAttribute('aria-pressed', x === b)); pop.querySelector('.cover-pick').innerHTML = thumbs(f); bindCov(); redraw(); refreshWorks(pop.isConnected); } catch (e) { fileErr(e, '表紙の向きを変えられませんでした'); }
    }));
    const brk = pop.querySelector('#covBrk'), note = pop.querySelector('#covBrkNote');
    const NOTE = '「／」を入れたところで折り返します。背表紙にも使われます。';
    let brkT = null;
    const saveBrk = async () => {
      const v = brk.value.replace(/[\/]/g, '／').trim();
      if (v && !manualParts(w.title, v)) { note.textContent = '作品名と同じ文字に「／」を入れてください（今は自動で折り返します）'; note.style.color = 'var(--danger, #d9776a)'; return; }
      note.textContent = NOTE; note.style.color = '';
      if (v === (w.titleBreak || '')) return;
      try { await api.setFace(wid, { titleBreak: v }); w.titleBreak = v; redraw(); refreshWorks(pop.isConnected); } catch (e) { fileErr(e, '題字の改行を保存できませんでした'); }
    };
    brk.addEventListener('input', () => { clearTimeout(brkT); brkT = setTimeout(saveBrk, 500); });
    brk.addEventListener('change', () => { clearTimeout(brkT); saveBrk(); });
  };
  if (IS_ANDROID) {
    let lp = null, longDone = false, sx = 0, sy = 0;
    spine.addEventListener('contextmenu', e => e.preventDefault());
    spine.addEventListener('pointerdown', e => { longDone = false; sx = e.clientX; sy = e.clientY; clearTimeout(lp); lp = setTimeout(() => { longDone = true; try { navigator.vibrate && navigator.vibrate(15); } catch (er) {} openCov(); }, 450); });
    spine.addEventListener('pointermove', e => { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) clearTimeout(lp); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => spine.addEventListener(t, () => clearTimeout(lp)));
    spine.addEventListener('click', () => { if (!longDone && !$('.cov-pop')) toast('表紙を長押しすると装丁を変えられます'); });
  } else spine.addEventListener('click', openCov);
  renderPlotField(w);
  $('#wAdd').onclick = async () => { try { const cid = await api.createChapter(wid, '無題', ''); /* 1.1.25：番号は付けない（番外などを挟むとずれるため。鱗雲さん） */ await refreshWorks(); openChapter(wid, cid); } catch (e) { fileErr(e, '章を追加できませんでした'); } };
  $('#wImp').onclick = () => openImport(wid);
  $('#wExpCh').onclick = () => {
    const st = P().settings;
    openDlg(`<div class="dlg"><h3>章ごとにmdで書き出す</h3><p class="note">${IS_ANDROID ? (IS_WEB ? '章を1つずつ.mdファイルにして、共有メニューを開きます。「"ファイル"に保存」を選ぶと、iCloud Driveなどにまとめて保存できます。' : '章を1つずつ.mdファイルにして、共有メニューを開きます。「ドライブに保存」を選ぶと、まとめてDriveに保存できます。') : '次の画面で書き出し先のフォルダを選びます。その中に作品名のフォルダを作り、章を1つずつ.mdファイルにします（同じ名前のファイルは上書き）。'}</p>
    <div class="radio">
     <label><input type="checkbox" id="xHead" ${st.exHeading ? 'checked' : ''}> <span>先頭に「## 章タイトル」を付ける</span></label>
     <label><input type="checkbox" id="xBr" ${st.exBr ? 'checked' : ''}> <span>空行を &lt;br&gt; で書く（取り込んだ元のmdと同じ形式）<br><span class="muted small">オフにすると、アプリで見ている通りの普通の改行で書き出します</span></span></label>
    </div>
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="xGo">${IS_ANDROID ? '共有する' : 'フォルダを選ぶ'}</button></div></div>`, d => {
      d.querySelector('#xGo').addEventListener('click', async () => {
        st.exHeading = d.querySelector('#xHead').checked; st.exBr = d.querySelector('#xBr').checked; saveProgress(); closeDlg();
        try {
          if (S.curWork === wid) await saveChapter();
          const r = await api.exportChapters(wid, { heading: st.exHeading, br: st.exBr }); if (!r) return;
          if (IS_ANDROID) { toast(r.count + '章を共有メニューに渡しました'); return; }
          openDlg(`<div class="dlg"><h3>${r.count}章を書き出しました</h3><div class="pathbox">${esc(r.dest)}</div><div class="row"><span class="spacer"></span><button class="btn" id="dOpen">フォルダを開く</button><button class="btn gold" data-close>閉じる</button></div></div>`, d2 => d2.querySelector('#dOpen').addEventListener('click', () => api.openPath()));
        } catch (e) { fileErr(e, '書き出せませんでした'); }
      });
    });
  };
  $('#wExp').onclick = async () => { try { if (S.curWork === wid) await saveChapter(); const md = await api.workMarkdown(wid); if (await api.saveText(w.title + '.md', md)) toast('書き出しました'); } catch (e) { fileErr(e, '書き出せませんでした'); } };
  $('#wCopy').onclick = async () => { try { if (S.curWork === wid) await saveChapter(); copyWithRuby(await api.workPlain(wid)); } catch (e) { fileErr(e, 'コピーできませんでした'); } };
  $('#wDel').onclick = async () => {
    if (!await confirmDlg('作品をごみ箱へ', '「' + w.title + '」を章ごと消します。' + TRASH_NOTE, 'ごみ箱へ移動')) return;
    try { if (S.curWork === wid) { await saveChapter(); S.curWork = S.curCh = null; loaded.key = null; } await api.trashWork(wid); S.openWork = null; await refreshWorks(); toast('ごみ箱へ移動しました'); }
    catch (e) { fileErr(e, 'ごみ箱へ移動できませんでした'); }
  };
}

/* ---------- v1.1.20 閲覧モード：本文だけを、章をまたいで続けて読む（打ち込みはできない） ---------- */
const RD = { on: false, wid: null, chs: [], first: 0, last: -1, cur: 0, bars: true, busy: false, moved: 0, saveT: null };
function rdSet() {
  const s = P().settings, r = s.read || {};
  return { size: Math.min(28, Math.max(14, Math.round(+r.size || +s.size || 18))), lh: Math.min(2.6, Math.max(1.5, +r.lh || 2)), font: r.font === 'gothic' || (!r.font && s.font === 'gothic') ? 'gothic' : 'mincho', dir: r.dir === 'v' ? 'v' : 'h' };
}
const rdName = c => String(c.title).replace(/^\d+[.．_\-\s　]*/, '') || c.title;
const rdText = t => String(t).replace(/^﻿/, '').replace(/^[ \t]*<br\s*\/?>[ \t]*$/gim, '').replace(/\s+$/, '');
/* v1.1.28 ルビ：閲覧モードでは4つの書き方どれでもルビとして見せる。
   場所（何文字目）はルビを親字だけにした本文で数える（ふりがなは数えない）。 */
const rdPlain = t => rubySplit(t).map(x => x.b != null ? x.b : x.t).join('');
const rubyHTML = (t, tcy) => rubySplit(t).map(x => x.b != null ? `<ruby>${esc(x.b)}<rt>${esc(x.r)}</rt></ruby>` : (tcy ? rdTcy(x.t) : esc(x.t))).join('');
// 本文の文字（ふりがなの中は飛ばす）を順に
function rdNodes(el) {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && n.parentElement.closest('rt,rp') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const out = []; let n; while ((n = tw.nextNode())) out.push(n); return out;
}
const rdElLen = el => rdNodes(el).reduce((a, n) => a + n.length, 0);
// el の中の k 文字目：[テキストノード, その中の位置]
function rdAt(el, k) { for (const n of rdNodes(el)) { if (k < n.length) return [n, k]; k -= n.length; } return null; }
function rdRangeAt(el, k) { const at = rdAt(el, k); if (!at) return null; const rg = document.createRange(); rg.setStart(at[0], at[1]); rg.setEnd(at[0], at[1] + 1); return rg; }
function rdApply() {
  const el = $('#reader'); if (!el) return; const r = rdSet();
  el.style.setProperty('--rd-size', r.size + 'px'); el.style.setProperty('--rd-lh', String(r.lh));
  el.classList.toggle('gothic', r.font === 'gothic');
  const aa = el.querySelector('.rd-aa'); if (!aa) return;
  aa.querySelector('#rdSize').value = r.size; aa.querySelector('#rdSizeV').textContent = r.size;
  aa.querySelector('#rdLh').value = r.lh; aa.querySelector('#rdLhV').textContent = r.lh.toFixed(2);
  aa.querySelectorAll('[data-rdfont]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rdfont === r.font));
  // v1.1.26 縦書き：下の帯は左へ進む並び（書く・次の章・線・前の章）
  const v = r.dir === 'v'; el.classList.toggle('vert', v);
  aa.querySelectorAll('[data-rddir]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rddir === r.dir));
  el.querySelector('#rdPrev').textContent = v ? '前の章 ›' : '‹ 前の章'; el.querySelector('#rdNext').textContent = v ? '‹ 次の章' : '次の章 ›';
  el.querySelector('#rdScroll').hidden = v; el.querySelector('.rd-vbox').hidden = !v;
}
// 今どの章のどのあたりか（章の中の割合）
function rdWhere() {
  if (RD.on && rdSet().dir === 'v') return RD.vn ? { i: RD.vi, f: RD.vp / RD.vn } : null;
  const sc = $('#rdScroll'); if (!sc) return null; const y = sc.scrollTop + 8;
  const secs = [...sc.querySelectorAll('.rd-sec')]; if (!secs.length) return null;
  let sec = secs[0]; for (const x of secs) if (x.offsetTop <= y + sc.clientHeight * 0.25) sec = x;
  const i = +sec.dataset.i, f = Math.min(1, Math.max(0, (y - sec.offsetTop) / Math.max(1, sec.offsetHeight)));
  return { i, f };
}
function rdSavePos() {
  const p = rdWhere(); if (!p || !RD.wid) return; const c = RD.chs[p.i]; if (!c) return;
  lsSet('ss.read.' + RD.wid, { ch: c.id, f: +p.f.toFixed(4), at: Date.now() });
}
function rdUpdateBar() {
  const p = rdWhere(); if (!p) return; RD.cur = p.i; const n = RD.chs.length, el = $('#reader'); if (!el) return;
  el.querySelector('.rd-ttl').textContent = workById(RD.wid) ? workById(RD.wid).title + '　第' + (p.i + 1) + '章 ' + rdName(RD.chs[p.i]) : '';
  const rg = el.querySelector('#rdRange'); if (document.activeElement !== rg) rg.value = p.i;
  rg.style.setProperty('--fill', (n > 1 ? (p.i + p.f) / n * 100 : p.f * 100).toFixed(2) + '%');
  el.querySelector('#rdPos').textContent = (p.i + 1) + ' / ' + n + '章';
  el.querySelector('#rdPrev').disabled = p.i === 0; el.querySelector('#rdNext').disabled = p.i >= n - 1;
}
function rdBars(on) { RD.bars = on; const el = $('#reader'); if (el) el.classList.toggle('bars', on); if (!on) { rdAa(false); rdBm(false); } }
function rdAa(on) { const el = $('#reader'); if (!el) return; const a = el.querySelector('.rd-aa'); a.hidden = !on; el.querySelector('#rdAaBtn').setAttribute('aria-pressed', on); if (on) rdBm(false); }
async function rdSection(i) {
  const c = RD.chs[i]; let text = '';
  try { text = rdText((await api.readChapter(RD.wid, c.id)).text); } catch (e) { text = '（この章を読み込めませんでした）'; }
  const sec = document.createElement('section'); sec.className = 'rd-sec'; sec.dataset.i = i;
  sec.innerHTML = `<div class="rd-ch"><div class="n">第 ${i + 1} 章</div><div class="t">${esc(rdName(c))}</div><div class="o">◆</div></div><div class="rd-text">${rubyHTML(text) || '<span class="muted">（まだ何も書かれていません）</span>'}</div>`
    + (i < RD.chs.length - 1 ? `<div class="rd-end">― 第 ${i + 1} 章 おわり ―</div>` : `<div class="rd-end">― 第 ${i + 1} 章 おわり ―</div><div class="rd-fin"><span class="muted small">ここまでが最新の章です。</span><div class="row" style="justify-content:center"><button type="button" class="btn sm" data-rd="close">‹ 目次へ戻る</button><button type="button" class="btn sm gold" data-rd="write">✎ 続きを書く</button></div></div>`);
  return sec;
}
// 下が近づいたら次の章をつなげる
async function rdFill() {
  const sc = $('#rdScroll'); if (!sc || RD.busy) return; RD.busy = true;
  try {
    while (RD.on && RD.last < RD.chs.length - 1 && sc.scrollTop + sc.clientHeight * 2.5 > sc.scrollHeight) {
      const sec = await rdSection(RD.last + 1); if (!RD.on || $('#rdScroll') !== sc) return;
      sc.querySelector('.rd-col').appendChild(sec); RD.last++; rdHMark();
    }
  } finally { RD.busy = false; }
}
async function rdShow(i, f) {
  const sc = $('#rdScroll'); if (!sc) return; i = Math.min(RD.chs.length - 1, Math.max(0, i));
  const col = sc.querySelector('.rd-col'); RD.busy = true;
  try {
    const sec = await rdSection(i); if (!RD.on) return;
    col.innerHTML = i > 0 ? `<div class="rd-before"><button type="button" class="btn sm ghost" data-rd="before">‹ 前の章（第${i}章）から読む</button></div>` : '';
    col.appendChild(sec); RD.first = RD.last = i;
  } finally { RD.busy = false; }
  await rdFill();
  const sec = col.querySelector('.rd-sec');
  RD.jumpAt = performance.now(); sc.scrollTop = f > 0 ? sec.offsetTop + f * sec.offsetHeight - 8 : i > 0 ? sec.offsetTop : 0;
  await rdFill(); RD.moved = 0; RD.jumpAt = performance.now(); rdUpdateBar(); rdSavePos(); rdHMark();
}
/* ---------- v1.1.26 縦書き（ページをめくる）としおり ----------
   縦書きは章を1つずつ、縦書きの段組み（1段＝1ページ。段は下へ並ぶ）に流して、見せる段をずらしてめくる。
   PC の広い画面は見開き（右のページ→左のページ）。同じ章をもう1つ写して左のページに使う。
   場所は「何章の何文字目」（rdText を通した本文の何文字目）で持つので、縦横や文字の大きさを変えてもずれない。 */
const bmOf = w => w && w.shiori && w.shiori.ch ? w.shiori : null;
RD.txt = new Map();
async function rdLoad(i) {
  const c = RD.chs[i]; if (!c) return '';
  if (RD.txt.has(c.id)) return RD.txt.get(c.id);
  let t; try { t = rdText((await api.readChapter(RD.wid, c.id)).text); } catch (e) { t = null; }
  if (t != null) RD.txt.set(c.id, t); return t;
}
// 縦中横：半角の数字1〜2桁と「!?」「！？」などの2文字（esc の前に切り分ける。&#39; の数字をつかまないように）
// 1.2.1 縦書きでは “ ” と ‘ ’ を 〝 〟 で見せる（原稿は書き換えない。1字を1字に置き換えるので、しおりの位置はずれない）。
// “ ” はいつも置き換える。’ は英語の don’t などにも使うので、‘ と対になっているときだけ置き換える。
const rdQuote = l => l.replace(/‘([^‘’\n]*)’/g, '〝$1〟').replace(/[“‘]/g, '〝').replace(/”/g, '〟');
const rdTcy = l => (l = rdQuote(l)).split(/((?<![0-9])[0-9]{1,2}(?![0-9])|[!?！？]{2})/).map((x, k) => k % 2 ? `<span class="tcy">${esc(x)}</span>` : esc(x)).join('');
function rdVHtml(i, t) {
  const c = RD.chs[i]; let o = 0;
  const body = t == null ? '<div class="ln">（この章を読み込めませんでした）</div>'
    : t ? t.split('\n').map(l => { const h = `<div class="ln" data-o="${o}">${l ? rubyHTML(l, true) : '&#8203;'}</div>`; o += rdPlain(l).length + 1; return h; }).join('')
    : '<div class="ln muted">（まだ何も書かれていません）</div>';
  return `<div class="rd-ch"><div class="n">第 ${i + 1} 章</div><div class="t">${esc(rdName(c))}</div><div class="o">◆</div></div><div class="rd-vt">${body}</div><div class="rd-end">― 第 ${i + 1} 章 おわり ―</div>`;   // 最後の章の「ここまでが最新の章です」は .rd-vfin に出す
}
function rdGeom() {
  const box = $('#reader .rd-vbox'); const r = box.getBoundingClientRect();
  const spread = !IS_ANDROID && r.width >= 820 && r.width > r.height * 1.15, gut = spread ? 72 : 0;
  return { spread, gut, W: Math.max(120, Math.floor(spread ? (r.width - gut) / 2 : r.width)), H: Math.max(160, Math.floor(r.height)), G: 48 };
}
const rdFlow = () => $('#reader .rd-vfr.r .rd-vflow');
// 文字の箱（行の中の n 文字目）
function rdCharRect(ln, n) {
  const rg = rdRangeAt(ln, n); if (!rg) return null; const rs = rg.getClientRects(); return rs.length ? rs[0] : rg.getBoundingClientRect();
}
const rdLnLen = ln => rdNodes(ln).map(n => n.data).join('').replace(/​/g, '').length;
// 縦書き：k ページ目の最初の文字は何文字目か
function rdVOffAt(k) {
  const flow = rdFlow(); if (!flow || !RD.g) return 0; const g = RD.g, top0 = flow.getBoundingClientRect().top, y0 = k * (g.H + g.G);
  let lastO = 0;
  for (const ln of flow.querySelectorAll('.ln[data-o]')) {
    const rs = ln.getClientRects(); if (!rs.length) continue; const o = +ln.dataset.o; lastO = o;
    if (rs[rs.length - 1].bottom - top0 <= y0 + 2) continue;
    if (rs[0].top - top0 >= y0 - 2) return o;
    let a = 0, b = rdLnLen(ln) - 1;   // ページをまたぐ段落：このページに入る最初の文字を探す
    while (a < b) { const m = (a + b) >> 1, r = rdCharRect(ln, m); if (r && r.top - top0 >= y0 - 2) b = m; else a = m + 1; }
    return o + a;
  }
  return lastO;
}
// 縦書き：n 文字目は何ページ目か
function rdVPageOf(n) {
  const flow = rdFlow(); if (!flow || !RD.g) return 0; const g = RD.g, top0 = flow.getBoundingClientRect().top;
  let hit = null; for (const ln of flow.querySelectorAll('.ln[data-o]')) { if (+ln.dataset.o <= n) hit = ln; else break; }
  if (!hit) return 0;
  const k = Math.min(n - +hit.dataset.o, Math.max(0, rdLnLen(hit) - 1)); const r = (k > 0 && rdCharRect(hit, k)) || hit.getClientRects()[0];
  return r ? Math.max(0, Math.floor((r.top - top0 + 2) / (g.H + g.G))) : 0;
}
// 横書き：画面のいちばん上に見えている文字は、何章の何文字目か
function rdHOff() {
  const p = rdWhere(); if (!p) return { i: RD.cur || 0, off: 0 };
  const sc = $('#rdScroll'), sec = sc.querySelector(`.rd-sec[data-i="${p.i}"]`), el = sec && sec.querySelector('.rd-text');
  const len = el ? rdElLen(el) : 0; if (!len || el.querySelector('.muted')) return { i: p.i, off: 0 };
  const y = sc.getBoundingClientRect().top + 8;
  const bot = k => rdRangeAt(el, k).getBoundingClientRect().bottom;
  const chr = k => { const at = rdAt(el, k); return at ? at[0].data[at[1]] : ''; };
  let a = 0, b = len - 1; if (bot(b) <= y) return { i: p.i, off: b };
  while (a < b) { const m = (a + b) >> 1; if (bot(m) > y) b = m; else a = m + 1; }
  while (a > 0 && chr(a - 1) !== '\n' && Math.abs(bot(a - 1) - bot(a)) < 2) a--;   // 行の頭にそろえる
  return { i: p.i, off: a };
}
function rdOffNow() { return rdSet().dir === 'v' ? { i: RD.vi, off: rdVOffAt(RD.vp) } : rdHOff(); }
// 横書きで、章 i の n 文字目へ
async function rdHGo(i, n) {
  await rdShow(i, 0); const sc = $('#rdScroll'), sec = sc && sc.querySelector(`.rd-sec[data-i="${i}"]`), el = sec && sec.querySelector('.rd-text');
  const len = el ? rdElLen(el) : 0; if (!len || !n || el.querySelector('.muted')) return;
  const rg = rdRangeAt(el, Math.min(n, len - 1));
  RD.jumpAt = performance.now(); sc.scrollTop += rg.getBoundingClientRect().top - sc.getBoundingClientRect().top - (RD.bars ? 72 : 24);
  await rdFill(); RD.moved = 0; RD.jumpAt = performance.now(); rdUpdateBar(); rdSavePos();
}
// 横書き：しおりの◆（その行の左の余白）
function rdHMark() {
  const col = $('#reader .rd-col'); if (!col) return; const old = col.querySelector('.rd-hmark'); if (old) old.remove();
  const b = bmOf(workById(RD.wid)); if (!b) return; const ci = RD.chs.findIndex(c => c.id === b.ch);
  const sec = col.querySelector(`.rd-sec[data-i="${ci}"]`); if (!sec) return; const el = sec.querySelector('.rd-text');
  let top = el.getBoundingClientRect().top; const len = el.querySelector('.muted') ? 0 : rdElLen(el);
  if (len) top = rdRangeAt(el, Math.min(b.off, len - 1)).getBoundingClientRect().top;
  const m = document.createElement('div'); m.className = 'rd-hmark'; m.textContent = '◆'; m.title = 'しおり';
  m.style.top = (top - col.getBoundingClientRect().top) + 'px'; col.appendChild(m);
}
// 縦書き：章 i を出す。pos = { f }（章の中の割合）/{ off }（文字）/{ last }（最後のページ）
async function rdVShow(i, pos = {}) {
  const box = $('#reader .rd-vbox'); if (!box) return; i = Math.min(RD.chs.length - 1, Math.max(0, i));
  RD.busy = true;
  try {
    const t = await rdLoad(i); if (!RD.on) return;
    const g = rdGeom(), html = rdVHtml(i, t); RD.g = g; RD.vi = RD.cur = i;
    box.querySelectorAll('.rd-vfr').forEach((f, k) => {
      f.hidden = k === 1 && !g.spread; f.style.width = g.W + 'px'; f.style.height = g.H + 'px';
      f.innerHTML = k === 1 && !g.spread ? '' : `<div class="rd-vflow" style="width:${g.W}px;height:${g.H}px;column-width:${g.H}px;column-gap:${g.G}px">${html}</div><div class="rd-vmark" hidden title="しおり">◆</div>`;
    });
    box.querySelector('.rd-gut').hidden = !g.spread; box.classList.toggle('spread', g.spread);
    const flow = rdFlow(); RD.vn = Math.max(1, Math.round((flow.scrollHeight + g.G) / (g.H + g.G)));
    const b = bmOf(workById(RD.wid)); RD.bmPage = b && b.ch === RD.chs[i].id ? rdVPageOf(b.off) : -1;
    rdVPage(pos.last ? RD.vn - 1 : pos.off != null ? rdVPageOf(pos.off) : pos.f > 0 ? Math.floor(pos.f * RD.vn + 0.001) : 0, true, pos.off);
  } finally { RD.busy = false; }
}
function rdVPage(p, keepBars, off) {
  const box = $('#reader .rd-vbox'), g = RD.g; if (!box || !g) return;
  p = Math.min(RD.vn - 1, Math.max(0, p)); if (g.spread) p -= p % 2; RD.vp = p;
  RD.vOff = off != null ? off : rdVOffAt(p);   // 組み直すときの目じるし（文字の大きさを変えると、測る前に組みが変わってしまうため）
  box.querySelectorAll('.rd-vfr').forEach((f, k) => {
    const fl = f.querySelector('.rd-vflow'); if (!fl) return; const q = p + k;
    fl.style.transform = `translateY(${-q * (g.H + g.G)}px)`; fl.style.visibility = q < RD.vn ? '' : 'hidden';
    f.querySelector('.rd-vmark').hidden = q !== RD.bmPage;
  });
  const fin = $('#reader .rd-vfin'); if (fin) fin.hidden = !(RD.vi === RD.chs.length - 1 && p + (g.spread ? 1 : 0) >= RD.vn - 1);
  if (!keepBars && RD.bars) rdBars(false);
  rdUpdateBar(); clearTimeout(RD.saveT); RD.saveT = setTimeout(rdSavePos, 300);
}
// めくる：d = 1 で次（左へ）、-1 で前
async function rdVTurn(d) {
  if (RD.busy || !RD.g) return; const step = RD.g.spread ? 2 : 1, q = RD.vp + d * step;
  if (q >= 0 && q < RD.vn) return rdVPage(q);
  if (d > 0 && RD.vi < RD.chs.length - 1) { await rdVShow(RD.vi + 1, {}); if (RD.bars) rdBars(false); }
  else if (d < 0 && RD.vi > 0) { await rdVShow(RD.vi - 1, { last: true }); if (RD.bars) rdBars(false); }
}
// 文字の大きさを変えた・画面の大きさが変わった・字の形（フォント）が届いた：今の文字の場所を保って組み直す
async function rdVRelayout() { if (!RD.on || rdSet().dir !== 'v' || !RD.g || RD.busy) return; await rdVShow(RD.vi, { off: RD.vOff != null ? RD.vOff : rdVOffAt(RD.vp) }); }
async function rdGo(i, pos = {}) { if (rdSet().dir === 'v') await rdVShow(i, pos); else if (pos.off != null) await rdHGo(i, pos.off); else await rdShow(i, pos.f || 0); }
// しおりの窓
function rdBm(on) {
  const el = $('#reader'); if (!el) return; const p = el.querySelector('.rd-bm'); if (!p) return;
  p.hidden = !on; el.querySelector('#rdBmBtn').setAttribute('aria-pressed', !!on);
  if (on) { rdAa(false); rdBmFill(); }
}
async function rdBmFill() {
  const p = $('#reader .rd-bm'); if (!p) return; const b = bmOf(workById(RD.wid)); let row = '';
  if (b) {
    const ci = RD.chs.findIndex(c => c.id === b.ch), d = new Date(b.at || Date.now());
    if (ci >= 0) {
      const t = (await rdLoad(ci)) || ''; const sn = t.slice(b.off, b.off + 60).replace(/\s+/g, ' ').trim().slice(0, 30);
      row = `<div class="rd-bmrow"><span class="mk">◆</span><div class="bt"><div class="b1">第${ci + 1}章　${esc(rdName(RD.chs[ci]))}</div><div class="b2">${esc(sn) || '（章のはじめ）'}</div></div><span class="bd">${d.getMonth() + 1}月${d.getDate()}日</span></div>
       <div class="row"><button type="button" class="btn sm gold" data-bm="go">しおりへ飛ぶ</button><button type="button" class="btn sm ghost" data-bm="off">外す</button></div>`;
    } else row = `<div class="muted small" style="margin:8px 0">しおりを挟んだ章が見つかりません（消したか、名前が変わったようです）。</div><div class="row"><button type="button" class="btn sm ghost" data-bm="off">外す</button></div>`;
  }
  if (!$('#reader .rd-bm') || p.hidden) return;
  p.innerHTML = `<div class="h">しおり</div><button type="button" class="rd-addbm" data-bm="put">＋ このページに${b ? '挟み直す' : '挟む'}</button>${row}<div class="muted small">1つの作品に1本だけ挟めます。引き継ぎファイルでPCとスマホにそろいます。</div>`;
}
async function rdBmDo(k) {
  const w = workById(RD.wid); if (!w) return; const b = bmOf(w);
  try {
    if (k === 'put') { const at = rdOffNow(), c = RD.chs[at.i]; if (!c) return; w.shiori = await api.setShiori(RD.wid, { ch: c.id, off: at.off }); toast(b ? 'しおりを挟み直しました' : 'しおりを挟みました'); }
    else if (k === 'off') { w.shiori = await api.setShiori(RD.wid, null); toast('しおりを外しました'); }
    else if (k === 'go' && b) { const ci = RD.chs.findIndex(c => c.id === b.ch); rdBm(false); if (ci >= 0) await rdGo(ci, { off: b.off }); return; }
  } catch (e) { fileErr(e, 'しおりを保存できませんでした'); return; }
  rdBm(false);
  if (rdSet().dir === 'v') { const fl = rdFlow(), nb = bmOf(w); RD.bmPage = fl && nb && nb.ch === RD.chs[RD.vi].id ? rdVPageOf(nb.off) : -1; rdVPage(RD.vp, true); } else rdHMark();
}
async function openReader(wid, startId) {
  const w = workById(wid); if (!w || !w.chapters.length || RD.on) return;
  if (S.curWork === wid) { try { await saveChapter(); } catch (e) {} }
  closeCov();
  Object.assign(RD, { on: true, wid, chs: w.chapters.slice(), first: 0, last: -1, cur: 0, busy: false, moved: 0, vi: 0, vp: 0, vn: 0, g: null, bmPage: -1 }); RD.txt.clear();
  const n = RD.chs.length;
  const el = document.createElement('div'); el.id = 'reader'; el.className = 'reader bars' + (IS_ANDROID ? ' phone' : '');
  el.innerHTML = `<div class="rd-scroll" id="rdScroll" tabindex="-1"><div class="rd-col"></div></div>
  <div class="rd-bar top"><button type="button" class="btn sm ghost" data-rd="close">‹ 目次</button><div class="rd-ttl"></div><button type="button" class="btn sm ghost" id="rdBmBtn" aria-pressed="false">しおり</button><button type="button" class="btn sm ghost" id="rdAaBtn" aria-pressed="false" aria-label="読むときの文字">Aa</button></div>
  <div class="rd-vbox" hidden><div class="rd-vfr r"></div><div class="rd-vfr l" hidden></div><div class="rd-gut" hidden></div></div>
  <div class="rd-vfin" hidden><span class="muted small">ここまでが最新の章です。</span><button type="button" class="btn sm" data-rd="close">‹ 目次へ戻る</button><button type="button" class="btn sm gold" data-rd="write">✎ 続きを書く</button></div>
  <div class="rd-bm" hidden></div>
  <div class="rd-aa" hidden><div class="h">読むときの文字</div>
   <div class="rw"><span>向き</span><div class="segm"><button type="button" data-rddir="h">横書き</button><button type="button" data-rddir="v">縦書き</button></div></div>
   <div class="rw"><span>文字の大きさ</span><input type="range" id="rdSize" min="14" max="28" step="1"><span id="rdSizeV" class="v"></span></div>
   <div class="rw"><span>行の間</span><input type="range" id="rdLh" min="1.5" max="2.6" step="0.05"><span id="rdLhV" class="v"></span></div>
   <div class="rw"><span>書体</span><div class="segm"><button type="button" data-rdfont="mincho">明朝</button><button type="button" data-rdfont="gothic">ゴシック</button></div></div>
   <div class="muted small">書くときの設定とは別に覚えます。</div></div>
  <div class="rd-bar bottom"><button type="button" class="btn sm ghost" id="rdPrev">‹ 前の章</button><input type="range" id="rdRange" min="0" max="${n - 1}" step="1" value="0" aria-label="章を選ぶ"${n < 2 ? ' disabled' : ''}><span class="rd-pos" id="rdPos"></span><button type="button" class="btn sm ghost" id="rdNext">次の章 ›</button><button type="button" class="btn sm" data-rd="here">✎ <span class="wide">この章を</span>書く</button></div>`;
  try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); const sl = window.getSelection(); if (sl) sl.removeAllRanges(); } catch (e) {}
  document.body.appendChild(el); document.body.classList.add('reading'); rdApply();
  const sc = el.querySelector('#rdScroll');
  el.addEventListener('click', e => {
    const bm = e.target.closest('[data-bm]'); if (bm) { rdBmDo(bm.dataset.bm); return; }
    const b = e.target.closest('[data-rd]');
    if (b) { const k = b.dataset.rd;
      if (k === 'close') closeReader();
      else if (k === 'before') rdShow(RD.first - 1, 0);
      else if (k === 'here') { const c = RD.chs[RD.cur]; closeReader(); if (c) openChapter(wid, c.id); }
      else if (k === 'write') { const c = RD.chs[RD.chs.length - 1]; closeReader(); openChapter(wid, c.id); }
      return; }
    if (e.target.closest('button,input,a,.rd-aa,.rd-bar,.rd-bm,.rd-vfin')) return;
    if (performance.now() - (RD.swipeAt || 0) < 450) return;
    const sel = window.getSelection && window.getSelection(); if (sel && !sel.isCollapsed && sel.anchorNode && el.contains(sel.anchorNode) && String(sel) !== '') return;   // 文字を選んでいるときは帯を出し入れしない
    if (!el.querySelector('.rd-aa').hidden) { rdAa(false); return; }
    if (!el.querySelector('.rd-bm').hidden) { rdBm(false); return; }
    if (el.classList.contains('vert')) { const x = e.clientX / window.innerWidth; if (x < 0.34) { rdVTurn(1); return; } if (x > 0.66) { rdVTurn(-1); return; } }   // 縦書き：左で次、右で前、まん中で帯
    rdBars(!RD.bars);
  });
  el.querySelector('#rdAaBtn').onclick = () => rdAa(el.querySelector('.rd-aa').hidden);
  el.querySelector('#rdBmBtn').onclick = () => rdBm(el.querySelector('.rd-bm').hidden);
  el.querySelector('#rdPrev').onclick = () => rdGo(RD.cur - 1);
  el.querySelector('#rdNext').onclick = () => rdGo(RD.cur + 1);
  el.querySelector('#rdRange').addEventListener('input', e => { el.querySelector('#rdPos').textContent = (+e.target.value + 1) + ' / ' + n + '章'; });
  el.querySelector('#rdRange').addEventListener('change', e => { rdGo(+e.target.value); e.target.blur(); });
  let saveSet = null;
  const setRead = (k, v) => { const s = P().settings; if (rdSet().dir === 'v') { s.read = Object.assign({}, s.read, { [k]: v }); rdApply(); clearTimeout(RD.relT); RD.relT = setTimeout(rdVRelayout, 120); clearTimeout(saveSet); saveSet = setTimeout(saveProgress, 400); return; }
    s.read = Object.assign({}, s.read, { [k]: v }); const p = rdWhere(); rdApply(); if (p) { const sec = sc.querySelector(`.rd-sec[data-i="${p.i}"]`); RD.jumpAt = performance.now(); if (sec) sc.scrollTop = sec.offsetTop + p.f * sec.offsetHeight - 8; } clearTimeout(saveSet); saveSet = setTimeout(saveProgress, 400); };
  el.querySelector('#rdSize').addEventListener('input', e => setRead('size', +e.target.value));
  el.querySelector('#rdLh').addEventListener('input', e => setRead('lh', +e.target.value));
  el.querySelectorAll('[data-rdfont]').forEach(b => b.addEventListener('click', () => setRead('font', b.dataset.rdfont)));
  // v1.1.26 向き：今の文字の場所を保ったまま、横書き⇔縦書き
  el.querySelectorAll('[data-rddir]').forEach(b => b.addEventListener('click', async () => {
    const d = b.dataset.rddir; if (rdSet().dir === d || RD.busy) return; const at = rdOffNow(); const s = P().settings;
    s.read = Object.assign({}, s.read, { dir: d }); rdApply(); clearTimeout(saveSet); saveSet = setTimeout(saveProgress, 400);
    if (d === 'v') await rdVShow(at.i, { off: at.off }); else await rdHGo(at.i, at.off);
  }));
  // 縦書きのめくり：スワイプ（指を右へ＝次）・ホイール
  const vb = el.querySelector('.rd-vbox'); let tx = null, ty = 0, wAcc = 0, wAt = 0;
  vb.addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; }, { passive: true });
  vb.addEventListener('touchend', e => { if (tx == null) return; const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; tx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { RD.swipeAt = performance.now(); rdVTurn(dx > 0 ? 1 : -1); } }, { passive: true });
  el.addEventListener('wheel', e => { if (!el.classList.contains('vert') || e.target.closest('.rd-aa,.rd-bm,.rd-bar')) return; e.preventDefault(); wAcc += e.deltaY || e.deltaX; const now = performance.now(); if (Math.abs(wAcc) >= 40 && now - wAt > 280) { wAt = now; rdVTurn(wAcc > 0 ? 1 : -1); wAcc = 0; } }, { passive: false });
  let lastY = 0;
  sc.addEventListener('scroll', () => {
    const d = Math.abs(sc.scrollTop - lastY); lastY = sc.scrollTop; if (performance.now() - (RD.jumpAt || 0) > 250) RD.moved += d;   // 章へ飛んだときの動きは数えない（帯を出したまま）
    if (RD.bars && RD.moved > 60 && el.querySelector('.rd-aa').hidden) rdBars(false);
    rdUpdateBar(); rdFill(); clearTimeout(RD.saveT); RD.saveT = setTimeout(rdSavePos, 300);
  }, { passive: true });
  const pos = startId ? null : lsGet('ss.read.' + wid, null);
  let i = startId ? RD.chs.findIndex(c => c.id === startId) : pos ? RD.chs.findIndex(c => c.id === pos.ch) : 0; if (i < 0) i = 0;
  const f0 = pos && RD.chs[i] && pos.ch === RD.chs[i].id ? +pos.f || 0 : 0;
  if (rdSet().dir === 'v') { await rdVShow(i, { f: f0 }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(rdVRelayout, 50)); }
  else await rdShow(i, f0);
  RD.moved = 0; lastY = sc.scrollTop; try { sc.focus({ preventScroll: true }); } catch (e) {}
}
function closeReader() {
  if (!RD.on) return; rdSavePos(); clearTimeout(RD.saveT);
  RD.on = false; RD.txt.clear(); RD.g = null; const el = $('#reader'); if (el) el.remove(); document.body.classList.remove('reading');
  if (S.view === 'library' && S.openWork === RD.wid) renderWork();
}
document.addEventListener('keydown', e => {
  if (!RD.on || dlg.open) return;
  if (e.key === 'Escape') { e.preventDefault(); const a = $('#reader .rd-aa'), b = $('#reader .rd-bm'); if (a && !a.hidden) rdAa(false); else if (b && !b.hidden) rdBm(false); else closeReader(); return; }
  // v1.1.26 縦書き：←・スペース・PageDown・↓で次、→・PageUp・↑で前
  if (rdSet().dir !== 'v' || (e.target && e.target.closest && e.target.closest('input,textarea,select'))) return;
  const k = e.key, nx = k === 'ArrowLeft' || k === ' ' || k === 'PageDown' || k === 'ArrowDown', pv = k === 'ArrowRight' || k === 'PageUp' || k === 'ArrowUp';
  if (nx || pv) { e.preventDefault(); rdVTurn(nx ? 1 : -1); }
}, true);
window.addEventListener('resize', () => { if (!RD.on || rdSet().dir !== 'v') return; clearTimeout(RD.relT); RD.relT = setTimeout(rdVRelayout, 200); });

function closeCov() { const p = $('.cov-pop'); if (p) p.remove(); const sp = $('#wSpine'); if (sp) { sp.classList.remove('open'); sp.setAttribute('aria-expanded', 'false'); } if (S.covDirty) { S.covDirty = false; if (S.view === 'library') renderLibrary(); } }
document.addEventListener('pointerdown', e => { const p = $('.cov-pop'); if (p && !p.contains(e.target) && !e.target.closest('#wSpine')) closeCov(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCov(); });

/* ---------- the plot on the work page ---------- */
function versionList(versions, using, pickable) {
  return `<div class="pv-list"><div class="h">同じ名前の版（${versions.length}）${pickable ? '<span class="spacer"></span><span>使いたい版の「これにする」を押します</span>' : ''}</div>${versions.map((v, i) => `<div class="r${v.rel === using ? ' use' : ''}">${v.folder ? `<span class="fd">${esc(v.folder)} ›</span>` : ''}<span class="fn">${esc(v.name)}</span>${v.rel === using ? '<span class="use-badge">使用中</span>' : ''}${i === 0 && pickable ? '<span class="badge">いちばん新しい</span>' : ''}<span class="d">${dateLabel(v.mtime)}</span>${pickable && v.rel !== using ? `<button type="button" class="btn sm" data-use="${esc(v.rel)}">これにする</button>` : ''}</div>`).join('')}</div>`;
}
async function renderPlotField(w) {
  await renderPlotFieldInner(w);
  const box = $('#wPlot'); if (!box || S.openWork !== w.id || box.querySelector('#wPlotWrite')) return;
  box.insertAdjacentHTML('beforeend', `<div class="row" style="margin-top:6px"><button type="button" class="btn sm" id="wPlotWrite">✎ プロットを書く</button><span class="muted small">${w.plot ? '執筆画面で、このプロットを直接書けます（自動保存なし）' : '「' + esc(w.title) + 'プロット.md」を作って書き始めます'}</span></div>`);
  $('#wPlotWrite').onclick = () => pmEnter(w.id);
}
async function renderPlotFieldInner(w) {
  const box = $('#wPlot'); if (!box) return; const wid = w.id;
  if (!w.plot) {
    box.innerHTML = api.plotCandidates
      ? `<label>プロット</label><div class="row"><button type="button" class="btn sm gold" id="wPlotPick">プロットにするファイルを選ぶ</button><span class="muted small">作品フォルダの中の md・txt から選びます</span></div>`
      : api.pickPlotFile
        ? `<label>プロット</label><div class="row"><button type="button" class="btn sm gold" id="wPlotDrive">${IS_WEB ? 'ファイルから選ぶ' : 'ドライブから選ぶ'}</button></div><span class="muted small">プロットの md を選ぶと、中身を写して持ちます。元のファイルを直したら「差し替える」で選び直してください。</span>`
        : `<label>プロット</label><p class="muted small" style="margin:0">プロットはPC版の作品ページで選べます。引き継ぎファイルで一緒に届きます。</p>`;
    const b = $('#wPlotPick'); if (b) b.onclick = () => pickPlot(w);
    const d = $('#wPlotDrive'); if (d) d.onclick = () => pickPlotDrive(w);
    return;
  }
  box.innerHTML = `<label>プロット</label><div class="muted small">読み込み中…</div>`;
  let info = null; try { info = await getPlot(wid); } catch (e) {}
  if (S.openWork !== wid || $('#wPlot') !== box) return;
  if (!info) { box.innerHTML = `<label>プロット</label><div class="muted small">プロットを読み込めませんでした。</div>`; return; }
  if (info.fromPc || info.fromPhone) {
    const from = info.fromPhone ? 'スマホで選んだ版' : 'PCから引き継いだ版';
    const when = info.mtime ? '・' + dateLabel(info.mtime) + 'の版' : '';
    box.innerHTML = `<label>プロット</label><div class="pf pf-phone"><div class="ic">筋</div><div class="pf-info" style="flex:1;min-width:0"><div class="nm">${esc(info.file.split('/').pop())}</div><div class="sub">${from}${when}・${fmt(info.chars)}字</div></div>${api.pickPlotFile ? '<button type="button" class="btn sm" id="wPlotRe">差し替える</button><button type="button" class="btn sm ghost" id="wPlotOff">外す</button>' : ''}</div><span class="muted small">執筆画面の「プロット」で見られます。${api.pickPlotFile ? 'PCから届いた版とぶつかったときは、元のファイルの日付が新しい方を残します。' : '選び直しはPC版の作品ページで。'}</span>`;
    if (api.pickPlotFile) {
      $('#wPlotRe').onclick = () => pickPlotDrive(w);
      $('#wPlotOff').onclick = async () => { if (!await confirmDlg('プロットを外す', IS_WEB ? '書房に写したプロットを消します。元のファイルはそのままです。' : 'スマホに写したプロットを消します。ドライブの元のファイルはそのままです。', '外す')) return; try { await api.clearPlot(wid); await refreshWorks(); toast('プロットを外しました'); } catch (e) { fileErr(e, '外せませんでした'); } };
    }
    return;
  }
  const auto = info.mode !== 'fixed'; const versions = info.versions || [];
  const name = info.missing ? '（ファイルが見つかりません）' : info.file.split('/').pop();
  let html = `<label>プロット</label><div class="pf"><div class="ic">筋</div><div style="flex:1;min-width:0"><div class="nm">${auto ? '「' + esc(info.key) + '」' : esc(name)}<span class="badge">${auto ? 'いちばん新しい版を自動で使う' : '選んだ版に固定'}</span></div><div class="sub">${info.missing ? '同じ名前のファイルが見つかりません。選び直してください' : (auto ? 'いま使っている版：' + esc(info.file) + '・' : '') + dateLabel(info.mtime) + 'に保存・' + fmt(info.chars) + '字'}</div></div><button type="button" class="btn sm" id="wPlotRe">選び直す</button><button type="button" class="btn sm ghost" id="wPlotOff">外す</button></div>
  <div class="modebar"><span class="lb">この作品のプロット</span><span class="segm" role="group" aria-label="この作品のプロット"><button type="button" data-pm="auto" aria-pressed="${auto}">いちばん新しい版を自動で</button><button type="button" data-pm="fixed" aria-pressed="${!auto}">選んだ版に固定</button></span></div>`;
  if (auto) {
    if (info.held) html += `<div class="plot-note warn">いちばん新しい版が空っぽか、前の版の半分より短いので、念のため古い版は消さずに残しています。</div>`;
    else if (info.lastClean) html += `<div class="plot-note">${dateLabel(info.lastClean.at)}　古い版を${info.lastClean.n}つごみ箱に入れました。（30日以内ならごみ箱から戻せます）</div>`;
    if (versions.length > 1) html += versionList(versions, info.file, false);
  } else html += versionList(versions, info.file, true);
  if (info.fellBack) html += `<div class="plot-note warn">選んでいた版が見つからないので、いちばん新しい版を表示しています。</div>`;
  if (!info.missing && isPhoneEdit(info.file) && api.restorePlotName) html += `<div class="plot-note">「${esc(fileBase(info.file))}」はスマホで直した版です。<button type="button" class="btn sm" id="wPlotName" style="margin-left:8px">元の名前に戻す</button></div>`;
  html += `<span class="muted small">名前が「${esc(info.key)}」のファイル（(1) などの番号違いを含む）は、どれも章の一覧に出しません。「外す」と章の一覧に戻ります。</span>`;
  box.innerHTML = html;
  const nb = $('#wPlotName'); if (nb) nb.onclick = () => restorePlotNameAsk(w, info.file, true);
  $('#wPlotRe').onclick = () => pickPlot(w);
  $('#wPlotOff').onclick = async () => { try { await api.clearPlot(wid); await refreshWorks(); toast('プロットを外しました。ファイルは章の一覧に戻ります'); } catch (e) { fileErr(e, '外せませんでした'); } };
  box.querySelectorAll('[data-pm]').forEach(b => b.addEventListener('click', async () => {
    const mode = b.dataset.pm; if ((mode === 'auto') === auto) return;
    try { await api.setPlotMode(wid, mode, mode === 'fixed' && !info.missing ? info.file : undefined); await refreshWorks(); } catch (e) { fileErr(e, '切り替えられませんでした'); }
  }));
  box.querySelectorAll('[data-use]').forEach(b => b.addEventListener('click', async () => { try { await api.setPlotMode(wid, 'fixed', b.dataset.use); await refreshWorks(); } catch (e) { fileErr(e, '切り替えられませんでした'); } }));
}
async function pickPlotDrive(w) {
  try {
    const r = await api.pickPlotFile(w.id); if (!r) return;
    await refreshWorks(); toast('「' + r.file + '」をプロットにしました（' + fmt(r.chars) + '字）');
  } catch (e) { fileErr(e, 'プロットを読み込めませんでした'); }
}
// a version edited on the phone gets the plot's plain name back; the old file with that name goes to backup
async function restorePlotNameAsk(w, rel, refresh) {
  if (PM.on && PM.wid === w.id && PM.dirty) { toast('書きかけのプロットを保存してから戻してください'); return; }
  const plain = fileBase(rel).replace(PHONE_MARK_RE, '').replace(/[ 　]*[(（]\d+[)）]$/, '');
  const r = await choiceDlg('元の名前に戻す', `「${fileBase(rel)}」を「${plain}」という名前に戻します。その名前だった前のファイルは backup に移します（消しません）。`, [['yes', '元の名前に戻す', 'gold'], ['no', 'このままにする', 'ghost']]);
  if (r !== 'yes') return;
  try { await api.restorePlotName(w.id, rel); if (PM.on && PM.wid === w.id) loaded.key = null; toast('元の名前に戻しました'); if (refresh) await refreshWorks(); }
  catch (e) { fileErr(e, '名前を戻せませんでした'); }
}
async function pickPlot(w) {
  let list = []; try { list = await api.plotCandidates(w.id); } catch (e) { fileErr(e, 'ファイルを読めませんでした'); return; }
  if (!list.length) { toast('作品フォルダに md・txt のファイルがありません'); return; }
  const label = { chapter: '章の一覧にあるファイル', hidden: '隠しているファイル', sub: '下のフォルダのファイル' };
  let rows = '', grp = null;
  for (const f of list) {
    if (f.kind !== grp) { grp = f.kind; rows += `<div class="grp">${label[grp]}</div>`; }
    rows += `<button type="button" data-rel="${esc(f.rel)}" aria-pressed="false">${f.folder ? `<span class="muted small">${esc(f.folder)} ›</span>` : ''}<span>${esc(f.name)}</span><span class="k">${f.kind === 'chapter' ? '章' : f.kind === 'hidden' ? '隠し' : ''}</span></button>`;
  }
  openDlg(`<div class="dlg"><h3>プロットにするファイル</h3><p class="note" style="margin:0">選んだファイルは章の一覧から外れ、字数にも数えません。ファイルはコピーせず、毎回そのファイルを読みに行きます。同じ名前で (1)・(2) のように番号の付いたファイルも、同じプロットの別の版として扱います。</p><div class="pick-list">${rows}</div><div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="ppGo" disabled>プロットにする</button></div></div>`, d => {
    let pick = null;
    d.querySelectorAll('[data-rel]').forEach(b => b.addEventListener('click', () => { pick = b.dataset.rel; d.querySelectorAll('[data-rel]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); d.querySelector('#ppGo').disabled = false; }));
    d.querySelector('#ppGo').addEventListener('click', async () => {
      closeDlg();
      try {
        if (S.curWork === w.id) await saveChapter(); await api.setPlot(w.id, pick, P().settings.plotDefault === 'fixed' ? 'fixed' : 'auto');
        if (isPhoneEdit(pick) && api.restorePlotName) await restorePlotNameAsk(w, pick, false);
        await refreshWorks(); toast('プロットにしました');
      }
      catch (e) { fileErr(e, 'プロットにできませんでした'); }
    });
  });
}

/* ---------- editor ---------- */
const edText = $('#edText'), edTitle = $('#edTitle');
let dirty = false, saveT = null, baseLen = 0, loadingKey = null;
const loaded = { key: null, mtime: 0 };
async function openChapter(wid, cid) {
  castFlush();
  if (PM.on) { if (!await pmLeaveOK('章を開く')) return; PM.on = false; loaded.key = null; }
  await saveChapter();
  S.curWork = wid; S.curCh = cid; lsSet('ss.curWork', wid); lsSet('ss.curCh', cid); loaded.key = null;
  setView('editor');
}
function applySettings() {
  const s = P().settings; edText.className = 'paper ' + (s.font === 'gothic' ? 'gothic' : 'mincho'); edText.style.fontSize = (PM.on ? pmSize() : s.size) + 'px';
  // v1.1.13: line height (本文 1.4–2.4, default 1.95). The plot keeps its old ratio to the text (1.8 : 1.95).
  const lh = Math.min(2.4, Math.max(1.4, Number(s.lh) || 1.95)), de = document.documentElement.style;
  de.setProperty('--ed-lh', String(lh)); de.setProperty('--pm-lh', (lh * 1.8 / 1.95).toFixed(3));
  // 1.2.23：書く・読むところのゴシックの種類（端末ごと）。顔文字の「´」「`」が崩れない書体を選べるように
  document.documentElement.classList.toggle('gf-noto', s.gface === 'noto');
  renderPreview();
}
function renderPreview() {
  const pv = $('#sPreview'); if (!pv || !S.progress) return; const s = P().settings, lh = Number(s.lh) || 1.95;
  pv.className = 'lh-preview ' + (s.font === 'gothic' ? 'gothic' : 'mincho'); pv.style.fontSize = s.size + 'px';
  $('#sSizeV').textContent = s.size + 'px';
  $('#sLhV').textContent = (lh < 1.7 ? '狭い' : lh < 2.05 ? 'ふつう' : '広い') + '（' + lh.toFixed(2) + '）';
}
function chapterInfo() { const w = workById(S.curWork); return w ? { w, chs: w.chapters, idx: w.chapters.findIndex(c => c.id === S.curCh) } : null; }
async function renderEditor() {
  if (SR.open && SR.key !== (PM.on ? 'plot:' + PM.wid : S.curWork + '/' + S.curCh)) srClose(false);
  pmChrome();
  if (PM.on) return renderPlotEditor();
  renderHP();
  const ci = chapterInfo();
  if (!ci || ci.idx < 0) { $('#edEmpty').hidden = false; $('#edBody').hidden = true; showSlime(false); return; }
  $('#edEmpty').hidden = true; $('#edBody').hidden = false; applySettings(); showSlime(true);
  const { w, chs, idx } = ci; const ch = chs[idx];
  $('#edWork').textContent = w.title; $('#edChNo').textContent = '第' + (idx + 1) + '章 / 全' + chs.length + '章';
  $('#edPrev').disabled = idx <= 0; $('#edNext').disabled = idx >= chs.length - 1;
  if (document.activeElement !== edTitle) edTitle.value = ch.title;
  const key = w.id + '/' + ch.id;
  if (loaded.key !== key && loadingKey !== key) {
    loadingKey = key;
    try {
      const r = await api.readChapter(w.id, ch.id);
      if (loadingKey !== key) return;
      edText.value = r.text; loaded.key = key; loaded.mtime = r.mtime; baseLen = countChars(r.text); dirty = false; setSave(''); sucBase();
      enterEnd(false);
    } catch (e) { fileErr(e, '章を開けませんでした'); }
    finally { if (loadingKey === key) loadingKey = null; }
  }
  else if (S.enterEnd && loaded.key === key) enterEnd(true);
  S.enterEnd = false;
  setCount();
  sideRender();
}
/* v1.1.18: 本文を書き始めるときは、キャレットを一番下に置いて、欄も一番下まで動かす（小松竹さんの要望）。
   章を開いたとき・ほかの画面から「執筆」に来たときに一律でそうする。
   スマホは最初のタップでキャレットがタップした場所に移り、キーボードが出ると欄が縮んで一番下が隠れるので、
   開いてから最初のタップのあとと、キーボードが出たあとにもう一度だけ一番下へ戻す（2回目からのタップはふつうに動く）。 */
let endUntil = 0, endTap = false;
function caretToEnd() { const n = edText.value.length; edText.setSelectionRange(n, n); edText.scrollTop = edText.scrollHeight; }
function askEnd() { endTap = true; endUntil = performance.now() + 1500; }
/* v1.1.30: スマホは執筆画面に入っただけではキーボードを出さない（鱗雲さんの希望）。キャレットと表示は一番下に置いておき、
   最初のタップでキーボードが出たときも、上の仕組みで一番下へ戻す。PC は今まで通りすぐ書ける。 */
function enterEnd(keepScroll) {
  if (IS_ANDROID) { if (document.activeElement === edText) edText.blur(); }
  else if (keepScroll) edText.focus({ preventScroll: true }); else edText.focus();
  caretToEnd(); askEnd();
}
edText.addEventListener('pointerup', e => {
  if (!endTap || e.pointerType === 'mouse' || PM.on) return;
  endTap = false; endUntil = performance.now() + 1500;   // キーボードが出るまで、もう少し見張る
  setTimeout(caretToEnd, 0); setTimeout(caretToEnd, 350);
});
edText.addEventListener('keydown', () => { endTap = false; endUntil = 0; });
// 400-character manuscript sheets: 20 cells a line, a new line at every line break, an empty line counts as a line
function genkoSheets(text) { text = rubyBase(text); if (!String(text).trim()) return 0;   // v1.1.28: ルビの記号とふりがなは数えない
  let lines = 0; for (const l of String(text).replace(/\r/g, '').split('\n')) lines += Math.max(1, Math.ceil(Array.from(l).length / 20)); return lines / 20; }
function setCount(t) { const v = edText.value; if (PM.on) { $('#edCount').textContent = fmt(countChars(t ?? pmText())) + '字'; return; } $('#edCount').innerHTML = fmt(countChars(v)) + '字<span class="genko">原稿用紙 約' + (Math.round(genkoSheets(v) * 10) / 10).toFixed(1) + '枚</span>'; }
function setSave(s, err) { const el = $('#edSave'); el.textContent = s; el.classList.toggle('err', !!err); }
function markDirty() { dirty = true; setSave('未保存'); clearTimeout(saveT); saveT = setTimeout(saveChapter, 1200); setCount(); }
function credit(type) {
  const len = countChars(edText.value); const d = len - baseLen; baseLen = len;
  const paste = type === 'insertFromPaste' || type === 'insertFromDrop' || pasteMark; pasteMark = false;
  sucEdit(!paste || pasteOwn); pasteOwn = false;   // v1.2.7: 棲みつきポイント（よそからの貼り付けは数えない）
  if (d > 0 && paste && (d >= CAST_MIN || CAST.pending > 0)) { castAdd(d); return; }
  if (d < 0 && CAST.pending > 0) { const take = Math.min(-d, CAST.pending); CAST.pending -= take; castUpdate(); if (!CAST.pending) castCancel(); if (d + take) addCredit(d + take); return; }
  if (d) addCredit(d);
}
/* ---------- v1.1.28 貼り付けの「詠唱」（鱗雲さんの案） ----------
   100字以上を貼ると、すぐにはダメージにせず5秒の詠唱。終わったら初めてダメージになり、その日の目標と経験値に入る。
   まちがえて大量に貼っても、5秒のうちに Ctrl+Z で戻せば何も入らない（詠唱中断）。
   ・詠唱中にまた貼ったら同じ詠唱に足して5秒を数え直す ・詠唱中に打った字はふつうにすぐダメージ
   ・詠唱中に消した分は、まずこれから入るダメージから引く（回復にはしない）
   ・章を移る・ほかの画面へ行く・アプリを閉じる（隠れる）ときは、その場で発動 */
const CAST_MIN = 100, CAST_MS = 5000;
var CAST = { pending: 0, until: 0, t: null, tick: null };   // var: renderHP が起動直後に読むことがあるため
let pasteMark = false, pasteOwn = false;
edText.addEventListener('paste', e => {
  pasteMark = true;
  // v1.2.7: 書房の中で切り取った・コピーした文をそのまま貼るときは、自分の文として棲みつきポイントに数える
  let t = ''; try { t = e.clipboardData ? e.clipboardData.getData('text/plain') : ''; } catch (er) {}
  pasteOwn = !!SUCE.clip && sucClipNorm(t) === SUCE.clip;
  setTimeout(() => { pasteMark = false; pasteOwn = false; }, 0);
});
['cut', 'copy'].forEach(ev => edText.addEventListener(ev, () => { if (!PM.on) SUCE.clip = sucClipNorm(edText.value.slice(edText.selectionStart, edText.selectionEnd)); }));
const castFx = document.createElement('div'); castFx.className = 'cast-fx'; castFx.hidden = true; castFx.setAttribute('aria-hidden', 'true');
const castLab = document.createElement('div'); castLab.className = 'cast-lab'; castLab.hidden = true; castLab.setAttribute('role', 'status');
$('#miniWrap').appendChild(castFx); $('#slimeFloat').appendChild(castLab);
function castCircleSVG() {
  // 二重の輪＋目盛り＋六芒星＋内側の輪＋六つの小円。外の輪（.gauge）が5秒で一周する
  const R = 86, r2 = R - 12, P = (a, rr) => [rr * Math.cos(a), rr * Math.sin(a)].map(v => v.toFixed(1));
  let ticks = ''; for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18, [x1, y1] = P(a, R - 10), [x2, y2] = P(a, i % 3 ? R - 6 : R - 2); ticks += `M${x1} ${y1}L${x2} ${y2}`; }
  const tri = off => [0, 1, 2].map(k => P((off + k * 120) * Math.PI / 180, r2).join(',')).join(' ');
  const dots = [0, 1, 2, 3, 4, 5].map(k => { const [x, y] = P((-90 + k * 60) * Math.PI / 180, r2); return `<circle cx="${x}" cy="${y}" r="4" fill="#15110b"/>`; }).join('');
  const C = (2 * Math.PI * (R + 8)).toFixed(1);
  return `<svg viewBox="-110 -110 220 220"><g class="ring" fill="none" stroke="#f2c443"><circle r="${R}" stroke-width="2"/><circle r="${r2}" stroke-width="1"/><path d="${ticks}" stroke-width="1.4"/><polygon points="${tri(-90)}" stroke-width="1.6"/><polygon points="${tri(90)}" stroke-width="1.6"/><circle r="${r2 / 2}" stroke-width="1.2"/><g stroke-width="1.4">${dots}</g></g>`
    + `<circle r="${R + 8}" fill="none" stroke="rgba(242,196,67,.18)" stroke-width="4"/><circle class="gauge" r="${R + 8}" fill="none" stroke="#f2c443" stroke-width="4" stroke-linecap="round" transform="rotate(-90)" style="stroke-dasharray:${C};stroke-dashoffset:${C};--c:${C}"/></svg>`;
}
function castShow() {
  castFx.className = 'cast-fx'; castFx.innerHTML = castCircleSVG(); castFx.hidden = false;
  void castFx.offsetWidth; castFx.classList.add('on');
  $('#miniWrap').classList.add('casting');
}
function castUpdate() {
  const p = P(); if (!p) return;
  const left = Math.max(0, Math.ceil((CAST.until - performance.now()) / 1000));
  castLab.hidden = !CAST.pending; $('#slimeFloat').classList.toggle('casting', !!CAST.pending);
  castLab.innerHTML = CAST.pending ? `貼り付け ${fmt(CAST.pending)}字・詠唱 ${left}<span class="u">${IS_ANDROID ? '貼った文を消すと取り消し' : 'Ctrl+Z で取り消し'}</span>` : '';
  renderHP();
}
function castAdd(d) {
  const fresh = !CAST.pending; CAST.pending += d; CAST.until = performance.now() + CAST_MS;
  clearTimeout(CAST.t); CAST.t = setTimeout(castFire, CAST_MS);
  if (!CAST.tick) CAST.tick = setInterval(castUpdate, 250);
  castShow();   // 貼るたびに魔法陣を出し直して、輪を最初から（数え直し）
  if (fresh) mini.hit();
  castUpdate();
}
function castStop() { clearTimeout(CAST.t); clearInterval(CAST.tick); CAST.t = CAST.tick = null; CAST.until = 0; $('#miniWrap').classList.remove('casting'); $('#slimeFloat').classList.remove('casting'); }
function castFire() {
  if (!CAST.pending) return; const n = CAST.pending; CAST.pending = 0; castStop();
  castLab.hidden = true; castFx.classList.remove('on'); castFx.classList.add('fire'); setTimeout(() => { if (castFx.classList.contains('fire')) castFx.hidden = true; }, 700);
  addCredit(n, true);
}
function castCancel() {
  CAST.pending = 0; castStop(); renderHP();
  castFx.classList.remove('on'); castFx.classList.add('break'); castLab.hidden = false; castLab.textContent = '詠唱中断';
  setTimeout(() => { if (castFx.classList.contains('break')) castFx.hidden = true; if (!CAST.pending) castLab.hidden = true; }, 900);
}
const castFlush = () => { if (CAST.pending) castFire(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) castFlush(); });
addEventListener('pagehide', castFlush); addEventListener('beforeunload', castFlush);
edText.addEventListener('input', e => { if (!loaded.key) return; if (PM.on) { pmTouched(); srRefreshSoon(); return; } if (srMuted(e)) { markDirty(); baseLen = countChars(edText.value); setCount(); srRefreshSoon(); sucEdit(false); return; } srRefreshSoon(); markDirty(); zoneTouch(); keepSoon(); queueSpark(/^delete/.test(e.inputType || '') ? 'heal' : 'magic'); if (e.isComposing) return; credit(e.inputType); });
edText.addEventListener('compositionend', () => { if (!PM.on) credit('compositionend'); });
function saveChapter() {
  clearTimeout(saveT);
  if (PM.on || String(loaded.key || '').startsWith('plot:')) return chains.get('ch') || Promise.resolve();   // the plot is saved only when asked
  if (!dirty || !loaded.key) return chains.get('ch') || Promise.resolve();
  const [wid, cid] = [S.curWork, S.curCh];
  if (loaded.key !== wid + '/' + cid) return Promise.resolve();
  const body = edText.value; dirty = false; setSave('保存中…');
  const expect = loaded.mtime;
  return serial('ch', () => api.writeChapter(wid, cid, body, expect)).then(r => {
    if (loaded.key === wid + '/' + cid) loaded.mtime = r.mtime;
    // v1.1.33：開いたあとに外（自動同期・Gドライブ）で書き換えられていた → その版は「-競合-」の名前で残った
    if (r.conflict) { toast('この章はほかの端末でも書き換えられていたので、そちらの版を「' + r.conflict.replace(/\.(md|txt)$/i, '') + '」として残しました', 6000); refreshWorks(); }
    const w = workById(wid); const c = w && w.chapters.find(x => x.id === cid);
    if (c) { w.chars += r.chars - c.chars; c.chars = r.chars; c.mtime = r.mtime; }
    if (!dirty) { const d = new Date(); setSave('保存済み ' + pad(d.getHours()) + ':' + pad(d.getMinutes())); }
  }).catch(e => { dirty = true; setSave('保存できませんでした。5秒後にもう一度試します', true); saveT = setTimeout(saveChapter, 5000); });
}
edTitle.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); edText.focus(); } });
edTitle.addEventListener('change', async () => {
  const ci = chapterInfo(); if (!ci || ci.idx < 0) return; const ch = ci.chs[ci.idx];
  const v = edTitle.value.trim(); if (!v || v === ch.title) { edTitle.value = ch.title; return; }
  try { await saveChapter(); await memoSave(); const ncid = await api.renameChapter(ci.w.id, ch.id, v); sucMove(sucKey(ci.w.id, ch.id), sucKey(ci.w.id, ncid)); S.curCh = ncid; lsSet('ss.curCh', ncid); loaded.key = ci.w.id + '/' + ncid; await refreshWorks(); renderEditor(); }
  catch (e) { edTitle.value = ch.title; fileErr(e, '章の名前を変えられませんでした'); }
});
$('#edWork').onclick = async () => { await saveChapter(); openWork(S.curWork); };
$('#edCopy').onclick = () => copyWithRuby(edText.value);
$('#edExport').onclick = async () => { try { if (await api.saveText((edTitle.value || '無題') + '.md', edText.value)) toast('書き出しました'); } catch (e) { fileErr(e, '書き出せませんでした'); } };
const step = d => { const ci = chapterInfo(); if (!ci) return; const n = ci.chs[ci.idx + d]; if (n) openChapter(ci.w.id, n.id); };
$('#edPrev').onclick = () => step(-1); $('#edNext').onclick = () => step(1);
/* 1.2.15: 執筆画面から新しい章（鱗雲さんの希望）。作品ページの「章を追加」と同じく「無題」の章を作品のいちばん最後に足して開く
   （途中の章で押しても最後。並べ替えは作品ページで。鱗雲さんの決め） */
let edNewBusy = false;
$('#edNew').addEventListener('mousedown', e => e.preventDefault());
$('#edNew').addEventListener('click', async () => {
  const ci = chapterInfo(); if (edNewBusy || PM.on || !ci || ci.idx < 0) return;
  edNewBusy = true;
  try { await saveChapter(); await memoSave(); const cid = await api.createChapter(ci.w.id, '無題', ''); await refreshWorks(); await openChapter(ci.w.id, cid); toast('いちばん最後に「' + cid.replace(/\.(md|txt)$/i, '') + '」の章を作りました'); }
  catch (e) { fileErr(e, '章を追加できませんでした'); }
  finally { edNewBusy = false; }
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); if (PM.on && S.view === 'editor') { if (!document.activeElement || !document.activeElement.closest('#sidePanel')) pmSave(); } else saveChapter(); saveProgress(true); }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Enter' && S.view === 'editor' && loaded.key && !PM.on) { e.preventDefault(); insertScene(); }
});
// Insert through the browser's own editing command so Ctrl+Z works and the usual input handling (damage, sparks, autosave) runs.
function insertAtCaret(text, selectFrom, selectTo) {
  const keep = edText.scrollTop;
  edText.focus();
  const start = edText.selectionStart;
  if (!document.execCommand('insertText', false, text)) { edText.setRangeText(text, start, edText.selectionEnd, 'end'); edText.dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true })); }
  if (selectFrom != null) edText.setSelectionRange(start + selectFrom, start + (selectTo ?? selectFrom));
  holdScroll(keep);
}
// Chromium can throw a long textarea far down after a scripted insert (a line break in the middle of the text):
// put the view back where it was, then only move as far as needed to keep the caret in sight
function holdScroll(keep) {
  if (Math.abs(edText.scrollTop - keep) < 2) return;
  edText.scrollTop = keep;
  try {
    const p = caretPoint(), lh = parseFloat(getComputedStyle(edText).lineHeight) || 28;
    if (p.y > edText.clientHeight - lh) edText.scrollTop += p.y - edText.clientHeight + lh * 1.5;
    else if (p.y < lh) edText.scrollTop -= lh - p.y + lh * 0.5;
  } catch (e) {}
}
function insertScene() {
  if (!loaded.key) return;
  const mark = (P().settings.scene || '　＊　＊　＊').replace(/\n/g, '');
  const v = edText.value, a = edText.selectionStart, b = edText.selectionEnd;
  const before = v.slice(0, a), after = v.slice(b);
  // one empty line above and below the mark, reusing line breaks that are already there
  const nlBefore = before.length === 0 ? 0 : (before.match(/\n*$/)[0].length);
  const nlAfter = (after.match(/^\n*/)[0].length);
  const pre = before.length === 0 ? '' : '\n'.repeat(Math.max(0, 2 - nlBefore));
  const post = '\n'.repeat(Math.max(0, 2 - nlAfter));
  const text = pre + mark + post;
  // caret goes to the start of the line after the empty line below the mark
  const caret = pre.length + mark.length + 2;
  insertAtCaret(text);
  edText.setSelectionRange(a + caret, a + caret);
  phoneKeep();   // 1.2.15: iPhone はキャレットを動かしても欄が動かないので
}
document.querySelectorAll('.ed-tools [data-wrap]').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
document.querySelectorAll('.ed-tools [data-wrap]').forEach(b => b.addEventListener('click', () => {
  if (!loaded.key) return;
  const [l, r] = b.dataset.wrap.split('|'); const sel = edText.value.slice(edText.selectionStart, edText.selectionEnd);
  insertAtCaret(l + sel + r, l.length + sel.length);
}));
document.querySelectorAll('.ed-tools [data-ins]').forEach(b => { b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', () => { if (loaded.key) insertAtCaret(b.dataset.ins); }); });
/* ---------- 1.2.1 引用符ボタン：押すとボタンに出ている記号（最初は “ ”）、PC は右クリック・スマホは長押しで一覧 ----------
   選んだ記号はこの端末だけで覚える（localStorage ss.quote。自動同期でそろえない）。 */
const QUOTES = [
  { id: 'dq', l: '“', r: '”', name: '二重の引用符' },
  { id: 'sq', l: '‘', r: '’', name: '一重の引用符' },
  { id: 'dm', l: '〝', r: '〟', name: 'チョンチョン括弧（縦書き用）' },
];
const qCur = () => QUOTES.find(q => q.id === lsGet('ss.quote', 'dq')) || QUOTES[0];
const qBtn = $('#edQuote');
let qMenuEl = null;
function qFace() { if (qBtn) { const q = qCur(); qBtn.textContent = q.l + ' ' + q.r; qBtn.title = q.name + '（PCは右クリック、スマホは長押しで選ぶ）'; } }
function qInsert(q) {
  if (!loaded.key) return; q = q || qCur();
  const sel = edText.value.slice(edText.selectionStart, edText.selectionEnd);
  insertAtCaret(q.l + sel + q.r, q.l.length + sel.length);
}
function closeQMenu() { if (qMenuEl) { qMenuEl.remove(); qMenuEl = null; if (qBtn) qBtn.setAttribute('aria-expanded', 'false'); } }
function openQMenu() {
  closeQMenu(); const cur = qCur();
  const m = document.createElement('div'); m.className = 'q-menu'; m.setAttribute('role', 'menu'); m.style.visibility = 'hidden';
  m.innerHTML = QUOTES.map(q => `<button type="button" role="menuitemradio" aria-checked="${q.id === cur.id}" data-q="${q.id}" class="${q.id === cur.id ? 'on' : ''}"><span class="ck">${q.id === cur.id ? '✓' : ''}</span><span class="g">${esc(q.l + ' ' + q.r)}</span><span>${esc(q.name)}</span></button>`).join('')
    + '<div class="sub">選んだ記号がボタンに出て、次からは押すだけで入ります</div>';
  document.body.appendChild(m); qMenuEl = m; qBtn.setAttribute('aria-expanded', 'true');
  m.querySelectorAll('[data-q]').forEach(b => {
    b.addEventListener('mousedown', e => e.preventDefault());
    b.addEventListener('click', () => { const q = QUOTES.find(x => x.id === b.dataset.q); lsSet('ss.quote', q.id); qFace(); closeQMenu(); qInsert(q); });
  });
  const r = qBtn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  let top = r.bottom + 4; if (top + mh > innerHeight - 8) top = Math.max(8, r.top - mh - 4);
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.left)) + 'px'; m.style.top = top + 'px'; m.style.visibility = '';
}
if (qBtn) {
  qFace();
  // 長押しの作りは「執筆」タブ（v1.1.9）と同じ：Android の本物の長押しは途中で pointercancel が来るので、長く押していたらそれも長押しに数える
  let lp = null, fired = false, t0 = 0, sx = 0, sy = 0;
  const stop = () => { clearTimeout(lp); lp = null; };
  const fire = () => { stop(); if (fired) return; fired = true; try { navigator.vibrate && navigator.vibrate(15); } catch (er) {} openQMenu(); };
  qBtn.addEventListener('mousedown', e => e.preventDefault());
  qBtn.addEventListener('selectstart', e => e.preventDefault());
  qBtn.addEventListener('contextmenu', e => { e.preventDefault(); if (lp) fire(); else if (!fired) openQMenu(); });
  qBtn.addEventListener('pointerdown', e => { fired = false; stop(); if (e.pointerType === 'mouse') return; t0 = Date.now(); sx = e.clientX; sy = e.clientY; lp = setTimeout(fire, 450); });
  qBtn.addEventListener('pointermove', e => { if (lp && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) stop(); });
  qBtn.addEventListener('pointercancel', () => { if (lp && Date.now() - t0 >= 300) fire(); else stop(); });
  ['pointerup', 'pointerleave'].forEach(t => qBtn.addEventListener(t, stop));
  qBtn.addEventListener('click', e => { if (fired) { fired = false; e.preventDefault(); return; } closeQMenu(); qInsert(); });
  document.addEventListener('pointerdown', e => { if (qMenuEl && !e.target.closest('.q-menu') && e.target !== qBtn) closeQMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeQMenu(); });
  window.addEventListener('resize', closeQMenu);
}
$('#edScene').addEventListener('mousedown', e => e.preventDefault());
$('#edScene').addEventListener('click', insertScene);
/* ---------- v1.1.28 ルビ：ボタン（Ctrl+R）と読みを入れる小さい窓 ----------
   漢字を選んで押す → 「○○の読み」の窓 → Enter で、設定の書き方のルビに置き換える（字数は変わらない＝ダメージにならない）。
   何も選ばずに押したら、空の枠（｜《》など）を入れて、親字を書く位置にカーソルを置く（空の枠は0字）。 */
const rbPop = document.createElement('div'); rbPop.className = 'rb-pop'; rbPop.hidden = true;
rbPop.innerHTML = '<span class="k"></span><span class="muted small">の読み</span><input class="input" id="rbIn" autocomplete="off" aria-label="ふりがな"><button type="button" class="btn sm gold" id="rbOk">入れる</button>';
document.body.appendChild(rbPop);
const RB = { a: 0, b: 0, base: '' };
function rubyOpen() {
  if (!loaded.key || PM.on || S.view !== 'editor') return;
  const a = edText.selectionStart, b = edText.selectionEnd, sel = edText.value.slice(a, b);
  const f = RUBY_FMTS[rubyFmt()];
  if (!sel) { const [x, y, z] = f.empty; insertAtCaret(x + y + z, x.length); return; }
  if (/\n/.test(sel)) { toast('ルビは1行の中の字に振ってください'); return; }
  if (Array.from(sel).length > 30) { toast('ルビを振る字は30字までにしてください'); return; }
  RB.a = a; RB.b = b; RB.base = sel;
  rbPop.querySelector('.k').textContent = sel; const inp = rbPop.querySelector('#rbIn'); inp.value = '';
  rbPop.hidden = false;
  // 置き場所：PC は選んだ字の下、スマホは本文欄の上のほう（下はキーボードで隠れるため）
  const r = edText.getBoundingClientRect(), vh = window.visualViewport ? window.visualViewport.height : innerHeight;
  let x = r.left + 16, y = r.top + 8;
  if (!IS_ANDROID) { try { const pt = caretPoint(); x = r.left + pt.x - 40; y = r.top + pt.y + 16; } catch (e) {} }
  const w = rbPop.offsetWidth, h = rbPop.offsetHeight;
  rbPop.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px';
  rbPop.style.top = Math.max(8, Math.min(y, vh - h - 8)) + 'px';
  inp.focus();
}
function rubyClose(back) { if (rbPop.hidden) return; rbPop.hidden = true; if (back) { edText.focus({ preventScroll: true }); edText.setSelectionRange(RB.a, RB.b); } }
function rubyDo() {
  const r = rbPop.querySelector('#rbIn').value.trim(); if (!r) { rubyClose(true); return; }
  rubyClose(false); edText.focus({ preventScroll: true }); edText.setSelectionRange(RB.a, RB.b);
  insertAtCaret(RUBY_FMTS[rubyFmt()].make(RB.base, r));
}
rbPop.querySelector('#rbOk').addEventListener('mousedown', e => e.preventDefault());
rbPop.querySelector('#rbOk').addEventListener('click', rubyDo);
rbPop.querySelector('#rbIn').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); rubyDo(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); rubyClose(true); }
});
rbPop.querySelector('#rbIn').addEventListener('blur', () => setTimeout(() => { if (!rbPop.contains(document.activeElement)) rubyClose(false); }, 150));
$('#edRuby').addEventListener('mousedown', e => e.preventDefault());
$('#edRuby').addEventListener('click', rubyOpen);
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'r' || e.key === 'R') && S.view === 'editor' && loaded.key && !PM.on) { e.preventDefault(); if (document.activeElement === edText) rubyOpen(); }
});
/* v1.1.28 全文コピー：本文にルビがあるときだけ「どの形でコピーしますか」の窓を出す。前回選んだ形が光っていて、Enter でそのまま */
const RUBY_COPY = [['asis', 'そのまま（書いたとおり）'], ['kakuyomu'], ['pixiv'], ['alice'], ['html'], ['plain', 'ルビを外す（本文だけ）']];
function copyWithRuby(text) {
  const n = rubyCount(text); if (!n) return copyText(text);
  const first = rubySplit(text).find(x => x.b != null);
  const last = P().settings.rubyCopy && RUBY_COPY.some(([k]) => k === P().settings.rubyCopy) ? P().settings.rubyCopy : 'asis';
  const ex = k => k === 'asis' ? first.src : k === 'plain' ? first.b : RUBY_FMTS[k].make(first.b, first.r);
  const opts = RUBY_COPY.map(([k, nm]) => `<label class="cp-opt"><input type="radio" name="rbcp" value="${k}"${k === last ? ' checked' : ''}><span class="nm">${esc(nm || RUBY_FMTS[k].name)}</span><code>${esc(ex(k))}</code></label>`).join('');
  openDlg(`<div class="dlg rb-copy"><h3>全文コピー</h3><p style="margin:0">ルビが ${fmt(n)} か所あります。どの形でコピーしますか？</p><div class="cp-list">${opts}</div><div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="rbCpOk">コピーする</button></div></div>`, d => {
    const go = () => { const v = (d.querySelector('input[name="rbcp"]:checked') || {}).value || 'asis'; P().settings.rubyCopy = v; saveProgress(); closeDlg(); copyText(rubyConvert(text, v)); };
    d.querySelector('#rbCpOk').addEventListener('click', go);
    d.querySelectorAll('input[name="rbcp"]').forEach(r => r.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }));
    const on = d.querySelector('input[name="rbcp"]:checked'); setTimeout(() => on && on.focus(), 0);
  });
}
/* ---------- plot mode (v1.1.4): the plot is written in the same editor, saved only when asked ---------- */
const DEF_TAGS = ['【公式】', '【創作設定】', '【公式補完】', '【要Web確認】', '【要INDEX確認】', '【INDEX候補】'];
const plotTags = () => { const t = P().settings.plotTags; return Array.isArray(t) ? t : DEF_TAGS; };
const novelTools = document.querySelector('.ed-tools:not(.pm-tools)');
const pmDraftKey = wid => 'ss.plotDraft.' + wid;
const PHONE_MARK_RE = /[ 　]*[(（]スマホ[^)）]*[)）]$/;
// the day and time a chapter was last written (the file's date), for the chapter list (setting「最後に書いた日時」)
const chWhen = t => { const d = new Date(t); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fileBase = f => String(f || '').split('/').pop().replace(/\.(md|markdown|txt)$/i, '');
const isPhoneEdit = f => PHONE_MARK_RE.test(fileBase(f));
// which surface holds the plot: the look-as-you-type editor (default) or the plain textarea (setting "記号のまま")
const pmEd = $('#pmEd');
const pmUsesWy = () => (P().settings.pmView || 'wysi') !== 'raw';
const pmText = () => PM.wy ? wySerialize() : edText.value;
function pmSetText(md) { if (PM.wy) { wyRender(wyParse(md)); wyHistReset(); } else edText.value = md; }
function pmSurface() {
  const on = PM.on && PM.wy;
  pmEd.hidden = !on; edText.style.visibility = on ? 'hidden' : '';
  if (on) { pmEd.style.fontSize = pmSize() + 'px'; pmEd.classList.toggle('chips', P().settings.pmTag === 'chip'); }
  // v1.1.17: 記号のまま表示（textarea）もプロットの大きさに。本文に戻るときは本文の大きさ
  edText.style.fontSize = (PM.on ? pmSize() : (P().settings.size || 17)) + 'px';
}
// v1.1.17: プロットの文字の大きさ（設定「プロットモード」）。まだ選んでいなければ本文と同じ（前は本文の88%だった）
function pmSize() { const s = P().settings; return Number(s.pmSize) || Number(s.size) || 17; }
/* v1.1.17: プロット編集モードの「見出しへ移動」。開くたびに、いま書いてある見出しで並びを作り直す */
const pmJump = $('#pmJump');
if (IS_ANDROID) $('#pmSave').before($('#pmJumpWrap'));   // スマホは下の段（字数と保存のあいだ）
function pmHeads() {
  if (PM.wy) return [...pmEd.children].map((d, i) => /^h[1-6]$/.test(d.className) ? { lv: +d.className[1], text: d.textContent, at: i } : null).filter(Boolean);
  const out = []; let pos = 0;
  for (const l of edText.value.split('\n')) { const m = l.match(/^(#{1,6})\s+(.+)$/); if (m) out.push({ lv: m[1].length, text: m[2], at: pos + l.length }); pos += l.length + 1; }
  return out;
}
function pmJumpFill() {
  const hs = pmHeads(), minL = hs.length ? Math.min(...hs.map(h => h.lv)) : 1;
  pmJump.innerHTML = '<option value="">' + (hs.length ? '見出しへ移動…' : '見出しはまだありません') + '</option>'
    + hs.map((h, i) => `<option value="${i}">${'　'.repeat(h.lv - minL)}${esc(h.text.slice(0, 40))}</option>`).join('');
  pmJump._hs = hs;
}
['pointerdown', 'focus', 'keydown'].forEach(ev => pmJump.addEventListener(ev, e => { if (ev === 'keydown' && e.key !== ' ' && e.key !== 'Enter' && !e.key.startsWith('Arrow')) return; if (ev === 'keydown' && pmJump._hs) return; pmJumpFill(); }));
pmJump.addEventListener('blur', () => { pmJump._hs = null; });
pmJump.addEventListener('change', () => {
  const h = (pmJump._hs || [])[+pmJump.value]; pmJump.value = ''; pmJump._hs = null; if (!h) return;
  if (PM.wy) {
    const el = pmEd.children[h.at]; if (!el) return;
    pmEd.scrollTop += el.getBoundingClientRect().top - pmEd.getBoundingClientRect().top - 8;
    const r = document.createRange(); r.selectNodeContents(el); r.collapse(false);
    pmEd.focus({ preventScroll: true }); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  } else {
    edText.focus({ preventScroll: true }); edText.setSelectionRange(h.at, h.at);
    const cs = getComputedStyle(edText), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.8;
    edText.scrollTop += caretPoint().y - lh * 0.55 - (parseFloat(cs.paddingTop) || 0);
  }
});
function pmChrome() {
  document.body.classList.toggle('plot-mode', PM.on);
  novelTools.hidden = PM.on; $('#pmTools').hidden = !PM.on; $('#pmSave').hidden = !PM.on; $('#pmBadge').hidden = !PM.on; $('#pmJumpWrap').hidden = !PM.on; $('#edNew').hidden = PM.on;
  document.querySelectorAll('.nv-hint').forEach(x => x.hidden = PM.on); document.querySelectorAll('.pm-hint').forEach(x => x.hidden = !PM.on);
  edTitle.readOnly = PM.on; edTitle.title = PM.on ? 'プロットのファイル名（名前は作品ページで変わります）' : '';
  if (!PM.on) closeMenus();
  pmSurface();
}
function pmSetSave() {
  const el = $('#edSave'); el.classList.remove('err');
  el.innerHTML = PM.dirty ? '<span class="pm-unsaved">● 保存していない変更があります</span>' : PM.savedAt ? '保存済み ' + PM.savedAt : '';
  $('#pmSave').disabled = !PM.dirty || PM.busy;
}
function choiceDlg(title, body, buttons) {
  return new Promise(res => {
    let done = false;
    openDlg(`<div class="dlg"><h3>${esc(title)}</h3><p style="margin:0">${esc(body)}</p><div class="row" style="flex-wrap:wrap"><span class="spacer"></span>${buttons.map(([v, l, k]) => `<button class="btn ${k || ''}" data-choice="${v}">${esc(l)}</button>`).join('')}</div></div>`, d => {
      d.querySelectorAll('[data-choice]').forEach(b => b.addEventListener('click', () => { done = true; closeDlg(); res(b.dataset.choice); }));
      const onClose = () => {
        if (done) return;
        if (!dlg.__userClose && performance.now() - dlg.__openedAt < DLG_SETTLE) { d.addEventListener('close', onClose, { once: true }); return; }
        done = true; res('cancel');
      };
      d.addEventListener('close', onClose, { once: true });
    });
  });
}
// true = go on (saved, or the changes were let go)
async function pmLeaveOK(what) {
  if (PM.on && !PM.dirty) { clearTimeout(pmDraftT); lsSet(pmDraftKey(PM.wid), null); }
  if (!PM.on || !PM.dirty) return true;
  const r = await choiceDlg('保存していない変更があります', `プロットの変更を保存せずに${what}と、その変更はなくなります。`, [['save', '保存して進む', 'gold'], ['drop', '保存しない', 'danger'], ['cancel', 'やめる', 'ghost']]);
  if (r === 'save') return pmSave();
  if (r === 'drop') { clearTimeout(pmDraftT); lsSet(pmDraftKey(PM.wid), null); PM.dirty = false; loaded.key = null; pmSetSave(); return true; }
  return false;
}
async function pmEnter(wid) {
  closeTabCtx();
  if (!wid || !workById(wid)) { toast('書斎で作品を開いてから選んでください'); return; }
  if (PM.on && PM.wid === wid) { if (S.view !== 'editor') setView('editor'); return; }
  if (PM.on && !await pmLeaveOK('切り替える')) return;
  castFlush();
  if (!PM.on) { await saveChapter(); await memoSave(); }
  PM.on = true; PM.wid = wid; PM.savedAt = ''; loaded.key = null; PM.wy = pmUsesWy();
  if (S.view === 'editor') renderEditor(); else setView('editor');
}
async function pmExit() {
  closeTabCtx();
  if (PM.on && !await pmLeaveOK('本文に戻る')) return;
  PM.on = false; loaded.key = null;
  if (S.view === 'editor') renderEditor(); else setView('editor');
}
async function renderPlotEditor() {
  const w = workById(PM.wid);
  if (!w) { PM.on = false; pmChrome(); return renderEditor(); }
  $('#edEmpty').hidden = true; $('#edBody').hidden = false; applySettings(); showSlime(false); layoutSide();
  $('#edWork').textContent = w.title; $('#edChNo').textContent = 'プロット';
  const key = 'plot:' + w.id;
  if (loaded.key !== key && loadingKey !== key) {
    loadingKey = key;
    try {
      let info = await api.plotInfo(w.id, {});
      if (!info || info.missing) {
        await api.createPlot(w.id, P().settings.plotDefault === 'fixed' ? 'fixed' : 'auto');
        info = await api.plotInfo(w.id, {});
        try { S.works = await api.list(); } catch (e) {}
        toast('「' + fileBase(info.file) + '」を作りました');
      }
      // a version edited on the phone: offer its own name back before writing to it
      if (api.restorePlotName && isPhoneEdit(info.file)) {
        const r = await choiceDlg('スマホで直した版です', `いま使われているのは「${fileBase(info.file)}」です。元の名前「${fileBase(info.file).replace(PHONE_MARK_RE, '').replace(/[ 　]*[(（]\d+[)）]$/, '')}」に戻してから開きますか？ 戻すと、その名前だった前のファイルは backup に移します（消しません）。`, [['yes', '元の名前に戻す', 'gold'], ['no', 'このまま開く', 'ghost']]);
        if (r === 'yes') { await api.restorePlotName(w.id, info.file); info = await api.plotInfo(w.id, {}); try { S.works = await api.list(); } catch (e) {} toast('元の名前に戻しました'); }
      }
      if (loadingKey !== key || !PM.on) return;
      let text = info.text, restored = false;
      const dr = lsGet(pmDraftKey(w.id), null);
      if (dr && typeof dr.text === 'string' && dr.text !== text) {
        const t = new Date(dr.at || 0);
        const r = await choiceDlg('保存していない書きかけがあります', `${t.getMonth() + 1}月${t.getDate()}日 ${pad(t.getHours())}:${pad(t.getMinutes())} に書いていた、保存していないプロットの中身が残っています。そちらを開きますか？`, [['draft', '書きかけを開く', 'gold'], ['file', '保存した方を開く', 'ghost']]);
        if (r === 'draft') { text = dr.text; restored = true; } else lsSet(pmDraftKey(w.id), null);
      }
      if (loadingKey !== key || !PM.on) return;
      PM.wy = pmUsesWy(); pmSurface();
      pmSetText(info.text); PM.savedNorm = pmText();   // what "unchanged" looks like on this surface
      if (restored) pmSetText(text);
      PM.file = info.file; PM.mtime = info.mtime || 0; PM.saved = info.text; PM.dirty = restored && pmText() !== PM.savedNorm;
      loaded.key = key; loaded.mtime = PM.mtime;
      edTitle.value = fileBase(info.file);
      if (PM.wy) { pmEd.focus(); wyCaretSet({ a: { line: 0, off: 0 }, b: { line: 0, off: 0 } }); pmEd.scrollTop = 0; }
      else { edText.focus(); edText.setSelectionRange(0, 0); edText.scrollTop = 0; }
    } catch (e) { fileErr(e, 'プロットを開けませんでした'); }
    finally { if (loadingKey === key) loadingKey = null; }
  }
  setCount(); pmSetSave(); pmBulletState();
}
let pmDraftT = null;
function pmTouched() {
  const cur = pmText();
  PM.dirty = cur !== (PM.savedNorm ?? PM.saved); pmSetSave(); setCount(cur); pmBulletState();
  clearTimeout(pmDraftT);
  // a copy in this device's storage, so a crash or a killed app does not lose what was written
  const wid = PM.wid, file = PM.file, text = cur, dirtyNow = PM.dirty;
  pmDraftT = setTimeout(() => lsSet(pmDraftKey(wid), dirtyNow ? { file, text, at: Date.now() } : null), 700);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && PM.on && PM.dirty && loaded.key) lsSet(pmDraftKey(PM.wid), { file: PM.file, text: pmText(), at: Date.now() }); });
async function pmSave() {
  if (!PM.on || !loaded.key || PM.busy) return false;
  if (!PM.dirty) return true;
  const text = pmText(), was = countChars(PM.saved), now = countChars(text);
  if (was >= 40 && now < was * 0.5 && !await confirmDlg('かなり短くなります', `保存すると ${fmt(was)}字 → ${fmt(now)}字 になります。本当に保存しますか？（前の中身は backup に残ります）`, '保存する')) return false;
  PM.busy = true; setSave('保存中…'); $('#pmSave').disabled = true;
  try {
    let r = await api.savePlot(PM.wid, PM.file, text, PM.mtime);
    if (r && r.conflict) {
      PM.busy = false; pmSetSave();
      if (!await confirmDlg('ほかで書き換えられています', 'このプロットのファイルは、開いたあとにアプリの外で書き換えられています。こちらの中身で上書きしますか？（外で書き換えられた中身は backup に残ります）', '上書きする')) return false;
      PM.busy = true; r = await api.savePlot(PM.wid, PM.file, text, PM.mtime, true);
    }
    PM.mtime = r.mtime; if (r.file) { PM.file = r.file; edTitle.value = fileBase(r.file); }
    PM.saved = text; PM.savedNorm = text; PM.dirty = pmText() !== text;
    const d = new Date(); PM.savedAt = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (!PM.dirty) { clearTimeout(pmDraftT); lsSet(pmDraftKey(PM.wid), null); }
    api.list().then(x => { S.works = x; }).catch(() => {});
    return true;
  } catch (e) { fileErr(e, 'プロットを保存できませんでした'); return false; }
  finally { PM.busy = false; pmSetSave(); }
}
$('#pmSave').addEventListener('click', () => pmSave());

// ---- editing whole lines (headings, bullets, indents) through insertText so Ctrl+Z keeps working ----
function lineRange() {
  const v = edText.value, a = edText.selectionStart, b = edText.selectionEnd;
  const ls = v.lastIndexOf('\n', a - 1) + 1;
  let le = v.indexOf('\n', b > a && v[b - 1] === '\n' ? b - 1 : b); if (le < 0) le = v.length;
  return { v, a, b, ls, le, lines: v.slice(ls, le).split('\n') };
}
function editLines(fn) {
  if (!PM.on || !loaded.key) return;
  const r = lineRange(); const out = fn(r.lines); const txt = out.join('\n');
  if (txt === r.lines.join('\n')) return;
  const keep = edText.scrollTop;
  edText.focus(); edText.setSelectionRange(r.ls, r.le);
  if (txt) insertAtCaret(txt); else document.execCommand('delete');
  if (r.lines.length > 1) edText.setSelectionRange(r.ls, r.ls + txt.length);
  else { const caret = Math.max(r.ls, Math.min(r.ls + txt.length, r.a + (txt.length - r.lines[0].length))); edText.setSelectionRange(r.a === r.le ? r.ls + txt.length : caret, r.a === r.le ? r.ls + txt.length : caret); }
  holdScroll(keep);
  pmBulletState();
}
const hLevel = l => { const m = /^(#{1,6})\s/.exec(l); return m ? m[1].length : 0; };
const plainLine = l => l.replace(/^\s*(?:#{1,6}\s+|[-*+]\s+)?/, '');
function pmHeading(n) {
  editLines(lines => {
    const body = lines.filter(l => l.trim()); const all = n && body.length && body.every(l => hLevel(l) === n);
    return lines.map(l => (!l.trim() && lines.length > 1) ? l : (all || !n) ? plainLine(l) : '#'.repeat(n) + ' ' + plainLine(l));
  });
}
const isBullet = l => /^\s*- /.test(l);
function pmBullet() {
  editLines(lines => {
    const body = lines.filter(l => l.trim()); const all = body.length && body.every(isBullet);
    return lines.map(l => (!l.trim() && lines.length > 1) ? l : all ? l.replace(/^(\s*)- /, '$1') : isBullet(l) ? l : l.match(/^\s*/)[0] + '- ' + l.replace(/^\s*(?:#{1,6}\s+)?/, ''));
  });
}
function pmIndent(d) {
  editLines(lines => lines.map(l => d > 0 ? ((l || lines.length === 1) ? '    ' + l : l) : l.replace(/^( {1,4}|\t)/, '')));
}
function pmBulletState() { if (!PM.on) return; if (PM.wy) { const d = wyLineAtCaret(); $('#pmBullet').setAttribute('aria-pressed', String(!!d && d.classList.contains('li'))); return; } const r = lineRange(); $('#pmBullet').setAttribute('aria-pressed', String(isBullet(r.lines[0] || ''))); }
// a line of its own, with an empty line above and below (a "---" right under text would turn that text into a heading)
function insertBlock(mark) {
  const v = edText.value, a = edText.selectionStart, b = edText.selectionEnd;
  const before = v.slice(0, a), after = v.slice(b);
  const pre = before.length === 0 ? '' : '\n'.repeat(Math.max(0, 2 - before.match(/\n*$/)[0].length));
  const post = '\n'.repeat(Math.max(0, 2 - after.match(/^\n*/)[0].length));
  insertAtCaret(pre + mark + post);
  const c = a + pre.length + mark.length + 2; edText.setSelectionRange(c, c);
}
edText.addEventListener('keydown', e => {
  if (!PM.on || !loaded.key || e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); pmIndent(e.shiftKey ? -1 : 1); return; }
  if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && edText.selectionStart === edText.selectionEnd) {
    const r = lineRange(), line = r.lines[0], col = r.a - r.ls, m = /^(\s*)- /.exec(line);
    const ind = (line.match(/^\s*/) || [''])[0];
    // caret just after "- " (or anywhere in the marker / the indent before it)
    if (m && col > 0 && col <= m[0].length) {
      e.preventDefault();
      if (m[1].length) editLines(ls => ls.map(l => l.replace(/^( {1,4}|\t)/, '')));
      else editLines(ls => ls.map(l => l.replace(/^- /, '')));
      const r2 = lineRange(); const mm = /^(\s*)- /.exec(r2.lines[0]);
      const at = r2.ls + (mm ? mm[0].length : 0); edText.setSelectionRange(at, at);
      return;
    }
    // inside the indent of a plain line: back to the previous 4-space step
    if (!m && col > 0 && col <= ind.length && /^ +$/.test(line.slice(0, col))) {
      e.preventDefault();
      const cut = col % 4 || 4; const keep = edText.scrollTop;
      edText.setSelectionRange(r.a - cut, r.a); document.execCommand('delete'); holdScroll(keep);
      return;
    }
  }
  if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && edText.selectionStart === edText.selectionEnd) {
    const r = lineRange(); const line = r.lines[0]; const m = /^(\s*)- (.*)$/.exec(line);
    if (!m) return;
    e.preventDefault();
    if (!m[2].trim() && r.a === r.le) {
      // Enter on an empty bullet: one step out, and out of the list at the top level
      editLines(ls => ls.map(l => m[1] ? l.replace(/^( {1,4}|\t)/, '') : l.replace(/^(\s*)- \s*$/, '$1')));
      return;
    }
    insertAtCaret('\n' + m[1] + '- '); pmBulletState();
  }
});
['keyup', 'mouseup', 'focus'].forEach(t => edText.addEventListener(t, () => { if (PM.on) pmBulletState(); }));

// ---- the look-as-you-type plot editor: one <div> a line, saved as md ----
// line: { k: 'p' | 'h' | 'li' | 'ind' | 'rule' | 'brl', n (heading level), lv (indent step, 4 spaces each), html (inline) }
const wyInline = s => { let h = esc(s).replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>'); if (P().settings.pmTag === 'chip') h = h.replace(/【[^【】\n]{1,24}】/g, m => `<span class="tagchip">${m}</span>`); return h; };
function wyParse(md) {
  return String(md || '').replace(/\r/g, '').split('\n').map(l => {
    let m;
    if (/^\s*<br\s*\/?>\s*$/i.test(l)) return { k: 'brl', lv: 0, html: '' };
    if (/^\s*(?:-\s*){3,}$|^\s*(?:\*\s*){3,}$|^\s*(?:_\s*){3,}$/.test(l)) return { k: 'rule', lv: 0, html: '' };
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) return { k: 'h', n: m[1].length, lv: 0, html: wyInline(m[2]) };
    if ((m = /^([ \t]*)[-*+]\s+(.*)$/.exec(l)) || (m = /^([ \t]*)[-*+]()$/.exec(l))) return { k: 'li', lv: Math.min(8, Math.floor(m[1].replace(/\t/g, '    ').length / 4)), html: wyInline(m[2]) };
    if ((m = /^([ \t]+)(\S.*)$/.exec(l))) { const lv = Math.floor(m[1].replace(/\t/g, '    ').length / 4); return lv ? { k: 'ind', lv: Math.min(8, lv), html: wyInline(m[2]) } : { k: 'p', lv: 0, html: wyInline(m[2]) }; }
    return { k: 'p', lv: 0, html: wyInline(l.trim() ? l : '') };
  });
}
function wyLineHTML(L) {
  const body = L.html || '<br>';
  if (L.k === 'h') return `<div class="h${L.n}">${body}</div>`;
  if (L.k === 'li') return `<div class="li" data-lv="${L.lv}" style="--lv:${L.lv}">${body}</div>`;
  if (L.k === 'ind') return `<div class="ind" data-lv="${L.lv}" style="--lv:${L.lv}">${body}</div>`;
  if (L.k === 'rule') return '<div class="rule" data-k="rule"><br></div>';
  if (L.k === 'brl') return '<div class="brl" data-k="brl"><br></div>';
  return `<div>${body}</div>`;
}
function wyRender(lines) { pmEd.innerHTML = (lines.length ? lines : [{ k: 'p', lv: 0, html: '' }]).map(wyLineHTML).join(''); }
// what a line div says, as md inline text: bold back to **, anything else as plain text
function wyInlineMd(node) {
  let out = '';
  for (const c of node.childNodes) {
    if (c.nodeType === 3) out += c.nodeValue.replace(/​/g, '');
    else if (c.nodeType === 1) {
      const t = c.tagName;
      if (t === 'BR') continue;
      const inner = wyInlineMd(c);
      out += (t === 'B' || t === 'STRONG') && inner.trim() ? '**' + inner + '**' : inner;
    }
  }
  return out.replace(/\n/g, ' ');
}
function wyLineOf(div) {
  const cl = div.classList, lv = Math.max(0, Math.min(8, Number(div.dataset.lv) || 0));
  const hm = /\bh([1-6])\b/.exec(div.className || '');
  if (cl.contains('rule')) return { k: 'rule', lv: 0, html: '' };
  if (cl.contains('brl')) return { k: 'brl', lv: 0, html: '' };
  const html = wyInline(wyInlineMd(div));
  if (hm) return { k: 'h', n: Number(hm[1]), lv: 0, html };
  if (cl.contains('li')) return { k: 'li', lv, html };
  if (cl.contains('ind') && lv) return { k: 'ind', lv, html };
  return { k: 'p', lv: 0, html };
}
function wyLines() { wyFix(); return [...pmEd.children].map(wyLineOf); }
function wySerialize() {
  wyFix();
  return [...pmEd.children].map(div => {
    const cl = div.classList, lv = Math.max(0, Math.min(8, Number(div.dataset.lv) || 0)), t = wyInlineMd(div);
    const hm = /\bh([1-6])\b/.exec(div.className || '');
    if (cl.contains('rule')) return '---';
    if (cl.contains('brl')) return '<br>';
    if (hm) return '#'.repeat(Number(hm[1])) + ' ' + t;
    if (cl.contains('li')) return '    '.repeat(lv) + '- ' + t;
    if (cl.contains('ind') && lv && t) return '    '.repeat(lv) + t;
    return t;
  }).join('\n');
}
// keep the top level made only of line divs (the browser sometimes leaves bare text, nests divs or adds styled spans)
function wyFix() {
  for (const n of [...pmEd.childNodes]) {
    if (n.nodeType === 1 && n.tagName === 'DIV') {
      for (const inner of [...n.querySelectorAll('div')]) { const d = document.createElement('div'); d.className = n.className; if (n.dataset.lv) { d.dataset.lv = n.dataset.lv; d.style.cssText = n.style.cssText; } while (inner.firstChild) d.appendChild(inner.firstChild); inner.remove(); n.after(d); }
      n.querySelectorAll('span:not(.tagchip),font').forEach(sp => sp.replaceWith(...sp.childNodes));
      continue;
    }
    if (n.nodeType === 3 && !n.nodeValue) { n.remove(); continue; }
    const d = document.createElement('div'); n.before(d); d.appendChild(n);
  }
  if (!pmEd.firstChild) pmEd.innerHTML = '<div><br></div>';
}
function wyLineAtCaret() { const sel = getSelection(); if (!sel.rangeCount) return null; let n = sel.getRangeAt(0).startContainer; while (n && n.parentNode !== pmEd) n = n.parentNode; return n && n.nodeType === 1 ? n : null; }
// caret as (line index, characters from the start of the line), so it survives a redraw
function wyPoint(node, off) {
  let line = node; while (line && line.parentNode !== pmEd) line = line.parentNode;
  if (!line) { if (node === pmEd) { const i = Math.min(off, pmEd.children.length - 1); return { line: Math.max(0, i), off: 0 }; } return { line: 0, off: 0 }; }
  const r = document.createRange(); r.selectNodeContents(line); try { r.setEnd(node, off); } catch (e) { return { line: [...pmEd.children].indexOf(line), off: 0 }; }
  return { line: [...pmEd.children].indexOf(line), off: r.toString().replace(/​/g, '').length };
}
function wyCaretGet() { const sel = getSelection(); if (!sel.rangeCount || !pmEd.contains(sel.anchorNode)) return null; const r = sel.getRangeAt(0); return { a: wyPoint(r.startContainer, r.startOffset), b: wyPoint(r.endContainer, r.endOffset) }; }
function wyDom(p) {
  const lines = pmEd.children; const line = lines[Math.max(0, Math.min(p.line, lines.length - 1))]; if (!line) return [pmEd, 0];
  let left = p.off; const w = document.createTreeWalker(line, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) { if (left <= t.nodeValue.length) return [t, left]; left -= t.nodeValue.length; }
  return [line, line.childNodes.length && line.lastChild.nodeName === 'BR' ? line.childNodes.length - 1 : line.childNodes.length];
}
function wyCaretSet(c) { if (!c) return; const sel = getSelection(); const r = document.createRange(); const [an, ao] = wyDom(c.a), [bn, bo] = wyDom(c.b); try { r.setStart(an, ao); r.setEnd(bn, bo); sel.removeAllRanges(); sel.addRange(r); } catch (e) {} }
// undo of our own (the browser's undo cannot follow our line changes)
const WH = { list: [], i: -1, t: null };
function wyHistReset() { WH.list = [{ md: wySerialize(), c: null }]; WH.i = 0; clearTimeout(WH.t); WH.t = null; }
function wyCommit() { clearTimeout(WH.t); WH.t = null; const md = wySerialize(); if (WH.list[WH.i] && WH.list[WH.i].md === md) { WH.list[WH.i].c = wyCaretGet(); return; } WH.list = WH.list.slice(0, WH.i + 1); WH.list.push({ md, c: wyCaretGet() }); if (WH.list.length > 300) WH.list.shift(); WH.i = WH.list.length - 1; }
function wyUndo(d) {
  if (WH.t) wyCommit();
  const j = WH.i + d; if (j < 0 || j >= WH.list.length) return;
  const keep = pmEd.scrollTop; WH.i = j; const st = WH.list[j];
  wyRender(wyParse(st.md)); pmEd.scrollTop = keep;
  wyCaretSet(st.c || WH.list[j + 1 - (d < 0 ? 0 : 1)]?.c || { a: { line: 0, off: 0 }, b: { line: 0, off: 0 } });
  pmTouched();
}
// a change made line by line: redraw, put the caret back, remember it for undo
function wyOp(fn) {
  if (!PM.on || !PM.wy || !loaded.key) return;
  wyCommit();
  const c = wyCaretGet() || { a: { line: 0, off: 0 }, b: { line: 0, off: 0 } };
  const lines = wyLines(); const i0 = Math.min(c.a.line, c.b.line), i1 = Math.max(c.a.line, c.b.line);
  const nc = fn(lines, i0, i1, c) || c;
  const keep = pmEd.scrollTop; wyRender(lines); pmEd.scrollTop = keep;
  pmEd.focus(); wyCaretSet(nc); wyCommit(); pmTouched();
}
const wyText = L => L.html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
function wyHeading(n) {
  wyOp((ls, i0, i1) => {
    const sel = ls.slice(i0, i1 + 1), body = sel.filter(L => wyText(L).trim());
    const all = n && body.length && body.every(L => L.k === 'h' && L.n === n);
    for (let i = i0; i <= i1; i++) { const L = ls[i]; if (L.k === 'rule' || L.k === 'brl' || (!wyText(L).trim() && i1 > i0)) continue; if (all || !n) { L.k = 'p'; L.lv = 0; } else { L.k = 'h'; L.n = n; L.lv = 0; } }
  });
}
function wyBullet() {
  wyOp((ls, i0, i1) => {
    const body = ls.slice(i0, i1 + 1).filter(L => wyText(L).trim()); const all = body.length && body.every(L => L.k === 'li');
    for (let i = i0; i <= i1; i++) { const L = ls[i]; if (L.k === 'rule' || L.k === 'brl' || (!wyText(L).trim() && i1 > i0)) continue; if (all) L.k = L.lv ? 'ind' : 'p'; else { if (L.k === 'h') L.lv = 0; L.k = 'li'; } }
  });
}
function wyIndent(d) {
  wyOp((ls, i0, i1) => {
    for (let i = i0; i <= i1; i++) {
      const L = ls[i]; if (L.k === 'h' || L.k === 'rule' || L.k === 'brl') continue;
      if (d > 0) { if (L.k === 'p') { L.k = 'ind'; L.lv = 1; } else L.lv = Math.min(8, L.lv + 1); }
      else if (L.lv > 0) { L.lv--; if (L.k === 'ind' && !L.lv) L.k = 'p'; }
    }
  });
}
function wyRule() {
  wyOp((ls, i0, i1, c) => {
    const L = ls[i1]; const empty = !wyText(L).trim() && L.k !== 'rule';
    if (empty) { ls.splice(i1, 1, { k: 'rule', lv: 0, html: '' }, { k: 'p', lv: 0, html: '' }); return { a: { line: i1 + 1, off: 0 }, b: { line: i1 + 1, off: 0 } }; }
    ls.splice(i1 + 1, 0, { k: 'rule', lv: 0, html: '' }, { k: 'p', lv: 0, html: '' });
    return { a: { line: i1 + 2, off: 0 }, b: { line: i1 + 2, off: 0 } };
  });
}
// typing: the browser edits the text; afterwards the line kinds are tidied
pmEd.addEventListener('beforeinput', e => {
  if (!PM.on || !PM.wy) return;
  if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); wyUndo(e.inputType === 'historyUndo' ? -1 : 1); return; }
  if (e.inputType === 'deleteContentBackward' && !e.isComposing) {
    const c = wyCaretGet(); if (!c || c.a.line !== c.b.line || c.a.off !== c.b.off || c.a.off !== 0) return;
    const div = pmEd.children[c.a.line]; if (!div) return; const L = wyLineOf(div);
    // at the very start of a line: a bullet goes one step out (and stops being a bullet at the top), a heading becomes a plain line
    if (L.k === 'li' || L.k === 'h' || (L.k === 'ind' && L.lv)) {
      e.preventDefault();
      wyOp(ls => { const M = ls[c.a.line]; if (M.k === 'h') { M.k = 'p'; } else if (M.lv > 0) { M.lv--; if (M.k === 'ind' && !M.lv) M.k = 'p'; } else M.k = 'p'; });
      return;
    }
    if (L.k === 'rule' || L.k === 'brl') { e.preventDefault(); wyOp(ls => { ls[c.a.line] = { k: 'p', lv: 0, html: '' }; }); return; }
  }
  if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') { /* handled in the paste event */ }
});
pmEd.addEventListener('input', e => {
  if (!PM.on || !PM.wy || !loaded.key) return;
  if (e.inputType === 'insertParagraph' && !e.isComposing) {
    const cur = wyLineAtCaret(); const prev = cur && cur.previousElementSibling;
    if (cur && prev) {
      const curEmpty = !cur.textContent.replace(/​/g, '').length, prevEmpty = !prev.textContent.replace(/​/g, '').length;
      // Enter on an empty bullet: one step out (out of the list at the top level) instead of another empty bullet
      if (prev.classList.contains('li') && prevEmpty && cur.classList.contains('li') && curEmpty) {
        const idx = [...pmEd.children].indexOf(prev);
        wyOp(ls => { ls.splice(idx + 1, 1); const M = ls[idx]; if (M.lv > 0) M.lv--; else M.k = 'p'; return { a: { line: idx, off: 0 }, b: { line: idx, off: 0 } }; });
        return;
      }
      // the line after a heading, a rule or an empty-line mark is a plain line
      if (/\bh[1-6]\b|\brule\b|\bbrl\b/.test(prev.className) && /\bh[1-6]\b|\brule\b|\bbrl\b/.test(cur.className)) {
        if (curEmpty || /\brule\b|\bbrl\b/.test(prev.className)) { cur.className = ''; delete cur.dataset.lv; delete cur.dataset.k; cur.removeAttribute('style'); }
      }
      // a heading split before its first letter leaves the heading on the line below
      if (/\bh[1-6]\b/.test(prev.className) && prevEmpty && !curEmpty) { prev.className = ''; }
    }
  }
  if (!e.isComposing) wyFixLine();
  clearTimeout(WH.t); WH.t = setTimeout(wyCommit, 700);
  clearTimeout(wyTouchT); wyTouchT = setTimeout(pmTouched, 120);
});
let wyTouchT = null;
pmEd.addEventListener('compositionend', () => { wyFixLine(); clearTimeout(wyTouchT); wyTouchT = setTimeout(pmTouched, 120); });
// spans with copied styles that the browser leaves when lines are joined
function wyFixLine() { const d = wyLineAtCaret(); const sel = getSelection(); if (!d) { wyFix(); return; } const bad = d.querySelectorAll('span:not(.tagchip),font,div'); if (!bad.length && pmEd.firstChild && pmEd.firstChild.nodeType === 1) return; const c = wyCaretGet(); wyFix(); wyCaretSet(c); }
pmEd.addEventListener('keydown', e => {
  if (!PM.on || !PM.wy || e.isComposing || e.keyCode === 229) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'z' || k === 'y')) { e.preventDefault(); wyUndo(k === 'y' || e.shiftKey ? 1 : -1); return; }
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); wyIndent(e.shiftKey ? -1 : 1); return; }
});
['keyup', 'mouseup', 'focus'].forEach(t => pmEd.addEventListener(t, () => { if (PM.on && PM.wy) pmBulletState(); }));
// ---- paste: markdown or formatted text from elsewhere becomes the plot's own lines ----
function mdFromHTML(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'); const out = [];
  const inl = n => {
    let s = '';
    for (const c of n.childNodes) {
      if (c.nodeType === 3) s += c.nodeValue.replace(/\s+/g, ' ');
      else if (c.nodeType === 1) {
        const t = c.tagName;
        if (t === 'BR') s += '\n';
        else if (t === 'UL' || t === 'OL') continue;
        else if (t === 'B' || t === 'STRONG') { const x = inl(c).trim(); if (x) s += '**' + x + '**'; }
        else if (/^(SCRIPT|STYLE|BUTTON|SVG)$/.test(t)) continue;
        else s += inl(c);
      }
    }
    return s;
  };
  const push = (text, prefix) => { String(text).split('\n').forEach((l, i) => { const t = l.trim(); if (t || i === 0) out.push((i === 0 ? prefix : prefix.replace(/[^ ]/g, ' ')) + t); }); };
  const list = (el, depth) => {
    let n = 0;
    for (const li of el.children) {
      if (li.tagName !== 'LI') continue; n++;
      const mark = el.tagName === 'OL' ? (Number(el.getAttribute('start') || 1) + n - 1) + '. ' : '- ';
      const own = inl(li).replace(/^\s+|\s+$/g, '');
      push(own, '    '.repeat(depth) + mark);
      for (const sub of li.querySelectorAll(':scope > ul, :scope > ol, :scope > div > ul, :scope > div > ol')) list(sub, depth + 1);
    }
  };
  const walk = node => {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { const t = c.nodeValue.trim(); if (t) push(t, ''); continue; }
      if (c.nodeType !== 1) continue;
      const t = c.tagName, h = /^H([1-6])$/.exec(t);
      if (h) { out.push('#'.repeat(Number(h[1])) + ' ' + inl(c).trim()); continue; }
      if (t === 'UL' || t === 'OL') { list(c, 0); continue; }
      if (t === 'HR') { out.push('---'); continue; }
      if (t === 'PRE') { out.push(...c.textContent.replace(/\n$/, '').split('\n')); continue; }
      if (t === 'P') { push(inl(c).trim(), ''); continue; }
      if (t === 'TABLE') { for (const tr of c.querySelectorAll('tr')) out.push([...tr.children].map(td => inl(td).trim()).join(' | ')); continue; }
      if (/^(DIV|SECTION|ARTICLE|BLOCKQUOTE|MAIN|BODY|SPAN|FONT|A|EM|I)$/.test(t) && c.querySelector('h1,h2,h3,h4,h5,h6,ul,ol,p,div,pre,table,hr')) { walk(c); continue; }
      if (/^(SCRIPT|STYLE|META|LINK|TITLE)$/.test(t)) continue;
      const x = inl(c).trim(); if (x) push(x, '');
    }
  };
  walk(doc.body);
  // blank lines between blocks, as chat apps show them, are kept only once
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function mdTidy(md) {
  const lines = String(md).replace(/\r/g, '').replace(/ /g, ' ').split('\n');
  // the step other apps indent by (2 spaces, 4 spaces or a tab) becomes 4 spaces
  const steps = lines.map(l => /^([ \t]+)(?:[-*+]|\d+[.)])\s/.exec(l)).filter(Boolean).map(m => m[1].replace(/\t/g, '    ').length);
  const unit = steps.length ? Math.max(1, Math.min(...steps)) : 4;
  return lines.map(l => {
    let m;
    if ((m = /^([ \t]*)[-*+•・]\s+(.*)$/.exec(l))) return '    '.repeat(Math.round(m[1].replace(/\t/g, '    ').length / unit)) + '- ' + m[2];
    if ((m = /^([ \t]+)(\d+[.)]\s+.*)$/.exec(l))) return '    '.repeat(Math.round(m[1].replace(/\t/g, '    ').length / unit)) + m[2];
    return l;
  }).map(l => l.replace(/__([^_]+)__/g, '**$1**').replace(/(^|[^*])\*(?!\*)([^*\n]+?)\*(?!\*)/g, '$1$2')).join('\n');
}
pmEd.addEventListener('paste', e => {
  if (!PM.on || !PM.wy) return;
  e.preventDefault();
  const cd = e.clipboardData; const html = cd.getData('text/html'), text = cd.getData('text/plain');
  const md = mdTidy(html && /<(h[1-6]|ul|ol|li|strong|b|p|hr|br)\b/i.test(html) ? mdFromHTML(html) : text);
  if (!md) return;
  if (!/\n/.test(md) && !/^\s*(#{1,6}\s|[-*+]\s|---)/.test(md)) { document.execCommand('insertText', false, md.replace(/\*\*([^*]+)\*\*/g, '$1')); return; }
  wyOp((ls, i0, i1, c) => {
    // what was selected goes, then the pasted lines go in at the caret
    const a = c.a, b = c.b;
    const head = wyText(ls[a.line] || { html: '' }), tail = wyText(ls[b.line] || { html: '' });
    const first = ls[a.line] || { k: 'p', lv: 0, html: '' };
    const before = head.slice(0, a.off), after = tail.slice(b.off);
    const add = wyParse(md);
    const merged = [];
    if (before.trim()) { merged.push({ ...first, html: wyInline(before) }); const f = add.shift(); if (f) merged[0].html = wyInline(before + wyText(f)); }
    merged.push(...add);
    if (!merged.length) merged.push({ k: 'p', lv: 0, html: '' });
    const last = merged[merged.length - 1]; const lastLen = wyText(last).length;
    if (after) last.html = wyInline(wyText(last) + after);
    ls.splice(a.line, b.line - a.line + 1, ...merged);
    const ln = a.line + merged.length - 1;
    return { a: { line: ln, off: lastLen }, b: { line: ln, off: lastLen } };
  });
});
// changing "見え方" while a plot is open moves the text across
function pmSwitchSurface() {
  if (!PM.on || !loaded.key) return;
  const want = pmUsesWy(); if (want === PM.wy) { pmSurface(); return; }
  const md = pmText(), wasDirty = PM.dirty;
  PM.wy = want; pmSurface();
  if (PM.wy) { pmSetText(PM.saved); PM.savedNorm = wySerialize(); pmSetText(md); }
  else { edText.value = md; PM.savedNorm = wasDirty ? PM.saved : md; }
  PM.dirty = pmText() !== PM.savedNorm; pmSetSave(); setCount();
}

// ---- search and replace (Ctrl+F / Ctrl+H), in the open chapter or the open plot ----
const srBar = $('#srBar'), srQ = $('#srQ'), srR = $('#srR');
const srWy = () => PM.on && PM.wy;
// a replacement (and undoing or redoing exactly that one) is not typing: no damage, no healing
function srMuted(e) {
  if (SR.mute) return true;
  const L = SR.last; if (!L) return false;
  if (e && e.inputType === 'historyUndo' && edText.value === L.before) return true;
  if (e && e.inputType === 'historyRedo' && edText.value === L.after) return true;
  return false;
}
function srOpen(rep) {
  if (S.view !== 'editor' || !loaded.key || $('#edBody').hidden) return;
  if (SR.open) { if (rep) srShowRep(true); const f = rep ? srR : srQ; f.focus(); f.select(); return; }
  SR.open = true; SR.key = loaded.key; srBar.hidden = false;
  const selText = srWy() ? String(getSelection()) : edText.value.slice(edText.selectionStart, edText.selectionEnd);
  if (selText && !/\n/.test(selText) && selText.length <= 60) srQ.value = selText;
  srShowRep(rep || !$('#srRepRow').hidden);
  (rep && srQ.value ? srR : srQ).focus(); (rep && srQ.value ? srR : srQ).select();
  srFind(true);
  if (!$('#slimeFloat').hidden) requestAnimationFrame(() => placeSlime());
}
function srShowRep(on) { $('#srRepRow').hidden = !on; $('#srMore').setAttribute('aria-expanded', String(on)); $('#srMore').textContent = on ? '置き換え ▾' : '置き換え ▸'; }
function srClose(focusText) {
  if (!SR.open) return;
  SR.open = false; srBar.hidden = true; srClear();
  if (!$('#slimeFloat').hidden) requestAnimationFrame(() => placeSlime());
  if (focusText !== false) {
    const m = SR.list[SR.i];
    if (srWy()) { pmEd.focus(); if (m) srSelectWy(m); }
    else { edText.focus(); if (m) edText.setSelectionRange(m.a, m.b); }
  }
}
function srClear() {
  if (SR.layer) { SR.layer.remove(); SR.layer = null; }
  edText.parentElement.classList.remove('sr-on');
  if (window.CSS && CSS.highlights) { CSS.highlights.delete('sr-all'); CSS.highlights.delete('sr-cur'); }
  $('#srCnt').textContent = ''; $('#srCnt').classList.remove('none');
}
// where the word appears: offsets in the textarea, or (line, from, to) in the plot editor
function srMatches(q) {
  const out = []; if (!q) return out;
  if (srWy()) {
    [...pmEd.children].forEach((div, line) => { const t = div.textContent; let i = 0, k; while ((k = t.indexOf(q, i)) >= 0) { out.push({ line, a: k, b: k + q.length }); i = k + q.length; } });
  } else {
    const v = edText.value; let i = 0, k; while ((k = v.indexOf(q, i)) >= 0) { out.push({ a: k, b: k + q.length }); i = k + q.length; }
  }
  return out;
}
function srCaretPos() {
  if (srWy()) { const c = wyCaretGet(); return c ? c.a : { line: 0, off: 0 }; }
  return edText.selectionStart;
}
function srFind(fromCaret) {
  if (!SR.open) return;
  const q = srQ.value; SR.list = srMatches(q);
  if (!q || !SR.list.length) { SR.i = -1; srPaint(); return; }
  if (fromCaret || SR.i < 0 || SR.i >= SR.list.length) {
    const c = srCaretPos();
    const at = SR.list.findIndex(m => srWy() ? (m.line > c.line || (m.line === c.line && m.b > c.off)) : m.b > c);
    SR.i = at < 0 ? 0 : at;
  }
  srPaint(true);
}
let srT = null;
function srRefreshSoon() { if (!SR.open) return; clearTimeout(srT); srT = setTimeout(() => { const keep = SR.i; SR.list = srMatches(srQ.value); SR.i = Math.min(keep, SR.list.length - 1); srPaint(false); }, 200); }
function srPaint(scroll) {
  const cnt = $('#srCnt'), q = srQ.value;
  cnt.textContent = !q ? '' : SR.list.length ? `${SR.i + 1} / ${SR.list.length}` : '0件';
  cnt.classList.toggle('none', !!q && !SR.list.length);
  if (srWy()) {
    if (!(window.CSS && CSS.highlights && window.Highlight)) return;
    const all = new Highlight(), cur = new Highlight();
    SR.list.forEach((m, i) => { const r = srRangeWy(m); if (r) (i === SR.i ? cur : all).add(r); });
    CSS.highlights.set('sr-all', all); CSS.highlights.set('sr-cur', cur);
    const m = SR.list[SR.i]; if (scroll && m) { const r = srRangeWy(m); if (r) { const rb = r.getBoundingClientRect(), eb = pmEd.getBoundingClientRect(); if (rb.top < eb.top + 30 || rb.bottom > eb.bottom - 30) pmEd.scrollTop += rb.top - eb.top - pmEd.clientHeight / 3; } }
    return;
  }
  // the textarea cannot colour its own text: a layer behind it shows the marks
  const wrap = edText.parentElement;
  if (!q || !SR.list.length) { if (SR.layer) SR.layer.innerHTML = ''; return; }
  if (!SR.layer) {
    const lay = document.createElement('div'); lay.className = 'sr-layer'; lay.setAttribute('aria-hidden', 'true'); wrap.insertBefore(lay, edText); SR.layer = lay;
    edText.addEventListener('scroll', srSync);
  }
  const cs = getComputedStyle(edText), lay = SR.layer;
  ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'padding-top', 'padding-left', 'padding-bottom', 'border-top-width', 'border-left-width', 'border-right-width', 'border-bottom-width', 'text-indent', 'word-break', 'tab-size', 'border-radius'].forEach(k => lay.style.setProperty(k, cs.getPropertyValue(k)));
  const sbw = edText.offsetWidth - edText.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
  lay.style.paddingRight = (parseFloat(cs.paddingRight) + sbw) + 'px'; lay.style.background = getComputedStyle(edText).backgroundColor === 'rgba(0, 0, 0, 0)' ? (lay.style.background || '#15120d') : getComputedStyle(edText).backgroundColor;
  wrap.classList.add('sr-on');
  const v = edText.value; let h = '', from = 0;
  SR.list.forEach((m, i) => { h += esc(v.slice(from, m.a)) + `<mark${i === SR.i ? ' class="cur"' : ''}>${esc(v.slice(m.a, m.b))}</mark>`; from = m.b; });
  lay.innerHTML = h + esc(v.slice(from)) + '\n';
  srSync();
  const m = SR.list[SR.i];
  if (scroll && m) {
    const mk = lay.querySelector('mark.cur');
    if (mk) { const y = mk.offsetTop - edText.scrollTop; if (y < 30 || y > edText.clientHeight - 60) { edText.scrollTop = mk.offsetTop - edText.clientHeight / 3; srSync(); } }
  }
}
function srSync() { if (SR.layer) SR.layer.scrollTop = edText.scrollTop; }
function srRangeWy(m) {
  const div = pmEd.children[m.line]; if (!div) return null;
  const pa = wyDom({ line: m.line, off: m.a }), pb = wyDom({ line: m.line, off: m.b });
  const r = document.createRange(); try { r.setStart(pa[0], pa[1]); r.setEnd(pb[0], pb[1]); } catch (e) { return null; } return r;
}
function srSelectWy(m) { const r = srRangeWy(m); if (!r) return; const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
function srStep(d) {
  if (!SR.list.length) { srFind(false); return; }
  SR.i = (SR.i + d + SR.list.length) % SR.list.length; srPaint(true);
}
function srReplaceOne() {
  const q = srQ.value, rep = srR.value; if (!q || !SR.list.length || !loaded.key) return;
  const m = SR.list[SR.i];
  if (srWy()) { pmEd.focus(); srSelectWy(m); document.execCommand('insertText', false, rep); }
  else {
    const before = edText.value; const keep = edText.scrollTop;
    SR.mute = true; try { edText.focus(); edText.setSelectionRange(m.a, m.b); insertAtCaret(rep); } finally { SR.mute = false; }
    SR.last = { before, after: edText.value }; edText.scrollTop = keep;
  }
  // go on from just after the new text (it may itself contain the word)
  SR.list = srMatches(q);
  const nx = SR.list.findIndex(x => srWy() ? (x.line > m.line || (x.line === m.line && x.a >= m.a + rep.length)) : x.a >= m.a + rep.length);
  SR.i = nx < 0 ? (SR.list.length ? 0 : -1) : nx;
  srPaint(true); srR.focus();
}
function srReplaceAll() {
  const q = srQ.value, rep = srR.value; if (!q || !loaded.key) return;
  const n = srMatches(q).length; if (!n) { toast('見つかりませんでした'); return; }
  if (srWy()) {
    wyCommit();
    for (const div of [...pmEd.children]) {
      if (!div.textContent.includes(q)) continue;
      const md = wyInlineMd(div).split(q).join(rep); div.innerHTML = wyInline(md) || '<br>';
    }
    wyCommit(); pmTouched();
  } else {
    const before = edText.value, after = before.split(q).join(rep), keep = edText.scrollTop;
    // one step, so a single Ctrl+Z brings everything back
    SR.mute = true; try { edText.focus(); edText.select(); insertAtCaret(after); } finally { SR.mute = false; }
    SR.last = { before, after: edText.value };
    edText.setSelectionRange(0, 0); edText.scrollTop = keep;
  }
  toast(`${n}か所を置き換えました（Ctrl+Z で戻せます）`);
  srFind(false); srR.focus();
}
srQ.addEventListener('input', () => { SR.i = -1; srFind(true); });
srQ.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); srStep(e.shiftKey ? -1 : 1); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); srClose(); }
});
srR.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); if (e.ctrlKey || e.metaKey) srReplaceAll(); else srReplaceOne(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); srClose(); }
});
$('#srPrev').addEventListener('click', () => srStep(-1));
$('#srNext').addEventListener('click', () => srStep(1));
$('#srMore').addEventListener('click', () => { const on = $('#srRepRow').hidden; srShowRep(on); (on ? srR : srQ).focus(); });
$('#srOne').addEventListener('click', srReplaceOne);
$('#srAll').addEventListener('click', srReplaceAll);
$('#srClose').addEventListener('click', () => srClose());
srBar.querySelectorAll('button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
  const k = e.key.toLowerCase();
  if ((k === 'f' || k === 'h') && S.view === 'editor' && loaded.key) { e.preventDefault(); srOpen(k === 'h'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && SR.open && (document.activeElement === edText || document.activeElement === pmEd)) srClose(); });
window.addEventListener('resize', () => { if (SR.open) srPaint(false); });

// ---- small menus under the toolbar buttons ----
let openMenuEl = null;
function closeMenus() { if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; document.querySelectorAll('.pm-tools [aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false')); } }
function openMenu(btn, items, right) {
  const was = openMenuEl && openMenuEl.__btn === btn; closeMenus(); if (was) return;
  const m = document.createElement('div'); m.className = 'pm-menu' + (right ? ' right' : ''); m.setAttribute('role', 'menu');
  for (const it of items) {
    if (it === '-') { m.insertAdjacentHTML('beforeend', '<div class="sep"></div>'); continue; }
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.innerHTML = it.html;
    if (it.cls) b.className = it.cls;
    b.addEventListener('mousedown', e => e.preventDefault());
    b.addEventListener('click', () => { closeMenus(); it.run(); });
    m.appendChild(b);
  }
  // fixed to the window, so a toolbar that scrolls sideways (phone) does not cut the menu off
  const br = btn.getBoundingClientRect(); m.style.position = 'fixed'; m.style.top = (br.bottom + 4) + 'px'; m.style.left = br.left + 'px';
  document.body.appendChild(m); openMenuEl = m; m.__btn = btn; btn.setAttribute('aria-expanded', 'true');
  const r = m.getBoundingClientRect(); if (r.right > innerWidth - 8) m.style.left = Math.max(8, innerWidth - 8 - r.width) + 'px';
}
document.addEventListener('pointerdown', e => { if (openMenuEl && !e.target.closest('.pm-dd') && !e.target.closest('.pm-menu')) closeMenus(); });
window.addEventListener('resize', closeMenus); $('#pmTools').addEventListener('scroll', closeMenus);
if (IS_ANDROID) $('#pmSave').textContent = '保存';
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });
$('#pmTools').querySelectorAll('button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
$('#pmTools').querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => PM.wy ? wyHeading(Number(b.dataset.h)) : pmHeading(Number(b.dataset.h))));
$('#pmHMore').addEventListener('click', e => openMenu(e.currentTarget, [1, 2, 3, 4, 5, 6].map(n => ({ html: `<code>${'#'.repeat(n)}</code>見出し${n}`, run: () => PM.wy ? wyHeading(n) : pmHeading(n) })).concat(['-', { html: '<code>記号を外す</code>ふつうの行に戻す', run: () => PM.wy ? wyHeading(0) : pmHeading(0) }])));
$('#pmBullet').addEventListener('click', () => PM.wy ? wyBullet() : pmBullet());
$('#pmIn').addEventListener('click', () => PM.wy ? wyIndent(1) : pmIndent(1));
$('#pmOut').addEventListener('click', () => PM.wy ? wyIndent(-1) : pmIndent(-1));
$('#pmRule').addEventListener('click', () => { if (PM.on && loaded.key) { if (PM.wy) wyRule(); else insertBlock('---'); } });
$('#pmTags').addEventListener('click', e => openMenu(e.currentTarget, plotTags().map(t => ({ html: esc(t), run: () => { if (!loaded.key) return; if (PM.wy) { pmEd.focus(); document.execCommand('insertText', false, t); } else insertAtCaret(t); } })).concat(['-', { html: '<span class="sub">タグを編集…</span>', run: editTags }])));
$('#pmOut2').addEventListener('click', e => openMenu(e.currentTarget, [
  { html: '全文コピー', run: () => copyText(pmText()) },
  { html: 'mdで書き出す', run: async () => { try { if (await api.saveText(fileBase(PM.file) + '.md', pmText())) toast('書き出しました'); } catch (er) { fileErr(er, '書き出せませんでした'); } } },
  '-',
  { html: '箇条書きの空行を詰める', run: pmTidyBlank }
], true));
// UpNote puts a blank line wherever a list steps back out (bullet → blank → shallower bullet); take only those out
function tidyListBlanks(md) {
  const L = String(md).split('\n'), out = [], gone = [];
  const depth = l => { const m = /^([ \t]*)[-*+] /.exec(l); return m ? m[1].replace(/\t/g, '    ').length : -1; };
  for (let i = 0; i < L.length; i++) {
    if (L[i].trim() === '' && out.length) {
      let k = i; while (k < L.length && L[k].trim() === '') k++;
      const a = depth(out[out.length - 1]), b = k < L.length ? depth(L[k]) : -1;
      if (a >= 0 && b >= 0 && b < a) { for (let x = i; x < k; x++) gone.push(x); i = k - 1; continue; }
    }
    out.push(L[i]);
  }
  return { md: out.join('\n'), n: gone.length, gone };
}
function pmTidyBlank() {
  if (!PM.on || !loaded.key) return;
  const r = tidyListBlanks(pmText());
  if (!r.n) { toast('詰める空行はありませんでした'); return; }
  if (PM.wy) {
    wyCommit();
    const c = wyCaretGet(); const shift = ln => ln - r.gone.filter(x => x < ln).length;
    const keep = pmEd.scrollTop; wyRender(wyParse(r.md)); pmEd.scrollTop = keep;
    if (c) { pmEd.focus(); const fix = p => ({ line: Math.max(0, shift(p.line)), off: r.gone.includes(p.line) ? 0 : p.off }); wyCaretSet({ a: fix(c.a), b: fix(c.b) }); }
    wyCommit(); pmTouched();
  } else {
    const keep = edText.scrollTop, a = edText.selectionStart;
    const before = edText.value.slice(0, a).split('\n').length - 1, ln = before - r.gone.filter(x => x < before).length;
    edText.focus(); edText.setSelectionRange(0, edText.value.length); insertAtCaret(r.md);
    const pos = r.md.split('\n').slice(0, ln).reduce((s, l) => s + l.length + 1, 0); edText.setSelectionRange(pos, pos);
    holdScroll(keep);
  }
  toast(`空行を${r.n}か所詰めました` + (IS_ANDROID ? '' : '（元に戻すは Ctrl+Z）'));
}
function editTags() {
  openDlg(`<div class="dlg"><h3>タグを編集</h3><p class="note" style="margin:0">1行に1つ。上から順に「タグ ▾」に並びます。空にすると最初の6つに戻ります。</p><textarea class="input" id="tgList" rows="8" style="width:100%;font-family:var(--font-ui)">${esc(plotTags().join('\n'))}</textarea><div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="tgOk">保存</button></div></div>`, d => {
    d.querySelector('#tgOk').addEventListener('click', () => {
      const list = d.querySelector('#tgList').value.split('\n').map(x => x.trim()).filter(Boolean);
      P().settings.plotTags = list.length ? [...new Set(list)] : null; saveProgress(); closeDlg(); toast('タグを保存しました');
    });
  });
}

// ---- the 執筆 tab: right-click (long-press on the phone) to choose 本文 or プロット ----
let tabCtxEl = null;
function closeTabCtx() { if (tabCtxEl) { tabCtxEl.remove(); tabCtxEl = null; } }
function showTabCtx(btn) {
  closeTabCtx();
  const wid = PM.on ? PM.wid : (S.curWork || S.openWork);
  const w = workById(wid), ci = chapterInfo();
  const chName = ci && ci.idx >= 0 ? ci.chs[ci.idx].title : '';
  const plotName = w ? (w.plot && w.plot.key ? w.plot.key + '.md' : `「${w.title}プロット.md」を新しく作ります`) : '';
  const m = document.createElement('div'); m.className = 'tab-ctx'; m.setAttribute('role', 'menu');
  m.innerHTML = `<button type="button" data-k="novel" aria-current="${!PM.on}">本文を書く<small>${chName ? esc(chName) : '書斎で章を選びます'}</small></button>`
    + `<button type="button" data-k="plot" aria-current="${PM.on}" ${w ? '' : 'disabled'}>プロットを書く<small>${w ? esc(plotName) : '書斎で作品を開くと選べます'}</small></button>`;
  m.style.visibility = 'hidden'; document.body.appendChild(m); tabCtxEl = m;
  m.querySelector('[data-k=novel]').addEventListener('click', () => { if (PM.on) pmExit(); else { closeTabCtx(); setView('editor'); } });
  m.querySelector('[data-k=plot]').addEventListener('click', () => pmEnter(wid));
  // the phone has no Ctrl+F: search lives in this menu there
  if (IS_ANDROID) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.k = 'search'; b.innerHTML = '検索・置き換え<small>開いている章（またはプロット）の中を探します</small>';
    b.disabled = !loaded.key || S.view !== 'editor'; m.appendChild(b);
    b.addEventListener('click', () => { closeTabCtx(); srOpen(false); });
  }
  // v1.1.9 (measured after every item is in): on the phone the tabs are a bottom bar, so the menu opens above the tab when there is no room below
  const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  let top = r.bottom + 4; if (top + mh > innerHeight - 8) top = Math.max(8, r.top - mh - 4);
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.left)) + 'px'; m.style.top = top + 'px'; m.style.visibility = '';
}
{
  const tab = document.querySelector('nav.tabs button[data-view="editor"]');
  if (tab) {
    // v1.1.9: a real Android long-press starts selecting the word and sends pointercancel before our timer ends,
    // so the label is unselectable (CSS + selectstart) and a cancel after a long-enough hold counts as the long-press
    let lp = null, fired = false, t0 = 0, sx = 0, sy = 0;
    const stop = () => { clearTimeout(lp); lp = null; };
    const fire = () => {
      stop(); if (fired) return; fired = true;
      try { navigator.vibrate && navigator.vibrate(15); } catch (er) {}
      try { getSelection().removeAllRanges(); } catch (er) {}
      showTabCtx(tab);
    };
    tab.addEventListener('contextmenu', e => { e.preventDefault(); if (lp) fire(); else if (!fired) showTabCtx(tab); });
    tab.addEventListener('selectstart', e => e.preventDefault());
    tab.addEventListener('pointerdown', e => { fired = false; stop(); if (e.pointerType === 'mouse') return; t0 = Date.now(); sx = e.clientX; sy = e.clientY; lp = setTimeout(fire, 450); });
    tab.addEventListener('pointermove', e => { if (lp && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) stop(); });
    tab.addEventListener('pointercancel', () => { if (lp && Date.now() - t0 >= 300) fire(); else stop(); });
    ['pointerup', 'pointerleave'].forEach(t => tab.addEventListener(t, stop));
    tab.addEventListener('click', e => { if (fired) { fired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  document.addEventListener('pointerdown', e => { if (tabCtxEl && !e.target.closest('.tab-ctx')) closeTabCtx(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTabCtx(); });
}


/* ---------- chapter notes and the plot (PC: left of the writing column; phone: tabs under the text box) ---------- */
const sideTabs = $('#sideTabs'), sidePanel = $('#sidePanel'), memoEd = $('#memoEd'), plotView = $('#plotView');
S.side = IS_ANDROID ? null : lsGet('ss.side', null);
if (IS_ANDROID) { const pw = $('.paper-wrap'); pw.appendChild(sideTabs); pw.appendChild(sidePanel); }
try { document.execCommand('defaultParagraphSeparator', false, 'div'); } catch (e) {}
const memo = { key: null, dirty: false, t: null };
/* 1.2.15（小松竹さんの要望）: メモは「この話」（章ごと）と「作品共通」（どの話から開いても同じ）の2枚。
   作品共通のメモは章ごとのメモと同じファイル（memo/<作品>.json）に、章のファイル名と重ならない名前 WORK_MEMO で入れる
   （章は .md / .txt で終わるので重ならない）。そのため引き継ぎファイル・自動同期・作品の改名で、章のメモと同じように運ばれる。
   どちらを開くかは端末ごとに覚える（最後に見ていた方）。 */
const WORK_MEMO = '_作品共通';
S.memoScope = lsGet('ss.memoScope', 'ch') === 'work' ? 'work' : 'ch';
const imgCache = new Map();
const setSpNote = t => { $('#spNote').textContent = t; };
const dateLabel = ms => { const d = new Date(ms); return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${pad(d.getMinutes())}`; };
function layoutSide() {
  const on = S.view === 'editor' && !$('#edBody').hidden && !PM.on;
  sideTabs.hidden = !on; sidePanel.hidden = !on || !S.side;
  if (!on || IS_ANDROID) return;
  const head = $('.ed-head').getBoundingClientRect(), stat = $('.ed-status').getBoundingClientRect(), col = $('main.wrap').getBoundingClientRect();
  sideTabs.style.top = (head.top + 30) + 'px';
  if (!S.side) return;
  // fits in the empty space left of the writing column; in a narrow window it lies over the text instead
  const room = col.left + 16 - 34 - 22;
  sidePanel.classList.toggle('over', room < 240);
  Object.assign(sidePanel.style, { top: head.top + 'px', height: Math.max(200, stat.bottom - head.top) + 'px', width: (room < 240 ? Math.min(360, innerWidth - 60) : Math.min(440, room)) + 'px' });
}
async function sideRender() {
  layoutSide();
  sideTabs.querySelectorAll('[data-side]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.side === S.side)));
  const ci = chapterInfo(); if (!S.side || !ci || ci.idx < 0) return;
  const isMemo = S.side === 'memo';
  memoEd.hidden = !isMemo; plotView.hidden = isMemo; $('#spPick').hidden = !isMemo || !api.listImages;
  if (isMemo) {
    const wk = S.memoScope === 'work';
    $('#spTitle').innerHTML = `<span class="memo-seg" role="group" aria-label="メモの種類"><button type="button" data-scope="ch" aria-pressed="${!wk}">この話</button><button type="button" data-scope="work" aria-pressed="${wk}">作品共通</button></span>`;
    $('#spTitle').title = wk ? `「${ci.w.title}」のどの話から開いても同じメモ` : `「${ci.chs[ci.idx].title}」だけのメモ`;
    $('#spFoot').textContent = (wk ? 'どの話から開いても同じメモ' : 'この話だけのメモ') + '・自動で保存' + (api.saveImage ? '　画像は Ctrl+V でも貼れます' : '');
    if (!memo.dirty) setSpNote('');
    await memoLoad();
  } else {
    $('#spTitle').innerHTML = `<b>${esc(ci.w.title)}</b> のプロット`; setSpNote('見るだけ');
    await plotLoad(ci.w);
  }
}
sideTabs.querySelectorAll('[data-side]').forEach(b => {
  b.addEventListener('mousedown', e => e.preventDefault());
  b.addEventListener('click', () => {
    S.side = S.side === b.dataset.side ? null : b.dataset.side; if (!IS_ANDROID) lsSet('ss.side', S.side);
    if (S.side !== 'memo') { memoSave(); closePicker(); }
    if (IS_ANDROID && S.side) edText.blur();   // the keyboard and the notes never share the screen on a phone
    sideRender();
  });
});
$('#spClose').addEventListener('click', () => { S.side = null; memoSave(); sideRender(); });
$('#spTitle').addEventListener('mousedown', e => { if (e.target.closest('[data-scope]')) e.preventDefault(); });
$('#spTitle').addEventListener('click', async e => {
  const b = e.target.closest('[data-scope]'); if (!b || b.dataset.scope === S.memoScope) return;
  await memoSave(); S.memoScope = b.dataset.scope; lsSet('ss.memoScope', S.memoScope); setSpNote(''); sideRender();
});
// phone: going back to the text closes the notes; writing a note opens it over the whole text box
const backToText = () => { if (IS_ANDROID && S.side) { S.side = null; memoSave(); closePicker(); sideRender(); } };
edText.addEventListener('focus', backToText); edText.addEventListener('pointerdown', backToText);
memoEd.addEventListener('focus', () => sidePanel.classList.add('typing'));
memoEd.addEventListener('blur', () => { sidePanel.classList.remove('typing'); memoSave(); });

// A note is plain text; a line "![](path)" is a picture from the work folder. On screen each line is a <div>.
function memoLine(text) { const d = document.createElement('div'); if (text) d.textContent = text; else d.appendChild(document.createElement('br')); return d; }
function loadImg(wid, rel) { const k = wid + '/' + rel; if (!imgCache.has(k)) imgCache.set(k, api.readImage(wid, rel).catch(e => { imgCache.delete(k); throw e; })); return imgCache.get(k); }
function memoImgEl(rel) {
  const box = document.createElement('div'); box.className = 'mimg'; box.contentEditable = 'false'; box.dataset.src = rel;
  if (api.readImage) {
    box.innerHTML = '<img alt=""><button class="mx" type="button" title="この画像をメモから外す（ファイルは消えません）" aria-label="画像を外す">×</button>';
    const img = box.querySelector('img'); img.title = rel + '　ダブルクリックで画像ソフトで開きます';
    loadImg(S.curWork, rel).then(u => { img.src = u; }).catch(() => { box.classList.add('missing'); img.remove(); box.insertAdjacentHTML('afterbegin', `<span class="ph">画像が見つかりません：${esc(rel)}</span>`); });
  } else box.innerHTML = `<span class="ph">画像：${esc(rel.split('/').pop())}（PCで見られます）</span>`;
  return box;
}
function memoRender(text) {
  memoEd.textContent = '';
  for (const l of String(text || '').split('\n')) { const m = l.match(/^!\[[^\]]*\]\((.+)\)$/); memoEd.appendChild(m ? memoImgEl(m[1]) : memoLine(l)); }
  if (!memoEd.lastChild || memoEd.lastChild.classList.contains('mimg')) memoEd.appendChild(memoLine(''));
}
function memoText() {
  const lines = []; let buf = null;
  const flush = () => { if (buf !== null) { lines.push(buf); buf = null; } };
  const inline = el => { let s = ''; const kids = [...el.childNodes]; kids.forEach((n, i) => { if (n.nodeType === 3) s += n.data; else if (n.nodeName === 'BR') { if (i < kids.length - 1) s += '\n'; } else if (n.classList && n.classList.contains('mimg')) s += '\n![](' + n.dataset.src + ')\n'; else s += inline(n); }); return s; };
  for (const n of memoEd.childNodes) {
    if (n.nodeType === 3) { buf = (buf ?? '') + n.data; continue; }
    if (n.nodeName === 'BR') { lines.push(buf ?? ''); buf = null; continue; }
    if (n.classList && n.classList.contains('mimg')) { flush(); lines.push('![](' + n.dataset.src + ')'); continue; }
    if (n.nodeName === 'DIV' || n.nodeName === 'P') { flush(); lines.push(inline(n)); continue; }
    buf = (buf ?? '') + inline(n);
  }
  flush();
  return lines.join('\n').replace(/\u00a0/g, ' ').replace(/\s+$/, '');
}
async function memoLoad() {
  const cid = S.memoScope === 'work' ? WORK_MEMO : S.curCh;
  const key = S.curWork && S.curCh ? S.curWork + '/' + cid : null;
  if (memo.key === key) return;
  await memoSave();
  memo.key = key; memo.dirty = false; memoEd.textContent = '';
  if (!key) return;
  try { const r = await api.readMemo(S.curWork, cid); if (memo.key === key) memoRender(r.text); }
  catch (e) { if (memo.key === key) memoRender(''); }
}
function memoSave() {
  clearTimeout(memo.t);
  if (!memo.dirty || !memo.key) return chains.get('memo') || Promise.resolve();
  const i = memo.key.indexOf('/'); const wid = memo.key.slice(0, i), cid = memo.key.slice(i + 1);
  const text = memoText(); memo.dirty = false; setSpNote('保存中…');
  return serial('memo', () => api.writeMemo(wid, cid, text)).then(() => { if (!memo.dirty && S.side === 'memo') setSpNote('保存済み'); })
    .catch(() => { memo.dirty = true; setSpNote('保存できませんでした'); memo.t = setTimeout(memoSave, 5000); });
}
memoEd.addEventListener('input', () => {
  if (!memo.key) return;
  if (!memoEd.firstChild) memoEd.appendChild(memoLine(''));
  memo.dirty = true; setSpNote('未保存'); clearTimeout(memo.t); memo.t = setTimeout(memoSave, 900);
});
memoEd.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); memoSave(); } });
memoEd.addEventListener('click', e => { const x = e.target.closest('.mx'); if (!x) return; e.preventDefault(); x.closest('.mimg').remove(); memo.dirty = true; memoSave(); });
memoEd.addEventListener('dblclick', e => {
  const box = e.target.closest('.mimg'); if (!box || !api.openImage || box.classList.contains('missing')) return;
  api.openImage(S.curWork, box.dataset.src).catch(() => toast('画像を開けませんでした'));
});
const blobB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
memoEd.addEventListener('paste', async e => {
  const items = [...((e.clipboardData && e.clipboardData.items) || [])];
  const it = items.find(i => i.kind === 'file' && /^image\//.test(i.type));
  if (it) {
    e.preventDefault();
    if (!api.saveImage) { toast('画像はPC版で貼り付けられます'); return; }
    const f = it.getAsFile(); const ext = ((f.type.split('/')[1] || 'png').replace('jpeg', 'jpg'));
    try { const rel = await api.saveImage(S.curWork, await blobB64(f), ext); memoInsertImage(rel); toast('作品フォルダに「' + rel + '」として保存しました'); }
    catch (err) { fileErr(err, '画像を保存できませんでした'); }
    return;
  }
  const text = e.clipboardData && e.clipboardData.getData('text/plain');
  if (text) { e.preventDefault(); document.execCommand('insertText', false, text); }
});
let memoRange = null;
document.addEventListener('selectionchange', () => { const sel = getSelection(); if (sel.rangeCount && memoEd.contains(sel.anchorNode)) memoRange = sel.getRangeAt(0).cloneRange(); });
// a picture goes on its own line, below the line the caret was on
function memoInsertImage(rel) {
  let block = null;
  if (memoRange && memoEd.contains(memoRange.startContainer)) {
    block = memoRange.startContainer === memoEd ? memoEd.childNodes[Math.max(0, memoRange.startOffset - 1)] : memoRange.startContainer;
    while (block && block.parentNode !== memoEd) block = block.parentNode;
  }
  const el = memoImgEl(rel), after = memoLine('');
  if (block) block.after(el); else memoEd.appendChild(el);
  el.after(after);
  memoEd.focus();
  const r = document.createRange(); r.setStart(after, 0); r.collapse(true); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  memo.dirty = true; memoSave();
}
// 資料呼び出し: pictures in the work folder and its sub-folders (shown in place, never copied)
$('#spPick').addEventListener('mousedown', e => e.preventDefault());
$('#spPick').addEventListener('click', openPicker);
function closePicker() { const p = $('#imgPop'); if (p) p.remove(); }
document.addEventListener('mousedown', e => { const p = $('#imgPop'); if (p && !p.contains(e.target) && !e.target.closest('#spPick')) closePicker(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePicker(); });
async function openPicker() {
  if ($('#imgPop')) { closePicker(); return; }
  const wid = S.curWork; if (!wid || !api.listImages) return;
  const pop = document.createElement('div'); pop.className = 'img-pop'; pop.id = 'imgPop';
  pop.innerHTML = '<p class="muted small" style="margin:4px">画像を探しています…</p>'; document.body.appendChild(pop);
  const b = $('#spPick').getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(b.left, innerWidth - 348)) + 'px'; pop.style.top = (b.bottom + 6) + 'px';
  let list = []; try { list = await api.listImages(wid); } catch (e) {}
  if (!document.body.contains(pop)) return;
  const groups = new Map(); for (const it of list) { const g = it.folder || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(it); }
  pop.innerHTML = (list.length ? [...groups].map(([g, items]) => `<div class="grp">${g ? esc(g) + ' ›' : '作品フォルダ'}</div><div class="grid">${items.map(it => `<button type="button" class="th" data-rel="${esc(it.rel)}" title="${esc(it.rel)}"><span>${esc(it.name)}</span></button>`).join('')}</div>`).join('')
    : '<p class="muted small" style="margin:4px 2px 10px">作品フォルダに画像がありません。地図などの画像を作品フォルダ（その中のフォルダでもかまいません）に入れると、ここに並びます。</p>')
    + `<p class="note" style="margin:0 0 8px">画像はコピーせず、作品フォルダのものをそのまま表示します。</p><div class="row"><button type="button" class="btn sm ghost" id="ipFolder">フォルダを開く</button><span class="spacer"></span><button type="button" class="btn sm gold" id="ipGo" disabled>入れる</button></div>`;
  let pick = null;
  const go = () => { if (!pick) return; closePicker(); memoInsertImage(pick); };
  pop.querySelectorAll('.th').forEach(t => {
    loadImg(wid, t.dataset.rel).then(u => { t.style.backgroundImage = `url("${u}")`; }).catch(() => t.classList.add('bad'));
    t.addEventListener('click', () => { pop.querySelectorAll('.th').forEach(x => x.classList.toggle('on', x === t)); pick = t.dataset.rel; $('#ipGo').disabled = false; });
    t.addEventListener('dblclick', () => { pick = t.dataset.rel; go(); });
  });
  $('#ipGo').onclick = go; $('#ipFolder').onclick = () => api.openFolder(wid);
}
// the plot, shown read-only
function plotHTML(text) { let hn = 0; return String(text || '').replace(/\r/g, '').split('\n').map(l => { const h = l.match(/^(#{1,6})\s+(.+)/); return h ? `<h4 class="pv-h${h[1].length}" data-hi="${hn++}">${esc(h[2])}</h4>` : esc(l) + '\n'; }).join('').replace(/\n(<h4)/g, '$1'); }
async function getPlot(wid) {
  const st = P().settings;
  const info = await api.plotInfo(wid, { clean: !!st.plotClean, folder: st.plotFolder });
  if (info && info.cleaned) { toast(`新しいプロットに切り替えて、古い版を${info.cleaned}つごみ箱に入れました`); refreshWorks(); }
  return info;
}
async function plotLoad(w) {
  if (!w.plot) {
    plotView.innerHTML = `<p class="muted" style="margin-top:0">この作品にはまだプロットがありません。</p>` + (api.plotCandidates ? '<p class="muted small">作品ページの「プロット」で、作品フォルダの中のファイルを選べます。</p><button class="btn sm" id="pvGo">作品ページへ</button>' : '<p class="muted small">プロットはPC版の作品ページで選べます。引き継ぎファイルで一緒に届きます。</p>');
    $('#spFoot').textContent = ''; const g = $('#pvGo'); if (g) g.onclick = async () => { await saveChapter(); openWork(w.id); };
    return;
  }
  let info = null; try { info = await getPlot(w.id); } catch (e) {}
  const ci = chapterInfo(); if (S.side !== 'plot' || !ci || ci.w.id !== w.id) return;
  if (!info || info.missing) { plotView.innerHTML = '<p class="muted" style="margin-top:0">プロットのファイルが見つかりません。作品ページで選び直してください。</p>'; $('#spFoot').textContent = ''; return; }
  plotView.innerHTML = plotHTML(info.text);
  // jump to a heading (the list follows the plot's own heading levels)
  const hs = [...String(info.text || '').replace(/\r/g, '').matchAll(/^(#{1,6})\s+(.+)$/gm)];
  if (hs.length > 1) {
    const bar = document.createElement('div'); bar.className = 'pv-jump';
    const minL = Math.min(...hs.map(h => h[1].length));
    bar.innerHTML = `<select aria-label="見出しへ移動"><option value="">見出しへ移動…</option>${hs.map((h, i) => `<option value="${i}">${'　'.repeat(h[1].length - minL)}${esc(h[2].slice(0, 40))}</option>`).join('')}</select>`;
    plotView.prepend(bar);
    const sel = bar.querySelector('select');
    sel.addEventListener('change', () => {
      const el = plotView.querySelector(`[data-hi="${sel.value}"]`);
      if (el) plotView.scrollTop = el.offsetTop - bar.offsetHeight - 6;
      sel.value = '';
    });
  }
  $('#spFoot').innerHTML = `<span class="pf-name">${esc(info.file.split('/').pop())}</span><span class="spacer"></span><span>${info.fromPc ? 'PCから引き継いだ版' : dateLabel(info.mtime) + 'に保存'}</span>`;
}

// v1.1.33：開いている章が外で新しくなっていたら、書きかけがないときだけ読み込み直す
async function checkOpen(msg) {
  if (S.view !== 'editor' || PM.on || dirty || !loaded.key) return;
  const ci = chapterInfo(); if (!ci || ci.idx < 0) return;
  const ch = ci.chs[ci.idx]; const key = ci.w.id + '/' + ch.id; if (loaded.key !== key) return;
  let r; try { r = await api.readChapter(ci.w.id, ch.id); } catch (e) { return; }
  if (dirty || loaded.key !== key || Math.abs(r.mtime - loaded.mtime) <= 1) return;
  loaded.mtime = r.mtime; if (r.text === edText.value) return;
  const pos = Math.min(edText.selectionStart, r.text.length), top = edText.scrollTop;
  edText.value = r.text; baseLen = countChars(r.text); setCount(); sucBase();
  if (document.activeElement === edText) edText.setSelectionRange(pos, pos); edText.scrollTop = top;
  toast(msg || 'ほかの端末で書かれた新しい版を読み込みました');
}
// PC：Gドライブがスマホの書いた章を書き換えたとき（窓を開いたままでも気づくように）
if (!IS_ANDROID) setInterval(() => { if (document.visibilityState === 'visible') { checkOpen('ドライブで新しくなっていたので読み込み直しました'); absorbDevices(); } }, 20000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') writeDevCopy(true); });
// スマホ：自動同期（sync-engine.js）が終わったとき
window.addEventListener('shobo:sync', async e => {
  const d = e.detail || {}, r = d.rep;
  if (S.view === 'settings') renderDrive();
  if (d.err && d.lost) {
    // 1.2.0：ログインが切れたら、一度だけ知らせて、その場でログインし直せるようにする（あとは設定の欄に出したまま）
    if (d.newlyLost || d.reason === 'button') {
      if (!dlg.open) { if (await confirmDlg('ドライブのログインが切れました', 'もう一度ログインすると、また自動でそろえます。そろえられない間に書いたものは、このスマホに残っています。', 'もう一度ログイン', 'gold', 'あとで')) dvRelogin(); }
      else toast('ドライブのログインが切れました。設定からもう一度ログインしてください', 6000);
    }
    return;
  }
  if (d.err) { if (d.reason === 'button' || d.reason === 'first') toast('そろえられませんでした：' + ((d.err && d.err.message) || ''), 6000); return; }
  if (!r) return;
  if (r.progress) await absorbDevices();
  if (r.local.length) { await refreshWorks(); await checkOpen(); if (S.view === 'editor') renderEditor(); }
  if (r.conflicts.length) {
    const li = r.conflicts.map(c => `<li>「${esc(c.work)}」の「${esc(c.name.replace(/\.(md|txt)$/i, ''))}」→ もう片方を「${esc(c.copy.replace(/\.(md|txt)$/i, ''))}」として残しました</li>`).join('');
    if (!dlg.open) openDlg(`<div class="dlg"><h3>両方で書き換えられた章があります</h3><p class="note">スマホとドライブ（PC）の両方で書き換えられていたので、二つとも残しました。あとから保存された方が元の名前です。見比べて、いらない方を消してください。</p><ul class="sy-cf">${li}</ul><div class="row"><span class="spacer"></span><button class="btn gold" data-close>わかった</button></div></div>`);
    else toast('両方で書き換えられた章を二つ残しました（' + r.conflicts.length + '章）', 6000);
  } else if (d.reason === 'button' || d.reason === 'first') {
    const n = r.down.length + r.up.length + r.goneLocal.length + r.goneRemote.length;
    toast(n ? `そろえました（受け取り ${r.down.length}・送り ${r.up.length}${r.goneLocal.length + r.goneRemote.length ? '・ゴミ箱へ ' + (r.goneLocal.length + r.goneRemote.length) : ''}）` : 'そろっています（変わったところはありません）');
  }
});
api.onFocus(async () => {
  await absorbDevices();
  await refreshWorks();
  if (S.view !== 'editor') return;
  const ci = chapterInfo();
  if (!ci || ci.idx < 0) { renderEditor(); return; }
  const ch = ci.chs[ci.idx];
  if (!dirty && loaded.key === ci.w.id + '/' + ch.id && Math.abs(ch.mtime - loaded.mtime) > 1) {
    try { const r = await api.readChapter(ci.w.id, ch.id); edText.value = r.text; loaded.mtime = r.mtime; baseLen = countChars(r.text); setCount(); sucBase(); toast('ファイルが外で更新されていたので読み込み直しました'); } catch (e) {}
  }
  renderEditor();
});
api.onBeforeClose(async () => {
  if (PM.on && PM.dirty) {
    if (api.closeHold) api.closeHold();
    const r = await choiceDlg('保存していない変更があります', 'プロットの変更がまだ保存されていません。', [['save', '保存して閉じる', 'gold'], ['drop', '保存せずに閉じる', 'danger'], ['cancel', 'やめる', 'ghost']]);
    if (r === 'cancel') return;
    if (r === 'save' && !await pmSave()) return;
    if (r === 'drop') lsSet(pmDraftKey(PM.wid), null);
  }
  try { zoneEnd(); await saveChapter(); await memoSave(); await saveProgress(true); } catch (e) {} api.closeReady(); });


/* ---------- caret sparkles ---------- */
// Measure the caret with a hidden mirror of the textarea, then burst particles on a canvas laid over it.
const fxCanvas = $('#fxCanvas'), fxCtx = fxCanvas.getContext('2d');
const mirror = document.createElement('div'); mirror.setAttribute('aria-hidden', 'true'); document.body.appendChild(mirror);
const MIRROR_PROPS = ['boxSizing', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'fontStyle', 'fontVariant', 'fontWeight', 'fontStretch', 'fontSize', 'lineHeight', 'fontFamily', 'textAlign', 'textIndent', 'letterSpacing', 'wordSpacing', 'tabSize', 'fontFeatureSettings', 'fontKerning'];
function caretPoint(at) {
  const cs = getComputedStyle(edText); const st = mirror.style;
  for (const p of MIRROR_PROPS) st[p] = cs[p];
  st.position = 'absolute'; st.visibility = 'hidden'; st.left = '-99999px'; st.top = '0'; st.whiteSpace = 'pre-wrap'; st.overflowWrap = 'break-word'; st.wordBreak = cs.wordBreak; st.overflow = 'hidden'; st.height = 'auto'; st.borderStyle = 'solid';
  const bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
  st.width = (edText.clientWidth + bl + br) + 'px';
  const pos = at == null ? edText.selectionEnd : at;
  mirror.textContent = edText.value.slice(0, pos);
  const mark = document.createElement('span'); mark.textContent = '​'; mirror.appendChild(mark);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.9;
  return { x: mark.offsetLeft + bl - edText.scrollLeft, y: mark.offsetTop + bt - edText.scrollTop + lh * 0.55 };
}
function fitFx() {
  const dpr = window.devicePixelRatio || 1; const w = edText.offsetWidth, h = edText.offsetHeight;
  if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
    fxCanvas.width = Math.round(w * dpr); fxCanvas.height = Math.round(h * dpr); fxCanvas.style.width = w + 'px'; fxCanvas.style.height = h + 'px';
  }
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(() => { requestAnimationFrame(fitPad); fitFx(); }).observe(edText, { box: 'border-box' });   // border-box：下の余白を変えても知らせが繰り返されないように
// 1.2.11（PC）: 最後の行まで書いても、下に余白を残してスクロールできるようにする。打っているあいだは、キャレットの下に窓の下端まで KEEP_PX だけ空ける
// （キャレットが欄の一番下にあると、日本語入力の予測変換の窓が上に出て火花を隠してしまうため。鱗雲さんの要望。窓は候補5つで約290px。
//  鱗雲さんがデモで試して 240px で足りた）。割合でなくピクセルで決めるのは、文字の大きさや窓の大きさが変わっても窓の出る場所が変わらないように。
//  とても小さい窓では、キャレットを欄の上から3割より上には上げない。スマホはキーボードの上に候補が出るので今まで通り。
const KEEP_PX = 240;
function keepLim() { const top = edText.getBoundingClientRect().top; return Math.max(edText.clientHeight * 0.3, Math.min(edText.clientHeight - 30, window.innerHeight - top - KEEP_PX)); }
function fitPad() { if (IS_ANDROID || !edText.offsetParent) return; const pb = Math.max(40, Math.round(edText.clientHeight - keepLim())) + 'px'; if (edText.style.paddingBottom !== pb) edText.style.paddingBottom = pb; }
window.addEventListener('resize', () => fitPad());
let keepQ = false;
function keepSoon() { if (IS_ANDROID || keepQ) return; keepQ = true; requestAnimationFrame(() => { keepQ = false; try { fitPad(); keepCaret(); } catch (e) {} }); }
function keepCaret() {
  if (IS_ANDROID || PM.on || document.activeElement !== edText) return;
  const lim = keepLim(), y = caretPoint().y;
  if (y > lim) edText.scrollTop += Math.round(y - lim);
}
/* 1.2.15（ウェブ版・小松竹さんの報告）: iPhone の Safari は、キーボードが出て本文欄が縮んだときも、打っているときも、
   欄の中身をキャレットに合わせて動かしてくれない（ページの方を動かそうとするが、執筆画面ではページを上に留めているため）。
   打った字・場面転換のあとの行が欄の下の縁に隠れるので、キャレットの行が下の縁から半行あけて見えるように、こちらで欄を動かす。 */
let phKeepQ = false;
function phoneKeep(downOnly, reveal) {
  if (!IS_WEB || PM.on || document.activeElement !== edText || edText.selectionStart !== edText.selectionEnd) return;
  try {
    const lh = parseFloat(getComputedStyle(edText).lineHeight) || 28, p = caretPoint();
    const top = p.y - lh * 0.55, bot = top + lh, room = edText.clientHeight;
    if (room < lh * 2) return;
    if (bot + lh * 0.5 > room) {
      const s = edText.selectionStart; dg(`書房が動かす${reveal ? '(K)' : ''} 行${Math.round(top)}〜${Math.round(bot)}`);
      // 1.2.18: 後ろに字がない（いちばん最後で書いている）ときは、章を開いた直後と同じく一番下まで（iPhone でも効いていたやり方）
      if (reveal && !/\S/.test(edText.value.slice(s))) edText.scrollTop = edText.scrollHeight;
      else edText.scrollTop += Math.ceil(bot + lh * 0.5 - room);
      if (reveal) phoneNudge(s);
    }
    else if (top < 2 && !downOnly) edText.scrollTop -= Math.ceil(2 - top);
  } catch (e) {}
}
/* 1.2.19（調査用・一時的）: iPhone で「キーボードを2回目に出すと、書いていた行が置いていかれる」が 1.2.15〜18 の直しで直らないので、
   推測をやめて、iPhone の中で起きていることを執筆画面の上に記録して見せてもらう。設定の「このアプリについて」の「画面のずれの調査」でオン（ウェブ版だけ）。
   記録：本文欄に入る・出る、キーボード（visualViewport）の高さとずれ、ページのずれ、欄の位置（scrollTop）の変化、書房が動かしたこと、
   キャレットの計算（写し鏡の計算と実際の欄の高さが合っているか）。「コピー」で文字としてコピーできる。直ったら外す。 */
const DIAG = { on: IS_WEB && lsGet('ss.diag', false) === true, t0: performance.now(), lines: [], el: null, lastSt: -1, lastStT: 0 };
function dgState() { try { return ` | st${Math.round(edText.scrollTop)}/${edText.scrollHeight} ch${edText.clientHeight} vv${Math.round(visualViewport.height)}+${Math.round(visualViewport.offsetTop)} iH${innerHeight} pY${Math.round(scrollY)} c${edText.selectionStart}`; } catch (e) { return ''; } }
function dg(msg) {
  if (!DIAG.on) return;
  DIAG.lines.push(((performance.now() - DIAG.t0) / 1000).toFixed(2) + ' ' + msg + dgState());
  if (DIAG.lines.length > 80) DIAG.lines.shift();
  dgRender();
}
function dgRender() {
  if (!DIAG.on) { if (DIAG.el) { DIAG.el.remove(); DIAG.el = null; } return; }
  if (!DIAG.el) {
    const d = document.createElement('div'); d.id = 'diag';
    d.innerHTML = '<div class="dg-b"><button type="button" data-k="copy">コピー</button><button type="button" data-k="clear">消す</button><button type="button" data-k="mark">印</button><button type="button" data-k="off">終わる</button></div><pre></pre>';
    d.addEventListener('mousedown', e => e.preventDefault());
    d.addEventListener('click', async e => {
      const k = e.target.dataset && e.target.dataset.k; if (!k) return;
      if (k === 'copy') { const t = '蛇喰鷲書房 ' + ($('#sVer').textContent || '') + '\n' + navigator.userAgent + '\n' + DIAG.lines.join('\n'); try { await navigator.clipboard.writeText(t); toast('記録をコピーしました。LINE などに貼り付けて送ってください'); } catch (er) { try { await api.copy(t); toast('記録をコピーしました'); } catch (er2) { toast('コピーできませんでした'); } } }
      else if (k === 'clear') { DIAG.lines = []; DIAG.t0 = performance.now(); dgRender(); }
      else if (k === 'mark') dg('―――― 印 ――――');
      else if (k === 'off') { DIAG.on = false; lsSet('ss.diag', false); const c = $('#sDiag'); if (c) c.checked = false; dgRender(); }
    });
    document.body.appendChild(d); DIAG.el = d;
  }
  DIAG.el.querySelector('pre').textContent = DIAG.lines.slice(-9).join('\n');
}
function dgMirror(tag) {   // 写し鏡で測った「最後の字の下」と、本物の欄の中身の高さ（scrollHeight − 下の余白）を比べる。ずれていればキャレットの計算がずれている
  if (!DIAG.on) return;
  try { const cs = getComputedStyle(edText), lh = parseFloat(cs.lineHeight) || 28, end = caretPoint(edText.value.length).y + edText.scrollTop + lh * 0.45, real = edText.scrollHeight - (parseFloat(cs.paddingBottom) || 0);
    dg(`${tag} 鏡:最後の行の下${Math.round(end)} 本物${real} 差${Math.round(real - end)}（1行${Math.round(lh)}） 幅${edText.clientWidth}`); } catch (e) { dg(tag + ' 鏡:測れない ' + e.message); }
}
if (IS_WEB) {
  const row = $('#sDiagRow'), cb = $('#sDiag');
  if (row && cb) { row.hidden = false; cb.checked = DIAG.on; cb.addEventListener('change', () => { DIAG.on = cb.checked; lsSet('ss.diag', DIAG.on); if (DIAG.on) { DIAG.t0 = performance.now(); dg('調査オン'); } else dgRender(); }); }
  if (DIAG.on) setTimeout(() => dg('起動'), 500);
  edText.addEventListener('focus', () => { dg('▶本文欄に入った'); setTimeout(() => dgMirror('入って0.8秒'), 800); });
  edText.addEventListener('blur', () => dg('■本文欄から出た'));
  edText.addEventListener('scroll', () => { if (!DIAG.on) return; const st = Math.round(edText.scrollTop), now = performance.now(); if (Math.abs(st - DIAG.lastSt) < 3 || now - DIAG.lastStT < 60) return; DIAG.lastSt = st; DIAG.lastStT = now; dg('欄が動いた'); });
  edText.addEventListener('input', e => dg('打った ' + (e.inputType || '')));
  if (window.visualViewport) { visualViewport.addEventListener('resize', () => dg('キーボード高さ変化')); visualViewport.addEventListener('scroll', () => dg('画面ずれ')); }
}

/* 1.2.18（小松竹さん：1.2.17 でも、キーボードを2回目に出すと4行ほど置いていかれる。章を開き直すと1回目はまた直る）:
   1回目に効くのは、章を開いた直後の仕組み（caretToEnd）が「キャレットを置き直す」から、と見立てた。iPhone の Safari は、
   こちらが欄の位置（scrollTop）を書き換えても、キーボードが出たあとに自分で戻してしまうが、キャレットを置き直したときは
   その時点の欄の大きさでキャレットが見えるところまで欄を動かす。そこで、キーボードのあとにキャレットの行が隠れていたら、
   キャレットを1字前に置いてから次の描画で元の所に戻す（目には見えない）。変換中（日本語入力の下線があるとき）はしない。1回の入りで3回まで。 */
let phComposing = false, phNudges = 0;
function phoneNudge(s) {
  if (phComposing || phNudges >= 3 || s <= 0) return;
  phNudges++; dg('キャレット置き直し');
  edText.setSelectionRange(s - 1, s - 1);
  requestAnimationFrame(() => { if (document.activeElement === edText && !phComposing && edText.selectionStart === s - 1 && edText.selectionEnd === s - 1) edText.setSelectionRange(s, s); });
}
/* 1.2.17（小松竹さん：キーボードを一度下げて、また出すと同じように置いていかれる）: 1.2.15 はキーボードが出た合図のあと数回だけ欄を動かしていたが、
   2回目からは iPhone が出終わったあとに欄の位置を戻してしまう／合図と欄の縮みがずれるらしい。そこで、
   ① 本文欄の大きさが実際に変わったとき（ResizeObserver）にも動かす、② 本文欄に入ったとき・キーボードの出入りのあと 1.6 秒は 0.09 秒ごとに見張って、
   キャレットの行が下の縁に隠れていたら戻す（見張りは下に隠れたときだけ直す。指で欄をなぞったら見張りをやめる＝自分で上を読みたいときに邪魔しない）。 */
let phWatchUntil = 0, phWatchT = null, phTouched = false;   // phTouched：本文欄に入ってから指で欄をなぞった（＝自分で動かしている）
function phoneLater(ms) { setTimeout(() => { if (!phTouched) phoneKeep(false, true); }, ms); }
function phoneWatch(ms) {
  if (!IS_WEB || phTouched) return;
  phWatchUntil = Math.max(phWatchUntil, performance.now() + ms);
  if (phWatchT) return;
  const tick = () => {
    if (performance.now() > phWatchUntil || document.activeElement !== edText) { phWatchT = null; phWatchUntil = 0; return; }
    phoneKeep(true, true); phWatchT = setTimeout(tick, 90);
  };
  tick();
}
function phoneWatchStop() { phWatchUntil = 0; clearTimeout(phWatchT); phWatchT = null; }
function phoneKeepSoon() { if (!IS_WEB || phKeepQ) return; phKeepQ = true; requestAnimationFrame(() => { phKeepQ = false; phoneKeep(); }); }
if (IS_WEB) {
  edText.addEventListener('input', phoneKeepSoon);
  document.addEventListener('selectionchange', () => { if (document.activeElement === edText) phoneKeepSoon(); });
  edText.addEventListener('focus', () => { phTouched = false; phNudges = 0; for (const ms of [80, 300, 600]) phoneLater(ms); phoneWatch(1600); });
  edText.addEventListener('compositionstart', () => { phComposing = true; });
  edText.addEventListener('compositionend', () => { phComposing = false; });
  edText.addEventListener('blur', phoneWatchStop);
  /* 1.2.20（調査の記録でわかった本当の原因）: キーボードを下げたとき、本文欄は約300px高くなるのに、iPhone は欄の位置（scrollTop）を
     キーボードの高さ（約430px）ぶん戻してしまい、最後の約130px（4〜5行）が欄の下に隠れていた（小松竹さんの「4行ぐらい上がる」）。
     次にキーボードを出したときも、その続きで「置いていかれた」ように見えていた。
     そこで、本文欄から出る直前の「欄の下の端から中身の最後までの距離」を覚えておき、出てから 1.5 秒のあいだ、欄の大きさや位置が変わったら
     その距離に戻す（下の端をそろえる）。指で欄をなぞったら、やめる。章や画面が変わったときもやめる。 */
  let phAnchor = null;
  edText.addEventListener('blur', () => {
    if (PM.on || !document.body.classList.contains('mode-editor')) { phAnchor = null; return; }
    const d = Math.max(0, edText.scrollHeight - edText.scrollTop - edText.clientHeight);
    phAnchor = { d, key: loaded.key, until: performance.now() + 1500 }; dg('出る前：下からの距離 ' + Math.round(d));
    for (const ms of [0, 60, 150, 300, 500, 800, 1200]) setTimeout(() => phoneAnchor('時間'), ms);
  });
  function phoneAnchor(tag) {
    const a = phAnchor; if (!a) return;
    if (performance.now() > a.until || document.activeElement === edText || loaded.key !== a.key || PM.on || !edText.clientHeight) { phAnchor = null; return; }
    const want = Math.max(0, edText.scrollHeight - edText.clientHeight - a.d);
    if (Math.abs(edText.scrollTop - want) > 2) { dg('書房が下の端をそろえる(' + tag + ') → ' + Math.round(want)); edText.scrollTop = want; }
  }
  edText.addEventListener('focus', () => { phAnchor = null; });
  edText.addEventListener('touchstart', () => { phAnchor = null; }, { passive: true });
  edText.addEventListener('scroll', () => phoneAnchor('欄'));
  new ResizeObserver(() => phoneAnchor('大きさ')).observe(edText);
  if (window.visualViewport) visualViewport.addEventListener('resize', () => phoneAnchor('キーボード'));
  let phY = 0;   // 指を少し動かしただけ（タップのぶれ）は数えない
  edText.addEventListener('touchstart', e => { phY = e.touches && e.touches[0] ? e.touches[0].clientY : 0; }, { passive: true });
  edText.addEventListener('touchmove', e => { const y = e.touches && e.touches[0] ? e.touches[0].clientY : null; if (y != null && Math.abs(y - phY) < 10) return; phTouched = true; phoneWatchStop(); }, { passive: true });
  edText.addEventListener('input', () => { phTouched = false; });   // 打ちはじめたら、また打っている所についていく
  let phH = 0;
  new ResizeObserver(() => { const h = edText.clientHeight; if (h !== phH) { const shrank = h < phH; phH = h; if (shrank && document.activeElement === edText && !phTouched) { phoneKeep(true, true); phoneKeepSoon(); phoneWatch(900); } } }).observe(edText);
}
const sparks = []; let fxRunning = false, sparkQueued = null;
const HEAL = ['#8fd19a', '#c9f5d1'];
function queueSpark(kind) {
  if (!P() || !P().settings.fx || reduceMotion) return;
  if (sparkQueued) { if (kind === 'heal') sparkQueued = 'heal'; return; }
  sparkQueued = kind;
  requestAnimationFrame(() => { const k = sparkQueued; sparkQueued = null; try { const c = caretPoint(); burst(c.x, c.y, k); } catch (e) {} });
}
// Small and sparse: a few motes drift up and to the right of the caret, where no text is yet.
// In the zone they turn multicoloured and a little livelier.
// 1.2.10（鱗雲さんの決め「案1 ひと回り」）: 粒を1つ足し、大きさ1.45倍・光る時間1.25倍・速さ1.15倍・にじみ1.3倍。ゾーン中は粒7つ、星と輪を倍に。
const FX = { n: 4, nz: 7, sz: 1.45, lf: 1.25, sp: 1.15, gl: 1.3, star: 0.5, ring: 0.25 };
function burst(x, y, kind) {
  if (y < -10 || y > edText.clientHeight + 10) return;
  const curSp = SPARKS.find(s => s.id === P().equipped.spark && !s.opt) || SPARKS[0];
  const own = curSp.c;
  const inZone = ZONE.active;
  if (kind !== 'heal' && curSp.special === 'snow') { burstSnow(x + 5, y - 4, inZone); return; }
  if (kind !== 'heal' && madouOn()) { burstBokeh(x + 5, y - 4, inZone, own); return; }
  const pal = kind === 'heal' ? HEAL : inZone ? [...ZONE_PAL, own] : [own];
  const n = kind === 'heal' ? 3 : inZone ? FX.nz : FX.n;
  const ox = x + 5, oy = y - 4;
  for (let i = 0; i < n; i++) {
    const a = kind === 'heal' ? -Math.PI / 2 + (Math.random() - 0.5) * 0.9 : -Math.PI / 3 + (Math.random() - 0.5) * 1.3;
    const sp = (0.35 + Math.random() * (inZone ? 1.2 : 0.8)) * FX.sp;
    sparks.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: (18 + Math.random() * (inZone ? 18 : 12)) * FX.lf,
      size: (0.8 + Math.random() * (inZone ? 1.3 : 0.9)) * FX.sz, color: pal[(Math.random() * pal.length) | 0], star: inZone && kind !== 'heal' && Math.random() < FX.star, spin: Math.random() * Math.PI, kind });
  }
  if (inZone && kind === 'magic' && Math.random() < FX.ring) sparks.push({ ring: true, x: ox, y: oy, life: 0, max: 20 * FX.lf, color: pal[(Math.random() * pal.length) | 0] });
  if (!fxRunning) { fxRunning = true; fitFx(); requestAnimationFrame(fxStep); }
}
function drawStar(c, x, y, r, rot) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const ang = rot + i * Math.PI / 4; const rr = i % 2 ? r * 0.28 : r; c.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); }
  c.closePath(); c.fill();
}
function fxStep() {
  const c = fxCtx; c.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  c.globalCompositeOperation = 'lighter';
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i]; p.life++;
    const t = p.life / p.max; if (t >= 1) { sparks.splice(i, 1); continue; }
    if (p.fx2) { drawFx2(c, p, t); continue; }
    const alpha = 1 - t;
    if (p.ring) {
      c.globalAlpha = alpha * 0.45; c.strokeStyle = p.color; c.lineWidth = 1.4;
      c.beginPath(); c.arc(p.x, p.y, 2 + t * 11 * FX.sz, 0, Math.PI * 2); c.stroke();
      continue;
    }
    p.x += p.vx; p.y += p.vy; p.vx *= 0.95; p.vy = p.vy * 0.95 - 0.01; p.spin += 0.1;
    const r = p.size * (1 - t * 0.4);
    c.globalAlpha = alpha * 0.18 * FX.gl; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, r * 2, 0, Math.PI * 2); c.fill();
    c.globalAlpha = alpha * 0.85; c.fillStyle = p.color;
    if (p.star) drawStar(c, p.x, p.y, r * 2.2, p.spin); else { c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill(); }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (sparks.length) requestAnimationFrame(fxStep); else { fxRunning = false; c.clearRect(0, 0, fxCanvas.width, fxCanvas.height); }
}
// 1.2.11: スクロールしたら火花も一緒に動かす（前は消していた）。大きく飛んだときだけ消す
let fxLastTop = 0;
edText.addEventListener('scroll', () => { const d = edText.scrollTop - fxLastTop; fxLastTop = edText.scrollTop; if (!sparks.length) return; if (Math.abs(d) > 300) { sparks.length = 0; return; } for (const p of sparks) p.y -= d; });

/* ---------- 1.2.11: 六花（雪の結晶）・魔道の極み（光の玉）・冬季限定・合言葉 ---------- */
const SNOW = ['#f4f9ff', '#d6ebff', '#bfe0ff'], SNOW_ZONE = ['#ffffff', '#bfe0ff', '#9fe7ff', '#d9d2ff', '#ffe9a8'];
const pickOf = a => a[(Math.random() * a.length) | 0];
// 六花：細かい粉雪の粒に混ざって、ときどき枝のある結晶が咲き、回りながら昇って消える（デモの案C。大きさは案1にそろえる）
function burstSnow(ox, oy, inZone, out) {
  const arr = out || sparks, pal = inZone ? SNOW_ZONE : SNOW, k2 = 1 + (FX.sz - 1) * 0.45;
  const nd = Math.max(2, Math.round((inZone ? FX.nz : FX.n) * 0.6));
  for (let i = 0; i < nd; i++) { const a = -Math.PI / 3 + (Math.random() - 0.5) * 1.4, sp = (0.3 + Math.random() * 0.7) * FX.sp; arr.push({ fx2: 'dot', x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: (16 + Math.random() * 12) * FX.lf, size: (0.6 + Math.random() * 0.7) * k2, color: pickOf(pal) }); }
  if (Math.random() < (inZone ? 0.5 + (FX.nz - 5) * 0.03 : 0.28 * (1 + (FX.n - 3) * 0.25))) {
    arr.push({ fx2: 'bloom', x: ox + 4, y: oy - 3, vx: 0.12 + Math.random() * 0.15, vy: -(0.25 + Math.random() * 0.2) * FX.sp, life: 0, max: (46 + Math.random() * 14) * FX.lf, size: (inZone ? 5 + Math.random() * 2 : 4 + Math.random() * 1.5) * k2, color: pickOf(pal), rot: Math.random() * Math.PI, spin: 0.025 + Math.random() * 0.02 });
    if (inZone) for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3 + Math.random() * 0.3; arr.push({ fx2: 'dot', x: ox + 4, y: oy - 3, vx: Math.cos(a) * 1.1 * FX.sp, vy: Math.sin(a) * 1.1 * FX.sp, life: 0, max: 14 * FX.lf, size: 0.7 * k2, color: '#ffffff' }); }
  }
  if (inZone && Math.random() < FX.ring * 0.8) arr.push({ fx2: 'ring', x: ox, y: oy, life: 0, max: 22 * FX.lf, color: pickOf(pal), R: 11 * k2 });
  if (!out && !fxRunning) { fxRunning = true; fitFx(); requestAnimationFrame(fxStep); }
}
// 魔道の極み：ふちのぼやけた光の玉がキャレットの右上にぽつ、ぽつと灯り、ゆらゆら昇って消える（デモの案5 玉ボケ少なめ）。普段は選んだ色だけ
function burstBokeh(ox, oy, inZone, own, out) {
  const arr = out || sparks, avg = inZone ? 1.5 : 0.7, n = Math.floor(avg) + (Math.random() < avg % 1 ? 1 : 0);
  for (let i = 0; i < n; i++) arr.push({ fx2: 'bokeh', x: ox + (Math.random() - 0.2) * 16, y: oy - 4 - Math.random() * 16, vx: -0.05 + Math.random() * 0.35, vy: -(0.18 + Math.random() * 0.32), life: 0,
    max: ((inZone ? 70 : 55) + Math.random() * 35) * 0.85, size: inZone ? 6.5 + Math.random() * 6 : 5 + Math.random() * 5, color: inZone && Math.random() >= 0.45 ? pickOf(ZONE_PAL) : own, dim: 0.55 + Math.random() * 0.45, ph: Math.random() * 6.28 });
  if (!out && !fxRunning) { fxRunning = true; fitFx(); requestAnimationFrame(fxStep); }
}
function drawFlake(c, x, y, r, rot, rich) {
  c.lineWidth = Math.max(0.7, r * (rich ? 0.13 : 0.17)); c.lineCap = 'round'; c.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = rot + k * Math.PI / 3, ex = Math.cos(a), ey = Math.sin(a);
    c.moveTo(x, y); c.lineTo(x + ex * r, y + ey * r);
    if (r < 2.4) continue;
    for (const t of rich ? [0.42, 0.7] : [0.55]) {
      const bx = x + ex * r * t, by = y + ey * r * t, len = r * (rich ? 0.34 - (t - 0.42) * 0.4 : 0.3);
      for (const sg of [-1, 1]) { const aa = a + sg * Math.PI / 3; c.moveTo(bx, by); c.lineTo(bx + Math.cos(aa) * len, by + Math.sin(aa) * len); }
    }
  }
  c.stroke();
  if (rich) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = rot + Math.PI / 6 + k * Math.PI / 3; c.lineTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2); } c.closePath(); c.stroke(); }
}
// 光の玉の絵は色ごとに一度だけ描いて、あとは大きさを変えて置く（重くしない）
const BOKEH_SPR = {};
function bokehSprite(col) {
  if (BOKEH_SPR[col]) return BOKEH_SPR[col];
  const n = parseInt(col.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, rgb = a => `rgba(${r},${g},${b},${a})`;
  const wr = Math.round(r + (255 - r) * 0.6), wg = Math.round(g + (255 - g) * 0.6), wb = Math.round(b + (255 - b) * 0.6);
  const W = 64, cv = document.createElement('canvas'); cv.width = cv.height = W; const c = cv.getContext('2d');
  let gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgb(0.42)); gr.addColorStop(0.55, rgb(0.3)); gr.addColorStop(0.8, rgb(0.2)); gr.addColorStop(1, rgb(0));
  c.fillStyle = gr; c.fillRect(0, 0, W, W);
  gr = c.createRadialGradient(32, 32, 0, 32, 32, 12);
  gr.addColorStop(0, `rgba(${wr},${wg},${wb},1)`); gr.addColorStop(0.4, rgb(0.85)); gr.addColorStop(1, rgb(0));
  c.fillStyle = gr; c.fillRect(0, 0, W, W);
  return BOKEH_SPR[col] = cv;
}
function drawFx2(c, p, t) {
  if (p.fx2 === 'ring') { c.globalAlpha = (1 - t) * 0.45; c.strokeStyle = p.color; c.lineWidth = 1.2; c.beginPath(); c.arc(p.x, p.y, 2 + t * p.R, 0, Math.PI * 2); c.stroke(); return; }
  if (p.fx2 === 'bokeh') {
    p.x += p.vx + Math.sin(p.life * 0.05 + p.ph) * 0.12; p.y += p.vy; p.vy *= 0.992; p.vx *= 0.99;
    const a = Math.min(1, p.life / 6) * (t < 0.45 ? 1 : (1 - t) / 0.55), R = p.size * (1 + t * 0.35);
    c.globalAlpha = a * p.dim; c.drawImage(bokehSprite(p.color), p.x - R, p.y - R, R * 2, R * 2); return;
  }
  let r = p.size, alpha = 1 - t;
  if (p.fx2 === 'bloom') { p.x += p.vx; p.y += p.vy; p.vy *= 0.985; const g = Math.min(1, p.life / 9); r *= 1 - (1 - g) ** 3; alpha = t < 0.55 ? 1 : (1 - t) / 0.45; p.rot += p.spin; }
  else { p.x += p.vx; p.y += p.vy; p.vx *= 0.95; p.vy = p.vy * 0.95 - 0.01; r *= 1 - t * 0.4; }
  c.fillStyle = p.color; c.strokeStyle = p.color;
  c.globalAlpha = alpha * (p.fx2 === 'bloom' ? 0.13 : 0.18 * FX.gl); c.beginPath(); c.arc(p.x, p.y, p.fx2 === 'bloom' ? r * 1.25 : r * 2, 0, Math.PI * 2); c.fill();
  c.globalAlpha = Math.min(1, alpha * 0.9);
  if (p.fx2 === 'bloom') drawFlake(c, p.x, p.y, r, p.rot, true);
  else { c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill(); }
}

// 冬季限定：立冬〜節分（立春の前日）。日付は二十四節気の近似式で年ごとに出す（2001〜2099年で使える）
function sekki(year) {
  const y = year % 100;
  return { ritto: Math.floor(y * 0.2422 + 7.438) - Math.floor(y / 4), risshun: Math.floor(y * 0.2422 + 3.87) - Math.floor((y - 1) / 4) };
}
function winterInfo(now) {
  const d = now || new Date(), Y = d.getFullYear(), M = d.getMonth() + 1, D = d.getDate();
  const setsubun = yy => sekki(yy).risshun - 1;
  const inSeason = (M === 11 && D >= sekki(Y).ritto) || M === 12 || M === 1 || (M === 2 && D <= setsubun(Y));
  if (inSeason) { const ey = M >= 11 ? Y + 1 : Y; return { on: true, label: `節分（2月${setsubun(ey)}日）まで` }; }
  const ny = (M > 11 || (M === 11 && D >= sekki(Y).ritto)) ? Y + 1 : Y;
  return { on: false, label: `次は立冬（11月${sekki(ny).ritto}日）から` };
}
const seasonOn = it => !it.season || winterInfo().on;

// 合言葉：アップデートの調整に協力してくれた人へのお礼。アプリには合言葉から作った読めない形（SHA-256）だけを入れる。
// 入れた日から days 日だけ使える。until の日を過ぎると、合言葉そのものが使えなくなる（その日の終わりまで有効）。
// 新しい合言葉を足すときは codeHash('合言葉') の値を h に入れる（ひらがな・カタカナ・全角半角・空白の違いは同じに扱う）。
const CODES = [
  { h: '2365992b1e83897e5453b34618e2413ff19247c5fc97a4dd88cebb2544444aab', until: '2027-01-31', trial: 'madou', days: 14,
    msg: 'アップデートの調整へのご協力、ありがとうございました。お礼に「魔道の極み」を14日間お貸しします。商店の「エフェクト」の「秘術」でスイッチを入れると、火花が光の玉に変わります。' }];
const codeNorm = t => String(t || '').normalize('NFKC').replace(/\s+/g, '').replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60)).toUpperCase();
async function codeHash(t) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('shobo:' + codeNorm(t)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const localYMD = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
// その品物のお試しがいつまでか（ms）。0 ならお試しなし
function trialUntil(id) {
  const used = (P() && P().codes) || {};
  return CODES.reduce((m, c) => c.trial === id && used[c.h] ? Math.max(m, Number(used[c.h]) + c.days * 864e5) : m, 0);
}
const madouHave = () => P().owned.spark.includes('madou') || trialUntil('madou') > Date.now();
function madouOn() {
  const p = P(); if (!p.equipped.madou || !madouHave()) return false;
  const cur = SPARKS.find(s => s.id === p.equipped.spark); return !(cur && cur.special);
}
async function redeemCode(text) {
  const t = codeNorm(text); if (!t) return { msg: '合言葉を入れてください。' };
  const h = await codeHash(t), c = CODES.find(x => x.h === h);
  if (!c) return { msg: '合言葉がちがうようです。' };
  const p = P(); p.codes = p.codes || {};
  if (p.codes[h]) { const u = trialUntil(c.trial); return { msg: u > Date.now() ? `この合言葉はもう受け取っています（${fmtMD(u)}まで）。` : 'この合言葉はもう受け取っています。' }; }
  if (localYMD(new Date()) > c.until) return { msg: 'この合言葉は期限が切れています。' };
  p.codes[h] = Date.now(); await saveProgress(true);
  return { ok: true, c };
}
const fmtMD = ms => { const d = new Date(ms); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; };

// 商店のカードの小さな見本（六花・魔道の極み）。商店が見えているあいだだけ動かす
const PVFX = { parts: new Map(), t: 0, run: false };
function pvFxStart() {
  if (PVFX.run) return; PVFX.run = true;
  const step = () => {
    const cvs = [...document.querySelectorAll('canvas[data-fxpv]')].filter(cv => cv.isConnected && cv.offsetParent);
    if (!cvs.length) { PVFX.run = false; PVFX.parts.clear(); return; }
    PVFX.t++;
    for (const cv of cvs) {
      const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      let arr = PVFX.parts.get(cv); if (!arr) { arr = []; PVFX.parts.set(cv, arr); }
      const kind = cv.dataset.fxpv, col = cv.dataset.col || '#ffd761';
      if (PVFX.t % (kind === 'rikka' ? 26 : 14) === 0) {
        const x = W * (0.25 + Math.random() * 0.45), y = H * (0.6 + Math.random() * 0.2);
        if (kind === 'rikka') { arr.push({ fx2: 'bloom', x, y, vx: 0.12 + Math.random() * 0.15, vy: -(0.25 + Math.random() * 0.2), life: 0, max: 60, size: 6 + Math.random() * 2, color: pickOf(SNOW), rot: Math.random() * 3, spin: 0.03 }); for (let i = 0; i < 3; i++) { const a = -Math.PI / 3 + (Math.random() - 0.5) * 1.4; arr.push({ fx2: 'dot', x, y, vx: Math.cos(a) * 0.6, vy: Math.sin(a) * 0.6, life: 0, max: 26, size: 0.9, color: pickOf(SNOW) }); } }
        else burstBokeh(x, y + 10, false, col, arr), (Math.random() < 0.6 && burstBokeh(x + 10, y + 12, false, col, arr));
      }
      c.clearRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
      for (let i = arr.length - 1; i >= 0; i--) { const p = arr[i]; p.life++; const t = p.life / p.max; if (t >= 1) { arr.splice(i, 1); continue; } drawFx2(c, p, t); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    if (reduceMotion) { PVFX.run = false; return; }
    requestAnimationFrame(step);
  };
  if (reduceMotion) { for (let i = 0; i < 40; i++) { PVFX.run = true; step(); } return; }
  requestAnimationFrame(step);
}

/* ---------- shop ---------- */
function renderShop() {
  const p = P(); const cat = S.shopCat;
  document.querySelectorAll('#shopSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === cat));
  if (cat === 'code') return renderCodeTab();   // 1.2.11: 合言葉
  // v1.1.24: the shop lists the designs cheapest first within each group (the cover window keeps the order they were added)
  let list = catalog(cat);
  // v1.2.21: the plain colours are set out like a colour chart (white → grey → black → red → yellow → brown → green → blue → purple → pink)
  if (cat === 'cover') { const gi = g => list.findIndex(x => x.grp === g), po = id => { const i = PLAIN_ORDER.indexOf(id); return i < 0 ? 999 : i; }; list = list.slice().sort((a, b) => gi(a.grp) - gi(b.grp) || (a.gift ? 1 : 0) - (b.gift ? 1 : 0) || (a.grp === 'plain' ? po(a.id) - po(b.id) : 0) || a.price - b.price); }
  const owned = p.owned[cat];
  list = list.filter(it => !it.hidden || owned.includes(it.id));   // v1.2.7: 隠しモンスターは、あらわれるまで棚に出さない
  $('#shopHint').textContent = { cover: '買った装丁は、書斎の作品ページで背表紙を' + (IS_ANDROID ? '長押し' : 'クリック') + 'すると選べます。', slime: '選んだ討伐対象が毎日あらわれます。設定で「持っているものから毎日ランダム」にもできます。', bgm: '「▶ 試聴」で20秒ほど聞けます。買った曲を選んで、上の「♪ BGM」で再生します。', spark: '打つたびに散る火花を選べます。「火花の色」は色を、「秘術」は火花の形を変えます。', script: '本棚をシェアするときに、題を伏せる字です。作品ページの「本棚シェア」で、作品ごとに選べます。異世界文字は初めから使えます。' }[cat];
  let grp = null;
  $('#goods').innerHTML = list.map(it => {
    const head = it.grp && it.grp !== grp && GROUPS[it.grp] ? `<div class="grp-h"><h3>${GROUPS[it.grp][0]}</h3><span class="muted small">${GROUPS[it.grp][1]}</span></div>` : ''; grp = it.grp;
    const own = owned.includes(it.id); const on = cat === 'cover' ? false : p.equipped[cat] === it.id;
    if (cat === 'spark' && (it.special || it.opt)) return head + sparkCard(it, own, on);   // 1.2.11: 六花・魔道の極み
    let pv = '';
    if (cat === 'cover') pv = it.spBrk ? spineHTML(it.id, it.name, 34, 88, it.spBrk, 'center').replace('class="spine ', MZ1221.includes(it.id) ? 'class="spine ' : 'class="spine sp-mid ') : spineHTML(it.id, it.name, 34, 88);   // spBrk: a long name split into centred columns, set in the middle of the spine, in the shop (1.2.0)。1.2.22: 水引は結び目があるので真ん中にせず、上から（あわじ結び）
    else if (cat === 'slime') pv = `<canvas width="96" height="72" data-sl="${it.id}"${isMonster(it.id) ? ' class="mon"' : ''}></canvas>`;
    else if (cat === 'script') pv = scriptSample(it.id);
    else if (cat === 'spark') pv = `<div class="spark-pv">${[3, 5, 2, 4, 3].map((s, i) => `<i style="width:${s * 2}px;height:${s * 2}px;background:${it.c};box-shadow:0 0 ${s * 3}px ${it.c};opacity:${0.55 + i % 2 * 0.4}"></i>`).join('')}</div>`;
    else pv = `<div class="wave">${Array.from({ length: 12 }, (_, i) => `<i style="height:${it.id === 'none' ? 4 : 8 + Math.round(Math.abs(Math.sin((i + 1) * (it.id.length + 1))) * 28)}px;animation-delay:${-(i * 0.37 % 1).toFixed(2)}s"></i>`).join('')}</div>`
      + (it.id === 'none' ? '' : `<button class="pv-play" data-pv="${it.id}" aria-pressed="${PV.id === it.id}">${PV.id === it.id ? '■ 止める' : '▶ 試聴'}</button>`);
    const act = !own && it.gift ? `<span class="btn sm gift-tag" aria-disabled="true">ドライブ同期で配布</span>`
      : !own ? `<button class="btn sm gold" data-buy="${it.id}" ${p.coins < it.price ? 'disabled' : ''}><span class="coin"></span> ${fmt(it.price)}で買う</button>`
      : cat === 'cover' || cat === 'script' ? `<span class="muted small">所持</span>`
        : on ? `<span class="small" style="color:var(--gold)">使用中</span>` : `<button class="btn sm" data-eq="${it.id}">使う</button>`;
    return head + `<div class="good ${on ? 'on' : ''}"${it.id === SUC_ID ? ' data-suc="1" title="押すと説明を読めます"' : ''}><div class="pv${cat === 'bgm' ? ' bgm' : ''}${cat === 'bgm' && PV.id === it.id ? ' playing' : ''}">${pv}</div><div class="nm">${esc(it.name)}</div>${it.desc ? `<div class="muted small">${esc(it.id === SUC_ID && !sucAwake() ? '餌が尽きて、ふて寝している夢魔' : it.desc)}</div>` : ''}<div class="pr">${own ? '' : it.gift ? '<span class="gift-pr">非売品</span>' : `<span class="coin"></span>${fmt(it.price)}`}</div>${act}</div>`;
  }).join('');
  fakeTitles($('#goods'));
  $('#goods').querySelectorAll('canvas[data-sl]').forEach(cv => { const v = new SlimeView(cv, { static: true }); v.color = cv.dataset.sl; v.draw(1200); });
  $('#goods').querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => buy(cat, b.dataset.buy)));
  $('#goods').querySelectorAll('[data-eq]').forEach(b => b.addEventListener('click', () => equip(cat, b.dataset.eq)));
  $('#goods').querySelectorAll('[data-pv]').forEach(b => b.addEventListener('click', () => PV.id === b.dataset.pv ? PV.stop() : PV.start(b.dataset.pv)));
  $('#goods').querySelectorAll('[data-suc]').forEach(g => g.addEventListener('click', e => { if (!e.target.closest('button')) sucDescDlg(); }));   // v1.2.7: カードを押すと説明の全文
  $('#goods').querySelectorAll('[data-sw]').forEach(b => b.addEventListener('click', () => { const q = P(); q.equipped.madou = !q.equipped.madou; saveProgress(true); renderShop(); toast(q.equipped.madou ? '魔道の極み：スイッチを入れました' : '魔道の極み：スイッチを切りました'); }));
  if (cat === 'spark') pvFxStart();
}
// 1.2.11: 六花（冬季限定）と魔道の極み（スイッチ）のカード。商店の「エフェクト」の欄の見出し「秘術」に並ぶ
function sparkCard(it, own, on) {
  const p = P(), cur = SPARKS.find(s => s.id === p.equipped.spark) || SPARKS[0];
  const buyBtn = `<button class="btn sm gold" data-buy="${it.id}" ${p.coins < it.price ? 'disabled' : ''}><span class="coin"></span> ${fmt(it.price)}で買う</button>`;
  const price = `<div class="pr">${own ? '' : `<span class="coin"></span>${fmt(it.price)}`}</div>`;
  if (it.special) {
    const w = winterInfo(), off = it.season && !w.on && !own;
    const pv = `<canvas class="fxpv" data-fxpv="rikka" aria-hidden="true"></canvas>`;
    const act = own ? (on ? `<span class="small" style="color:var(--gold)">使用中</span>` : `<button class="btn sm" data-eq="${it.id}">使う</button>`) : off ? `<span class="wait-tag">冬になると買えます</span>` : buyBtn;
    return `<div class="good ${on ? 'on' : ''}${off ? ' off' : ''}"><div class="pv">${pv}</div><div class="nm">${esc(it.name)}</div>${it.season ? '<span class="season-tag">冬季限定</span>' : ''}<div class="muted small">${esc(it.desc)}</div>${it.season && !own ? `<div class="season-when">${w.label}</div>` : ''}${price}${act}</div>`;
  }
  const tu = trialUntil(it.id), trial = !own && tu > Date.now(), have = own || trial, sw = !!p.equipped.madou && have, blocked = !!cur.special;
  const pv = `<canvas class="fxpv" data-fxpv="madou" data-col="${cur.special ? '#ffd761' : cur.c}" aria-hidden="true"></canvas>`;
  const swBtn = have ? `<button class="btn sm sw-btn" data-sw aria-pressed="${sw}" ${blocked ? 'disabled' : ''}>スイッチ：${sw ? 'オン' : 'オフ'}</button>` : '';
  const note = blocked && have ? `<div class="muted small">${esc(cur.name)}のあいだは効きません</div>` : trial ? `<div class="season-when">お試し中（${fmtMD(tu)}まで）</div>` : '';
  return `<div class="good ${sw && !blocked ? 'on' : ''}"><div class="pv">${pv}</div><div class="nm">${esc(it.name)}</div><div class="muted small">${esc(it.desc)}</div>${note}${price}<div class="sw-row">${swBtn}${own ? '' : buyBtn}</div></div>`;
}
// 1.2.11: 合言葉の欄
function renderCodeTab() {
  const p = P(), used = p.codes || {};
  $('#shopHint').textContent = 'アップデートの調整に協力してくれた人に配っている合言葉を、ここに入れると受け取れます。';
  const got = CODES.filter(c => used[c.h]).map(c => { const it = SPARKS.find(s => s.id === c.trial), u = Number(used[c.h]) + c.days * 864e5;
    return `<li><b>${esc(it ? it.name : c.trial)}</b>（お試し${c.days}日）　${u > Date.now() ? fmtMD(u) + 'まで' : '<span class="muted">期間が終わりました</span>'}</li>`; }).join('');
  $('#goods').innerHTML = `<div class="code-box"><h3>合言葉</h3><p class="muted small">もらった合言葉を入れて「受け取る」を押してください。</p>
    <div class="code-row"><input class="input" id="codeIn" placeholder="合言葉" autocomplete="off" spellcheck="false" aria-label="合言葉"><button class="btn gold" id="codeGo">受け取る</button></div>
    <p class="code-msg small" id="codeMsg" role="status"></p>${got ? `<div class="code-got"><div class="muted small">受け取ったもの</div><ul>${got}</ul></div>` : ''}</div>`;
  const go = async () => {
    const r = await redeemCode($('#codeIn').value);
    if (!r.ok) { $('#codeMsg').textContent = r.msg; return; }
    const it = SPARKS.find(s => s.id === r.c.trial), u = trialUntil(r.c.trial);
    renderHeader(); renderShop();
    openDlg(`<div class="dlg"><h3>合言葉を受け取りました</h3><p style="margin:0 0 10px">${esc(r.c.msg)}</p><p class="muted small" style="margin:0">${esc(it ? it.name : '')}：${fmtMD(u)}まで</p><div class="row"><span class="spacer"></span><button class="btn gold" data-close>とじる</button></div></div>`);
  };
  $('#codeGo').addEventListener('click', go);
  $('#codeIn').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go(); });
}
document.querySelectorAll('#shopSeg button').forEach(b => b.addEventListener('click', () => { S.shopCat = b.dataset.cat; renderShop(); }));
function buy(cat, id) {
  const p = P(); const list = catalog(cat); const it = list.find(x => x.id === id);
  if (!it || it.gift || p.coins < it.price || p.owned[cat].includes(id)) return;
  if (it.season && !seasonOn(it)) return;   // 1.2.11: 冬季限定は冬のあいだだけ
  p.coins -= it.price; p.owned[cat] = [...p.owned[cat], id];
  if (cat === 'spark' && it.opt) p.equipped.madou = true;   // 1.2.11: 買ったらスイッチを入れておく
  if (cat === 'slime' && FOES.some(f => f.id === id)) p.foeBought = { ...(p.foeBought || {}), [id]: dayKey() };   // v1.2.6: 買ったばかりの子は出やすく
  saveProgress(true);
  renderHeader(); renderShop(); toast(it.name + 'を手に入れました');
}
function equip(cat, id) {
  P().equipped[cat] = id; saveProgress(true);
  if (cat === 'bgm') { if (PV.id) PV.stop(true); else if (BGM.on) BGM.play(id); }   // 試聴中なら止めて、BGM が鳴っていたら新しい曲へ
  renderShop(); renderHP();
}

/* ---------- settings ---------- */
/* ---------- v1.1.31：自動同期の試し（スマホだけ。window.shoboDrive は android/www/drive-sync.js） ----------
   ドライブの本棚を「見るだけ」。ドライブにもスマホの中の原稿にも書き込まない。
   ログインしたアカウントと選んだ本棚は、この端末の localStorage「ss.drive」に覚える（トークンは覚えない）。 */
const DV = { busy: false, view: null, open: {}, msg: '', err: '' };
const dvState = () => lsGet('ss.drive', {}) || {};
const dvSave = st => lsSet('ss.drive', st);
const dvTime = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
const dvErr = e => (e && e.code === 'CANCELED') ? 'ログインをやめました' : (e && e.code === 'NEED_CONSENT') ? 'もう一度ログインしてください' : ((e && e.message) || 'うまくいきませんでした');
function renderDrive() {
  const panel = $('#sDrivePanel'); if (!panel) return;
  const D = window.shoboDrive; panel.hidden = !D; if (!D) return;
  const st = dvState(), body = $('#sDriveBody');
  const acct = st.email ? `<div class="sy-acct"><div class="av">${esc((st.name || st.email).slice(0, 1))}</div><div class="t">${st.needLogin ? 'ログインが切れています' : 'ログイン中'}<br><span class="muted">${esc(st.email)}</span></div><button class="btn sm" id="dvOut">ログアウト</button></div>` : '';
  const msg = (DV.err ? `<p class="sy-err">${esc(DV.err)}</p>` : '') + (DV.msg ? `<p class="sy-ok">${esc(DV.msg)}</p>` : '');
  if (!st.email) {
    body.innerHTML = `<p class="note">ドライブの本棚と、このスマホを直接つなぎます。ログインして本棚のフォルダを選ぶと、章やコイン・設定を自動でそろえられます。</p>
      <div class="row"><button class="btn" id="dvIn" ${DV.busy ? 'disabled' : ''}>${DV.busy ? 'ログイン中…' : 'Googleでログイン'}</button></div>${msg}
      <p class="note">ログインすると「このアプリは Google で確認されていません」の画面が出ます。「続行」（または「詳細」→「蛇喰鷲書房に移動」）で進んでください（自分たちで作ったアプリなので大丈夫です）。</p>`;
  } else if (!st.shelfId) {
    body.innerHTML = acct + `<div class="field"><label>本棚のフォルダ</label><div class="sy-shelf muted">まだ選んでいません</div></div><div class="row"><button class="btn sm" id="dvPick">選ぶ</button></div>${msg}`;
  } else {
    let list = '';
    if (DV.view) {
      list = `<ul class="sy-list" id="dvList">` + (DV.view.length ? DV.view.map(w => {
        const on = DV.open[w.id];
        return `<li data-dvw="${esc(w.id)}"><span class="ic">${on ? '▾' : '▸'}</span><span class="n">${esc(w.name)}</span><span class="m">${w.chapters.length}章${w.latest ? '・最新 ' + dvTime(w.latest) : ''}</span></li>`
          + (on ? (w.chapters.length ? w.chapters.map(c => `<li class="sub" data-dvc="${esc(c.id)}" data-dvn="${esc(c.name)}"><span class="n">${esc(c.name.replace(/\.(md|txt)$/i, ''))}</span><span class="m">${dvTime(c.mtime)}</span></li>`).join('') : '<li class="sub none">章がありません</li>') : '');
      }).join('') : '<li class="none">作品のフォルダがありません</li>') + `</ul><p class="note">章を押すと、ドライブにある今の本文の頭の方を見られます。</p>`;
    }
    const SY = window.shoboSync, running = SY && SY.busy();
    let sync = '';
    if (!SY) sync = '';
    else if (!st.auto) sync = `<div class="sy-box"><p class="note"><b>自動でそろえる</b>：書房を開いたとき・書いたあと・1分ごとに、ドライブの本棚とこのスマホの本棚の章をそろえます。PC で書いた章はスマホに、スマホで書いた章はドライブ（PC）に届きます。</p>
        <div class="row"><button class="btn gold" id="dvStart" ${DV.busy ? 'disabled' : ''}>${DV.busy ? '確かめています…' : 'そろえ始める'}</button></div>
        <p class="note">始める前に、何が起きるかの一覧を見せます。コイン・レベル・ログインボーナス・設定もそろいます（文字の大きさや行間などの見た目の設定は、端末ごと）。</p></div>`;
    else if (st.needLogin) sync = `<div class="sy-box"><p class="sy-err">ドライブのログインが切れています。もう一度ログインすると、また自動でそろえます。</p>
        <p class="note">そろえられない間に書いたものは、このスマホに残っています。</p>
        <div class="row"><button class="btn gold" id="dvRe" ${DV.busy ? 'disabled' : ''}>${DV.busy ? 'ログイン中…' : 'もう一度ログイン'}</button><button class="btn sm" id="dvStop">止める</button></div></div>`;
    else {
      const last = st.lastAt ? `最後にそろえた ${dvTime(st.lastAt)}` + (st.last ? `（受け取り ${st.last.down}・送り ${st.last.up}${st.last.conflicts ? '・二つ残した ' + st.last.conflicts : ''}）` : '') : 'まだそろえていません';
      sync = `<div class="sy-box"><p class="sy-on"><span class="dot${running ? ' busy' : ''}"></span>${running ? 'そろえています…' : '自動でそろえています'}</p><p class="note">${esc(last)}</p>${st.lastErr && (!st.lastAt || (st.lastErrAt || 0) > st.lastAt) ? `<p class="sy-err">${esc(st.lastErr)}（電波が戻れば、次にまた試します）</p>` : ''}
        <div class="row"><button class="btn sm" id="dvNow" ${running ? 'disabled' : ''}>今すぐそろえる</button><button class="btn sm" id="dvStop">止める</button></div>
        <p class="note">コイン・レベル・ログインボーナス・設定もそろえています。文字の種類・大きさ・行間・音量・動きの効果・プロットの見え方・章の日時の表示は、端末ごとの設定です。</p></div>`;
    }
    body.innerHTML = acct + `<div class="field"><label>本棚のフォルダ</label><div class="sy-shelf">${esc((st.shelfPath || []).join(' ／ '))}</div></div>
      ${sync}${msg}
      <div class="row"><button class="btn sm" id="dvPick">選び直す</button><button class="btn sm" id="dvLook" ${DV.busy ? 'disabled' : ''}>${DV.busy && !st.auto ? '読んでいます…' : 'ドライブの中を見る'}</button></div>${list}`;
  }
  const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  on('dvIn', dvLogin); on('dvRe', dvRelogin); on('dvOut', dvLogout); on('dvPick', dvPick); on('dvLook', dvLook); on('dvStart', dvStart);
  on('dvNow', () => { window.shoboSync.now(); setTimeout(renderDrive, 50); });
  on('dvStop', async () => { if (await confirmDlg('自動でそろえるのを止める', 'このスマホとドライブの本棚を、自動ではそろえなくなります。もう一度始めるときは、また最初の確かめから。', '止める')) { window.shoboSync.stop(); await window.shoboSync.forget(); DV.msg = '止めました'; renderDrive(); } });
  const ul = $('#dvList');
  if (ul) ul.onclick = e => {
    const w = e.target.closest('[data-dvw]'); if (w) { DV.open[w.dataset.dvw] = !DV.open[w.dataset.dvw]; renderDrive(); return; }
    const c = e.target.closest('[data-dvc]'); if (c) dvPeek(c.dataset.dvc, c.dataset.dvn);
  };
}
async function dvLogin() {
  if (DV.busy) return; DV.busy = true; DV.err = DV.msg = ''; renderDrive();
  try { const me = await window.shoboDrive.login(); dvSave(Object.assign(dvState(), { email: me.email || '（メールを読めませんでした）', name: me.name || '' })); DV.msg = 'ログインできました'; setTimeout(giveUnkai, 300); }
  catch (e) { DV.err = dvErr(e); }
  finally { DV.busy = false; renderDrive(); }
}
// 1.2.0：ログインが切れたあと、もう一度ログインする。別のアカウントだったら本棚は選び直し
async function dvRelogin() {
  if (DV.busy) return; DV.busy = true; DV.err = DV.msg = ''; renderDrive();
  try {
    const me = await window.shoboDrive.login(), st = dvState();
    if (st.email && me.email && me.email !== st.email) {
      if (window.shoboSync) await window.shoboSync.forget();
      dvSave({ email: me.email, name: me.name || '' }); DV.view = null; DV.open = {};
      DV.msg = '前と別のアカウントでログインしました。本棚のフォルダを選び直してください';
    } else {
      dvSave(Object.assign(st, { needLogin: false, lastErr: '', name: me.name || st.name || '' }));
      DV.msg = 'ログインし直しました'; setTimeout(giveUnkai, 300);
      if (window.shoboSync && st.auto) setTimeout(() => window.shoboSync.now(), 100);
    }
  } catch (e) { DV.err = dvErr(e); }
  finally { DV.busy = false; renderDrive(); }
}
async function dvLogout() {
  if (!(await confirmDlg('ログアウト', 'このスマホとドライブのつながりを切ります。もう一度使うときは、またログインと同意の画面が出ます。', 'ログアウトする'))) return;
  try { await window.shoboDrive.logout(); } catch (e) {}
  if (window.shoboSync) await window.shoboSync.forget();
  dvSave({}); DV.view = null; DV.open = {}; DV.err = ''; DV.msg = 'ログアウトしました'; renderDrive();
}
async function dvLook() {
  const st = dvState(); if (!st.shelfId || DV.busy) return;
  DV.busy = true; DV.err = DV.msg = ''; renderDrive();
  try {
    DV.view = await window.shoboDrive.shelf(st.shelfId);
    const n = DV.view.reduce((k, w) => k + w.chapters.length, 0), d = new Date();
    DV.msg = `✓ 読めました（${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}）　作品 ${DV.view.length}・章 ${n}`;
  } catch (e) { DV.err = dvErr(e); DV.view = null; }
  finally { DV.busy = false; renderDrive(); }
}
async function dvPeek(id, name) {
  openDlg(`<div class="dlg"><h3>${esc(String(name).replace(/\.(md|txt)$/i, ''))}</h3><p class="note">ドライブから読んでいます…</p><div class="row"><span class="spacer"></span><button class="btn ghost" data-close>閉じる</button></div></div>`);
  try {
    const t = await window.shoboDrive.head(id, 300);
    const p = dlg.querySelector('.note'); if (!p) return;
    p.outerHTML = `<pre class="sy-head">${esc(t) || '（空っぽの章です）'}${t.length >= 300 ? '\n……' : ''}</pre><p class="note">ドライブにある今の中身の、頭の約300字です。</p>`;
  } catch (e) { const p = dlg.querySelector('.note'); if (p) { p.className = 'sy-err'; p.textContent = dvErr(e); } }
}
// v1.2.0 雲海駆動記念：スマホで Google にログインしている人に配る（持ち物は PC とも合わさる）
function giveUnkai() {
  const viaWeb = !!(window.shoboBackup && window.shoboBackup.connected());   // 1.2.5：ウェブ版でドライブにつないだ人にも
  const p = P(); if (!p || !((window.shoboDrive && dvState().email) || viaWeb) || p.owned.cover.includes('unkai')) return false;
  p.owned.cover = [...p.owned.cover, 'unkai']; saveProgress(true);
  const show = () => openDlg(`<div class="dlg celebrate"><h3>雲海駆動記念</h3><div class="gift-cover">${coverHTML('unkai', '蛇喰鷲書房', 112, 'ro', '')}</div><p class="gift-line">${viaWeb && !window.shoboDrive ? 'Google ドライブにつないだ記念に' : 'Google ドライブとの同期の記念に'}、装丁「雲海駆動記念」が届きました。</p><p class="muted small" style="margin:0">作品ページの背表紙を押すと選べます（商店では売っていない装丁です）。</p><div><button class="btn gold" data-close>受け取る</button></div></div>`);
  if (dlg.open) dlg.addEventListener('close', show, { once: true }); else show();
  return true;
}
// v1.1.33 初めてそろえる前に、何が起きるかを見せる（ドライブにもスマホにも、まだ何もしない）
async function dvStart() {
  if (DV.busy || !window.shoboSync) return; DV.busy = true; DV.err = DV.msg = ''; renderDrive();
  let p; try { p = await window.shoboSync.preview(); } catch (e) { DV.err = dvErr(e); } finally { DV.busy = false; renderDrive(); }
  if (!p) return;
  const nm = k => esc(k.replace('/', ' ／ ').replace(/\.(md|txt)$/i, ''));
  const grp = (title, list, note) => list.length ? `<details class="sy-plan"><summary>${title}：<b>${list.length}</b></summary>${note ? `<p class="note">${note}</p>` : ''}<ul>${list.map(x => `<li>${typeof x === 'string' ? nm(x) : nm(x.work + '/' + x.name)}</li>`).join('')}</ul></details>` : '';
  const ch = l => l.filter(k => !/\/_作品情報\.json$/.test(k));
  const total = p.down.length + p.up.length + p.conflicts.length + p.goneLocal.length + p.goneRemote.length + p.newWorksLocal.length + p.newWorksRemote.length;
  openDlg(`<div class="dlg sy-pick"><h3>${p.first ? '初めてそろえる前の確かめ' : 'そろえる前の確かめ'}</h3>
    ${total ? '' : '<p class="note">ドライブとこのスマホの本棚は、もうそろっています。</p>'}
    ${grp('スマホに入る章', ch(p.down), 'ドライブ（PC）の方が新しいか、スマホにない章です。スマホの古い版は、スマホの backup に残ります。')}
    ${grp('ドライブへ送る章', ch(p.up), 'スマホにしかないか、スマホの方が新しい章です。')}
    ${grp('二つ残す章', p.conflicts, 'スマホの方が新しいのに、ドライブとも中身が違う章です。スマホの版が元の名前、ドライブの版を「-競合-」の名前で残します。')}
    ${grp('スマホにだけある作品（ドライブに作ります）', p.newWorksRemote)}
    ${grp('ドライブにだけある作品（スマホに作ります）', p.newWorksLocal)}
    ${grp('ゴミ箱へ入るもの', p.goneLocal.concat(p.goneRemote))}
    <p class="note">メモとプロット、コイン・レベル・ログインボーナス・設定もそろえます（見た目の設定は端末ごと）。</p>
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="dvGo">そろえる</button></div></div>`, d => {
    d.querySelector('#dvGo').onclick = () => { closeDlg(); window.shoboSync.start(); DV.msg = ''; setTimeout(renderDrive, 50); };
  });
}
// 本棚のフォルダを選ぶ：マイドライブから下へたどる。中に「_書房の記録」があるフォルダには「本棚」の札
function dvPick() {
  const path = [{ id: 'root', name: 'マイドライブ' }];
  const draw = async () => {
    const cur = path[path.length - 1];
    openDlg(`<div class="dlg sy-pick"><h3>本棚のフォルダを選ぶ</h3><div class="sy-crumb">${path.map((p, i) => i === path.length - 1 ? `<b>${esc(p.name)}</b>` : esc(p.name)).join(' ／ ')}</div>
      <ul class="sy-list" id="dvFolders"><li class="none">読んでいます…</li></ul>
      <p class="note">「本棚」の札は、中に「_書房の記録」があるフォルダに付きます。</p>
      <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="dvHere" ${path.length < 2 ? 'disabled' : ''}>開いているフォルダを本棚にする</button></div></div>`, d => {
      d.querySelector('#dvHere').onclick = () => {
        const was = dvState().shelfId;
        dvSave(Object.assign(dvState(), { shelfId: cur.id, shelfPath: path.map(p => p.name) }, was && was !== cur.id ? { auto: false, lastAt: 0, last: null, lastErr: '' } : {}));
        if (was && was !== cur.id && window.shoboSync) window.shoboSync.forget();
        DV.view = null; DV.open = {}; DV.err = ''; DV.msg = '本棚を選びました'; closeDlg(); renderDrive();
      };
    });
    let kids;
    try { kids = await window.shoboDrive.folders(cur.id); }
    catch (e) { const ul = dlg.querySelector('#dvFolders'); if (ul) ul.innerHTML = `<li class="none sy-err">${esc(dvErr(e))}</li>`; return; }
    const ul = dlg.querySelector('#dvFolders'); if (!ul || path[path.length - 1] !== cur) return;
    ul.innerHTML = (path.length > 1 ? '<li data-up="1"><span class="ic">↰</span><span class="n">上のフォルダへ</span></li>' : '')
      + (kids.length ? kids.map((k, i) => `<li data-i="${i}"><span class="ic">▸</span><span class="n">${esc(k.name)}${k.shelf ? '<span class="sy-badge">本棚</span>' : ''}</span></li>`).join('') : '<li class="none">中にフォルダがありません</li>');
    ul.onclick = e => {
      if (e.target.closest('[data-up]')) { path.pop(); draw(); return; }
      const li = e.target.closest('[data-i]'); if (!li) return;
      path.push(kids[+li.dataset.i]); draw();
    };
  };
  draw();
}
function renderSettings() {
  if (api.version && !S.ver) api.version().then(v => { S.ver = v; $('#sVer').textContent = '蛇喰鷲書房 ' + v.platform + '　バージョン ' + v.version; }).catch(() => {});
  else if (S.ver) $('#sVer').textContent = '蛇喰鷲書房 ' + S.ver.platform + '　バージョン ' + S.ver.version;
  if (!api.relocatePick) $('#sMove').hidden = true;
  if (IS_ANDROID) { $('#sTrashPanel').hidden = false; trashFold(false); renderTrash(); }
  renderDrive(); renderWebBk();
  $('#sScene').value = P().settings.scene;
  $('#sRuby').value = rubyFmt();
  $('#sFx').checked = !!P().settings.fx;
  $('#sChDate').checked = !!P().settings.chDate;
  $('#sCountWs').checked = !!P().settings.countWs;
  const p = P(); $('#sRoot').textContent = S.root; $('#sGoal').value = p.goal; $('#sDay').value = String(p.dayStart);
  $('#sFont').value = p.settings.font; $('#sGFace').value = p.settings.gface === 'noto' ? 'noto' : 'zen'; $('#sSize').value = p.settings.size; $('#sLh').value = p.settings.lh || 1.95; $('#sVol').value = p.settings.vol; renderPreview();
  const radio = (name, v) => document.querySelectorAll(`input[name=${name}]`).forEach(r => { r.checked = r.value === v; });
  radio('sFoe', p.settings.foeRandom ? 'random' : 'pick');
  if (!api.plotCandidates) $('#sPlotPanel').hidden = true;
  radio('sPlotDef', p.settings.plotDefault === 'fixed' ? 'fixed' : 'auto'); radio('sPlotFolder', p.settings.plotFolder === 'file' ? 'file' : 'folder');
  $('#sPlotClean').checked = !!p.settings.plotClean;
  radio('sPmView', p.settings.pmView === 'raw' ? 'raw' : 'wysi'); radio('sPmTag', p.settings.pmTag === 'chip' ? 'chip' : 'plain');
  $('#sPmSize').value = pmSize(); $('#sPmSizeV').textContent = pmSize() + 'px';
}
$('#sPmSize').addEventListener('input', e => { P().settings.pmSize = Number(e.target.value); $('#sPmSizeV').textContent = e.target.value + 'px'; saveProgress(); if (PM.on) pmSurface(); });
document.querySelectorAll('input[name=sFoe]').forEach(r => r.addEventListener('change', () => { if (!r.checked) return; P().settings.foeRandom = r.value === 'random'; P().foeOf = null; saveProgress(true); renderHP(); }));
document.querySelectorAll('input[name=sPlotDef]').forEach(r => r.addEventListener('change', () => { if (r.checked) { P().settings.plotDefault = r.value; saveProgress(); } }));
document.querySelectorAll('input[name=sPlotFolder]').forEach(r => r.addEventListener('change', () => { if (r.checked) { P().settings.plotFolder = r.value; saveProgress(); } }));
$('#sPlotClean').addEventListener('change', e => { P().settings.plotClean = e.target.checked; saveProgress(); });
document.querySelectorAll('input[name=sPmView]').forEach(r => r.addEventListener('change', () => { if (r.checked) { P().settings.pmView = r.value; saveProgress(); pmSwitchSurface(); } }));
document.querySelectorAll('input[name=sPmTag]').forEach(r => r.addEventListener('change', () => { if (r.checked) { P().settings.pmTag = r.value; saveProgress(); if (PM.on && PM.wy && loaded.key) { const md = wySerialize(); wyRender(wyParse(md)); } } }));
$('#sGoal').addEventListener('change', e => { let v = Math.round(Number(e.target.value) / 100) * 100; v = Math.min(50000, Math.max(100, v || 1000)); e.target.value = v; P().goal = v; saveProgress(true); renderHP(); maybeKill(); maybeTopUp(); toast('目標を' + fmt(v) + '字にしました'); });
$('#sDay').addEventListener('change', e => { P().dayStart = Number(e.target.value); saveProgress(true); renderHP(); });
$('#sFont').addEventListener('change', e => { P().settings.font = e.target.value; saveProgress(); applySettings(); });
$('#sGFace').addEventListener('change', e => { P().settings.gface = e.target.value === 'noto' ? 'noto' : 'zen'; saveProgress(); applySettings(); });
$('#sRuby').addEventListener('change', e => { P().settings.rubyFmt = RUBY_FMTS[e.target.value] ? e.target.value : 'kakuyomu'; saveProgress(); });
$('#sScene').addEventListener('change', e => { P().settings.scene = e.target.value || '　＊　＊　＊'; e.target.value = P().settings.scene; saveProgress(); });
$('#sFx').addEventListener('change', e => { P().settings.fx = e.target.checked; saveProgress(); });
$('#sChDate').addEventListener('change', e => { P().settings.chDate = e.target.checked; saveProgress(); });
// switching the way of counting: the jump in the count is neither damage nor healing (baseLen is reset)
$('#sCountWs').addEventListener('change', async e => {
  P().settings.countWs = e.target.checked; saveProgress(true);
  await syncCountMode();
  if (loaded.key && !PM.on) baseLen = countChars(edText.value);
  setCount(); await refreshWorks();
  toast(e.target.checked ? '空白と改行も字数に数えます' : '空白と改行は字数に数えません');
});
$('#sSize').addEventListener('input', e => { P().settings.size = Number(e.target.value); saveProgress(); applySettings(); });
$('#sLh').addEventListener('input', e => { P().settings.lh = Math.round(Number(e.target.value) * 100) / 100; saveProgress(); applySettings(); if (SR.layer) srRefreshSoon(); });
$('#sVol').addEventListener('input', e => { P().settings.vol = Number(e.target.value); BGM.setVol(P().settings.vol); saveProgress(); });
$('#sRootOpen').addEventListener('click', () => api.openFolder(null));
// v1.1.16: BGM を値下げした分を、前の値段で買っていた人に一度だけ返す。
// コインは「稼いだ分 − 今の値段で数えた買い物」で数え直せる作りなので、返したあとも数え直しとずれない。
function bgmPriceFix(p) {
  if (!p || p.bgm116) return 0;
  const refund = (p.owned.bgm || []).reduce((a, id) => a + Math.max(0, (BGM_OLD_PRICE[id] || 0) - priceOf('bgm', id)), 0);
  p.bgm116 = true; p.coins = (p.coins || 0) + refund;
  return refund;
}
// v1.1.28: 単色スライム（旧「夕焼け」＝橙、旧「夜」＝闇）を120にした差額を、前の値段で買っていた人に一度だけ返す（bgmPriceFix と同じ考え）
function slimePriceFix(p) {
  if (!p || p.slime128) return 0;
  const refund = (p.owned.slime || []).reduce((a, id) => a + Math.max(0, (SLIME_OLD_PRICE[id] || 0) - priceOf('slime', id)), 0);
  p.slime128 = true; p.coins = (p.coins || 0) + refund;
  return refund;
}
async function afterProgressLoad() {
  const rf = bgmPriceFix(S.progress), rs = slimePriceFix(S.progress); await saveProgress(true);
  if (rf) { renderHeader(); toast('BGMの値下げに合わせて、差額の ' + fmt(rf) + ' コインを返しました'); }
  if (rs) { renderHeader(); setTimeout(() => toast('スライムの値下げ（橙・闇は120に）に合わせて、差額の ' + fmt(rs) + ' コインを返しました'), rf ? 3200 : 0); }
}
function priceOf(cat, id) { const list = catalog(cat); const it = list.find(x => x.id === id); return it ? it.price : ((RETIRED[cat] || {})[id] || 0); }
// Coins only come from kills and only go to purchases, so after merging both sides they can be recomputed exactly.
function mergeProgress(local, incoming) {
  const m = withDefaults(JSON.parse(JSON.stringify(local))); const o = withDefaults(incoming);
  adoptLegacy(m); adoptLegacy(o);
  // the same device's ledger can only have grown, so keep the larger value per day; different devices add up
  for (const [id, L] of Object.entries(o.dev)) {
    const a = m.dev[id] || (m.dev[id] = { daily: {}, total: 0 });
    for (const [d, v] of Object.entries(L.daily || {})) a.daily[d] = Math.max(a.daily[d] || 0, v || 0);
    a.total = Math.max(a.total || 0, L.total || 0);
  }
  sumLedgers(m);
  // v1.1.27: 同じ日の記録が両方にあって金額が違うとき（連続日数を端末ごとに数えているため起こる）は、大きい方にそろえる。
  // 前は読み込む側の記録を残していたので、PC とスマホでそれぞれ自分の金額が残り、何度引き継いでもコインがそろわなかった。
  const big = (a, b) => Math.max(Number(a) || 0, Number(b) || 0);
  for (const [d, v] of Object.entries(o.kills)) m.kills[d] = big(m.kills[d], v);
  if (o.killFull) { m.killFull = { ...(m.killFull || {}) }; for (const [d, v] of Object.entries(o.killFull)) m.killFull[d] = big(m.killFull[d], v); }   // 1.2.22
  for (const cat of CATS) m.owned[cat] = [...new Set([...(m.owned[cat] || []), ...(o.owned[cat] || [])])];
  m.zone = { count: Math.max(m.zone.count, o.zone.count), longest: Math.max(m.zone.longest, o.zone.longest), total: Math.max(m.zone.total, o.zone.total) };
  for (const [d, v] of Object.entries(o.zoneDaily)) { const a = m.zoneDaily[d] || { n: 0, ms: 0 }; m.zoneDaily[d] = { n: Math.max(a.n, v.n || 0), ms: Math.max(a.ms, v.ms || 0) }; }
  m.totalWritten = Math.max(m.totalWritten, o.totalWritten);
  for (const key of ['loginRewards', 'levelRewards']) for (const [x, v] of Object.entries(o[key])) m[key][x] = big(m[key][x], v);
  // v1.1.24: the shelf order (mode and the hand-arranged list) follows whichever side changed it last
  if (o.shelf && (Number(o.shelf.at) || 0) > (Number(m.shelf && m.shelf.at) || 0)) m.shelf = JSON.parse(JSON.stringify(o.shelf));
  if ((o.login.last || '') > (m.login.last || '')) m.login = { ...o.login };
  else if (o.login.last && o.login.last === m.login.last) m.login.streak = big(m.login.streak, o.login.streak);   // 同じ日なら長い方の連続日数
  // v1.1.34：そろえる設定は、項目ごとに変えた時刻の新しい方。見た目の設定（DEVICE_SET）はそのまま
  m.setAt = m.setAt || {};
  for (const [k, t] of Object.entries(o.setAt || {})) {
    if (!sharedPaths(o).includes(k) && !sharedPaths(m).includes(k)) continue;
    if ((Number(t) || 0) > (Number(m.setAt[k]) || 0)) { const v = getPath(o, k); if (v !== undefined) setPath(m, k, JSON.parse(JSON.stringify(v))); m.setAt[k] = t; }
  }
  // v1.2.6: 同じ日に別の子が決まっていたら（記録がそろう前に両方で選んだとき）、先に決まった方にそろえる
  if (o.foeOf && o.foeOf.day && (!m.foeOf || !m.foeOf.day || o.foeOf.day > m.foeOf.day
    || (o.foeOf.day === m.foeOf.day && o.foeOf.id !== m.foeOf.id && (Number(o.foeOf.at) || 0) && (Number(o.foeOf.at) || 0) < (Number(m.foeOf.at) || Infinity)))) m.foeOf = { ...o.foeOf };
  // v1.2.6: 討伐対象の記録は、子ごとに日付の新しい方。始まった日は早い方
  for (const key of ['foeSeen', 'foeBought']) if (o[key]) { m[key] = m[key] || {}; for (const [id, d] of Object.entries(o[key])) if (d && (!m[key][id] || d > m[key][id])) m[key][id] = d; }
  if (o.foeStart && (!m.foeStart || o.foeStart < m.foeStart)) m.foeStart = o.foeStart;
  // v1.2.7: 棲みつきポイントは章ごとに新しい方。あらわれた日は早い方、お知らせを見たかはどちらかで見ていれば見た
  if (o.suc) { m.suc = { ...(m.suc || {}) }; for (const [k, r] of Object.entries(o.suc)) if (Array.isArray(r) && (!m.suc[k] || (Number(r[2]) || 0) > (Number(m.suc[k][2]) || 0))) m.suc[k] = r; }
  if (o.sucD) { m.sucD = { ...(m.sucD || {}) }; for (const [k, r] of Object.entries(o.sucD)) if (Array.isArray(r) && (!m.sucD[k] || (Number(r[1]) || 0) > (Number(m.sucD[k][1]) || 0))) m.sucD[k] = r; }   // v1.2.12
  if (o.sucArr && o.sucArr.day) { if (!m.sucArr || !m.sucArr.day || o.sucArr.day < m.sucArr.day) m.sucArr = { day: o.sucArr.day, seen: !!(o.sucArr.seen || (m.sucArr && m.sucArr.seen)) }; else if (o.sucArr.seen) m.sucArr = { ...m.sucArr, seen: true }; }
  if (o.sucChk && (!m.sucChk || o.sucChk > m.sucChk)) m.sucChk = o.sucChk;
  // 1.2.11: 合言葉は受け取った時刻の早い方（2台で入れても期間は延びない）
  if (o.codes) { m.codes = { ...(m.codes || {}) }; for (const [h, t] of Object.entries(o.codes)) if (t && (!m.codes[h] || t < m.codes[h])) m.codes[h] = t; }
  const sum = obj => Object.values(obj).reduce((a, b) => a + (Number(b) || 0), 0);
  const earned = sum(m.kills) + sum(m.loginRewards) + sum(m.levelRewards);
  const spent = CATS.reduce((a, cat) => a + m.owned[cat].reduce((s, id) => s + priceOf(cat, id), 0), 0);
  m.coins = Math.max(0, earned - spent);
  return m;
}
// ---- iPhone (web) only: a reminder on the bookshelf to save a backup into the Files app ----
// shown when something was written since the last backup and 7 days have passed (or never backed up);
// 「あとで」 hides it for a day. The last backup time lives in this device's storage.
const BK_KEY = 'ss.webBackup', BK_EVERY = 7 * 864e5, BK_LATER = 864e5;
const bkState = () => lsGet(BK_KEY, null) || {};
function bkMark() { lsSet(BK_KEY, { at: Date.now(), later: 0 }); renderBkNag(); }
function renderBkNag() {
  const el = $('#bkNag'); if (!el) return;
  const s = bkState(), now = Date.now();
  const chars = S.works.reduce((n, w) => n + (w.chars || 0), 0);
  const wrote = S.works.reduce((m, w) => Math.max(m, w.updatedAt || 0), 0);
  let msg = '';
  if (IS_WEB && WB) { if (wbNag(el, s, now, chars)) return; }   // 1.2.5：ドライブにつないでいる人・空の本棚
  if (IS_WEB && chars > 0 && !(s.later && now < s.later)) {
    if (!s.at) msg = 'まだ一度もバックアップしていません。';
    else if (now - s.at >= BK_EVERY && wrote > s.at) msg = `前のバックアップから${Math.floor((now - s.at) / 864e5)}日たちました。`;
  }
  el.hidden = !msg; if (!msg) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="bk-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg></div>
  <div class="bk-t"><b>バックアップのお知らせ</b><span>${msg}iPhoneの「ファイル」に保存しておくと、書房のデータが消えてしまったときに戻せます。</span><span class="bk-how">「今すぐ保存」→ 共有メニューの「"ファイル"に保存」→「このiPhone内」</span>${WB ? '<span class="bk-how">設定の「ドライブにバックアップ」で Google ドライブにつなぐと、自動でバックアップされるようになります。</span>' : ''}</div>
  <div class="bk-b"><button type="button" class="btn ghost sm" id="bkLater">あとで</button><button type="button" class="btn gold sm" id="bkNow">今すぐ保存</button></div>`;
  $('#bkLater').onclick = () => { const st = bkState(); st.later = Date.now() + BK_LATER; lsSet(BK_KEY, st); renderBkNag(); };
  $('#bkNow').onclick = () => runBackup();
}
async function runBackup() {
  await saveChapter(); await memoSave(); await saveProgress(true);
  try {
    const r = await api.exportBundle();
    if (r) { if (IS_WEB) bkMark(); toast(IS_WEB ? `${r.works}作品・${r.chapters}章をバックアップしました` : `${r.works}作品・${r.chapters}章を書き出しました`); }
  } catch (e) { fileErr(e, '書き出せませんでした'); }
}
$('#bExport').addEventListener('click', async () => {
  return runBackup();
});
// 引き継ぎファイル・ドライブのバックアップを合わせたあとの報告
function bundleDone(r, title) {
  openDlg(`<div class="dlg"><h3>${esc(title)}</h3><p style="margin:0;font-variant-numeric:tabular-nums">新しい作品 ${r.newWorks}　追加した章 ${r.added}<br>新しい方に更新した章 ${r.updated}${r.looks ? '<br>装丁をそろえた作品 ' + r.looks : ''}　そのままの章 ${r.kept}${r.memos ? `<br>新しい方に更新したメモ ${r.memos}` : ''}${r.plots ? `<br>PCの版に差し替えたプロット ${r.plots}` : ''}${r.plotsKept ? `<br>スマホの方が新しいので残したプロット ${r.plotsKept}` : ''}${r.phonePlots ? `<br>スマホで直したプロット ${r.phonePlots}（新しい版として作品フォルダに入れました）` : ''}</p><div class="row"><span class="spacer"></span><button class="btn gold" data-close>閉じる</button></div></div>`);
}
$('#bImport').addEventListener('click', async () => {
  await saveChapter(); await memoSave(); await saveProgress(true);
  try {
    const r = await api.importBundle(); if (!r) return;
    if (r.progress) { S.progress = mergeProgress(S.progress, r.progress); await saveProgress(true); }
    loaded.key = null; memo.key = null; await refreshWorks(); renderHeader(); renderHP(); renderSettings();
    bundleDone(r, '読み込みました');
  } catch (e) { toast(e.code === 'BAD_BUNDLE' || /引き継ぎ|読め/.test(e.message) ? '引き継ぎファイルとして読めませんでした' : '読み込めませんでした'); }
});
$('#sRootChange').addEventListener('click', async () => {
  await saveChapter(); await saveProgress(true);
  try {
    const r = await api.chooseRoot(); if (!r) return;
    S.root = r; const prog = await api.readProgress();
    if (prog) { S.progress = withDefaults(prog); adoptLegacy(S.progress); sumLedgers(S.progress); if (!S.progress.bgm116 || !S.progress.slime128) await afterProgressLoad(); } else await saveProgress(true);
    S.curWork = S.curCh = null; loaded.key = null; S.openWork = null;
    await refreshWorks(); renderSettings(); renderHeader(); renderHP();
    toast(prog ? 'このフォルダの記録を読み込みました' : '保存先を変えました。コインや記録は引き継いでいます');
  } catch (e) { fileErr(e, '保存先を変えられませんでした'); }
});


/* ---------- v1.2.5 ウェブ版：ドライブにバックアップ（ios-web/web-backup.js。仕組みの説明もそちら） ---------- */
const WB = IS_WEB ? (window.shoboBackup || null) : null;
const WBV = { busy: '', msg: '', err: '' };
const wbTime = t => { const d = new Date(t), n = new Date(), hm = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); return d.toDateString() === n.toDateString() ? '今日 ' + hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm; };
const wbSize = i => i ? `${i.works}作品・${i.chapters}章` + (i.chars ? `・${i.chars >= 1e4 ? (i.chars / 1e4).toFixed(1) + '万' : i.chars}字` : '') : '';
const wbErr = e => e && e.code === 'NEED_LOGIN' ? 'Google とのつながりが切れています' : (e && e.message) || 'うまくいきませんでした';
async function wbFlush() { try { await saveChapter(); await memoSave(); await saveProgress(true); } catch (e) {} }
// Google のページへ行く（戻ってくると wbAfterBoot が続きをする）
async function wbGo(purpose) { await wbFlush(); WB.connect(purpose); }
function renderWebBk() {
  const panel = $('#sWebBkPanel'); if (!panel) return; panel.hidden = !WB; if (!WB) return;
  const s = WB.state(), body = $('#sWebBkBody');
  const msg = (WBV.err ? `<p class="sy-err">${esc(WBV.err)}</p>` : '') + (WBV.msg ? `<p class="sy-ok">${esc(WBV.msg)}</p>` : '');
  if (!s.email) {
    body.innerHTML = `<p class="note">書房のデータ（全作品・メモ・プロット・コイン・討伐記録）を、Googleドライブに自動でバックアップします。iPhoneをなくしたり機種を変えたりしても、ドライブから戻せます。</p>
      <div class="row"><button class="btn gold" id="wbIn">Googleでつなぐ</button></div>${msg}
      <p class="note">書房が触れるのは、書房が作る「蛇喰鷲書房_バックアップ」フォルダの中だけです。ドライブのほかのファイルは見えません。</p>
      <p class="note">つなぐと、記念の装丁「雲海駆動記念」がもらえます。</p>`;
  } else {
    const late = s.pending && s.pending > (s.lastAt || 0);
    const st = s.needLogin
      ? `<p class="sy-err">Google とのつながりが切れています。もう一度つなぐと、また自動でバックアップします。</p><div class="row"><button class="btn gold" id="wbRe">つなぎ直す</button></div>`
      : `<p class="sy-on"><span class="dot${WBV.busy ? ' busy' : ''}"></span>${WBV.busy === 'backup' ? 'バックアップしています…' : WBV.busy === 'list' ? 'ドライブを見ています…' : '自動でバックアップしています'}</p>`;
    const last = s.lastAt ? `最後のバックアップ ${wbTime(s.lastAt)}${s.lastInfo ? `（${wbSize(s.lastInfo)}）` : ''}` : 'まだバックアップしていません';
    const wait = late && !s.needLogin ? `<p class="note">${s.online ? '書いた分は、書く手を止めて1分たつとバックアップします。' : '書いた分は、次に書房を開いたときにバックアップします。'}</p>` : '';
    const er = s.lastErr && s.lastErrAt > (s.lastAt || 0) ? `<p class="sy-err">${esc(s.lastErr)}</p>` : '';
    body.innerHTML = `<div class="sy-acct"><div class="av">${esc((s.name || s.email).slice(0, 1))}</div><div class="t">${s.needLogin ? 'つながりが切れています' : 'つないでいます'}<br><span class="muted">${esc(s.email)}</span></div><button class="btn sm" id="wbOut">やめる</button></div>
      <div class="sy-box">${st}<p class="note">${esc(last)}</p>${wait}${er}
      <p class="note">書く手を止めて1分たつと送ります。ドライブには1日1つ、30日分を残します。書房を開いたとき、Google の画面が一瞬出ることがあります（つながりを確かめています）。</p>
      <div class="row"><button class="btn sm" id="wbNow" ${WBV.busy ? 'disabled' : ''}>今すぐバックアップ</button><button class="btn sm" id="wbList" ${WBV.busy ? 'disabled' : ''}>ドライブから戻す</button></div></div>${msg}`;
  }
  const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  on('wbIn', () => wbGo('connect')); on('wbRe', () => wbGo('connect'));
  on('wbNow', wbNow); on('wbList', () => wbRestoreOpen());
  on('wbOut', async () => {
    if (!(await confirmDlg('ドライブにつなぐのをやめる', 'このiPhoneから、ドライブへ自動でバックアップしなくなります。ドライブにあるバックアップは消えません。', 'やめる'))) return;
    await WB.disconnect(); WBV.msg = 'つなぐのをやめました'; WBV.err = ''; renderWebBk(); renderBkNag();
  });
}
async function wbNow() {
  if (WBV.busy) return;
  if (!WB.state().online) return wbGo('backup');
  WBV.busy = 'backup'; WBV.err = WBV.msg = ''; renderWebBk();
  await wbFlush();
  try { const r = await WB.backupNow('button'); WBV.msg = r.skipped ? '本棚が空なので、バックアップしませんでした' : 'バックアップしました'; }
  catch (e) { if (e.code === 'NEED_LOGIN') { WBV.busy = ''; return wbGo('backup'); } WBV.err = wbErr(e); }
  finally { WBV.busy = ''; renderWebBk(); renderBkNag(); }
}
// 戻すバックアップを選ぶ
async function wbRestoreOpen() {
  if (!WB.state().online) return wbGo('restore');
  WBV.busy = 'list'; renderWebBk();
  openDlg(`<div class="dlg sy-pick"><h3>ドライブから戻す</h3><p class="note">ドライブを見ています…</p></div>`);
  let list;
  try { list = await WB.list(); }
  catch (e) { WBV.busy = ''; renderWebBk(); if (e.code === 'NEED_LOGIN') { closeDlg(); return wbGo('restore'); } const p = dlg.querySelector('.note'); if (p) { p.className = 'sy-err'; p.textContent = wbErr(e); } return; }
  WBV.busy = ''; renderWebBk();
  if (!list.length) { openDlg(`<div class="dlg"><h3>ドライブから戻す</h3><p style="margin:0">ドライブに、書房のバックアップがまだありません。</p><div class="row"><span class="spacer"></span><button class="btn gold" data-close>閉じる</button></div></div>`); return; }
  let pick = list[0].id, more = false;
  const row = (b, i) => `<li data-wb="${esc(b.id)}" style="${b.id === pick ? 'background:var(--panel-2)' : ''}"><span class="ic">${b.id === pick ? '●' : '○'}</span><span class="n">${esc(wbTime(b.at))}<br><span class="m">${esc(wbSize(b))}</span></span><span class="m">${b.kind === 'before' ? '戻す前の控え' : i === 0 ? 'いちばん新しい' : ''}${b.mine ? '' : (b.kind === 'before' || i === 0 ? '・' : '') + 'ほかの端末'}</span></li>`;
  const draw = () => {
    const shown = more ? list : list.slice(0, 6);
    openDlg(`<div class="dlg sy-pick"><h3>ドライブから戻す</h3><p class="note" style="margin:0 0 8px">戻すバックアップを選んでください（1日1つ、30日分）。</p>
      <ul class="sy-list" id="wbL">${shown.map(row).join('')}${!more && list.length > 6 ? `<li class="none" id="wbMore">もっと前の分（${list.length - 6}） ▾</li>` : ''}</ul>
      <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="wbGo">これに戻す</button></div></div>`, d => {
      d.querySelector('#wbL').onclick = e => { if (e.target.closest('#wbMore')) { more = true; return draw(); } const li = e.target.closest('[data-wb]'); if (li) { pick = li.dataset.wb; draw(); } };
      d.querySelector('#wbGo').onclick = () => wbRestore(list.find(b => b.id === pick));
    });
  };
  draw();
}
async function wbRestore(b) {
  if (!b) return;
  const d = new Date(b.at);
  const ok = await confirmDlg(`${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} のバックアップに戻す`,
    'このiPhoneの作品と合わせます。同じ章は、新しい方を残します。コイン・討伐記録・買った物は、両方を合わせます。戻す前のこのiPhoneの中身も、念のためドライブに残します。', '戻す', 'gold');
  if (!ok) return;
  openDlg(`<div class="dlg"><h3>戻しています…</h3><p class="note" style="margin:0">ドライブから読んでいます。閉じずにお待ちください。</p></div>`, x => x.addEventListener('cancel', e => e.preventDefault()));
  await wbFlush();
  try {
    const r = await WB.restore(b.id);
    if (r.progress) { S.progress = mergeProgress(S.progress, r.progress); await saveProgress(true); }
    loaded.key = null; memo.key = null; await refreshWorks(); renderHeader(); renderHP(); renderSettings();
    bundleDone(r, 'ドライブから戻しました');
  } catch (e) {
    if (e.code === 'NEED_LOGIN') { closeDlg(); return wbGo('restore'); }
    openDlg(`<div class="dlg"><h3>戻せませんでした</h3><p style="margin:0">${esc(wbErr(e))}</p><div class="row"><span class="spacer"></span><button class="btn gold" data-close>閉じる</button></div></div>`);
  }
}
// 本棚のお知らせ（renderBkNag から）。出したら true
function wbNag(el, bs, now, chars) {
  const w = WB.state();
  const sub = document.querySelector('#lib-list .lib-head p');
  if (sub) sub.textContent = w.email ? '作品と章はこのiPhoneの中に保存されます。Googleドライブにも自動でバックアップしています。ファイルとは取り込み・書き出しでやり取りします。' : '作品と章はこのiPhoneの中に保存されます。インターネットには送られません。ファイルとは取り込み・書き出しでやり取りします。';
  const ic = d => `<div class="bk-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 8.5a4 4 0 0 1-.5 9.5z"/><path d="${d}"/></svg></div>`;
  if (!w.email && !S.works.length) {
    el.hidden = false;
    el.innerHTML = ic('M12 11v6M9.5 14.5 12 17l2.5-2.5') + `<div class="bk-t"><b>ドライブから戻せます</b><span>前の端末で書房をドライブにつないでいたなら、Googleでつなぐだけで、作品・コイン・買った物をそのまま戻せます。</span></div>
      <div class="bk-b"><button type="button" class="btn gold sm" id="wbInv">Googleでつないで戻す</button></div>`;
    $('#wbInv').onclick = () => wbGo('restore'); return true;
  }
  if (!w.email) return false;
  const since = w.lastAt || w.connectedAt || now;
  const stuck = chars > 0 && (w.needLogin || (w.pending > (w.lastAt || 0) && now - since >= 3 * 864e5));
  if (!stuck || (bs.later && now < bs.later)) { el.hidden = true; el.innerHTML = ''; return true; }
  const days = Math.floor((now - since) / 864e5);
  el.hidden = false;
  el.innerHTML = ic('M12 11v6M9.5 13.5 12 11l2.5 2.5') + `<div class="bk-t"><b>ドライブにバックアップできていません</b><span>${w.lastAt && days >= 1 ? `前のバックアップから${days}日たちました。` : ''}${w.needLogin ? 'Googleとのつながりが切れたので、もう一度つないでください。' : '書房を開いても、Googleにつなぎ直せていません。もう一度つないでください。'}</span></div>
    <div class="bk-b"><button type="button" class="btn ghost sm" id="bkLater">あとで</button><button type="button" class="btn gold sm" id="wbRe2">つなぎ直す</button></div>`;
  $('#bkLater').onclick = () => { const st = bkState(); st.later = Date.now() + BK_LATER; lsSet(BK_KEY, st); renderBkNag(); };
  $('#wbRe2').onclick = () => wbGo('connect');
  return true;
}
// Google から戻ってきたあと（起動の最後）
async function wbAfterBoot() {
  WB.onChange(() => { if (S.view === 'settings') renderWebBk(); if (S.view === 'library') renderBkNag(); });
  const b = WB.back; if (!b || b.quiet) return;
  if (!b.ok) { toast(b.error === 'access_denied' ? 'Googleにつなぐのをやめました' : 'Googleにつなげませんでした'); return; }
  try { await WB.afterLogin(); } catch (e) { toast('Googleのアカウントを読めませんでした'); return; }
  renderBkNag(); if (S.view === 'settings') renderWebBk();
  const later = fn => { const t = () => dlg.open ? dlg.addEventListener('close', () => setTimeout(t, 800), { once: true }) : fn(); setTimeout(t, 1200); };
  later(() => {
    giveUnkai();
    const next = () => {
      if (b.purpose === 'restore') return wbRestoreOpen();
      WB.backupNow('connect').then(r => { if (!r.skipped) toast('ドライブにバックアップしました'); }).catch(e => toast(wbErr(e)));
    };
    if (dlg.open) dlg.addEventListener('close', () => setTimeout(next, 400), { once: true }); else next();
  });
}

/* ---------- phone: keyboard-aware height, back button, recently deleted ---------- */
if (IS_ANDROID) {
  const sub = document.querySelector('#lib-list .lib-head p'); if (sub) sub.textContent = IS_WEB ? '作品と章はこのiPhoneの中に保存されます。インターネットには送られません。ファイルとは取り込み・書き出しでやり取りします。' : '作品と章はこのスマホの中に保存されます。Driveとは取り込み・書き出しでやり取りします。';
  const scene = $('#edScene'); if (scene) scene.title = '場面転換を入れる';
}
if (IS_WEB) {
  // on the iPhone the hand-over file is the backup: keep it in iCloud Drive
  $('#bxHead').textContent = 'バックアップ（引き継ぎファイル）';
  $('#bxNote').textContent = '全作品とコイン・討伐記録を1つのファイルにまとめます。共有メニューの「"ファイル"に保存」で iCloud Drive に入れておけば、iPhoneを替えたときや中身が消えてしまったときに「読み込む」で戻せます。';
}
if (window.visualViewport) {
  const vv = window.visualViewport;
  // v1.1.13 (iPhone web): Safari lifts the whole page to show the caret while we also shrink the writing view to fit
  // above the keyboard, so the top went off-screen with a black gap below. In the writing view the page always fits
  // the visible area, so put it back at the top whenever the keyboard opens or Safari pans.
  // 1.2.16: キーボードを下ろしたあとも Safari がページをずらしたまま残すことがあるので、執筆画面ではキーボードが出ていなくても戻す（小松竹さんの報告）
  const pin = () => { if (IS_WEB && document.body.classList.contains('mode-editor') && (window.scrollY || vv.offsetTop)) { dg('ページを上に戻す'); window.scrollTo(0, 0); } };
  const upd = () => { document.documentElement.style.setProperty('--vvh', vv.height + 'px'); document.body.classList.toggle('kb-open', window.innerHeight - vv.height > 120 || (IS_ANDROID && screen.height - vv.height > screen.height * 0.3)); pin(); requestAnimationFrame(pin); };
  vv.addEventListener('resize', upd); vv.addEventListener('scroll', pin); upd();
  // 1.2.15（ウェブ版）: キーボードが出て欄が縮んだら、キャレットの行が見えるところまで欄を動かす（Safari はしてくれない。出る途中で何度か小さくなるので少し待っても）
  vv.addEventListener('resize', () => { if (phTouched) return; phNudges = Math.min(phNudges, 1); phoneKeepSoon(); phoneLater(250); phoneLater(550); if (document.activeElement === edText) phoneWatch(1200); });   // 1.2.17: 出たあとも少し見張る（指で欄を動かしたあとはしない）
  // v1.1.18: 開いた直後にキーボードが出て欄が縮んだら、もう一度一番下へ（キャレットが最後にあるときだけ）
  vv.addEventListener('resize', () => { if (!PM.on && performance.now() < endUntil && edText.selectionStart === edText.value.length) requestAnimationFrame(caretToEnd); });
  if (IS_WEB) document.addEventListener('focusin', e => { if (e.target === edText || (e.target.closest && e.target.closest('#pmEd'))) { setTimeout(pin, 60); setTimeout(pin, 350); } });
  if (IS_WEB) document.addEventListener('focusout', () => { for (const ms of [80, 350, 700]) setTimeout(pin, ms); });
}
if (api.onBack) api.onBack(() => {
  if (dlg.open) { closeDlg(); return; }
  if (RD.on) { const a = $('#reader .rd-aa'), b = $('#reader .rd-bm'); if (a && !a.hidden) rdAa(false); else if (b && !b.hidden) rdBm(false); else closeReader(); return; }
  if (S.tidy) { S.tidy = false; S.picked.clear(); renderLibrary(); return; }
  if (S.view === 'library' && S.openWork) { S.openWork = null; renderLibrary(); return; }
  if (S.view === 'editor' && S.curWork) { saveChapter(); openWork(S.curWork); return; }
  if (S.view !== 'library') { setView('library'); return; }
  api.minimize && api.minimize();
});
// 1.2.1 最近消したもの：見出しを押して開け閉め。設定を開くたびに閉じた状態から（元に戻したあとは開いたまま）
function trashFold(open) {
  const h = $('#sTrashHead'), b = $('#sTrashBody'); if (!h || !b) return;
  b.hidden = !open; h.setAttribute('aria-expanded', String(!!open)); h.querySelector('.tp-a').textContent = open ? '▾' : '▸';
}
{
  const h = $('#sTrashHead');
  if (h) {
    h.addEventListener('click', () => trashFold($('#sTrashBody').hidden));
    h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); trashFold($('#sTrashBody').hidden); } });
  }
}
async function renderTrash() {
  if (!api.listTrash) return;
  const ul = $('#sTrashList'); let items = [];
  try { items = await api.listTrash(); } catch (e) {}
  $('#sTrashN').textContent = items.length ? items.length + '件' : 'なし';
  ul.innerHTML = items.length ? items.map(t => `<li><span class="t">${t.kind === 'work' ? '作品' : '章'}「${esc(t.name)}」${t.kind === 'chapter' ? `<span class="muted small">（${esc(t.work)}）</span>` : ''}<br><span class="muted small">${new Date(t.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}に消去</span></span><button class="btn sm" data-restore="${esc(t.id)}">元に戻す</button></li>`).join('')
    : '<li class="muted small">最近消したものはありません。</li>';
  ul.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', async () => {
    try { const r = await api.restoreTrash(b.dataset.restore); await refreshWorks(); renderTrash(); toast('「' + r + '」を元に戻しました'); } catch (e) { toast('元に戻せませんでした'); }
  }));
}


/* ---------- moving the shelf to another folder (PC) ---------- */
if (api.relocatePick) $('#sMove').addEventListener('click', async () => {
  await saveChapter(); await saveProgress(true);
  let pick;
  try { pick = await api.relocatePick(); } catch (e) { toast(e.message && /本棚/.test(e.message) ? e.message : '引っ越し先を調べられませんでした'); return; }
  if (!pick) return;
  const pl = pick.plan;
  const sum = k => pl.reduce((n, it) => n + it[k].length, 0);
  const destOnly = sum('destOnly');
  const rows = pl.map(it => `<li><b>${esc(it.work)}</b>　<span class="muted small">${it.isNew ? '新しく作る' : '同じ名前の作品に合流'}</span><br><span class="small">${[
    it.add.length ? `追加 ${it.add.length}章` : '', it.overwrite.length ? `<span style="color:var(--danger)">上書き ${it.overwrite.length}章</span>（${esc(it.overwrite.slice(0, 4).join('、'))}${it.overwrite.length > 4 ? ' ほか' : ''}）` : '',
    it.same.length ? `同じ内容 ${it.same.length}章` : '', it.destOnly.length ? `<span class="muted">引っ越し先にだけあるファイル ${it.destOnly.length}</span>` : ''].filter(Boolean).join('　')}</span></li>`).join('');
  openDlg(`<div class="dlg"><h3>本棚を引っ越す</h3><div class="pathbox">${esc(pick.dest)}</div>
    <ul class="move-plan">${rows || '<li class="muted">作品がありません</li>'}</ul>
    ${sum('overwrite') ? `<p class="note">上書きされる章の、引っ越し先にあった元の原稿は「_書房の記録\\backup\\引っ越し_日付」に退避してから入れ替えます。</p>` : ''}
    ${destOnly ? `<label class="check"><input type="checkbox" id="mvHide" checked> 引っ越し先にだけあるファイル（メモや旧原稿など ${destOnly}件）は章の一覧から隠しておく<br></label><p class="note" style="margin:0">消しはしません。作品ページの「隠しているファイル」からいつでも戻せます。</p>` : ''}
    <p class="note" style="margin:0">コインや討伐記録は、両方の記録を合わせます。今の本棚（${esc(S.root)}）は消さずに残します。</p>
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>やめる</button><button class="btn gold" id="mvGo">引っ越す</button></div></div>`, d => {
    d.querySelector('#mvGo').addEventListener('click', async () => {
      const hide = !!(d.querySelector('#mvHide') && d.querySelector('#mvHide').checked);
      d.querySelector('#mvGo').disabled = true; d.querySelector('#mvGo').textContent = '引っ越し中…';
      try {
        const res = await api.relocateRun(pick.picked, pick.dest, { hideDestOnly: hide });
        const prog = await api.readProgress();
        S.progress = prog ? mergeProgress(S.progress, prog) : S.progress; await saveProgress(true);
        S.root = res.root; S.curWork = S.curCh = null; loaded.key = null; S.openWork = null; lsSet('ss.curWork', null);
        closeDlg(); await refreshWorks(); renderSettings(); renderHeader(); renderHP();
        toast('引っ越しました');
      } catch (e) { closeDlg(); fileErr(e, '引っ越しの途中で失敗しました。元の本棚はそのまま残っています'); }
    });
  });
});

/* ---------- v1.1.18 本棚シェア ----------
   本棚をカード（PNG）にして、SNS や LINE に送れるようにする。横長 1200×675／縦長 1080×1920。
   - 棚にのせる作品と題の伏せ方（異世界文字・和風文字・ヴォイニッチ風・文字化け）は作品ごとに作品ページで選ぶ（_作品情報.json の share）
   - 数字はうそをつかない：のせていない作品も数える。そのかわり棚に「ほか○作は棚にのせていません」と出す
   - カードは画面の外に本物の背表紙で組んで、SVG の foreignObject に入れて canvas に描く（使った字の分だけフォントを埋め込む）
   - PC は保存・コピー。スマホと iPhone 版は共有メニュー。iPhone で画像にできない・共有できないときは「長押しで保存」の表示 */
const SH_STATS = [['works', '作品'], ['chars', '本棚の文字数'], ['genko', '原稿用紙にすると'], ['level', '書き手のレベル'], ['written', 'このアプリで書いた字'],
  ['kills', '討伐した数'], ['streak', '連続討伐'], ['zoneN', 'ゾーンに入った回数'], ['zoneMax', 'いちばん長いゾーン'], ['zoneSum', 'ゾーンの合計']];
function shareCfg() {
  const s = P().settings.share || {};
  return { name: String(s.name || ''), lay: s.lay === 'port' ? 'port' : 'land', stats: { ...Object.fromEntries(SH_STATS.map(([k]) => [k, true])), ...(s.stats || {}) } };
}
function workShare(w) {
  const s = w.share || {}; let hide = typeof s.hide === 'string' ? s.hide : '';
  if (hide && !SCRIPTS.some(x => x.id === hide)) hide = '';
  if (hide && !(P().owned.script || []).includes(hide)) hide = 'cyr';   // 持っていない字（引き継ぎなどで）なら異世界文字で伏せる
  return { show: s.show !== false, hide };
}
// 背表紙（伏せ字つき）。文字化けはふつうの字なので題字として書く。ほかの字は fakeTitles() が DOM に入れたあとで重ねる
// 商店の見本：金の枠の札に、字を大きく書く（細い背表紙だと窮屈で、文字化けははみ出したため）
function scriptSample(id) {
  if (id === 'moji') return `<div class="ss-plate"><span class="ss-moji">${esc(FAKE.mojibake('小説'))}</span></div>`;
  if (id === 'wa') return `<div class="ss-plate v">${FAKE.svgV('蛇喰鷲').html}</div>`;
  return `<div class="ss-plate">${FAKE.svg('蛇喰鷲書房', id === 'voy' ? 'voy' : 'cyr').html}</div>`;
}
function fakeSpine(cover, title, w, h, mode, brk) {
  if (!mode) return spineHTML(cover, title, w, h, brk);
  if (mode === 'moji') return spineHTML(cover, FAKE.mojibake(title), w, h, '');
  return spineHTML(cover, title, w, h, brk).replace('<div class="spine', `<div data-fake="${mode}" data-t="${esc(title)}" data-c="${esc(cover)}" class="spine`);
}
function fakeTitles(root) {
  root.querySelectorAll('.spine[data-fake]').forEach(sp => {
    if (sp.querySelector('.fk')) return;
    const t = sp.querySelector('.sp-title'); if (!t) return;
    const mode = sp.dataset.fake, title = sp.dataset.t.replace(/\s/g, ''), W = sp.offsetWidth, H = sp.offsetHeight;
    const cs = getComputedStyle(t), col = cs.color;
    // 題箋や札のある装丁は、その地を残して中に書く。ほかは題字が始まる位置から、題字に使ってよい長さの中に
    const lab = sp.classList.contains('sp-label') || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none';
    const [ratio, padv] = TITLE_ROOM[sp.dataset.c] || [0.64, LABELED.includes(sp.dataset.c) ? 12 : 0];
    let top = 0, el = t; while (el && el !== sp) { top += el.offsetTop; el = el.offsetParent; }
    const room = lab ? t.offsetHeight - 10 : H * ratio - padv - 6;
    t.style.color = 'transparent'; t.style.textShadow = 'none';
    const f = document.createElement('div'); f.className = 'fk'; f.setAttribute('aria-hidden', 'true');
    let fw, fh, rot = '';
    if (mode === 'wa') {   // 縦に積む
      const g = FAKE.svgV(title); fw = Math.min(W * 0.42, 15); fh = g.h * fw / g.w; if (fh > room) { fh = room; fw = fh * g.w / g.h; } f.innerHTML = g.html;
    } else {               // 洋書のように横倒し
      const g = FAKE.svg(title, mode === 'voy' ? 'voy' : 'cyr'); let th = Math.min(W * 0.4, 15), len = g.w * th / g.h; if (len > room) { len = room; th = len * g.h / g.w; }
      f.innerHTML = g.html; fw = len; fh = th; rot = ' rotate(90deg)';
    }
    const along = rot ? fw : fh, cy = lab ? top + t.offsetHeight / 2 : top + along / 2;
    f.style.cssText = `position:absolute;z-index:3;left:50%;top:${cy}px;width:${fw}px;height:${fh}px;color:${col};transform:translate(-50%,-50%)${rot};pointer-events:none`;
    sp.appendChild(f);
  });
}
// ---- 作品ページの「本棚シェア」 ----
function shareFieldHTML(w) {
  const ws = workShare(w), own = P().owned.script || ['cyr'];
  const opts = [['', 'そのまま'], ...SCRIPTS.filter(x => own.includes(x.id)).map(x => [x.id, x.name])];
  return `<div class="field share-field"><label>本棚シェア</label>
    <label class="check"><input type="checkbox" id="wShShow"${ws.show ? ' checked' : ''}> カードの棚にのせる</label>
    <div class="row" style="gap:8px;align-items:center;flex-wrap:nowrap"><span class="small">題</span><select class="input sm" id="wShHide">${opts.map(([v, n]) => `<option value="${v}"${v === ws.hide ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="muted small">のせなくても、作品数や文字数には数えます。${own.length < SCRIPTS.length ? 'ほかの伏せ字は商店の「おまけ」にあります。' : ''}</div></div>`;
}
function bindShareField(w) {
  const show = $('#wShShow'), hide = $('#wShHide'); if (!show) return;
  // 続けて変えても追い越さないよう、保存は順番に。保存するときのいちばん新しい値を書く
  let q = Promise.resolve();
  const save = () => { q = q.then(async () => {
    const v = { show: show.checked, hide: hide.value };
    try { await api.setFace(w.id, { share: v }); w.share = v; } catch (e) { fileErr(e, '本棚シェアの設定を保存できませんでした'); }
  }); clearTimeout(save.t); save.t = setTimeout(() => q.then(() => refreshWorks(true)), 400); };
  show.addEventListener('change', save); hide.addEventListener('change', save);
}
// ---- 数字（原稿用紙は章の中身から数える。章の更新日時が同じなら前に数えた値を使う） ----
const genkoCache = new Map();
async function genkoTotal(works) {
  let sum = 0;
  for (const w of works) for (const ch of w.chapters || []) {
    const key = w.id + '/' + ch.id, c = genkoCache.get(key);
    if (c && c.mtime === ch.mtime) { sum += c.v; continue; }
    try { const r = await api.readChapter(w.id, ch.id); const v = genkoSheets(r.text); genkoCache.set(key, { mtime: ch.mtime, v }); sum += v; } catch (e) {}
  }
  return sum;
}
async function shareStats(works) {
  const p = P(), x = xpInfo(p.totalWritten);
  const chars = works.reduce((a, w) => a + (w.chars || 0), 0);
  return { works: [fmt(works.length), '作'], chars: [fmt(chars), '字'], genko: ['約' + fmt(Math.round(await genkoTotal(works))), '枚'], level: ['Lv ' + x.lv, titleOf(x.lv)],
    written: [fmt(p.totalWritten), '字'], kills: [fmt(Object.keys(p.kills).length), '体'], streak: [fmt(currentStreak()), '日'],
    zoneN: [fmt(p.zone.count), '回'], zoneMax: [mmss(p.zone.longest), ''], zoneSum: [mmss(p.zone.total), ''] };
}
// ---- カードを組む（画面の外に置く） ----
const CARD = { land: { W: 1200, H: 675, kmax: 1.5 }, port: { W: 1080, H: 1920, kmax: 2.3 } };
async function buildCard() {
  const cfg = shareCfg(), L = CARD[cfg.lay], all = S.works.slice(), shown = all.filter(w => workShare(w).show);
  const st = await shareStats(all), d = new Date();
  const old = $('#shareCard'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'shareCard'; el.className = 'sc-' + cfg.lay;
  const keys = SH_STATS.filter(([k]) => cfg.stats[k]);
  el.innerHTML = `<div class="sc-fr"></div><div class="sc-fr2"></div>
    <div class="sc-hd"><img src="icon.png" alt=""><div><div class="sc-ttl">${esc(cfg.name.trim() ? cfg.name.trim() + 'の本棚' : 'わたしの本棚')}</div><div class="sc-sub">蛇喰鷲書房</div></div></div>
    <div class="sc-case${keys.length ? '' : ' wide'}">${shown.length < all.length ? `<div class="sc-more">ほか ${all.length - shown.length} 作は棚にのせていません</div>` : ''}<div class="sc-rows"></div></div>
    ${keys.length ? `<div class="sc-stats${keys.length <= 4 && cfg.lay === 'land' ? ' one' : ''}">${keys.map(([k, n]) => `<div class="sc-st"><div class="sc-k">${n}</div><div class="sc-v">${esc(st[k][0])}<small>${esc(st[k][1])}</small></div></div>`).join('')}</div>` : ''}
    <div class="sc-ft">${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}</div>`;
  document.body.appendChild(el);
  // 棚の段の数：背表紙がいちばん大きく見える段数（1〜4段）
  const rowsEl = el.querySelector('.sc-rows'), CW = rowsEl.clientWidth - 40, CH = rowsEl.clientHeight;
  const items = shown.map(w => ({ w, sw: spineWidth(w.chars), sh: 200 + hashN(w.id) % 29 }));
  let best = { k: 0, rows: [] };
  if (items.length) for (let r = 1; r <= Math.min(4, items.length); r++) {
    const total = items.reduce((a, it) => a + it.sw + 6, 0), rows = []; let cur = [], acc = 0;
    for (const it of items) { if (cur.length && acc + it.sw > total / r * 1.02 && rows.length < r - 1) { rows.push(cur); cur = []; acc = 0; } cur.push(it); acc += it.sw + 6; }
    rows.push(cur);
    const maxW = Math.max(...rows.map(rw => rw.reduce((a, it) => a + it.sw + 6, 0))), maxH = Math.max(...items.map(it => it.sh));
    const k = Math.min(L.kmax, CW / maxW, (CH - r * 22 - (r - 1) * 14) / r / maxH);
    if (k > best.k * 1.08) best = { k, rows };
  }
  rowsEl.innerHTML = best.rows.map(rw => `<div class="sc-shelf">${rw.map(it => fakeSpine(it.w.cover, it.w.title, Math.round(it.sw * best.k), Math.round(it.sh * best.k), workShare(it.w).hide, it.w.titleBreak)).join('')}</div>`).join('')
    || '<div class="sc-shelf"><span class="sc-empty">まだ棚にのせた作品はありません</span></div>';
  fakeTitles(el);
  return { el, W: L.W, H: L.H };
}
// ---- カードを PNG に（SVG の foreignObject → canvas）。使った字の分だけフォントを埋め込む ----
const fontData = new Map();
function readBin(url) {
  return new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer'; x.onload = () => (x.status === 200 || x.status === 0) && x.response ? res(x.response) : rej(new Error('font ' + x.status)); x.onerror = () => rej(new Error('font')); x.send(); });
}
function toB64(buf) { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
async function cardPNG(card) {
  const { el, W, H } = card, used = new Set();
  for (const ch of el.textContent) used.add(ch.codePointAt(0)); for (let c = 0x20; c < 0x7f; c++) used.add(c);
  const hit = ur => ur.split(',').some(p => { const m = p.trim().replace(/^U\+/i, '').split('-'), a = parseInt(m[0], 16), b = m[1] ? parseInt(m[1], 16) : a; for (const c of used) if (c >= a && c <= b) return true; return false; });
  let css = ''; const fonts = [];
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules; } catch (e) { continue; }
    for (const r of rules) {
      if (r instanceof CSSFontFaceRule) {
        const ur = r.style.getPropertyValue('unicode-range'), m = r.style.getPropertyValue('src').match(/url\(["']?([^"')]+)["']?\)/);
        if (!m || (ur && !hit(ur)) || /Noto Sans JP/.test(r.style.getPropertyValue('font-family'))) continue;   // 1.2.23：カードは画面の書体だけ
        const url = new URL(m[1], sh.href || location.href).href;
        fonts.push((fontData.has(url) ? Promise.resolve(fontData.get(url)) : readBin(url).then(b => { const v = toB64(b); fontData.set(url, v); return v; }))
          .then(v => r.cssText.replace(m[0], `url(data:font/woff2;base64,${v})`)).catch(() => ''));
      } else css += r.cssText + '\n';
    }
  }
  const ff = (await Promise.all(fonts)).join('\n');
  const clone = el.cloneNode(true);
  for (const img of clone.querySelectorAll('img')) {   // 画像（羽ペン）も埋め込む
    const src = el.querySelector('img'); try { if (!src.complete) await new Promise(r => { src.onload = r; src.onerror = r; }); const c = document.createElement('canvas'); c.width = src.naturalWidth; c.height = src.naturalHeight; c.getContext('2d').drawImage(src, 0, 0); img.src = c.toDataURL('image/png'); } catch (e) { img.remove(); }
  }
  const x = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;height:${H}px;position:relative;overflow:hidden"><style>${x(ff + '\n' + css + '\n#shareCard{position:absolute!important;left:0!important;top:0!important}')}</style>${new XMLSerializer().serializeToString(clone)}</div></foreignObject></svg>`;
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('svg')); setTimeout(() => rej(new Error('timeout')), 20000); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });   // blob: はアプリの安全設定で使えない
  await new Promise(r => setTimeout(r, 50));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(img, 0, 0, W, H);
  const url = cv.toDataURL('image/png');   // iPhone（Safari）ではここで断られることがある
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  return { url, b64: url.split(',')[1], blob };
}
// ---- シェアの窓 ----
let shareJob = 0;
function openShare() {
  const cfg = shareCfg(), phone = IS_ANDROID;
  openDlg(`<div class="dlg share-dlg">
    <h3 style="margin:0">本棚をシェア</h3>
    <div class="share-grid">
      <div><div class="share-pv" id="shPv"><span class="muted small">カードを作っています…</span></div>
        <p class="muted small" style="margin:8px 0 0">棚にのせる作品と、題を伏せるかどうかは、作品ページの「本棚シェア」で選べます。数字は、のせていない作品も含めた本当の数です。</p></div>
      <div class="stack" style="gap:12px">
        <div class="field"><label for="shName">名前</label><input class="input" id="shName" maxlength="20" value="${esc(cfg.name)}" placeholder="空なら「わたしの本棚」"></div>
        <div class="field"><label>形</label><div class="row" style="gap:14px"><label class="check"><input type="radio" name="shLay" value="land"${cfg.lay === 'land' ? ' checked' : ''}> 横長</label><label class="check"><input type="radio" name="shLay" value="port"${cfg.lay === 'port' ? ' checked' : ''}> 縦長（スマホの画面いっぱい）</label></div></div>
        <div class="field"><label>のせる数字</label><div class="share-stats">${SH_STATS.map(([k, n]) => `<label class="check small"><input type="checkbox" data-st="${k}"${cfg.stats[k] ? ' checked' : ''}> ${n}</label>`).join('')}</div></div>
      </div>
    </div>
    <div class="row"><span class="spacer"></span><button class="btn ghost" data-close>閉じる</button>
      ${phone ? '<button class="btn gold" id="shShare" disabled>共有・保存</button>' : '<button class="btn" id="shCopy" disabled>画像をコピー</button><button class="btn gold" id="shSave" disabled>画像を保存</button>'}</div></div>`, d => {
    let png = null, timer = 0;
    const name = () => '蛇喰鷲書房_本棚_' + dayKey().replace(/-/g, '') + '.png';
    const render = async () => {
      const job = ++shareJob; png = null; d.querySelectorAll('#shShare,#shCopy,#shSave').forEach(b => b.disabled = true);
      const pv = d.querySelector('#shPv'); pv.classList.add('busy');
      let card = null;
      try {
        card = await buildCard(); const r = await cardPNG(card); if (job !== shareJob) return;
        png = r; pv.innerHTML = `<img alt="本棚のカード" src="${r.url}">`; d.querySelectorAll('#shShare,#shCopy,#shSave').forEach(b => b.disabled = false);
      } catch (e) {
        if (job !== shareJob) return;
        // 画像にできなかった（iPhone の Safari など）：カードをそのまま見せて、スクリーンショットで保存してもらう
        pv.innerHTML = ''; if (card) { const c = card.el.cloneNode(true); c.removeAttribute('id'); c.className = 'share-live sc-' + shareCfg().lay; c.id = 'shareLive'; pv.appendChild(c); fitLive(pv); }
        pv.insertAdjacentHTML('beforeend', '<p class="muted small" style="margin:8px 0 0">この端末では画像にできませんでした。カードを画面いっぱいに出して、スクリーンショットで保存してください。</p><button class="btn sm" id="shFull">画面いっぱいに出す</button>');
        pv.querySelector('#shFull').addEventListener('click', () => showFull(card));
      } finally { if (card) card.el.remove(); pv.classList.remove('busy'); }
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(render, 250); };
    const save = () => { P().settings.share = { name: d.querySelector('#shName').value.trim(), lay: d.querySelector('[name=shLay]:checked').value, stats: Object.fromEntries([...d.querySelectorAll('[data-st]')].map(c => [c.dataset.st, c.checked])) }; saveProgress(); later(); };
    d.querySelector('#shName').addEventListener('input', save);
    d.querySelectorAll('[name=shLay],[data-st]').forEach(c => c.addEventListener('change', save));
    if (d.querySelector('#shSave')) d.querySelector('#shSave').addEventListener('click', async () => { if (!png) return; try { if (await api.saveCard(png.b64, name())) toast('本棚の画像を保存しました'); } catch (e) { fileErr(e, '画像を保存できませんでした'); } });
    if (d.querySelector('#shCopy')) d.querySelector('#shCopy').addEventListener('click', async () => { if (!png) return; try { await api.copyCard(png.b64); toast('本棚の画像をコピーしました。SNS や LINE に貼り付けられます'); } catch (e) { fileErr(e, '画像をコピーできませんでした'); } });
    if (d.querySelector('#shShare')) d.querySelector('#shShare').addEventListener('click', () => {
      if (!png) return;
      // iPhone は「タップの直後」でないと共有メニューが開かないので、ここでは待たずに呼ぶ
      api.shareCard(name(), png.b64, png.blob).then(ok => { if (!ok) showImg(png.url); }).catch(e => fileErr(e, '共有できませんでした'));
    });
    render();
  });
}
function fitLive(box) { const c = box.querySelector('#shareLive'); if (!c) return; const s = box.clientWidth / c.offsetWidth; c.style.transform = `scale(${s})`; c.style.transformOrigin = '0 0'; box.style.height = c.offsetHeight * s + 'px'; }
// 共有できなかったとき：画像を大きく出して、長押しで保存してもらう
function showImg(url) {
  const o = document.createElement('div'); o.className = 'share-full';
  o.innerHTML = `<img alt="本棚のカード" src="${url}"><p>${IS_WEB ? '画像を長押しすると、「写真に追加」で保存できます。' : '画像を長押しすると保存できます。'}</p><button class="btn">閉じる</button>`;
  o.querySelector('button').addEventListener('click', () => o.remove()); document.body.appendChild(o);
}
// 画像にできなかったとき：カードを画面いっぱいに（スクリーンショット用）
function showFull(card) {
  const o = document.createElement('div'); o.className = 'share-full live'; const c = card.el.cloneNode(true); c.id = 'shareLive'; c.className = 'share-live sc-' + shareCfg().lay;
  o.appendChild(c); o.insertAdjacentHTML('beforeend', '<p>スクリーンショットで保存してください。画面をタップすると閉じます。</p>');
  document.body.appendChild(o);
  const s = Math.min(innerWidth / card.W, (innerHeight - 40) / card.H); c.style.transform = `scale(${s})`; c.style.transformOrigin = '0 0'; c.style.width = card.W + 'px'; c.style.height = card.H + 'px';
  o.addEventListener('click', () => o.remove());
}

/* ---------- BGM (generated with Web Audio; no audio files) ---------- */
const BGM = {
  ctx: null, master: null, on: false, stopFns: [],
  ensure() { if (!this.ctx) { this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.gain.value = (P() ? P().settings.vol : 0.5) * 0.6; this.master.connect(this.ctx.destination); } this.ctx.resume(); return true; },
  setVol(v) { if (this.master) this.master.gain.setTargetAtTime(v * 0.6, this.ctx.currentTime, 0.05); },
  stop() { this.stopFns.forEach(f => { try { f(); } catch (e) {} }); this.stopFns = []; },
  play(id) { this.stop(); this.ensure(); AMB.keepOnly(AMB_KEYS[id] || []); const tr = TRACKS[id]; if (tr) this.stopFns.push(tr(this.ctx, this.master)); },
  // 試聴のおわり：sec 秒かけて小さくしてから止める
  fadeStop(sec, done) {
    if (!this.ctx) { done && done(); return; }
    const v = (P() ? P().settings.vol : 0.5) * 0.6, g = this.master.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + sec);
    setTimeout(() => { this.stop(); const t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(v, t); done && done(); }, sec * 1000 + 30);
  }
};
// 商店の試聴（20秒ほど。おわりは少しずつ小さく）。BGM が鳴っていたら、試聴のあとに元の曲へ戻す
const PV = {
  id: null, timer: 0, wasOn: false,
  start(id) {
    if (this.id) this.stop(true, true);
    this.wasOn = BGM.on; this.id = id; BGM.play(id);
    this.timer = setTimeout(() => { const me = this.id; BGM.fadeStop(1.5, () => { if (this.id === me) this.finish(); }); }, 20000);
    this.redraw();
  },
  // quiet: すぐ止める。noResume: 元の曲に戻さない（続けて別の曲を試聴するとき）
  stop(quiet, noResume) { if (!this.id) return; clearTimeout(this.timer); BGM.stop(); this.finish(noResume); },
  finish(noResume) {
    clearTimeout(this.timer); this.id = null;
    if (this.wasOn && !noResume) BGM.play(P().equipped.bgm);
    this.redraw();
  },
  // 「♪ BGM」ボタンが押されたとき：試聴だけ止めて、元の曲には戻さない（ボタンの方で決める）
  cancel() { if (!this.id) return; clearTimeout(this.timer); BGM.stop(); this.id = null; this.redraw(); },
  redraw() { if (S.view === 'shop' && S.shopCat === 'bgm') renderShop(); }
};
// 環境音は bgm-gen.js が作る。ふだんは Worker（裏の作業場所）で作って、画面が固まらないようにする
const AMB_KEYS = { rain: ['rain'], fire: ['fire'], forest: ['forest', 'wind'], clock: ['room'] };
const AMB = {
  cache: {}, pending: {}, worker: undefined,
  getWorker() {
    if (this.worker !== undefined) return this.worker;
    try {
      this.worker = new Worker('bgm-gen.js');
      this.worker.onmessage = e => { const d = e.data; if (d.error) this.buildHere(d.key); else this.done(d.key, d.sr, [d.l, d.r]); };
      this.worker.onerror = e => { if (e && e.preventDefault) e.preventDefault(); this.worker = null; Object.keys(this.pending).forEach(k => this.buildHere(k)); };
    } catch (e) { this.worker = null; }
    return this.worker;
  },
  buildHere(key) { const pd = this.pending[key]; if (!pd || typeof SHOBO_AMB === 'undefined') return; setTimeout(() => { if (this.pending[key]) this.done(key, pd.sr, SHOBO_AMB.build(key, pd.sr)); }, 30); },
  done(key, sr, arr) {
    const pd = this.pending[key]; delete this.pending[key]; if (!pd || !BGM.ctx) return;
    const b = BGM.ctx.createBuffer(2, arr[0].length, sr); b.copyToChannel(arr[0], 0); b.copyToChannel(arr[1], 1);
    this.cache[key] = b; pd.wait.forEach(f => f(b));
  },
  get(key, sr, cb) {
    const c = this.cache[key]; if (c && c.sampleRate === sr) { cb(c); return; }
    if (this.pending[key]) { this.pending[key].wait.push(cb); return; }
    this.pending[key] = { sr, wait: [cb] };
    const w = this.getWorker(); if (w) w.postMessage({ key, sr }); else this.buildHere(key);
  },
  // 鳴らす曲で使わない環境音は捨てる（スマホのメモリのため）
  keepOnly(keys) { for (const k of Object.keys(this.cache)) if (!keys.includes(k)) delete this.cache[k]; },
  // できたら 1.5 秒かけて大きくしながら、くり返し鳴らす
  play(ctx, out, key, gain) {
    let src = null, stopped = false;
    this.get(key, ctx.sampleRate, b => {
      if (stopped) return;
      const g = ctx.createGain(), now = ctx.currentTime; src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(gain, now + 1.5); src.connect(g); g.connect(out); src.start(now);
    });
    return () => { stopped = true; if (src) try { src.stop(); } catch (e) {} };
  }
};
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function note(ctx, out, t, m, dur, type, vol, att, rel) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = mtof(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (att || 0.01)); g.gain.setTargetAtTime(0, t + dur, rel || 0.08); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + (rel || 0.08) * 6); }
function sequencer(ctx, stepDur, onStep) { let step = 0, next = ctx.currentTime + 0.1; const id = setInterval(() => { while (next < ctx.currentTime + 0.25) { onStep(step, next); step++; next += stepDur; } }, 40); return () => clearInterval(id); }
// 時計のカチ・コチ（一度だけ作って使い回す）
function clockTick(ctx, hi) {
  const sr = ctx.sampleRate, d = new Float32Array(Math.floor(sr * 0.25));
  SHOBO_AMB.burst(d, 0, sr, hi ? 3300 : 2800, 0.12, 0.0004, 0.9);
  SHOBO_AMB.burst(d, Math.floor(sr * 0.006), sr, hi ? 5200 : 4600, 0.2, 0.0002, 0.4);
  SHOBO_AMB.burst(d, 0, sr, 850, 0.08, 0.004, 0.45);
  SHOBO_AMB.burst(d, 0, sr, hi ? 1900 : 1700, 0.01, 0.02, 0.06);
  const b = ctx.createBuffer(1, d.length, sr); b.copyToChannel(d, 0); return b;
}
// オルゴールの1音（基音＋金属っぽい上の音）
function musicBox(ctx, out, t, m, vol) {
  const f = mtof(m), dec = Math.max(0.35, 1.6 - (m - 60) * 0.035);
  [[1, 1, dec], [3.0, 0.09, dec * 0.25], [5.4, 0.06, 0.05], [8.9, 0.025, 0.02]].forEach(([r, a, tc]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * r;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.003); g.gain.setValueAtTime(vol * a, t + 0.003); g.gain.setTargetAtTime(0, t + 0.003, tc);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.003 + tc * 7);
  });
}
// 自作のワルツ（16小節、3拍子）。数字は音の高さ、[a,b] は半拍ずつ、0 は休み
const MB_MEL = [[76, 79, 84], [83, 81, 76], [77, 81, 84], [83, [81, 79], 74], [76, 79, 84], [86, 83, 79], [81, 77, 74], [72, 0, 0],
  [81, 84, 81], [79, 83, 79], [77, 81, 77], [76, 79, 76], [74, 77, 81], [79, [77, 76], 74], [72, 76, 79], [84, 0, 0]];
const MB_CH = [[48, 64, 67], [45, 60, 64], [41, 57, 60], [43, 59, 62], [48, 64, 67], [40, 59, 64], [41, 57, 60, 43, 59, 62], [48, 64, 67],
  [45, 60, 64], [40, 59, 64], [41, 57, 60], [48, 64, 67], [38, 57, 62], [43, 59, 62], [48, 64, 67], [48, 64, 67]];

const TRACKS = {
  none: () => () => {},
  rain(ctx, out) {
    const stopAmb = AMB.play(ctx, out, 'rain', 0.13);
    const scale = [60, 62, 64, 67, 69, 72, 74, 76];
    const stopSeq = sequencer(ctx, 0.25, (s, t) => {
      if (s % 12 === 0 && Math.random() < 0.7) { const m = scale[Math.floor(Math.random() * scale.length)]; note(ctx, out, t, m, 0.3, 'triangle', 0.09, 0.01, 0.6); if (Math.random() < 0.5) note(ctx, out, t + 0.5, m - 12, 0.3, 'sine', 0.06, 0.01, 0.8); }
    });
    return () => { stopSeq(); stopAmb(); };
  },
  morning(ctx, out) {
    const chords = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]]; const pat = [0, 1, 2, 3, 2, 1, 2, 3];
    return sequencer(ctx, 60 / 96 / 2, (s, t) => {
      const c = chords[Math.floor(s / 16) % 4]; note(ctx, out, t, c[pat[s % 8]] + 12, 0.18, 'triangle', 0.08, 0.01, 0.12);
      if (s % 16 === 0) note(ctx, out, t, c[0] - 12, 2.2, 'sine', 0.12, 0.05, 0.3); if (s % 16 === 8) note(ctx, out, t, c[0] - 5, 1, 'sine', 0.06, 0.05, 0.3);
    });
  },
  stars(ctx, out) {
    const d1 = ctx.createOscillator(), d2 = ctx.createOscillator(), dg = ctx.createGain(); d1.type = d2.type = 'sine'; d1.frequency.value = mtof(48); d2.frequency.value = mtof(55); dg.gain.value = 0.035; d1.connect(dg); d2.connect(dg); dg.connect(out); d1.start(); d2.start();
    const sc = [60, 62, 64, 66, 67, 69, 71, 72, 74, 76, 79, 81];
    const stopSeq = sequencer(ctx, 0.5, (s, t) => { if (Math.random() < 0.42) { const m = sc[Math.floor(Math.random() * sc.length)]; note(ctx, out, t, m + 12, 0.05, 'sine', 0.07, 0.005, 1.1); note(ctx, out, t, m + 24, 0.03, 'sine', 0.015, 0.005, 0.7); } });
    return () => { stopSeq(); try { d1.stop(); d2.stop(); } catch (e) {} };
  },
  fire(ctx, out) {
    const stopAmb = AMB.play(ctx, out, 'fire', 0.26);
    // やわらかい和音：8秒ごとに Fmaj7 → B♭maj7 → Am7 → Gm7。ときどき和音の音をぽつりと
    const chords = [[41, 57, 60, 64], [46, 57, 62, 65], [45, 55, 60, 64], [43, 58, 62, 65]];
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.4; lp.connect(out);
    const stopSeq = sequencer(ctx, 2, (s, t) => {
      const ch = chords[Math.floor(s / 4) % 4];
      if (s % 4 === 0) ch.forEach((m, i) => [-5, 5].forEach(det => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = det;
        const v = i === 0 ? 0.04 : 0.022;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 2.5); g.gain.setValueAtTime(v, t + 6.5); g.gain.linearRampToValueAtTime(0, t + 10.5);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + 10.6);
      }));
      if (s % 4 !== 0 && Math.random() < 0.55) { const m = ch[1 + Math.floor(Math.random() * 3)] + 12; note(ctx, out, t + Math.random() * 0.8, m, 0.4, 'sine', 0.05, 0.02, 0.9); }
    });
    return () => { stopSeq(); stopAmb(); };
  },
  forest(ctx, out) {
    const a = AMB.play(ctx, out, 'forest', 1.0), b = AMB.play(ctx, out, 'wind', 1.0);
    return () => { a(); b(); };
  },
  clock(ctx, out) {
    const stopAmb = AMB.play(ctx, out, 'room', 0.03);
    const tk = [clockTick(ctx, true), clockTick(ctx, false)];
    // 1秒に1回カチ・コチ。オルゴールは 16小節（48秒）鳴って、20秒休む
    const stopSeq = sequencer(ctx, 0.5, (s, t) => {
      if (s % 2 === 0) { const b = ctx.createBufferSource(), g = ctx.createGain(); b.buffer = tk[(s / 2) % 2]; g.gain.value = 0.22 * (0.9 + 0.1 * Math.random()); b.connect(g); g.connect(out); b.start(t); }
      const cyc = 136, i = s % cyc; if (i >= 96) return; // 半拍の数：48秒 = 96、休み 40
      const bar = Math.floor(i / 6), beat = Math.floor((i % 6) / 2), half = i % 2, mel = MB_MEL[bar][beat], ch = MB_CH[bar];
      const m = Array.isArray(mel) ? mel[half] : (half ? 0 : mel); if (m) musicBox(ctx, out, t, m, 0.07);
      if (!half) {
        const c = ch.length > 3 && beat === 2 ? ch.slice(3) : ch.slice(0, 3);
        if (beat === 0 || (ch.length > 3 && beat === 2)) musicBox(ctx, out, t, c[0] + 12, 0.05); else c.slice(1).forEach(x => musicBox(ctx, out, t, x, 0.025));
      }
    });
    return () => { stopSeq(); stopAmb(); };
  }
};
$('#bgmBtn').addEventListener('click', () => {
  if (PV.id) PV.cancel();   // 試聴中に押したら、試聴を止めてからいつもどおり切り替える
  if (BGM.on) { BGM.stop(); BGM.on = false; }
  else { const id = P().equipped.bgm; BGM.play(id); BGM.on = true; if (id === 'none') toast('BGMが「無音」になっています。商店で曲を選べます'); }
  $('#bgmBtn').setAttribute('aria-pressed', BGM.on);
});

/* ---------- boot ---------- */
(async function boot() {
  if (window.shoboBackup && window.shoboBackup.leaving) return;   // 1.2.5：Google へつなぎ直しに行くところ（すぐ戻ってくる）
  // On the PC the saved folder may be on Google Drive, which can appear a little after Windows starts.
  if (api.waitReady && !(await api.root())) {
    const pend = await api.pending();
    openDlg(`<div class="dlg"><h3>保存先の準備を待っています</h3><p style="margin:0">本棚のフォルダがまだ見つかりません。Google Drive が起動して G ドライブが使えるようになると、自動で開きます。</p><div class="pathbox">${esc(pend || '')}</div><p class="note" style="margin:0">しばらく待っても開かないときは、Google Drive が起動しているか確かめてください。保存先は勝手に変えません。</p><div class="row"><span class="spacer"></span><button class="btn" id="wPick">別のフォルダを選ぶ</button></div></div>`, d => {
      d.addEventListener('cancel', e => e.preventDefault());
      d.querySelector('#wPick').addEventListener('click', () => api.chooseRoot().catch(() => {}));
    });
    await api.waitReady();
    closeDlg();
  }
  try {
    S.root = await api.root();
    const prog = await api.readProgress();
    S.progress = withDefaults(prog); adoptLegacy(S.progress); sumLedgers(S.progress);
    if (!prog || !S.progress.bgm116 || !S.progress.slime128) await afterProgressLoad();
    setSnap = snapSettings(S.progress);
    await absorbDevices(true);   // v1.1.34 ほかの端末の記録と設定を先に合わせる（ログインボーナスの前に）
    writeDevCopy(true);
  } catch (e) { S.progress = withDefaults(null); fileErr(e, '保存先を準備できませんでした'); }
  renderHeader(); renderHP();
  await refreshWorks();
  setView(['library', 'editor', 'battle', 'shop', 'settings'].includes(S.view) ? S.view : 'library');
  maybeKill();
  // one thing at a time: kill dialog, then login bonus, then the level-up banner (it would sit under a dialog's backdrop)
  const afterLogin = () => { checkLevel(true); setTimeout(giveUnkai, 600); };
  const showLogin = () => { checkLogin(); if (dlg.open) dlg.addEventListener('close', afterLogin, { once: true }); else afterLogin(); };
  if (dlg.open) dlg.addEventListener('close', showLogin, { once: true }); else showLogin();
  if (WB) wbAfterBoot();
  let lastDay = dayKey();
  setInterval(() => { renderHP(); if (S.view === 'battle') renderBattleStats(); const k = dayKey(); if (k !== lastDay) { lastDay = k; checkLogin(); } }, 60000);
})();
})();
