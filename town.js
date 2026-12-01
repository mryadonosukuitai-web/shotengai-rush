'use strict';
// ===== 街づくり（ひとりで遊べる・試合でもらった素材で自分の街を育てる） =====
// 保存はこのスマホの中だけ（shotengai_town_v1）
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
  {id:'grass', name:'草にもどす', cost:{}, text:'地面を元にもどす'},
];
// 置けるもの（絵はゲームの素材をそのまま使う）
const TITEMS = [
  // 自然
  {id:'plant', cat:'自然', name:'モンステラ', w:0.7, cost:{flower:1}, nig:1},
  {id:'d_planter', cat:'自然', name:'花のプランター', w:0.6, cost:{flower:2}, nig:2},
  {id:'d_cactus', cat:'自然', name:'サボテン', w:0.45, cost:{flower:1}, nig:1},
  {id:'d_tree', cat:'自然', name:'もみの木', w:0.85, cost:{wood:3, flower:1}, nig:3},
  {id:'x_garden', cat:'自然', name:'小さな庭', w:1.0, cost:{wood:2, flower:3}, nig:4},
  // 明かり
  {id:'p_lantern', cat:'明かり', name:'ちょうちん', w:0.5, cost:{wood:1, light:1}, nig:2, lamp:true},
  {id:'d_lamp', cat:'明かり', name:'スタンドライト', w:0.4, cost:{brick:1, light:1}, nig:2, lamp:true},
  // 休む
  {id:'stool', cat:'ひと休み', name:'まるいす', w:0.35, cost:{wood:1}, nig:1, seat:true},
  {id:'table', cat:'ひと休み', name:'テーブル', w:0.6, cost:{wood:2}, nig:1},
  {id:'g_cafe_table', cat:'ひと休み', name:'テラス席', w:0.85, cost:{wood:2, flower:1}, nig:3, terrace:true},
  {id:'x_parasol', cat:'ひと休み', name:'パラソル', w:0.8, cost:{wood:1, flower:1}, nig:2, terrace:true},
  // お楽しみ
  {id:'d_board', cat:'お楽しみ', name:'黒板の看板', w:0.45, cost:{wood:1}, nig:1},
  {id:'g_tai_deco', cat:'お楽しみ', name:'のぼり旗', w:0.6, cost:{wood:1, coin:1}, nig:2},
  {id:'d_fish', cat:'お楽しみ', name:'金魚鉢', w:0.45, cost:{brick:1, flower:1}, nig:2},
  {id:'d_cat', cat:'お楽しみ', name:'招き猫', w:0.45, cost:{brick:1, coin:2}, nig:3, cat_:true},
  {id:'g_dag_gacha', cat:'お楽しみ', name:'ガチャ', w:0.45, cost:{brick:1, light:1}, nig:3},
  {id:'d_juke', cat:'お楽しみ', name:'ジュークボックス', w:0.6, cost:{wood:2, light:2}, nig:4},
  // 名所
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
let TALL = null; const tItem = id => (TALL || (TALL = TITEMS.concat(townShops()))).find(x => x.id === id);
// かくし名所（となり合わせで生まれる）。名前とヒントは見つけるまでナイショ
const SPOTS = [
  {id:'asaichi', name:'朝市', hint:'野菜と焼きたてのパンは、となり同士が好き', bonus:8},
  {id:'onsengai', name:'温泉街', hint:'湯けむり同士をならべてみる', bonus:8},
  {id:'ennichi', name:'縁日', hint:'やぐらのまわりを、ちょうちんで明るく', bonus:10},
  {id:'hiroba', name:'噴水広場', hint:'噴水の上下左右を石だたみで囲む', bonus:10},
  {id:'yokocho', name:'ちょうちん横丁', hint:'明かりを4つ、ぎゅっと集める', bonus:8},
  {id:'terrace', name:'テラス通り', hint:'テラス席とパラソルを3つ続けて置く', bonus:8},
  {id:'nekodori', name:'招き猫通り', hint:'招き猫を3匹、一列にならべる', bonus:12},
  {id:'hananomichi', name:'花の小道', hint:'道ぞいに花畑を6マス', bonus:8},
  {id:'gakusei', name:'学生街', hint:'本とゲームは、となり同士が好き', bonus:8},
  {id:'seichi', name:'恋人の聖地', hint:'ハートのアーチと噴水をとなりに', bonus:12},
  {id:'yatai', name:'屋台横丁', hint:'食べ物のお店を3軒、一列にならべる', bonus:10},
  {id:'tsuribori', name:'釣り堀', hint:'2×2の池のとなりに、まるいすを置く', bonus:10},
];
// やること（1つずつ出す）
const TQUESTS = [
  {t:'道を3マス引こう（下の「地面」→「道」→マスをタップ）', ok:T => countG(T, 'road') + countG(T, 'stone') >= 3, rew:{wood:3, brick:2}},
  {t:'道のとなりにお店を1軒建てよう（「お店」から）', ok:T => Object.keys(T.g).some(k => tItem(T.g[k]).cat === 'お店' && nearRoad(T, k)), rew:{light:2, coin:3}},
  {t:'明かりを2つ置こう（夜になると光る）', ok:T => Object.values(T.g).filter(id => tItem(id).lamp).length >= 2, rew:{flower:3, wood:2}},
  {t:'にぎわい15で「小さな通り」に', ok:T => townNig(T) >= 15, rew:{brick:4, coin:3}},
  {t:'かくし名所を1つ見つけよう（ヒントは「名所帳」）', ok:T => T.found.length >= 1, rew:{wood:4, brick:4, light:2}},
  {t:'名所を1つ建てよう（噴水・やぐら・ステージなど）', ok:T => Object.values(T.g).some(id => tItem(id).cat === '名所'), rew:{coin:6, light:2}},
  {t:'にぎわい45で「ご近所の商店街」に。外側の土地が広がる', ok:T => townNig(T) >= 45, rew:{wood:6, brick:6, flower:4}},
  {t:'かくし名所を3つ見つけよう', ok:T => T.found.length >= 3, rew:{coin:10, light:4}},
  {t:'にぎわい100で「にぎわい通り」に', ok:T => townNig(T) >= 100, rew:{wood:8, brick:8, light:4}},
  {t:'かくし名所を6つ見つけよう', ok:T => T.found.length >= 6, rew:{coin:15}},
  {t:'にぎわい180で「観光客が来る街」に。いちばん外の土地が広がる', ok:T => townNig(T) >= 180, rew:{coin:20}},
  {t:'かくし名所をぜんぶ見つけて、にぎわい300の「日本一の街」へ', ok:T => T.found.length >= SPOTS.length && townNig(T) >= 300, rew:{coin:50}},
];
function newTown() { return {v:1, mat:{wood:12, brick:6, flower:6, light:3, coin:3}, g:{}, gr:{}, found:[], q:0, played:[], awarded:[], last:Date.now(), name:''}; }
function loadTown() { try { const t = JSON.parse(localStorage.getItem(TOWN_KEY)); if (t && t.v) return Object.assign(newTown(), t); } catch (e) {} return newTown(); }
function saveTown(T) { try { localStorage.setItem(TOWN_KEY, JSON.stringify(T)); } catch (e) {} }
const tk = (x, y) => x + ',' + y;
const tkxy = k => k.split(',').map(Number);
function countG(T, id) { return Object.values(T.gr).filter(v => v === id).length; }
function isRoad(T, x, y) { const v = T.gr[tk(x, y)]; return v === 'road' || v === 'stone'; }
function nearRoad(T, k) { const [x, y] = tkxy(k); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isRoad(T, x + dx, y + dy)); }
function townNig(T) {
  let n = 0;
  for (const k in T.g) { const it = tItem(T.g[k]); if (!it) continue; n += (it.big && nearRoad(T, k)) ? it.nig * 2 : it.nig; }
  n += countG(T, 'bloom');
  for (const id of T.found) n += (SPOTS.find(s => s.id === id) || {bonus:0}).bonus;
  return n;
}
function townLv(T) { const n = townNig(T); let lv = 0; TOWN_LV.forEach((x, i) => { if (n >= x[0]) lv = i; }); return lv; }
// 土地：まん中6×6から。Lv2で10×10、Lv4で14×14
function zoneOf(x, y) { const d = Math.max(Math.abs(x - 6.5), Math.abs(y - 6.5)); return d < 3.5 ? 0 : d < 5.5 ? 1 : 2; }
function zoneOpen(T, x, y) { const z = zoneOf(x, y), lv = townLv(T); return z === 0 || (z === 1 && lv >= 2) || (z === 2 && lv >= 4); }
function canPay(T, cost) { return Object.entries(cost).every(([m, n]) => (T.mat[m] || 0) >= n); }
function pay(T, cost, sign = -1) { for (const [m, n] of Object.entries(cost)) T.mat[m] = (T.mat[m] || 0) + sign * n; }
const costTxt = c => Object.entries(c).map(([m, n]) => MAT_N[m] + n).join('＋') || 'タダ';
// かくし名所の判定
function checkSpots(T) {
  const at = (x, y) => T.g[tk(x, y)] || '';
  const gr = (x, y) => T.gr[tk(x, y)] || '';
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = N4.concat([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
  const cells = Object.keys(T.g).map(k => { const [x, y] = tkxy(k); return {x, y, id:T.g[k]}; });
  const adj = (a, b) => cells.some(c => c.id === a && N4.some(([dx, dy]) => at(c.x + dx, c.y + dy) === b));
  const line3 = f => { for (let y = 0; y < TN; y++) for (let x = 0; x < TN; x++) { if (f(at(x, y)) && f(at(x + 1, y)) && f(at(x + 2, y))) return true; if (f(at(x, y)) && f(at(x, y + 1)) && f(at(x, y + 2))) return true; } return false; };
  const ok = {
    asaichi:() => adj('b_veg', 'b_bakery'),
    onsengai:() => adj('b_onsen', 'b_sauna'),
    ennichi:() => cells.some(c => c.id === 'm_yagura' && N8.filter(([dx, dy]) => (tItem(at(c.x + dx, c.y + dy)) || {}).lamp).length >= 2),
    hiroba:() => cells.some(c => c.id === 'p_fountain' && N4.every(([dx, dy]) => gr(c.x + dx, c.y + dy) === 'stone')),
    yokocho:() => { for (let y = 0; y < TN - 2; y++) for (let x = 0; x < TN - 2; x++) { let n = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((tItem(at(x + i, y + j)) || {}).lamp) n++; if (n >= 4) return true; } return false; },
    terrace:() => line3(id => (tItem(id) || {}).terrace),
    nekodori:() => line3(id => id === 'd_cat'),
    hananomichi:() => Object.keys(T.gr).filter(k => T.gr[k] === 'bloom' && nearRoad(T, k)).length >= 6,
    gakusei:() => adj('b_book', 'b_game'),
    seichi:() => adj('m_arch', 'p_fountain'),
    yatai:() => line3(id => (tItem(id) || {}).food),
    tsuribori:() => { for (let y = 0; y < TN - 1; y++) for (let x = 0; x < TN - 1; x++) if (gr(x, y) === 'water' && gr(x + 1, y) === 'water' && gr(x, y + 1) === 'water' && gr(x + 1, y + 1) === 'water') { for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) if (at(x + i, y + j) === 'stool') return true; } return false; },
  };
  const fresh = [];
  for (const s of SPOTS) if (!T.found.includes(s.id) && ok[s.id] && ok[s.id]()) { T.found.push(s.id); fresh.push(s); }
  return fresh;
}
// ===== 試合が終わったら素材をもらう =====
function townAward(st, s) {
  const T = loadTown(); const key = (G.code || '') + ':' + st.street.season + ':' + (st.shops || []).length;
  if (T.awarded.includes(key)) return null;
  const rk = [...st.shops].sort((a, b) => score(b) - score(a)); const r = rk.findIndex(x => x.id === s.id), n = rk.length;
  const k = DAYS / 8, aw = (st.awards || []).filter(a => a[1] === s.shop).length;
  const got = {wood:Math.round((6 + 2 * (n - 1 - r)) * k), brick:Math.round((4 + (n - 1 - r)) * k), flower:Math.round(3 * k) + aw, light:1 + aw + (r === 0 ? 2 : 0), coin:Math.round((4 + 3 * (n - 1 - r)) * k)};
  pay(T, got, 1);
  if (s.genre && !T.played.includes(s.genre)) T.played.push(s.genre);
  T.awarded.push(key); T.awarded = T.awarded.slice(-30); saveTown(T);
  return got;
}
// ===== 画面 =====
let TV = null; // 表示の状態
function openTown(from) {
  const T = loadTown();
  // ほっといた間に、お客が落としていった街コイン（最大20）
  const lv = townLv(T), mins = (Date.now() - (T.last || Date.now())) / 60000;
  const idle = Math.min(20, Math.floor(mins / 30) * Math.max(1, lv));
  T.last = Date.now(); if (idle > 0) T.mat.coin += idle;
  const pick = (document.querySelector('#genres .gn.on') || {});
  if (!T.played.length && typeof G !== 'undefined' && G.genre) T.played.push(G.genre); // 最初の1軒：いま選んでいるジャンル
  saveTown(T);
  TV = {T, from:from || 'sLobby', zoom:1, ox:0, oy:0, tool:null, cat:'地面', sel:null, walkers:[], idleGot:idle, t:0, fx:[]};
  show('sTown'); townUI(); townResize(); townFit();
  if (!TV.raf) loopTown();
}
function closeTown() { if (!TV) return; saveTown(TV.T); const f = TV.from; cancelAnimationFrame(TV.raf); TV = null; show(f); townLobbyNote(); }
function townResize() {
  const c = $('#tcv'); if (!c) return; const w = c.parentElement.clientWidth, h = Math.round(w * 0.9), dpr = Math.min(2, devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px'; TV.w = w; TV.h = h; TV.dpr = dpr;
  TV.tw = w / TN * 1.0; TV.th = TV.tw / 2;
}
function townFit() { const lv = townLv(TV.T); TV.zoom = lv >= 4 ? 1 : lv >= 2 ? 1.35 : 2.0; TV.ox = 0; TV.oy = TV.h / 2 - TV.h * 0.12 - 7 * TV.th * TV.zoom; }
function tIso(x, y) { const z = TV.zoom, tw = TV.tw * z, th = TV.th * z; return [TV.w / 2 + TV.ox + (x - y) * tw / 2, TV.h * 0.12 + TV.oy + (x + y) * th / 2]; }
function tPick(px, py) { const z = TV.zoom, tw = TV.tw * z, th = TV.th * z; const a = (px - TV.w / 2 - TV.ox) / (tw / 2), b = (py - TV.h * 0.12 - TV.oy) / (th / 2); const x = Math.floor((a + b) / 2), y = Math.floor((b - a) / 2); return x >= 0 && y >= 0 && x < TN && y < TN ? [x, y] : null; }
const GCOL = {grass:['#9fd27a', '#97cb72'], road:['#d9c39a', '#d2bb90'], stone:['#cfcfd4', '#c3c3ca'], bloom:['#a9da84', '#a2d47d'], water:['#7cc8ec', '#72bfe5']};
function drawTown(dt) {
  const T = TV.T, c = $('#tcv'); if (!c) return; const x = c.getContext('2d'); x.setTransform(TV.dpr, 0, 0, TV.dpr, 0, 0); x.imageSmoothingEnabled = true;
  TV.t += dt;
  const hr = new Date().getHours(), night = hr >= 18 || hr < 6, dusk = hr >= 16 && hr < 18;
  x.fillStyle = night ? '#243052' : dusk ? '#f7c99a' : '#cfeaf7'; x.fillRect(0, 0, TV.w, TV.h);
  const z = TV.zoom, tw = TV.tw * z, th = TV.th * z;
  const dia = (gx, gy, col, stroke) => { const [px, py] = tIso(gx, gy); x.beginPath(); x.moveTo(px, py); x.lineTo(px + tw / 2, py + th / 2); x.lineTo(px, py + th); x.lineTo(px - tw / 2, py + th / 2); x.closePath(); x.fillStyle = col; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
  // 土台の厚み
  { const a = tIso(0, TN), b = tIso(TN, TN), cc = tIso(TN, 0); x.fillStyle = '#8a5a34'; x.beginPath(); x.moveTo(a[0] - 0, a[1]); x.lineTo(b[0], b[1]); x.lineTo(b[0], b[1] + th * 0.6); x.lineTo(a[0], a[1] + th * 0.6); x.fill(); x.fillStyle = '#6e4526'; x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(cc[0], cc[1]); x.lineTo(cc[0], cc[1] + th * 0.6); x.lineTo(b[0], b[1] + th * 0.6); x.fill(); }
  for (let gy = 0; gy < TN; gy++) for (let gx = 0; gx < TN; gx++) {
    const g = T.gr[tk(gx, gy)] || 'grass', cs = GCOL[g]; dia(gx, gy, cs[(gx + gy) % 2]);
    const [px, py] = tIso(gx, gy);
    if (g === 'bloom') { const cols = ['#ff7fa8', '#ffd84d', '#ffffff', '#c58bff']; for (let i = 0; i < 5; i++) { const h = Math.sin(gx * 12.9 + gy * 78.2 + i * 3.1) * 43758.5; const fr = h - Math.floor(h); x.fillStyle = cols[i % 4]; x.fillRect(px + (fr - 0.5) * tw * 0.5, py + th * (0.3 + 0.4 * ((fr * 7) % 1)), 2 * z, 2 * z); } }
    if (g === 'water') { x.fillStyle = 'rgba(255,255,255,.55)'; const s = Math.sin(TV.t * 2 + gx + gy); x.fillRect(px - tw * 0.15 + s * 2, py + th * 0.45, tw * 0.18, 1.5 * z); }
    if (g === 'stone') { x.strokeStyle = 'rgba(120,120,130,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px - tw / 4, py + th / 4); x.lineTo(px + tw / 4, py + th * 3 / 4); x.moveTo(px + tw / 4, py + th / 4); x.lineTo(px - tw / 4, py + th * 3 / 4); x.stroke(); }
    if (!zoneOpen(T, gx, gy)) dia(gx, gy, 'rgba(60,50,40,.42)');
  }
  if (TV.sel) dia(TV.sel[0], TV.sel[1], 'rgba(255,240,120,.35)', '#ffcf3a');
  // 置いたもの＋歩くお客を奥から順に
  const things = [];
  for (const k in T.g) { const [gx, gy] = tkxy(k); const it = tItem(T.g[k]); const im = ART.img[T.g[k]]; if (!it || !im) continue;
    things.push({d:gx + gy + 0.5, f:() => { const [px, py] = tIso(gx, gy); const w = tw * it.w, h = w * im.naturalHeight / im.naturalWidth; x.drawImage(im, px - w / 2, py + th * 0.78 - h, w, h);
      if (it.lamp && (night || dusk)) { const gl = x.createRadialGradient(px, py + th * 0.2, 0, px, py + th * 0.2, tw * 0.9); gl.addColorStop(0, 'rgba(255,220,130,.55)'); gl.addColorStop(1, 'rgba(255,220,130,0)'); x.fillStyle = gl; x.fillRect(px - tw, py - tw * 0.7, tw * 2, tw * 1.8); } }}); }
  for (const a of TV.walkers) things.push({d:a.x + a.y + 0.6, f:() => { const fr = a.img + '_w' + (Math.floor(TV.t * 6 + a.seed) % 4); const im = ART.img[fr] || ART.img[a.img]; if (!im) return; const [px, py] = tIso(a.x, a.y); const w = tw * 0.32, h = w * im.naturalHeight / im.naturalWidth; x.save(); if (a.flip) { x.translate(px, 0); x.scale(-1, 1); x.translate(-px, 0); } x.drawImage(im, px - w / 2, py + th * 0.55 - h, w, h); x.restore(); }});
  things.sort((a, b) => a.d - b.d).forEach(t => t.f());
  if (night) { x.fillStyle = 'rgba(20,25,60,.28)'; x.fillRect(0, 0, TV.w, TV.h); }
  // きらきら
  TV.fx = TV.fx.filter(p => (p.t += dt) < 1.2); for (const p of TV.fx) { x.globalAlpha = 1 - p.t / 1.2; x.fillStyle = p.c; x.fillRect(p.x + p.vx * p.t * 40, p.y + p.vy * p.t * 40 + 30 * p.t * p.t, 3, 3); } x.globalAlpha = 1;
}
function townSparkle(gx, gy, n = 18) { const [px, py] = tIso(gx, gy); for (let i = 0; i < n; i++) TV.fx.push({x:px, y:py, vx:Math.random() * 2 - 1, vy:-Math.random() * 1.5, t:0, c:['#ffd84d', '#ff7fa8', '#ffffff', '#7cc8ec'][i % 4]}); }
// 歩くお客：にぎわい5ごとに1人（最大24人）。道があれば道を歩く
function stepWalkers(dt) {
  const T = TV.T, want = Math.min(24, Math.floor(townNig(T) / 5)), roads = [];
  for (let y = 0; y < TN; y++) for (let x = 0; x < TN; x++) if (isRoad(T, x, y)) roads.push([x, y]);
  while (TV.walkers.length < want) { const p = roads.length ? roads[Math.floor(Math.random() * roads.length)] : [5 + Math.floor(Math.random() * 4), 5 + Math.floor(Math.random() * 4)]; TV.walkers.push({x:p[0] + 0.5, y:p[1] + 0.5, tx:p[0] + 0.5, ty:p[1] + 0.5, img:'c' + (1 + Math.floor(Math.random() * 16)), seed:Math.random() * 10, flip:false}); }
  if (TV.walkers.length > want) TV.walkers.length = want;
  for (const a of TV.walkers) {
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < 0.05) { const cx = Math.floor(a.x), cy = Math.floor(a.y); const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ox, oy]) => [cx + ox, cy + oy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < TN && ny < TN && (roads.length ? isRoad(T, nx, ny) : !T.g[tk(nx, ny)]));
      if (opts.length) { const o = opts[Math.floor(Math.random() * opts.length)]; a.tx = o[0] + 0.5; a.ty = o[1] + 0.5; } }
    else { const sp = 0.9 * dt; a.x += dx / d * Math.min(sp, d); a.y += dy / d * Math.min(sp, d); a.flip = (dx - dy) > 0; }
  }
}
function loopTown() { let last = performance.now(); const f = now_ => { if (!TV) { return; } const dt = Math.min(0.05, (now_ - last) / 1000); last = now_; stepWalkers(dt); drawTown(dt); TV.raf = requestAnimationFrame(f); }; TV.raf = requestAnimationFrame(f); }
// ===== 操作 =====
function townTap(gx, gy) {
  const T = TV.T, k = tk(gx, gy); TV.sel = [gx, gy];
  if (!zoneOpen(T, gx, gy)) { townMsg(`この土地はまだ使えない。${zoneOf(gx, gy) === 1 ? 'にぎわい45（Lv3）' : 'にぎわい180（Lv5）'}で広がる`); return; }
  const tool = TV.tool;
  if (!tool) { const it = T.g[k] && tItem(T.g[k]); townMsg(it ? `${it.name}（にぎわい${it.nig}${it.big ? (nearRoad(T, k) ? '×2 道ぞい' : '・道のとなりなら2倍') : ''}）` : '下から置きたいものを選んで、マスをタップ'); return; }
  if (tool.kind === 'del') { if (T.g[k]) { const it = tItem(T.g[k]); const back = {}; for (const [m, n] of Object.entries(it.cost)) back[m] = Math.floor(n / 2); pay(T, back, 1); delete T.g[k]; townMsg(`${it.name}をこわした（素材が半分もどった）`); SND.play('coin'); } else if (T.gr[k]) { delete T.gr[k]; } townCommit(); return; }
  if (tool.kind === 'ground') { const g = GROUNDS.find(x => x.id === tool.id); if (g.id === 'grass') { delete T.gr[k]; townCommit(); return; } if (T.gr[k] === g.id) return; if (T.g[k] && g.id === 'water') { townMsg('上に物がある所は池にできない'); return; } if (!canPay(T, g.cost)) { townMsg(`素材が足りない（${costTxt(g.cost)}）`); return; } pay(T, g.cost); T.gr[k] = g.id; SND.play('tap'); townCommit(); return; }
  const it = tItem(tool.id); if (!it) return;
  if (T.g[k]) { townMsg('もう物がある。先に「こわす」で空けてね'); return; }
  if (T.gr[k] === 'water' || isRoad(T, gx, gy)) { townMsg(T.gr[k] === 'water' ? '池の上には置けない' : '道の上には置けない（道のとなりに置こう）'); return; }
  if (!canPay(T, it.cost)) { townMsg(`素材が足りない（${costTxt(it.cost)}）。試合で集めよう`); return; }
  pay(T, it.cost); T.g[k] = it.id; townSparkle(gx, gy, 10); SND.play(it.big ? 'sparkle' : 'tap'); townCommit();
}
function townCommit() {
  const T = TV.T, lv0 = TV.lv === undefined ? townLv(T) : TV.lv;
  const fresh = checkSpots(T);
  for (const s of fresh) { celebrate('名所はっけん！', '', `「${s.name}」ができた！にぎわい+${s.bonus}`); townSparkle(TV.sel ? TV.sel[0] : 7, TV.sel ? TV.sel[1] : 7, 40); }
  const lv = townLv(T); TV.lv = lv;
  if (lv > lv0) { if (lv === 2 || lv === 4) townFit(); celebrate('街ランクアップ！', '', `「${TOWN_LV[lv][1]}」になった！${lv === 2 || lv === 4 ? '土地が広がった' : ''}`); }
  // やること
  while (T.q < TQUESTS.length && TQUESTS[T.q].ok(T)) { const q = TQUESTS[T.q]; pay(T, q.rew, 1); T.q++; setTimeout(() => celebrate('やることクリア！', '', `ごほうび：${costTxt(q.rew)}`), fresh.length ? 2200 : 100); }
  saveTown(T); townUI();
}
let townMsgT = null;
function townMsg(t) { const e = $('#tmsg'); if (!e) return; e.textContent = t; clearTimeout(townMsgT); }
function townUI() {
  const T = TV.T, lv = townLv(T), nig = townNig(T), nx = TOWN_LV[lv + 1];
  $('#tHead').innerHTML = `<div class="tlv">Lv${lv + 1} ${esc(TOWN_LV[lv][1])}</div><div class="tnig">にぎわい ${nig}${nx ? ` / 次 ${nx[0]}` : ''}</div>`;
  $('#tMats').innerHTML = MATS.map(([m, n]) => `<span class="tm"><b>${n}</b>${T.mat[m] || 0}</span>`).join('');
  const q = TQUESTS[T.q];
  $('#tQuest').innerHTML = q ? `<b>やること</b> ${esc(q.t)}<span class="trew">ごほうび ${costTxt(q.rew)}</span>` : '<b>やること</b> ぜんぶクリア！自由に街をつくろう';
  const cats = ['地面', 'お店', '名所', '自然', '明かり', 'ひと休み', 'お楽しみ', '工房', '名所帳'];
  $('#tCats').innerHTML = cats.map(c => `<button class="tcat ${TV.cat === c ? 'on' : ''}" data-c="${c}">${c}</button>`).join('') + `<button class="tcat del ${TV.tool && TV.tool.kind === 'del' ? 'on' : ''}" data-del="1">こわす</button>`;
  let html = '';
  if (TV.cat === '地面') html = GROUNDS.map(g => `<button class="tit ${TV.tool && TV.tool.id === g.id ? 'on' : ''}" data-k="ground" data-id="${g.id}"><span class="tsw g_${g.id}"></span><span class="tn">${g.name}</span><span class="tc">${costTxt(g.cost)}</span></button>`).join('') + `<div class="note" style="grid-column:1/-1">${esc((GROUNDS.find(g => TV.tool && g.id === TV.tool.id) || {text:'道を引くと、お客が歩きはじめる。お店と名所は道のとなりに建てるとにぎわい2倍'}).text)}</div>`;
  else if (TV.cat === '工房') html = TCRAFT.map((r, i) => `<button class="tit wide" data-craft="${i}" ${canPay(T, r.from) ? '' : 'disabled'}><span class="tn">${costTxt(r.from)} → ${costTxt(r.to)}</span></button>`).join('') + '<div class="note" style="grid-column:1/-1">あまった素材を、足りない素材に作りかえる</div>';
  else if (TV.cat === '名所帳') { const nextH = SPOTS.find(s => !T.found.includes(s.id)); html = SPOTS.map(s => T.found.includes(s.id) ? `<div class="tspot ok"><b>${esc(s.name)}</b> にぎわい+${s.bonus}</div>` : `<div class="tspot">？？？${s === nextH ? `<br><small>ヒント：${esc(s.hint)}</small>` : ''}</div>`).join('') + `<div class="note" style="grid-column:1/-1">見つけた名所 ${T.found.length}/${SPOTS.length}。置き方の組み合わせで生まれる</div>`; }
  else {
    const list = TALL || (TALL = TITEMS.concat(townShops()));
    html = list.filter(it => it.cat === TV.cat).map(it => {
      const lock = it.shop && !T.played.includes(it.shop) ? `${GENRES.find(g => g.id === it.shop).name}で1回遊ぶと建てられる` : it.lv && lv < it.lv ? `Lv${it.lv + 1}から` : '';
      return `<button class="tit ${TV.tool && TV.tool.id === it.id ? 'on' : ''}" data-k="item" data-id="${it.id}" ${lock ? 'disabled' : ''}><img src="assets/${it.id}.png"><span class="tn">${esc(it.name)}</span><span class="tc">${lock || costTxt(it.cost)}</span></button>`; }).join('');
    if (TV.cat === 'お店') html += `<div class="note" style="grid-column:1/-1">試合で使ったジャンルのお店が建てられるようになる（いま${T.played.length}/${GENRES.length}）</div>`;
  }
  $('#tItems').innerHTML = html;
}
const TCRAFT = [
  {from:{wood:4}, to:{brick:2}}, {from:{brick:4}, to:{wood:3}}, {from:{wood:2, flower:2}, to:{light:1}}, {from:{coin:3}, to:{flower:3}}, {from:{coin:4}, to:{wood:3, brick:1}}, {from:{light:2}, to:{coin:4}},
];
function townRezoom(z0) { const f = TV.zoom / z0, cy = TV.h / 2 - TV.h * 0.12; TV.ox *= f; TV.oy = cy - (cy - TV.oy) * f; }
function townBind() {
  const c = $('#tcv'); let down = null, moved = false, pinch = null; const pts = new Map();
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); down = [e.clientX, e.clientY, TV.ox, TV.oy]; moved = false; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = [Math.hypot(a[0] - b[0], a[1] - b[1]), TV.zoom]; } });
  c.addEventListener('pointermove', e => { if (!down || !TV) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; const z0 = TV.zoom; TV.zoom = Math.max(0.8, Math.min(2.6, pinch[1] * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch[0])); townRezoom(z0); moved = true; return; }
    const dx = e.clientX - down[0], dy = e.clientY - down[1]; if (Math.hypot(dx, dy) > 8) moved = true; if (moved && !TV.tool) { TV.ox = down[2] + dx; TV.oy = down[3] + dy; }
    if (moved && TV.tool && (TV.tool.kind === 'ground' || TV.tool.kind === 'del')) { const r = c.getBoundingClientRect(); const p = tPick(e.clientX - r.left, e.clientY - r.top); if (p && (!TV.sel || p[0] !== TV.sel[0] || p[1] !== TV.sel[1])) townTap(p[0], p[1]); } });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!down || !TV) return; if (!moved) { const r = c.getBoundingClientRect(); const p = tPick(e.clientX - r.left, e.clientY - r.top); if (p) townTap(p[0], p[1]); } if (!pts.size) down = null; };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  $('#tCats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.del) { TV.tool = TV.tool && TV.tool.kind === 'del' ? null : {kind:'del'}; townMsg(TV.tool ? 'こわしたいマスをタップ（素材が半分もどる）' : ''); } else { TV.cat = b.dataset.c; TV.tool = null; } townUI(); });
  $('#tItems').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.craft !== undefined) { const r = TCRAFT[+b.dataset.craft]; if (!canPay(TV.T, r.from)) return; pay(TV.T, r.from); pay(TV.T, r.to, 1); SND.play('coin'); townCommit(); return; }
    const same = TV.tool && TV.tool.id === b.dataset.id; TV.tool = same ? null : {kind:b.dataset.k, id:b.dataset.id};
    const it = b.dataset.k === 'item' && tItem(b.dataset.id); townMsg(TV.tool ? (it ? `${it.name}：置きたいマスをタップ` : 'マスをタップ（なぞると続けてぬれる）') : '選ぶのをやめた（ドラッグで街を動かせる）'); townUI(); });
  $('#tZin').onclick = () => { const z0 = TV.zoom; TV.zoom = Math.min(2.6, TV.zoom * 1.25); townRezoom(z0); };
  $('#tZout').onclick = () => { const z0 = TV.zoom; TV.zoom = Math.max(0.8, TV.zoom / 1.25); townRezoom(z0); };
  $('#tBack').onclick = closeTown;
  addEventListener('resize', () => { if (TV) townResize(); });
}
document.addEventListener('DOMContentLoaded', () => { if ($('#tcv')) townBind(); });
if (document.readyState !== 'loading' && $('#tcv')) townBind();
function townLobbyNote() { const e = $('#lTown'); if (!e) return; const T = loadTown(); const lv = townLv(T); e.innerHTML = Object.keys(T.g).length ? `<div style="margin-top:6px">いま <b>Lv${lv + 1} ${esc(TOWN_LV[lv][1])}</b>・名所${T.found.length}/${SPOTS.length}</div>` : ''; }
setTimeout(townLobbyNote, 300);
