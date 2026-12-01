'use strict';
// ===== 街づくり（ひとりで遊べる・試合でもらった素材で自分の街を育てる） =====
// 保存はこのスマホの中だけ（shotengai_town_v1）。待合室では友だちに見せられる
const TOWN_KEY = 'shotengai_town_v1';
const TN = 14; // 14×14マス
const MATS = [['wood', '木材'], ['brick', 'レンガ'], ['flower', '花'], ['light', 'ひかり'], ['coin', '街コイン']];
const MAT_N = Object.fromEntries(MATS);
const TOWN_LV = [[0, '空き地'], [15, '小さな通り'], [45, 'ご近所の商店街'], [100, 'にぎわい通り'], [180, '観光客が来る街'], [300, '日本一の街']];
// 地面（ぬるもの）
const GROUNDS = [
  {id:'road', name:'道', cost:{}, text:'お客が歩く。道のとなりのお店と名所はにぎわい2倍'},
  {id:'stone', name:'石だたみ', cost:{brick:1}, text:'道と同じ。広場っぽくなる'},
  {id:'bloom', name:'花畑', cost:{flower:1}, text:'にぎわい+1'},
  {id:'water', name:'池', cost:{coin:1}, text:'水辺。なにかと組み合わせると……'},
  {id:'grass', name:'草にもどす', cost:{}, text:'地面を元にもどす（素材はもどらない）'},
];
// 置けるもの（絵はゲームの素材をそのまま使う）。small＝となりのお店・名所を引き立てる飾り
const TITEMS = [
  {id:'plant', cat:'自然', name:'モンステラ', w:0.7, cost:{flower:1}, nig:1, small:true},
  {id:'d_planter', cat:'自然', name:'花のプランター', w:0.6, cost:{flower:2}, nig:2, small:true},
  {id:'d_cactus', cat:'自然', name:'サボテン', w:0.45, cost:{flower:1}, nig:1, small:true},
  {id:'d_tree', cat:'自然', name:'もみの木', w:0.85, cost:{wood:3, flower:1}, nig:3, small:true},
  {id:'x_garden', cat:'自然', name:'小さな庭', w:1.0, cost:{wood:2, flower:3}, nig:4, small:true},
  {id:'p_lantern', cat:'明かり', name:'ちょうちん', w:0.5, cost:{wood:1, light:1}, nig:2, lamp:true, small:true},
  {id:'d_lamp', cat:'明かり', name:'スタンドライト', w:0.4, cost:{brick:1, light:1}, nig:2, lamp:true, small:true},
  {id:'stool', cat:'ひと休み', name:'まるいす', w:0.35, cost:{wood:1}, nig:1, small:true},
  {id:'table', cat:'ひと休み', name:'テーブル', w:0.6, cost:{wood:2}, nig:1, small:true},
  {id:'g_cafe_table', cat:'ひと休み', name:'テラス席', w:0.85, cost:{wood:2, flower:1}, nig:3, terrace:true, small:true},
  {id:'x_parasol', cat:'ひと休み', name:'パラソル', w:0.8, cost:{wood:1, flower:1}, nig:2, terrace:true, small:true},
  {id:'d_board', cat:'お楽しみ', name:'黒板の看板', w:0.45, cost:{wood:1}, nig:1, small:true},
  {id:'g_tai_deco', cat:'お楽しみ', name:'のぼり旗', w:0.6, cost:{wood:1, coin:1}, nig:2, small:true},
  {id:'d_fish', cat:'お楽しみ', name:'金魚鉢', w:0.45, cost:{brick:1, flower:1}, nig:2, small:true},
  {id:'d_cat', cat:'お楽しみ', name:'招き猫', w:0.45, cost:{brick:1, coin:2}, nig:3, small:true},
  {id:'g_dag_gacha', cat:'お楽しみ', name:'ガチャ', w:0.45, cost:{brick:1, light:1}, nig:3, small:true},
  {id:'d_juke', cat:'お楽しみ', name:'ジュークボックス', w:0.6, cost:{wood:2, light:2}, nig:4, small:true},
  {id:'p_fountain', cat:'名所', name:'噴水', w:1.15, cost:{brick:6, flower:2}, nig:12, big:true},
  {id:'p_stage', cat:'名所', name:'ステージ', w:1.3, cost:{wood:6, light:3}, nig:14, big:true},
  {id:'p_gate', cat:'名所', name:'商店街の門', w:1.3, cost:{wood:4, brick:4, light:2}, nig:14, big:true},
  {id:'m_yagura', cat:'名所', name:'やぐら', w:1.25, cost:{wood:8, light:2}, nig:15, big:true},
  {id:'p_tourist', cat:'名所', name:'観光案内所', w:1.25, cost:{wood:4, brick:6}, nig:15, big:true, lv:2},
  {id:'m_arch', cat:'名所', name:'ハートのアーチ', w:1.2, cost:{brick:6, light:4}, nig:16, big:true, lv:2},
  {id:'m_takoyaki', cat:'名所', name:'たこ焼きの像', w:1.0, cost:{brick:4, coin:8}, nig:14, big:true, lv:3},
  {id:'m_statue', cat:'名所', name:'銅像', w:1.0, cost:{brick:8, coin:10}, nig:18, big:true, lv:4},
];
// お店（試合で使ったジャンルの店が建てられるようになる）
const FOODG = ['bakery', 'cafe', 'ramen', 'korean', 'wagashi', 'takoyaki', 'izakaya', 'taiyaki', 'curry'];
function townShops() {
  const g = GENRES.map(x => ({id:x.look, cat:'お店', name:x.name, w:1.05, cost:{wood:4, brick:4}, nig:8, big:true, shop:x.id, food:FOODG.includes(x.id)}));
  const f = [['b_veg', '八百屋'], ['b_book', '本屋'], ['b_flower', '花屋'], ['b_game', 'ゲームセンター'], ['b_laundry', 'コインランドリー']]
    .map(([id, name]) => ({id, cat:'お店', name, w:1.05, cost:{wood:5, brick:5, light:1}, nig:9, big:true, fac:true, lv:2}));
  return g.concat(f);
}
// くじでしか出ない飾り（街コインで引く）
const TGACHA = [
  {id:'d_bear', name:'くまのぬいぐるみ', w:0.45}, {id:'d_books', name:'外の本棚', w:0.6}, {id:'d_niche', name:'飾り棚', w:0.6}, {id:'g_iza_lantern', name:'赤ちょうちん', w:0.4, lamp:true},
  {id:'g_rec_player', name:'レコードプレーヤー', w:0.55}, {id:'g_dag_shelf', name:'駄菓子の棚', w:0.7}, {id:'g_onsen_milk', name:'牛乳の冷蔵庫', w:0.55}, {id:'g_tai_case', name:'たい焼きケース', w:0.6},
  {id:'g_photo_camera', name:'古いカメラ', w:0.45}, {id:'g_curry_deco', name:'つり鉢植え', w:0.55},
].map(x => Object.assign({cat:'もちもの', cost:{}, nig:3, small:true, gacha:true}, x));
let TALL = null; const tAll = () => TALL || (TALL = TITEMS.concat(townShops(), TGACHA));
const tItem = id => tAll().find(x => x.id === id);
const tI = id => tItem(id) || {};
// かくし名所（置き方の組み合わせで生まれる）。req＝作れるようになる条件（ヒントを出す順に使う）
const SPOTS = [
  {id:'hiroba', name:'噴水広場', hint:'噴水の上下左右を石だたみで囲む', bonus:10},
  {id:'yokocho', name:'ちょうちん横丁', hint:'明かりを4つ、3×3マスの中にぎゅっと集める', bonus:8},
  {id:'terrace', name:'テラス通り', hint:'テラス席とパラソルをまぜて3つ、一列に', bonus:8},
  {id:'hananomichi', name:'花の小道', hint:'道ぞいに花畑を6マス', bonus:8},
  {id:'yatai', name:'屋台横丁', hint:'食べ物のお店を3軒、一列にならべる', bonus:10, req:T => T.played.some(g => FOODG.includes(g)), lock:'食べ物のジャンルで1回遊ぶと'},
  {id:'ennichi', name:'縁日', hint:'やぐらのとなり（ななめも）に、ちょうちんを2つ', bonus:10},
  {id:'tsuribori', name:'釣り堀', hint:'2×2の池の上下左右どこかに、まるいすを置く', bonus:10},
  {id:'nekodori', name:'招き猫通り', hint:'招き猫を3匹、一列にならべる', bonus:12},
  {id:'onsengai', name:'温泉街', hint:'温泉とサウナを、となり同士に', bonus:8, req:T => T.played.includes('onsen') && T.played.includes('sauna'), lock:'温泉とサウナで遊ぶと'},
  {id:'asaichi', name:'朝市', hint:'八百屋とパン屋を、となり同士に', bonus:8, req:T => T.played.includes('bakery') && townMax(T) >= 2, lock:'パン屋で遊んで、Lv3になると'},
  {id:'gakusei', name:'学生街', hint:'本屋とゲームセンターを、となり同士に', bonus:8, req:T => townMax(T) >= 2, lock:'Lv3になると'},
  {id:'allstar', name:'商店街オールスター', hint:'16ジャンルのお店を、ぜんぶ街に建てる', bonus:30, req:T => T.played.length >= GENRES.length, lock:'16ジャンルぜんぶで遊ぶと'},
  {id:'seichi', name:'恋人の聖地', hint:'ハートのアーチと噴水を、となり同士に', bonus:12, req:T => townMax(T) >= 2, lock:'Lv3になると'},
];
const spotOpen = (T, s) => !s.req || s.req(T);
// やること（1つずつ出す。並びを変えるときは最後に足すこと）
const TQUESTS = [
  {t:'道を3マス引こう（下の「地面」→「道」→マスをなぞる）', ok:T => countG(T, 'road') + countG(T, 'stone') >= 3, rew:{wood:3, brick:2}},
  {t:'道のとなりにお店を1軒建てよう（「お店」から）', ok:T => Object.keys(T.g).some(k => tI(T.g[k]).cat === 'お店' && nearRoad(T, k)), rew:{light:2, coin:3}},
  {t:'お店のとなりに飾りを2つ（プランターや明かり。お店のにぎわいが上がる）', ok:T => Object.keys(T.g).some(k => tI(T.g[k]).big && decorNear(T, k) >= 2), rew:{flower:3, wood:2}},
  {t:'にぎわい15で「小さな通り」に', ok:T => townNig(T) >= 15, rew:{brick:4, coin:3}},
  {t:'名所を1つ建てよう（噴水・やぐら・ステージなど）', ok:T => Object.values(T.g).some(id => tI(id).cat === '名所'), rew:{coin:6, light:2}},
  {t:'かくし名所を1つ見つけよう（ヒントは「名所帳」）', ok:T => T.found.length >= 1, rew:{wood:4, brick:4, light:2}},
  {t:'にぎわい45で「ご近所の商店街」に。外側の土地が広がる', ok:T => townNig(T) >= 45, rew:{wood:6, brick:6, flower:4}},
  {t:'かくし名所を3つ見つけよう', ok:T => T.found.length >= 3, rew:{coin:10, light:4}},
  {t:'にぎわい100で「にぎわい通り」に', ok:T => townNig(T) >= 100, rew:{wood:8, brick:8, light:4}},
  {t:'かくし名所を6つ見つけよう', ok:T => T.found.length >= 6, rew:{coin:15}},
  {t:'にぎわい180で「観光客が来る街」に。いちばん外の土地が広がる', ok:T => townNig(T) >= 180, rew:{coin:20}},
  {t:'かくし名所をぜんぶ見つけて、にぎわい300の「日本一の街」へ', ok:T => T.found.length >= SPOTS.length && townNig(T) >= 300, rew:{coin:50}},
];
const MAT0 = {wood:0, brick:0, flower:0, light:0, coin:0};
function newTown() { return {v:1, mat:{wood:16, brick:10, flower:8, light:4, coin:5}, g:{}, gr:{}, found:[], q:0, played:[], awarded:[], last:Date.now(), maxLv:0, inv:{}, land:0, order:null, lastRes:null}; }
function loadTown() {
  let T = newTown();
  try { const t = JSON.parse(localStorage.getItem(TOWN_KEY)); if (t && t.v) { T = Object.assign(newTown(), t); T.mat = Object.assign({}, MAT0, t.mat || {}); } } catch (e) {}
  for (const m in T.mat) if (!Number.isFinite(T.mat[m])) T.mat[m] = 0;
  for (const k in T.g) if (!tItem(T.g[k])) delete T.g[k]; // 知らない物は消す
  return T;
}
function saveTown(T) { try { localStorage.setItem(TOWN_KEY, JSON.stringify(T)); } catch (e) {} }
const tk = (x, y) => x + ',' + y;
const tkxy = k => k.split(',').map(Number);
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = N4.concat([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
function countG(T, id) { return Object.values(T.gr).filter(v => v === id).length; }
function isRoad(T, x, y) { const v = T.gr[tk(x, y)]; return v === 'road' || v === 'stone'; }
function nearRoad(T, k) { const [x, y] = tkxy(k); return N4.some(([dx, dy]) => isRoad(T, x + dx, y + dy)); }
function decorNear(T, k) { const [x, y] = tkxy(k); return N8.filter(([dx, dy]) => tI(T.g[tk(x + dx, y + dy)]).small).length; }
// にぎわい：大きい物は道ぞいで2倍。同じお店の2軒目からは半分。まわりの飾り1つにつき+2（3つまで）
function townNig(T) {
  let n = 0; const seen = {};
  for (const k of Object.keys(T.g).sort()) { const it = tItem(T.g[k]); if (!it) continue;
    let v = (it.big && nearRoad(T, k)) ? it.nig * 2 : it.nig;
    if (it.cat === 'お店') { seen[it.id] = (seen[it.id] || 0) + 1; if (seen[it.id] > 1) v = Math.round(v / 2); }
    if (it.big) v += 2 * Math.min(3, decorNear(T, k));
    n += v; }
  n += countG(T, 'bloom');
  for (const id of T.found) n += (SPOTS.find(s => s.id === id) || {bonus:0}).bonus;
  return n;
}
function townLv(T) { const n = townNig(T); let lv = 0; TOWN_LV.forEach((x, i) => { if (n >= x[0]) lv = i; }); return lv; }
const townMax = T => Math.max(T.maxLv || 0, townLv(T)); // 一度広がった土地・解放は閉じない
function zoneOf(x, y) { const d = Math.max(Math.abs(x - 6.5), Math.abs(y - 6.5)); return d < 3.5 ? 0 : d < 5.5 ? 1 : 2; }
function zoneOpen(T, x, y) { const z = zoneOf(x, y), lv = townMax(T), l = T.land || 0; return z === 0 || (z === 1 && (lv >= 2 || l >= 1)) || (z === 2 && (lv >= 4 || l >= 2)); }
function canPay(T, cost) { return Object.entries(cost).every(([m, n]) => (T.mat[m] || 0) >= n); }
function pay(T, cost, sign = -1) { for (const [m, n] of Object.entries(cost)) T.mat[m] = (T.mat[m] || 0) + sign * n; }
const costTxt = c => Object.entries(c).filter(([m, n]) => n && MAT_N[m]).map(([m, n]) => MAT_N[m] + n).join('＋') || 'タダ';
// かくし名所の判定
function checkSpots(T) {
  const at = (x, y) => T.g[tk(x, y)] || '';
  const gr = (x, y) => T.gr[tk(x, y)] || '';
  const cells = Object.keys(T.g).map(k => { const [x, y] = tkxy(k); return {x, y, id:T.g[k]}; });
  const adj = (a, b) => cells.some(c => c.id === a && N4.some(([dx, dy]) => at(c.x + dx, c.y + dy) === b));
  const lines = () => { const out = []; for (let y = 0; y < TN; y++) for (let x = 0; x < TN; x++) { out.push([at(x, y), at(x + 1, y), at(x + 2, y)]); out.push([at(x, y), at(x, y + 1), at(x, y + 2)]); } return out; };
  const line3 = f => lines().some(L => L.every(f));
  const ok = {
    asaichi:() => adj('b_veg', 'b_bakery'),
    onsengai:() => adj('b_onsen', 'b_sauna'),
    ennichi:() => cells.some(c => c.id === 'm_yagura' && N8.filter(([dx, dy]) => at(c.x + dx, c.y + dy) === 'p_lantern').length >= 2),
    hiroba:() => cells.some(c => c.id === 'p_fountain' && N4.every(([dx, dy]) => gr(c.x + dx, c.y + dy) === 'stone')),
    yokocho:() => { for (let y = 0; y < TN - 2; y++) for (let x = 0; x < TN - 2; x++) { let n = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (tI(at(x + i, y + j)).lamp) n++; if (n >= 4) return true; } return false; },
    terrace:() => lines().some(L => L.every(id => tI(id).terrace) && L.includes('g_cafe_table') && L.includes('x_parasol')),
    nekodori:() => line3(id => id === 'd_cat'),
    hananomichi:() => Object.keys(T.gr).filter(k => T.gr[k] === 'bloom' && nearRoad(T, k)).length >= 6,
    gakusei:() => adj('b_book', 'b_game'),
    seichi:() => adj('m_arch', 'p_fountain'),
    allstar:() => GENRES.every(g => cells.some(c => c.id === g.look)),
    yatai:() => line3(id => tI(id).food),
    tsuribori:() => { for (let y = 0; y < TN - 1; y++) for (let x = 0; x < TN - 1; x++) if (gr(x, y) === 'water' && gr(x + 1, y) === 'water' && gr(x, y + 1) === 'water' && gr(x + 1, y + 1) === 'water') { const pool = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]; if (pool.some(([px, py]) => N4.some(([dx, dy]) => at(px + dx, py + dy) === 'stool'))) return true; } return false; },
  };
  const fresh = [];
  for (const s of SPOTS) if (!T.found.includes(s.id) && ok[s.id] && ok[s.id]()) { T.found.push(s.id); fresh.push(s); }
  return fresh;
}
// 街からの注文（試合の結果でかなう。3試合で入れかわる）
const TORDERS = [
  {id:'genre', t:o => `${(GENRES.find(g => g.id === o.g) || {}).name}で遊んでほしい`, ok:(o, R) => R.genre === o.g, rew:{wood:6, brick:5, coin:4}},
  {id:'top2', t:() => '2位以内に入ってほしい', ok:(o, R) => R.r <= 1, rew:{coin:8, light:2}},
  {id:'win', t:() => '1位をとってほしい（むずかしい）', ok:(o, R) => R.r === 0, rew:{coin:15, light:4, brick:4}},
  {id:'award', t:() => '授賞式で賞を1つもらってほしい', ok:(o, R) => R.aw >= 1, rew:{light:3, flower:5}},
  {id:'fun', t:() => '食べ物じゃないお店で遊んでほしい', ok:(o, R) => !FOODG.includes(R.genre), rew:{flower:5, coin:5}},
];
function newOrder(T) {
  const not = GENRES.filter(g => !T.played.includes(g.id));
  const pool = TORDERS.filter(o => o.id !== 'genre' || not.length); const o = pool[Math.floor(Math.random() * pool.length)];
  T.order = {id:o.id, left:3, g:o.id === 'genre' ? not[Math.floor(Math.random() * not.length)].id : null};
}
const orderOf = T => T.order && TORDERS.find(o => o.id === T.order.id);
// ===== みんなの商店街：街は「部屋をつくった人の商店街」に1つ =====
function normTown(t) { const T = Object.assign(newTown(), t || {}); T.mat = Object.assign({}, MAT0, (t && t.mat) || newTown().mat); for (const m in T.mat) if (!Number.isFinite(T.mat[m])) T.mat[m] = 0; for (const k in T.g) if (!tItem(T.g[k])) delete T.g[k]; T.inv = T.inv || {}; T.played = T.played || []; T.contrib = T.contrib || {}; return T; }
// 最初の1回：部屋をつくった人の「自分の街」があれば、そのまま引きつぐ
function streetTownInit() { const P = loadTown(); const has = P && (Object.keys(P.g).length || Object.keys(P.gr).length); const T = normTown(has ? P : null); if (has) { P.donated = true; saveTown(P); } return T; }
// 部屋に入った人：前の「自分の街」の素材（建物は半分）を、みんなの商店街に持っていく（1回だけ）
function townDonate() {
  let P; try { P = JSON.parse(localStorage.getItem(TOWN_KEY)); } catch (e) {} if (!P || P.donated) return;
  const mat = Object.assign({}, MAT0, P.mat || {}); for (const id of Object.values(P.g || {})) { const it = tItem(id); if (it) for (const [m, n] of Object.entries(it.cost)) mat[m] = (mat[m] || 0) + Math.floor(n / 2); }
  if (Object.values(mat).some(v => v > 0) || (P.played || []).length) toHost({t:'tdonate', mat, played:P.played || []});
  P.donated = true; saveTown(P);
}
// ===== 画面 =====
let TV = null, townRaf = 0;
// 開いたときの1行ニュース（街のうわさ）
function townRumor(T) {
  const n = id => Object.values(T.g).filter(x => x === id).length;
  const shops = Object.values(T.g).filter(x => tI(x).cat === 'お店');
  const dup = shops.find(x => shops.filter(y => y === x).length >= 2);
  const R = [];
  if (!countG(T, 'road') && !countG(T, 'stone')) R.push('まだ道がない。お客が草むらで迷子になってるらしい');
  if (n('d_cat') >= 3) R.push('招き猫が多すぎて、猫どうしで組合を作ったらしい');
  if (countG(T, 'water') >= 4) R.push('池で知らないおじさんが釣りを始めた。何も釣れてない');
  if (Object.values(T.g).filter(x => tI(x).lamp).length >= 4) R.push('夜になると、ちょうちんの下で誰かが熱唱してるらしい');
  if (dup) R.push(`${tI(dup).name}が2軒ならんで、看板の大きさで張り合ってる`);
  if (n('m_statue')) R.push('銅像のモデルは誰なのか、町内会で毎晩もめてる');
  if (n('p_stage')) R.push('ステージで誰かが勝手にライブを始めて、勝手に終わった');
  if (n('g_dag_gacha')) R.push('ガチャで同じのが5回出た小学生が、空を見上げてた');
  if (countG(T, 'bloom') >= 6) R.push('花畑がきれいすぎて、プロポーズが2件あったらしい');
  R.push('通りすがりのおじさんが「いい街だねえ」と3回言った', '野良猫が招き猫のフリをして座ってた', '「この街、前より明るくなったね」とうわさになってる', '朝からずっと同じ人が散歩してる。たぶん気に入ってる');
  return R[Math.floor(Math.random() * Math.min(R.length, Math.max(2, R.length - 3)))];
}
function openTown(from) {
  const inRoom = typeof G !== 'undefined' && G.st && G.code && (G.st.ph === 'lobby' || G.st.ph === 'end');
  if (inRoom) { if (!G.st.stown) { toast('みんなの商店街を読みこみ中…もう一度押してね'); return; } openTownWith(G.st.stown, from || 'sWait', {mode:'room'}); return; }
  const midMatch = typeof G !== 'undefined' && G.st && G.code && !inRoom;
  const st = !midMatch && typeof loadStreet === 'function' && loadStreet();
  if (st) { if (!st.town) { st.town = streetTownInit(); saveStreet(st); } st.town = normTown(st.town); openTownWith(st.town, from || 'sLobby', {mode:'street'}); return; }
  const cache = (() => { try { return JSON.parse(localStorage.getItem('shotengai_town_seen')); } catch (e) { return null; } })();
  openTownWith(normTown(cache), from || (midMatch ? 'game' : 'sLobby'), {mode:'ro', note:midMatch ? '試合中は見るだけ。待合室と試合のあとに、みんなで建てられる' : cache ? 'この前に見たみんなの商店街。部屋に入ると、みんなで建てられる' : 'みんなの商店街は、部屋をつくった人のスマホに育つ。部屋に入ると、みんなで建てられる'});
}
function openTownWith(T, from, o) {
  TV = {T, from, zoom:1, ox:0, oy:0, tool:null, cat:'地面', sel:null, walkers:[], t:0, fx:[], cq:[], mode:o.mode || 'ro', ro:o.mode === 'ro', note:o.note, lv:townLv(T)};
  show('sTown'); scrollTo(0, 0); townResize(); townFit(); townUI();
  townMsg(TV.ro ? (TV.note || '見るだけ') : (TV.mode === 'room' ? 'みんなで同じ街をいじれる。' : '') + '街のうわさ：' + townRumor(T));
  if (!townRaf) loopTown();
}
function closeTown() { if (!TV) return; if (TV.mode === 'street') { const st = loadStreet(); if (st) { st.town = TV.T; saveStreet(st); } } const f = TV.from; TV = null; show.force = true; show(f); show.force = false; townLobbyNote(); }
function townResize() {
  const c = $('#tcv'); if (!c || !TV) return; const w = c.parentElement.clientWidth || 360, h = Math.round(Math.min(w * 0.9, innerHeight * 0.28)), dpr = Math.min(2, devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px'; TV.w = w; TV.h = h; TV.dpr = dpr;
  TV.tw = w / TN; TV.th = TV.tw / 2;
}
function townFitLand() { townFit(); }
function townFit() { const lv = Math.max(townMax(TV.T), TV.T.land >= 2 ? 4 : TV.T.land >= 1 ? 2 : 0); TV.zoom = lv >= 4 ? 1 : lv >= 2 ? 1.35 : 2.0; TV.ox = 0; TV.oy = TV.h / 2 - TV.h * 0.12 - 7 * TV.th * TV.zoom; }
function townRezoom(z0) { const f = TV.zoom / z0, cy = TV.h / 2 - TV.h * 0.12; TV.ox *= f; TV.oy = cy - (cy - TV.oy) * f; }
function tIso(x, y) { const z = TV.zoom, tw = TV.tw * z, th = TV.th * z; return [TV.w / 2 + TV.ox + (x - y) * tw / 2, TV.h * 0.12 + TV.oy + (x + y) * th / 2]; }
function tPick(px, py) { const z = TV.zoom, tw = TV.tw * z, th = TV.th * z; const a = (px - TV.w / 2 - TV.ox) / (tw / 2), b = (py - TV.h * 0.12 - TV.oy) / (th / 2); const x = Math.floor((a + b) / 2), y = Math.floor((b - a) / 2); return x >= 0 && y >= 0 && x < TN && y < TN ? [x, y] : null; }
const GCOL = {grass:['#9fd27a', '#97cb72'], road:['#d9c39a', '#d2bb90'], stone:['#cfcfd4', '#c3c3ca'], bloom:['#a9da84', '#a2d47d'], water:['#7cc8ec', '#72bfe5']};
function drawTown(dt) {
  const T = TV.T, c = $('#tcv'); if (!c) return; const x = c.getContext('2d'); x.setTransform(TV.dpr, 0, 0, TV.dpr, 0, 0);
  TV.t += dt;
  const hr = new Date().getHours(), night = hr >= 18 || hr < 6, dusk = hr >= 16 && hr < 18;
  x.fillStyle = night ? '#243052' : dusk ? '#f7c99a' : '#cfeaf7'; x.fillRect(0, 0, TV.w, TV.h);
  const z = TV.zoom, tw = TV.tw * z, th = TV.th * z;
  const dia = (gx, gy, col, stroke) => { const [px, py] = tIso(gx, gy); x.beginPath(); x.moveTo(px, py); x.lineTo(px + tw / 2, py + th / 2); x.lineTo(px, py + th); x.lineTo(px - tw / 2, py + th / 2); x.closePath(); x.fillStyle = col; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  { const a = tIso(0, TN), b = tIso(TN, TN), cc = tIso(TN, 0); x.fillStyle = '#8a5a34'; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(b[0], b[1] + th * 0.6); x.lineTo(a[0], a[1] + th * 0.6); x.fill(); x.fillStyle = '#6e4526'; x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(cc[0], cc[1]); x.lineTo(cc[0], cc[1] + th * 0.6); x.lineTo(b[0], b[1] + th * 0.6); x.fill(); }
  for (let gy = 0; gy < TN; gy++) for (let gx = 0; gx < TN; gx++) {
    const g = T.gr[tk(gx, gy)] || 'grass', cs = GCOL[g] || GCOL.grass; dia(gx, gy, cs[(gx + gy) % 2]);
    const [px, py] = tIso(gx, gy);
    if (g === 'bloom') { const cols = ['#ff7fa8', '#ffd84d', '#ffffff', '#c58bff']; for (let i = 0; i < 5; i++) { const h = Math.sin(gx * 12.9 + gy * 78.2 + i * 3.1) * 43758.5; const fr = h - Math.floor(h); x.fillStyle = cols[i % 4]; x.fillRect(px + (fr - 0.5) * tw * 0.5, py + th * (0.3 + 0.4 * ((fr * 7) % 1)), 2 * z, 2 * z); } }
    if (g === 'water') { x.fillStyle = 'rgba(255,255,255,.55)'; const s = Math.sin(TV.t * 2 + gx + gy); x.fillRect(px - tw * 0.15 + s * 2, py + th * 0.45, tw * 0.18, 1.5 * z); }
    if (g === 'stone') { x.strokeStyle = 'rgba(120,120,130,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px - tw / 4, py + th / 4); x.lineTo(px + tw / 4, py + th * 3 / 4); x.moveTo(px + tw / 4, py + th / 4); x.lineTo(px - tw / 4, py + th * 3 / 4); x.stroke(); }
    if (!zoneOpen(T, gx, gy)) dia(gx, gy, 'rgba(60,50,40,.42)');
  }
  if (TV.hold) { const [hx, hy] = tkxy(TV.hold.k); dia(hx, hy, 'rgba(120,200,255,.35)', '#3a9be0'); }
  if (TV.sel) dia(TV.sel[0], TV.sel[1], 'rgba(255,240,120,.35)', '#ffcf3a');
  const things = [];
  for (const k in T.g) { const [gx, gy] = tkxy(k); const it = tItem(T.g[k]); const im = ART.img[T.g[k]]; if (!it || !im) continue;
    things.push({d:gx + gy + 0.5, f:() => { const [px, py] = tIso(gx, gy); const w = tw * it.w, h = w * im.naturalHeight / im.naturalWidth; if (TV.hold && TV.hold.k === k) x.globalAlpha = 0.45; x.drawImage(im, px - w / 2, py + th * 0.78 - h, w, h); x.globalAlpha = 1;
      if (it.lamp && (night || dusk)) { const gl = x.createRadialGradient(px, py + th * 0.2, 0, px, py + th * 0.2, tw * 0.9); gl.addColorStop(0, 'rgba(255,220,130,.55)'); gl.addColorStop(1, 'rgba(255,220,130,0)'); x.fillStyle = gl; x.fillRect(px - tw, py - tw * 0.7, tw * 2, tw * 1.8); } }}); }
  for (const a of TV.walkers) things.push({d:a.x + a.y + 0.6, f:() => { const fr = a.img + '_w' + (Math.floor(TV.t * 6 + a.seed) % 4); const im = ART.img[fr] || ART.img[a.img]; if (!im) return; const [px, py] = tIso(a.x, a.y); const w = tw * 0.32, h = w * im.naturalHeight / im.naturalWidth; x.save(); if (a.flip) { x.translate(px, 0); x.scale(-1, 1); x.translate(-px, 0); } x.drawImage(im, px - w / 2, py + th * 0.55 - h, w, h); x.restore(); }});
  things.sort((a, b) => a.d - b.d).forEach(t => t.f());
  if (TV.say && TV.say.a && TV.walkers.includes(TV.say.a)) { const a = TV.say.a; const [px, py] = tIso(a.x, a.y); x.font = `${Math.round(11)}px "DotGothic16",sans-serif`; const w = x.measureText(TV.say.t).width + 12, bx = Math.max(4, Math.min(TV.w - w - 4, px - w / 2)), by = py - tw * 0.55 - 18;
    x.fillStyle = '#fffdf5'; x.strokeStyle = '#6b4226'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(bx, by, w, 18, 6); x.fill(); x.stroke(); x.fillStyle = '#4a2f1b'; x.textBaseline = 'middle'; x.fillText(TV.say.t, bx + 6, by + 9.5); }
  if (night) { x.fillStyle = 'rgba(20,25,60,.28)'; x.fillRect(0, 0, TV.w, TV.h); }
  TV.fx = TV.fx.filter(p => (p.t += dt) < 1.2); for (const p of TV.fx) { x.globalAlpha = 1 - p.t / 1.2; x.fillStyle = p.c; x.fillRect(p.x + p.vx * p.t * 40, p.y + p.vy * p.t * 40 + 30 * p.t * p.t, 3, 3); } x.globalAlpha = 1;
}
function townSparkle(gx, gy, n = 18) { const [px, py] = tIso(gx, gy); for (let i = 0; i < n; i++) TV.fx.push({x:px, y:py, vx:Math.random() * 2 - 1, vy:-Math.random() * 1.5, t:0, c:['#ffd84d', '#ff7fa8', '#ffffff', '#7cc8ec'][i % 4]}); }
// 歩くお客：にぎわい5ごとに1人（最大24人）。道があれば道を歩く
function residentLine(T) {
  const L = ['いい街になってきたねえ', 'ここ、散歩にちょうどいい', '今日はなに食べよう', 'あの店、また行きたい'];
  const R = T.lastRes; if (R) { const gn = (GENRES.find(g => g.id === R.genre) || {}).name; if (gn) L.push(`この前の${gn}、よかったよ`); L.push(R.r === 1 ? `この前${R.n}店中1位だったんでしょ？すごっ` : `この前${R.r}位だったね。次いけるよ`); }
  for (const id of T.found.slice(-3)) { const sp = SPOTS.find(x => x.id === id); if (sp) L.push(`${sp.name}、好きなんだよね`); }
  if (T.order) { const od = orderOf(T); if (od) L.push(`ねえ、${od.t(T.order)}なー`); }
  if (!countG(T, 'road')) L.push('道がなくて歩きにくい…');
  return L[Math.floor(Math.random() * L.length)];
}
function stepWalkers(dt) {
  TV.sayT = (TV.sayT || 2) - dt; if (TV.sayT <= 0 && TV.walkers.length) { TV.sayT = 4 + Math.random() * 3; TV.say = {a:TV.walkers[Math.floor(Math.random() * TV.walkers.length)], t:TV.ro ? 'いい街だね' : residentLine(TV.T)}; } else if (TV.sayT < 1.5 && TV.say) TV.say = null;
  const T = TV.T, want = Math.min(24, Math.floor(townNig(T) / 5)), roads = [];
  for (let y = 0; y < TN; y++) for (let x = 0; x < TN; x++) if (isRoad(T, x, y)) roads.push([x, y]);
  while (TV.walkers.length < want) { const p = roads.length ? roads[Math.floor(Math.random() * roads.length)] : [5 + Math.floor(Math.random() * 4), 5 + Math.floor(Math.random() * 4)]; TV.walkers.push({x:p[0] + 0.5, y:p[1] + 0.5, tx:p[0] + 0.5, ty:p[1] + 0.5, img:'c' + (1 + Math.floor(Math.random() * 16)), seed:Math.random() * 10, flip:false}); }
  if (TV.walkers.length > want) TV.walkers.length = want;
  for (const a of TV.walkers) {
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < 0.05) { const cx = Math.floor(a.x), cy = Math.floor(a.y); const opts = N4.map(([ox, oy]) => [cx + ox, cy + oy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < TN && ny < TN && (roads.length ? isRoad(T, nx, ny) : !T.g[tk(nx, ny)]));
      if (opts.length) { const o = opts[Math.floor(Math.random() * opts.length)]; a.tx = o[0] + 0.5; a.ty = o[1] + 0.5; } else if (roads.length && !isRoad(T, cx, cy)) { const p = roads[Math.floor(Math.random() * roads.length)]; a.x = a.tx = p[0] + 0.5; a.y = a.ty = p[1] + 0.5; } }
    else { const sp = 0.9 * dt; a.x += dx / d * Math.min(sp, d); a.y += dy / d * Math.min(sp, d); a.flip = (dx - dy) > 0; }
  }
}
function townSyncRoom() { if (TV && TV.mode === 'room' && G.st && G.st.stown && (G.st.stown.ver || 0) !== (TV.T.ver || 0)) { TV.T = G.st.stown; try { localStorage.setItem('shotengai_town_seen', JSON.stringify(TV.T)); } catch (e) {} townUI(); } }
// 描画ループは1本だけ。街の画面が出ていないときは止まる
function loopTown() { let last = performance.now(); const f = t => { if (!TV || !$('#sTown').classList.contains('on')) { townRaf = 0; return; } const dt = Math.min(0.05, (t - last) / 1000); last = t; townSyncRoom(); stepWalkers(dt); drawTown(dt); townCeleTick(dt); townRaf = requestAnimationFrame(f); }; townRaf = requestAnimationFrame(f); }
// お祝い（街の画面の中に出す。重なったら順番に）
function townCele(big, msg) { if (!TV) return; TV.cq.push([big, msg]); }
function townCeleTick(dt) {
  const e = $('#tCele'); if (!e) return;
  if (TV.ct > 0) { TV.ct -= dt; if (TV.ct <= 0) e.classList.remove('on'); return; }
  const n = TV.cq.shift(); if (!n) return;
  e.innerHTML = `<b>${esc(n[0])}</b><span>${esc(n[1])}</span>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add("on"); TV.ct = TV.cq.length ? 1.1 : 2.4;
  SND.play(/名所|ランク/.test(n[0]) ? 'fanfare' : 'level'); if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
}
// ===== 操作 =====
function townAt(gx, gy) { // 大きい建物は絵がうしろのマスにはみ出すので、空振りしたら手前のマスも見る
  const T = TV.T; if (T.g[tk(gx, gy)]) return [gx, gy];
  for (const [dx, dy] of [[1, 1], [1, 0], [0, 1]]) { const k = tk(gx + dx, gy + dy); if (tI(T.g[k]).big) return [gx + dx, gy + dy]; }
  return [gx, gy];
}
// ===== 街の変更（ここだけが街を書きかえる。部屋ではホストが、ひとりなら自分のスマホが実行） =====
// op: {k:'place'|'inv'|'ground'|'del'|'move'|'gacha'|'land'|'craft', ...}。結果 r={ok, msg, snd, spark:[x,y,n], cele:[[大,小]...]}
function townOp(T, op, who) {
  const r = {ok:false, msg:'', snd:'', spark:null, cele:[]};
  const fail = m => { r.msg = m; return r; };
  T.inv = T.inv || {}; T.played = T.played || [];
  const at = (x, y) => [x | 0, y | 0];
  if (op.k === 'gacha') { if (T.mat.coin < 5) return fail('街コインが足りない'); T.mat.coin -= 5; const g = TGACHA[Math.floor(Math.random() * TGACHA.length)]; T.inv[g.id] = (T.inv[g.id] || 0) + 1; T.seen = T.seen || []; const nw = !T.seen.includes(g.id); if (nw) T.seen.push(g.id); r.cele.push([nw ? 'NEW！' : 'くじ', `${who ? who + 'が' : ''}「${g.name}」を引いた！${nw ? '' : '（もう持ってる）'}もちものに入れた`]); r.snd = 'choice'; }
  else if (op.k === 'land') { const n = op.n === 2 ? 2 : 1, c = n === 1 ? 25 : 60; if (T.mat.coin < c) return fail('街コインが足りない'); T.mat.coin -= c; T.land = Math.max(T.land || 0, n); r.cele.push(['土地が広がった！', n === 1 ? '外側の土地が使えるようになった' : 'いちばん外の土地が使えるようになった']); r.fit = true; }
  else if (op.k === 'craft') { const R = TCRAFT[op.i | 0]; if (!R || !canPay(T, R.from)) return fail('素材が足りない'); pay(T, R.from); pay(T, R.to, 1); r.snd = 'coin'; }
  else {
    const [gx, gy] = at(op.x, op.y); if (gx < 0 || gy < 0 || gx >= TN || gy >= TN) return fail('');
    if (!zoneOpen(T, gx, gy)) return fail(op.drag ? '' : `この土地はまだ使えない。${zoneOf(gx, gy) === 1 ? 'Lv3（にぎわい45）' : 'Lv5（にぎわい180）'}で広がる`);
    const k = tk(gx, gy);
    if (op.k === 'move') { const [fx, fy] = at(op.fx, op.fy), fk = tk(fx, fy); const id = T.g[fk]; if (!id) return fail('動かす物がなくなってた');
      if (T.g[k] || T.gr[k] === 'water' || isRoad(T, gx, gy)) return fail('そこには置けない（空いている草や花畑に）');
      delete T.g[fk]; T.g[k] = id; r.spark = [gx, gy, 8]; r.snd = 'tap'; }
    else if (op.k === 'del') {
      if (T.g[k] && tI(T.g[k]).gacha) { const it = tI(T.g[k]); T.inv[it.id] = (T.inv[it.id] || 0) + 1; delete T.g[k]; r.msg = `${it.name}をもちものにもどした`; }
      else if (T.g[k]) { const it = tItem(T.g[k]) || {cost:{}, name:'物'}; const back = {}; for (const [m, n] of Object.entries(it.cost)) back[m] = Math.floor(n / 2); pay(T, back, 1); delete T.g[k]; r.msg = `${it.name}をこわした（素材が半分もどった。動かすだけなら「うごかす」がタダ）`; r.snd = 'coin'; }
      else if (T.gr[k]) { delete T.gr[k]; r.msg = '地面を草にもどした'; }
      else return fail(''); }
    else if (op.k === 'ground') { const g = GROUNDS.find(x => x.id === op.id); if (!g) return fail('');
      if (g.id === 'grass') { if (!T.gr[k]) return fail(''); delete T.gr[k]; }
      else { if (T.gr[k] === g.id) return fail(''); if (T.g[k] && g.id !== 'bloom') return fail(op.drag ? '' : '物がある所には道や池をぬれない'); if (!canPay(T, g.cost)) return fail(`素材が足りない（${costTxt(g.cost)}）`); pay(T, g.cost); T.gr[k] = g.id; r.snd = 'tap'; } }
    else if (op.k === 'place' || op.k === 'inv') {
      const it = op.k === 'inv' ? TGACHA.find(g => g.id === op.id) : tItem(op.id); if (!it) return fail('');
      if (op.k === 'place' && it.shop && !T.played.includes(it.shop)) return fail('そのお店は、まだ誰もそのジャンルで遊んでいない');
      if (op.k === 'place' && it.lv && townMax(T) < it.lv) return fail(`Lv${it.lv + 1}から`);
      if (op.k === 'inv' && !(T.inv[it.id] > 0)) return fail('もちものにない');
      if (T.g[k]) return fail('もう物がある。「うごかす」か「こわす」で空けてね');
      if (T.gr[k] === 'water' || isRoad(T, gx, gy)) return fail(T.gr[k] === 'water' ? '池の上には置けない' : '道の上には置けない（道のとなりに置こう）');
      if (op.k === 'inv') { T.inv[it.id]--; T.g[k] = it.id; r.spark = [gx, gy, 14]; r.snd = 'sparkle'; r.used = !T.inv[it.id]; }
      else { if (!canPay(T, it.cost)) return fail(`素材が足りない（${costTxt(it.cost)}）。試合で集めるか「工房」で作りかえよう`); pay(T, it.cost); T.g[k] = it.id; r.spark = [gx, gy, 10]; r.snd = it.big ? 'sparkle' : 'tap'; } }
    else return fail('');
  }
  r.ok = true;
  // 置いたあとに起きること（名所・ランクアップ・やること）
  const lv0 = Math.max(T.maxLv || 0, 0);
  for (const sp of checkSpots(T)) { r.cele.push(['名所はっけん！', `${who ? who + 'が' : ''}「${sp.name}」を見つけた！にぎわい+${sp.bonus}`]); r.spark = [op.x | 0, op.y | 0, 40]; }
  const lv = townLv(T); if (lv > lv0) { T.maxLv = lv; if (lv === 2 || lv === 4) r.fit = true; r.cele.push(['街ランクアップ！', `Lv${lv + 1}「${TOWN_LV[lv][1]}」${lv === 2 || lv === 4 ? '　土地が広がった！' : ''}`]); }
  while (T.q < TQUESTS.length && TQUESTS[T.q].ok(T)) { const q = TQUESTS[T.q]; pay(T, q.rew, 1); T.q++; r.cele.push(['やることクリア！', `ごほうび：${costTxt(q.rew)}`]); }
  T.ver = (T.ver || 0) + 1;
  return r;
}
// 画面側：タップを「街の変更」にして送る
function townDo(op) {
  if (TV.mode === 'room') { toHost({t:'tact', op}); return; }
  const r = townOp(TV.T, op, ''); townShow(r, true);
  if (TV.mode === 'street') { const st = loadStreet(); if (st) { st.town = TV.T; saveStreet(st); } } else saveTown(TV.T);
  townUI();
}
// 結果を見せる（部屋では全員に届く。メッセージは本人だけ）
function townShow(r, mine) {
  if (!TV || !r) return;
  if (mine && r.msg) townMsg(r.msg);
  if (r.spark) townSparkle(r.spark[0], r.spark[1], r.spark[2]);
  if (r.snd && mine) SND.play(r.snd);
  for (const c of r.cele || []) townCele(c[0], c[1]);
  if (r.fit) townFit();
  if (mine && r.used) { TV.tool = null; }
}
function townTap(gx, gy, drag) {
  const T = TV.T; TV.sel = [gx, gy];
  if (TV.ro) { const [ax, ay] = townAt(gx, gy); const it = tItem(T.g[tk(ax, ay)]); if (it) townMsg(it.name); return; }
  const tool = TV.tool;
  if (!tool) { const [ax, ay] = townAt(gx, gy); const k = tk(ax, ay), it = tItem(T.g[k]); TV.sel = [ax, ay];
    if (it) { const v = it.big ? `にぎわい${it.nig}${nearRoad(T, k) ? '×2（道ぞい）' : '（道のとなりなら2倍）'}・まわりの飾り${decorNear(T, k)}個` : `にぎわい${it.nig}。お店や名所のとなりに置くと、そっちも+2`; townMsg(`${it.name}：${v}`); }
    else townMsg('下から置きたいものを選んで、マスをタップ'); return; }
  if (tool.kind === 'move') {
    if (!TV.hold) { const [ax, ay] = townAt(gx, gy); const k = tk(ax, ay); if (T.g[k]) { TV.hold = {k, id:T.g[k], x:ax, y:ay}; TV.sel = [ax, ay]; townMsg(`${tI(T.g[k]).name}を持った。置きたいマスをタップ`); } else townMsg('動かしたい物をタップ'); return; }
    if (tk(gx, gy) === TV.hold.k) { TV.hold = null; townMsg('置き直しをやめた'); return; }
    const h = TV.hold; TV.hold = null; townDo({k:'move', fx:h.x, fy:h.y, x:gx, y:gy}); return; }
  if (tool.kind === 'del') { const [ax, ay] = townAt(gx, gy); townDo({k:'del', x:ax, y:ay}); return; }
  if (tool.kind === 'ground') { townDo({k:'ground', id:tool.id, x:gx, y:gy, drag:!!drag}); return; }
  townDo({k:tool.kind === 'inv' ? 'inv' : 'place', id:tool.id, x:gx, y:gy});
}
function townCommit() { if (TV.mode === 'street') { const st = loadStreet(); if (st) { st.town = TV.T; saveStreet(st); } } else if (TV.mode !== 'room') saveTown(TV.T); townUI(); }
function townMsg(t) { const e = $('#tmsg'); if (e) e.textContent = t; }
function townUI() {
  const T = TV.T, lv = townLv(T), nig = townNig(T), nx = TOWN_LV[lv + 1];
  if (TV.ro) {
    $('#tHead').innerHTML = `<div class="tlv">みんなの商店街　Lv${lv + 1}</div><div class="tnig">にぎわい ${nig}・名所${T.found.length}/${SPOTS.length}</div>`;
    $('#tMats').innerHTML = ''; $('#tQuest').innerHTML = `<b>見るだけ</b> ${esc(TV.note || '')}`; $('#tCats').innerHTML = ''; $('#tItems').innerHTML = ''; return;
  }
  const top = Object.entries(T.contrib || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n);
  $('#tHead').innerHTML = `<div class="tlv">みんなの商店街 Lv${lv + 1}</div><div class="tnig">にぎわい ${nig}${nx ? ` / 次 ${nx[0]}` : ''}</div>`;
  $('#tMats').innerHTML = MATS.map(([m, n]) => `<span class="tm"><b>${n}</b>${T.mat[m] || 0}</span>`).join('') + (top.length ? `<span class="tm"><b>持ってきた人</b>${top.map(esc).join('・')}</span>` : '');
  const q = TQUESTS[T.q];
  if (!T.order && TV.mode !== 'room') newOrder(T);
  const od = orderOf(T);
  $('#tQuest').innerHTML = (q ? `<b>やること</b> ${esc(q.t)}<span class="trew">ごほうび ${costTxt(q.rew)}</span>` : '<b>やること</b> ぜんぶクリア！自由に街をつくろう')
    + (od ? `<div class="tord"><b>街からの注文</b> 次の試合で、だれかが${esc(od.t(T.order))}<span class="trew">かなえると ${costTxt(od.rew)}・あと${T.order.left}試合で入れかわる</span></div>` : '');
  const cats = ['地面', 'お店', '名所', '自然', '明かり', 'ひと休み', 'お楽しみ', 'もちもの', '工房', '名所帳'];
  $('#tCats').innerHTML = cats.map(c => `<button class="tcat ${TV.cat === c && !(TV.tool && /del|move/.test(TV.tool.kind)) ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')
    + `<button class="tcat mv ${TV.tool && TV.tool.kind === 'move' ? 'on' : ''}" data-mv="1">うごかす</button><button class="tcat del ${TV.tool && TV.tool.kind === 'del' ? 'on' : ''}" data-del="1">こわす</button>`;
  let html = '';
  if (TV.cat === '地面') html = GROUNDS.map(g => `<button class="tit ${TV.tool && TV.tool.id === g.id ? 'on' : ''}" data-k="ground" data-id="${g.id}"><span class="tsw g_${g.id}"></span><span class="tn">${g.name}</span><span class="tc">${costTxt(g.cost)}</span></button>`).join('') + `<div class="note" style="grid-column:1/-1">${esc((GROUNDS.find(g => TV.tool && g.id === TV.tool.id) || {text:'道を引くと、お客が歩きはじめる。お店と名所は道のとなりに建てるとにぎわい2倍'}).text)}。指でなぞると続けてぬれる</div>`;
  else if (TV.cat === '工房') html = `<button class="tit wide" data-gacha="1" ${T.mat.coin >= 5 ? '' : 'disabled'}><span class="tn">くじを引く（街コイン5）</span><span class="tc">ここでしか出ない飾りが出る（${TGACHA.length}種）</span></button>`
    + (zoneOpen(T, 2, 2) ? '' : `<button class="tit wide" data-land="1" ${T.mat.coin >= 25 ? '' : 'disabled'}><span class="tn">外側の土地を先に広げる（街コイン25）</span></button>`)
    + (zoneOpen(T, 0, 0) || !zoneOpen(T, 2, 2) ? '' : `<button class="tit wide" data-land="2" ${T.mat.coin >= 60 ? '' : 'disabled'}><span class="tn">いちばん外の土地を先に広げる（街コイン60）</span></button>`)
    + TCRAFT.map((r, i) => `<button class="tit wide" data-craft="${i}" ${canPay(T, r.from) ? '' : 'disabled'}><span class="tn">${costTxt(r.from)} → ${costTxt(r.to)}</span></button>`).join('') + '<div class="note" style="grid-column:1/-1">あまった素材を、足りない素材に作りかえる</div>';
  else if (TV.cat === '名所帳') { const can = SPOTS.filter(s => !T.found.includes(s.id) && spotOpen(T, s)).slice(0, 2);
    html = SPOTS.map(s => T.found.includes(s.id) ? `<div class="tspot ok"><b>${esc(s.name)}</b> にぎわい+${s.bonus}</div>` : can.includes(s) ? `<div class="tspot hint">？？？<br><small>ヒント：${esc(s.hint)}</small></div>` : `<div class="tspot">？？？${spotOpen(T, s) ? '' : `<small>（${esc(s.lock)}ヒントが出る）</small>`}</div>`).join('')
      + `<div class="note" style="grid-column:1/-1">見つけた名所 ${T.found.length}/${SPOTS.length}。ヒントは今つくれるものから2つずつ出る</div>`; }
  else if (TV.cat === 'もちもの') { const have = TGACHA.filter(g => (T.inv[g.id] || 0) > 0);
    html = have.map(it => `<button class="tit ${TV.tool && TV.tool.id === it.id ? 'on' : ''}" data-k="inv" data-id="${it.id}"><img src="assets/${it.id}.png" alt=""><span class="tn">${esc(it.name)}</span><span class="tc">×${T.inv[it.id]}</span></button>`).join('')
      + `<div class="note" style="grid-column:1/-1">${have.length ? '' : 'まだ何もない。'}「工房」のくじで出た飾り。置くのはタダ、こわすともちものにもどる（集めた種類 ${TGACHA.filter(g => T.seen && T.seen.includes(g.id)).length}/${TGACHA.length}）</div>`; }
  else {
    html = tAll().filter(it => it.cat === TV.cat).map(it => {
      const lock = it.shop && !T.played.includes(it.shop) ? `${(GENRES.find(g => g.id === it.shop) || {}).name}で1回遊ぶと建てられる` : it.lv && townMax(T) < it.lv ? `Lv${it.lv + 1}から` : '';
      return `<button class="tit ${TV.tool && TV.tool.id === it.id ? 'on' : ''}" data-k="item" data-id="${it.id}" ${lock ? 'disabled' : ''}><img src="assets/${it.id}.png" alt=""><span class="tn">${esc(it.name)}</span><span class="tc">${lock || costTxt(it.cost) + (it.big ? '' : '')}</span></button>`; }).join('');
    if (TV.cat === 'お店') html += `<div class="note" style="grid-column:1/-1">試合で使ったジャンルのお店が建てられる（いま${T.played.length}/${GENRES.length}）。同じお店の2軒目からはにぎわい半分</div>`;
    else if (TV.cat !== '名所') html += '<div class="note" style="grid-column:1/-1">お店や名所のとなり（ななめも）に置くと、そっちのにぎわいが+2（3つまで）</div>';
  }
  $('#tItems').innerHTML = html;
}
const TCRAFT = [
  {from:{wood:4}, to:{brick:2}}, {from:{brick:4}, to:{wood:3}}, {from:{wood:2, flower:2}, to:{light:1}}, {from:{coin:3}, to:{flower:3}}, {from:{coin:4}, to:{wood:3, brick:1}}, {from:{light:2}, to:{coin:4}},
];
function townBind() {
  const c = $('#tcv'); let down = null, moved = false, pinch = null, lastP = null; const pts = new Map();
  const paints = () => TV && TV.tool && (TV.tool.kind === 'ground' || TV.tool.kind === 'del');
  const cell = e => { const r = c.getBoundingClientRect(); return tPick(e.clientX - r.left, e.clientY - r.top); };
  const paintTo = p => { if (!p) return; if (!lastP) { townTap(p[0], p[1], true); lastP = p; return; }
    const n = Math.max(Math.abs(p[0] - lastP[0]), Math.abs(p[1] - lastP[1])); // 間のマスもぬる
    for (let i = 1; i <= n; i++) { const q = [Math.round(lastP[0] + (p[0] - lastP[0]) * i / n), Math.round(lastP[1] + (p[1] - lastP[1]) * i / n)]; townTap(q[0], q[1], true); }
    lastP = p; };
  c.addEventListener('pointerdown', e => { if (!TV) return; c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = [Math.hypot(a[0] - b[0], a[1] - b[1]), TV.zoom]; moved = true; return; }
    down = [e.clientX, e.clientY, TV.ox, TV.oy]; moved = false; lastP = null;
    if (paints() && TV.tool.kind === 'ground' && !TV.ro) paintTo(cell(e)); });
  c.addEventListener('pointermove', e => { if (!TV || !pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; const z0 = TV.zoom; TV.zoom = Math.max(0.8, Math.min(2.6, pinch[1] * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch[0])); townRezoom(z0); return; }
    if (!down) return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; if (Math.hypot(dx, dy) > 8) moved = true;
    if (paints() && !TV.ro) { if (moved || TV.tool.kind === 'ground') paintTo(cell(e)); }
    else if (moved) { TV.ox = down[2] + dx; TV.oy = down[3] + dy; } });
  const up = e => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (!TV || !was) return;
    if (pinch) { if (pts.size < 2) pinch = null; if (pts.size === 1) { const [p] = [...pts.values()]; down = [p[0], p[1], TV.ox, TV.oy]; } else down = null; return; } // ピンチのあとは取り直す
    if (down && !moved && !(paints() && TV.tool.kind === 'ground' && !TV.ro)) { const p = cell(e); if (p) townTap(p[0], p[1]); }
    if (!pts.size) { down = null; lastP = null; } };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  $('#tCats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !TV) return; TV.hold = null;
    if (b.dataset.del) { TV.tool = TV.tool && TV.tool.kind === 'del' ? null : {kind:'del'}; townMsg(TV.tool ? 'こわしたい物か地面をタップ（物は素材が半分もどる）' : ''); }
    else if (b.dataset.mv) { TV.tool = TV.tool && TV.tool.kind === 'move' ? null : {kind:'move'}; townMsg(TV.tool ? '動かしたい物をタップ → 置きたいマスをタップ（タダ）' : ''); }
    else { TV.cat = b.dataset.c; TV.tool = null; } townUI(); });
  $('#tItems').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || !TV || TV.ro) return;
    if (b.dataset.gacha) { townDo({k:'gacha'}); return; }
    if (b.dataset.land) { townDo({k:'land', n:+b.dataset.land}); return; }
    if (b.dataset.craft !== undefined) { townDo({k:'craft', i:+b.dataset.craft}); return; }
    if (!b.dataset.k) return;
    const same = TV.tool && TV.tool.id === b.dataset.id; TV.tool = same ? null : {kind:b.dataset.k, id:b.dataset.id};
    const it = b.dataset.k === 'item' && tItem(b.dataset.id); townMsg(TV.tool ? (it ? `${it.name}：置きたいマスをタップ（ドラッグで街を動かせる）` : 'マスをタップ。なぞると続けてぬれる') : '選ぶのをやめた'); townUI(); });
  $('#tZin').onclick = () => { if (!TV) return; const z0 = TV.zoom; TV.zoom = Math.min(2.6, TV.zoom * 1.25); townRezoom(z0); };
  $('#tZout').onclick = () => { if (!TV) return; const z0 = TV.zoom; TV.zoom = Math.max(0.8, TV.zoom / 1.25); townRezoom(z0); };
  $('#tBack').onclick = closeTown;
  addEventListener('resize', () => { if (TV) { townResize(); townFit(); } });
}
function townLobbyNote() { const e = $('#lTown'); if (e) { const card = e.closest('.win'); if (card) card.style.display = 'none'; } const hb = document.getElementById('hTown'); if (!hb) return; const st = typeof loadStreet === 'function' && loadStreet(); const T = st && st.town ? normTown(st.town) : null; hb.innerHTML = T && Object.keys(T.g).length ? `みんなの街<small>Lv${townLv(T) + 1}・名所${T.found.length}</small>` : 'みんなの街<small>街づくり</small>'; }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { if ($('#tcv')) townBind(); }); else if ($('#tcv')) townBind();
setTimeout(townLobbyNote, 300);
