'use strict';
// 商店街ラッシュ v1 — スマホ5人・リアルタイム経営バトル＆協力
// 部屋をつくった人のスマホがホスト（計算役）。PeerJS（WebRTC）でつなぐ
const VERSION = 'v1';
const PEER_PREFIX = 'shotengai-rush-v1-';
let DAYS = 8; // 試合の長さ（8日か16日。ホストが待合室で選ぶ）
const DAY_SEC = 60, PREP_SEC = 60, REPORT_SEC = 35;
const START_CASH = 30000, RENT = 2000, MAX_SHOPS = 5, MAX_DEBT = 100000, LOAN = 20000;
const AD_COST = 3000, DEV_COST = 5000, DEV_SEC = 8, FEST_UNIT = 2000;
const isGP = d => d === DAYS || d % 4 === 0; // グルメグランプリ（4日ごと＋最終日）
const isTruce = d => d < DAYS && (d % 8 === 4 || d % 8 === 7); // となり町との合戦（休戦日）
const STAGE_GOAL = () => STAGES[STAGES.length - 1][1];
const RANKS = [['D', 0], ['C', 60000], ['B', 160000], ['A', 320000], ['S', 550000]];
const COLORS = ['#ff6b6b', '#ffa94d', '#4dabf7', '#51cf66', '#9775fa', '#8d5524', '#f783ac', '#ffd43b'];
const ING = [['wheat', '小麦', ''], ['egg', '卵', ''], ['milk', '牛乳', ''], ['meat', '肉', ''], ['veg', '野菜', ''], ['fruit', '果物', ''], ['rice', '米', ''], ['cheese', 'チーズ', '']];
const ING_I = Object.fromEntries(ING.map((g, i) => [g[0], i]));
// [名前, 絵文字, 魅力, 原価]
const RECIPES = {
  'start': ['おにぎり', '', 3, 100],
  'start_bread': ['塩パン', '', 3, 100],
  'start_cafe': ['カフェラテ', '', 3, 100],
  'start_ramen': ['しょうゆラーメン', '', 3, 110],
  'start_korean': ['キンパ', '', 3, 100],
  'start_wagashi': ['みたらし団子', '', 3, 100],
  'wheat+egg': ['パンケーキ', '', 5, 180],
  'wheat+milk': ['食パン', '', 3, 120],
  'wheat+meat': ['ハンバーガー', '', 7, 280],
  'wheat+fruit': ['フルーツタルト', '', 8, 300],
  'wheat+cheese': ['ピザ', '', 7, 260],
  'egg+milk': ['プリン', '', 6, 150],
  'egg+meat': ['ハムエッグ', '', 4, 200],
  'egg+rice': ['オムライス', '', 7, 220],
  'milk+fruit': ['スムージー', '', 5, 160],
  'milk+cheese': ['チーズケーキ', '', 8, 270],
  'meat+veg': ['野菜炒め', '', 4, 200],
  'meat+rice': ['牛丼', '', 6, 230],
  'meat+cheese': ['チーズタッカルビ', '', 8, 300],
  'veg+rice': ['ビビンバ', '', 6, 210],
  'veg+cheese': ['シーザーサラダ', '', 5, 190],
  'fruit+rice': ['いちご大福', '', 8, 240],
  // 2つの材料なら、どの組み合わせでも何かできる（v8.5で12品追加）
  'wheat+veg': ['焼き餃子', '', 6, 210], 'wheat+rice': ['ライスバーガー', '', 6, 230], 'egg+veg': ['ニラ玉', '', 4, 170], 'egg+fruit': ['フルーツパフェ', '', 7, 250],
  'egg+cheese': ['チーズオムレツ', '', 5, 190], 'milk+meat': ['クリームシチュー', '', 6, 230], 'milk+veg': ['コーンポタージュ', '', 4, 160], 'milk+rice': ['クリームリゾット', '', 6, 220],
  'meat+fruit': ['酢豚', '', 6, 240], 'veg+fruit': ['フルーツサラダ', '', 4, 170], 'fruit+cheese': ['いちごのカッサータ', '', 7, 260], 'rice+cheese': ['チーズドリア', '', 7, 250],
  // ジャンル専用メニュー（v8.5で各2品追加）
  'onsen_ice': ['湯上がりソフトクリーム', '', 7, 260], 'onsen_massage': ['マッサージチェア', '', 8, 330],
  'sauna_cold': ['キンキン水風呂', '', 7, 260], 'sauna_tent': ['テントサウナ', '', 8, 330],
  'tako_cheese': ['チーズたこ焼き', '', 6, 240], 'tako_okonomi': ['お好み焼き', '', 7, 320],
  'iza_karaage': ['唐揚げ', '', 7, 240], 'iza_sashimi': ['刺身盛り合わせ', '', 8, 340],
  'dag_tsukami': ['駄菓子つかみ取り', '', 7, 240], 'dag_gacha': ['ガチャガチャ', '', 8, 320],
  'rec_cd': ['中古CD', '', 7, 240], 'rec_player': ['レコードプレーヤー', '', 8, 340],
  'salon_perm': ['パーマ', '', 7, 250], 'salon_bridal': ['ブライダルヘア', '', 8, 340],
  'tai_cheese': ['チーズたい焼き', '', 6, 230], 'tai_parfait': ['たい焼きパフェ', '', 7, 300],
  'curry_katsu': ['カツカレー', '', 7, 260], 'curry_soup': ['スープカレー', '', 8, 330],
  'furu_sukajan': ['ヴィンテージスカジャン', '', 7, 260], 'furu_leather': ['ヴィンテージ革ジャン', '', 8, 340],
  'photo_kimono': ['着物で記念撮影', '', 7, 210], 'photo_studio': ['スタジオ撮影', '', 8, 280],
  'start_onsen': ['入浴', '', 3, 100], 'onsen_egg': ['温泉たまご', '', 5, 180], 'onsen_milk': ['フルーツ牛乳', '', 6, 230], 'onsen_manju': ['温泉まんじゅう', '', 8, 300],
  'start_sauna': ['サウナ', '', 3, 100], 'sauna_oropo': ['オロポ', '', 5, 180], 'sauna_loyly': ['ロウリュ', '', 6, 230], 'sauna_meshi': ['サ飯', '', 8, 300],
  'start_takoyaki': ['たこ焼き', '', 3, 100], 'tako_negi': ['ねぎだこ', '', 6, 200], 'tako_akashi': ['明石焼き', '', 8, 270],
  'start_izakaya': ['焼き鳥', '', 3, 100], 'iza_edamame': ['枝豆', '', 6, 200], 'iza_beer': ['生ビール', '', 8, 310],
  'start_dagashi': ['駄菓子セット', '', 3, 100], 'dag_ramune': ['ラムネ箱買い', '', 6, 200], 'dag_kuji': ['くじ引き大人買い', '', 8, 300],
  'start_record': ['中古レコード', '', 3, 100], 'rec_cassette': ['カセット', '', 6, 200], 'rec_new': ['新譜レコード', '', 8, 300],
  'start_salon': ['カット', '', 3, 100], 'salon_color': ['カラー', '', 6, 220], 'salon_spa': ['ヘッドスパ', '', 8, 300],
  'start_taiyaki': ['つぶあんたい焼き', '', 3, 100], 'tai_custard': ['カスタードたい焼き', '', 6, 190], 'tai_matcha': ['抹茶たい焼き', '', 8, 270],
  'start_curry': ['カレーライス', '', 3, 110], 'curry_aigake': ['あいがけカレー', '', 6, 220], 'curry_naan': ['スパイスカレーとナン', '', 8, 310],
  'start_furugi': ['古着ネルシャツ', '', 3, 100], 'furu_aloha': ['ヴィンテージアロハ', '', 6, 210], 'furu_denim': ['ヴィンテージデニム', '', 8, 310],
  'start_photo': ['記念写真', '', 3, 100], 'photo_film': ['フィルム撮影', '', 6, 175], 'photo_album': ['アルバムづくり', '', 8, 240],
};
// 材料3つのかくしレシピ（キーは材料の並び順でソート）
Object.assign(RECIPES, {
  'wheat+meat+cheese': ['チーズバーガー', '', 10, 330], 'wheat+egg+fruit': ['フルーツパンケーキ', '', 10, 320], 'egg+milk+fruit': ['プリンアラモード', '', 10, 310],
  'egg+meat+rice': ['特製月見牛丼', '', 10, 320], 'meat+veg+rice': ['石焼きビビンバ', '', 11, 340], 'meat+veg+cheese': ['野菜チーズタッカルビ', '', 11, 340],
  'wheat+veg+cheese': ['マルゲリータ', '', 10, 320], 'milk+fruit+rice': ['いちごミルク大福', '', 10, 310], 'milk+fruit+cheese': ['ベリーチーズケーキ', '', 11, 340], 'egg+rice+cheese': ['チーズオムライス', '', 10, 320],
  // 裏メニュー（ジャンル専用。条件を満たすと常連さんがこっそり教えてくれる）
  'onsen_ura': ['源泉かけ流し貸切', '', 10, 340], 'sauna_ura': ['外気浴VIP席', '', 10, 340], 'tako_ura': ['爆弾たこ焼き', '', 10, 330], 'iza_ura': ['店主のおまかせ', '', 10, 350],
  'dag_ura': ['幻の当たりくじ', '', 10, 330], 'rec_ura': ['激レア初回盤', '', 10, 350], 'salon_ura': ['特別メイクアップ', '', 10, 340], 'tai_ura': ['金のたい焼き', '', 10, 330],
  'curry_ura': ['秘伝の黒カレー', '', 10, 340], 'furu_ura': ['幻のヴィンテージ', '', 10, 350], 'photo_ura': ['星空フォト', '', 10, 340],
});
const URA = {onsen:'onsen_ura', sauna:'sauna_ura', takoyaki:'tako_ura', izakaya:'iza_ura', dagashi:'dag_ura', record:'rec_ura', salon:'salon_ura', taiyaki:'tai_ura', curry:'curry_ura', furugi:'furu_ura', photo:'photo_ura'};
const FAIL = ['ふしぎな料理', '', 1, 150];
// 商店街プロジェクト（みんなで出資して建てる）
const PROJECTS = [
  {id:'lantern', name:'ちょうちん通り', icon:'', cost:18000, text:'通りが明るくなって、お客が10%ふえる', lam:1.1},
  {id:'parking', name:'駐車場', icon:'', cost:34000, text:'家族連れが車で来る。4人に1人がまとめ買い（2個）', lam:1.1},
  {id:'stage', name:'イベントステージ', icon:'', cost:50000, text:'2日に1回ライブがあって、その日はお客が30%ふえる', lam:1.05},
  {id:'arcade', name:'アーケード', icon:'', cost:70000, text:'屋根つきに。雨の日でもお客がへらない＋お客10%', lam:1.1},
  {id:'tourist', name:'観光案内所', icon:'', cost:95000, text:'観光客が来る。値段をあまり気にしない＋お客15%', lam:1.15},
];
const INVEST = 5000;
const now = () => performance.now();
// 店に飾れるもの（買うと次の期にも残る）
const DECOR = [
  {id:'d_cat', name:'招き猫', cost:6000, cute:2, text:'お客を呼ぶ。人気がじわじわ上がる'},
  {id:'d_bear', name:'くまのぬいぐるみ', cost:5000, cute:2, text:'子どもが喜ぶ'},
  {id:'d_planter', name:'花のプランター', cost:4000, cute:1, text:'店先が華やかに'},
  {id:'d_fish', name:'金魚鉢', cost:5000, cute:1, text:'見てるだけでなごむ'},
  {id:'d_lamp', name:'フロアランプ', cost:4000, cute:1, text:'あたたかい光'},
  {id:'d_board', name:'黒板メニュー', cost:3000, cute:1, text:'おすすめが伝わる'},
  {id:'d_juke', name:'ジュークボックス', cost:9000, cute:3, text:'音楽が流れる店'},
  {id:'d_books', name:'小さな本棚', cost:5000, cute:1, text:'長居したくなる'},
  {id:'d_rug', name:'まるいラグ', cost:4000, cute:1, text:'床がかわいく'},
  {id:'d_tree', name:'ツリー', cost:8000, cute:3, text:'季節を感じる'},
  {id:'d_cactus', name:'サボテン', cost:2000, cute:1, text:'ちょこんと置く'},
  {id:'d_niche', name:'飾り棚', cost:6000, cute:2, text:'小物を並べる'},
];
// ジャンル専用の★★★（ガチャだけで出る・金色）
const GOLD = {bakery:{base:'shelf', name:'金のパン棚'}, cafe:{base:'g_cafe_poster', name:'金の看板'}, ramen:{base:'g_ramen_sign', name:'金のちょうちん'}, korean:{base:'g_korean_neon', name:'金のネオン'}, wagashi:{base:'d_cat', name:'金の招き猫'}};
for (const g in GOLD) DECOR.push({id:'gold_' + g, name:GOLD[g].name, cost:0, cute:6, gold:true, text:'ガチャの★★★でしか出ない'});
const GSUF = {bakery:['', 'ベーカリー'], cafe:['カフェ・', ''], ramen:['', '亭'], korean:['', '食堂'], wagashi:['', '堂'], onsen:['', 'の湯'], sauna:['サウナ', ''], takoyaki:['たこ焼き', ''], izakaya:['居酒屋', ''], dagashi:['駄菓子の', ''], record:['', 'レコード'], salon:['ヘアサロン', ''], taiyaki:['たい焼き', ''], curry:['', 'カレー'], furugi:['古着の', ''], photo:['', '写真館']};
function autoShop(g, nm) { const f = GSUF[g] || ['', '商店']; return (f[0] + (nm || 'たろう') + f[1]).slice(0, 10); }
// 店のランク（その試合の売上の合計で上がる）と、壁に増える「証」
const GROW = [['屋台', 0, ''], ['町の店', 30000, '雑誌の切り抜き'], ['人気店', 100000, 'サイン色紙'], ['行列店', 200000, '表彰状'], ['商店街の顔', 320000, '金の看板']];
const growNeed = i => Math.round(GROW[i][1] * DAYS / 8); // 16日勝負なら目安も2倍
const growOf = rev => { let g = 0; GROW.forEach((x, i) => { if (rev >= growNeed(i)) g = i; }); return g; };
const EXPAND = ['', '', 'テーブル席', 'カウンター席', 'テラス席（外気浴にもなる）', '2階席（秘密基地）'];
const COMBOS = [
  {id:'c_year', a:'d_tree', b:'d_cat', name:'年末大売り出し', text:'ツリー＋招き猫：お祭り気分の客が来る'},
  {id:'c_dance', a:'d_juke', b:'d_rug', name:'ダンスフロア', text:'ジュークボックス＋ラグ：若者が集まる'},
  {id:'c_read', a:'d_books', b:'d_lamp', name:'読書カフェ', text:'本棚＋ランプ：長居する常連ができる'},
  {id:'c_wa', a:'d_fish', b:'d_planter', name:'なごみの縁側', text:'金魚鉢＋プランター：年配の客が喜ぶ'},
  {id:'c_yuru', a:'d_bear', b:'d_cactus', name:'ゆるかわ空間', text:'くま＋サボテン：SNSで話題に'},
  {id:'c_menu', a:'d_board', b:'d_niche', name:'おしゃれ看板', text:'黒板＋飾り棚：通りすがりの客が入る'},
];
const DECOR_SLOTS = [[2.6, 0.6], [3.8, 0.6], [4.9, 0.6], [6.5, 4.9], [6.2, 6.3], [2.9, 6.6], [1.5, 6.3]];
const ORDERS = [
  {name:'祭りで暴れる用の弁当', icon:'', pay:330},
  {name:'運動会で親がガチ勢になる用のおやつ', icon:'', pay:300},
  {name:'町内会の打ち上げ（終電ブッチ）', icon:'', pay:360},
  {name:'オウム貝で回る商店街ツアーの試食', icon:'', pay:320},
];
// 下位ほど安く、1位ほど高く（逆転できるように）
function teaseCost(T, s, shops, to, lastDay) {
  if (!T.cost) return 0;
  const rk = [...shops].sort((a, b) => score(b) - score(a)); const r = rk.findIndex(x => x.id === s.id);
  let mul = r === 0 ? 1.5 : r === rk.length - 1 ? 0.5 : 1;
  if (lastDay && to && T.bad && rk[0] && rk[0].id === to.id && r !== 0) mul *= 0.5;
  return Math.round(T.cost * mul / 500) * 500;
}
const TEASES = {
  lure:{icon:'', name:'客引き', cost:3000, text:'25秒間、相手のお客を「こっちのほうがかっけぇよ〜」で連れてくる', bad:true},
  rumor:{icon:'', name:'うわさ', cost:3000, text:'「あの店ニワトリ飼いすぎて逮捕されてるらしい」と流す（3回に1回バレて自分が下がる）', bad:true},
  spy:{icon:'', name:'偵察', cost:2000, text:'相手のレシピを1つ盗み見る（バレたらブッチギレられる）', bad:true},
  gift:{icon:'', name:'差し入れ', cost:2000, text:'差し入れで相手の人気が上がる。自分も少し上がる。おーいえー！'},
  share:{icon:'', name:'わける', cost:0, text:'自分の仕込みを10個あげる（品切れの友達に「気にせず休んでくれい！」）'},
};
const STAGES = [[0, 'シャッター街（仮眠中）', ''], [15, 'ちらほら起きてる商店街', ''], [35, 'いけるぜー商店街', ''], [60, 'かなりかっけぇ商店街', ''], [85, 'オウム貝で観光客が来る街', ''], [120, '行列ブッチギレ街', ''], [170, '日本一おーいえーな商店街', '']];
// ===== 商店街マップ（ChatGPTで描いた土台と建物） =====
// 位置はすべて元画像（1254px）の座標
const MAP = {
  // 区画の中心（左の列：奥→手前、右の列：奥→手前）
  lots: [[520, 307], [439, 364], [355, 423], [267, 483], [163, 545], [737, 307], [809, 364], [900, 423], [991, 483], [1091, 545]],
  crop: [60, 1080],
  entrance: [627, 1010],
  walk: [[627, 450], [520, 520], [735, 520], [420, 600], [835, 600], [627, 640], [500, 720], [755, 720], [627, 820], [400, 680], [860, 680], [627, 930]],
  spot: {lantern:[[575, 395], [680, 395], [480, 470], [775, 470], [385, 545], [870, 545]], stage:[627, 590], parking:[415, 845], gate:[627, 1000], tourist:[845, 845], fountain:[627, 760]},
};
const PLAYER_LOTS = [5, 0, 6, 1, 7];
const SHOP_LOOKS = ['b_bakery', 'b_cafe', 'b_ramen', 'b_korean', 'b_wagashi'];
const FACILITIES = [
  {id:'veg', name:'八百屋', icon:'', img:'b_veg', cost:22000, text:'店主がキャベツで殴り合ってる：全店の仕込み代が10%安い'},
  {id:'book', name:'本屋', icon:'', img:'b_book', cost:22000, text:'学生がマンガ立ち読みついでに来る：お客+8%'},
  {id:'flower', name:'花屋', icon:'', img:'b_flower', cost:22000, text:'通りが映える：全店の人気が毎日少し上がる'},
  {id:'bath', name:'コインランドリー', icon:'', img:'b_laundry', cost:32000, text:'乾燥待ちの40分がヒマすぎる客が流れてくる：お客+10%'},
  {id:'game', name:'ゲームセンター', icon:'', img:'b_game', cost:32000, text:'クレーンゲームで全財産溶かした若者が来る：お客+12%（でも値段にきびしい）'},
];
function stageOf2(v) { let r = STAGES[0], next = STAGES[1]; for (let i = 0; i < STAGES.length; i++) { if (v >= STAGES[i][0]) { r = STAGES[i]; next = STAGES[i + 1] || null; } } return {cur:r, next}; }
// 保存（ホストのスマホに残る）
const STREET_KEY = 'shotengai_street_v1';
function loadStreet() { try { return JSON.parse(localStorage.getItem(STREET_KEY)) || null; } catch (e) { return null; } }
function saveStreet(st) { try { localStorage.setItem(STREET_KEY, JSON.stringify(st)); } catch (e) {} }
function newStreet() { return {season:1, rev:0, built:[], fac:{}, history:[]}; }


function stageOf(v) { let r = STAGES[0]; for (const x of STAGES) if (v >= x[0]) r = x; return r; }
const ZUKAN_TOTAL = Object.keys(RECIPES).filter(k => !k.startsWith('start')).length;
const GENRES = [
  {id:'bakery', name:'パン屋', icon:'', look:'b_bakery', start:'start_bread', text:'材料2つを組み合わせて、メニューを自由に開発できる'},
  {id:'cafe', name:'カフェ', icon:'', look:'b_cafe', start:'start_cafe', text:'材料2つを組み合わせて、メニューを自由に開発できる'},
  {id:'ramen', name:'ラーメン屋', icon:'', look:'b_ramen', start:'start_ramen', text:'材料2つを組み合わせて、メニューを自由に開発できる'},
  {id:'korean', name:'韓国料理', icon:'', look:'b_korean', start:'start_korean', text:'材料2つを組み合わせて、メニューを自由に開発できる'},
  {id:'wagashi', name:'和菓子屋', icon:'', look:'b_wagashi', start:'start_wagashi', text:'材料2つを組み合わせて、メニューを自由に開発できる'},
  {id:'onsen', name:'温泉', icon:'', look:'b_onsen', start:'start_onsen', sp:['onsen_egg', 'onsen_milk', 'onsen_ice', 'onsen_manju', 'onsen_massage'], spill:true, text:'お客が集まりやすい。湯上がりのお客が近所の店にも流れる'},
  {id:'sauna', name:'サウナ', icon:'', look:'b_sauna', start:'start_sauna', sp:['sauna_oropo', 'sauna_loyly', 'sauna_cold', 'sauna_meshi', 'sauna_tent'], spill:true, text:'お客が集まりやすい。ととのったお客が近所の店にも流れる'},
  {id:'takoyaki', name:'たこ焼き屋', icon:'', look:'b_takoyaki', start:'start_takoyaki', sp:['tako_negi', 'tako_cheese', 'tako_okonomi', 'tako_akashi'], fast:true, text:'焼くのが速い。安くてたくさん売る店'},
  {id:'izakaya', name:'居酒屋', icon:'', look:'b_izakaya', start:'start_izakaya', sp:['iza_edamame', 'iza_karaage', 'iza_beer', 'iza_sashimi'], late:true, text:'営業の後半ほどお客が増える'},
  {id:'dagashi', name:'駄菓子屋', icon:'', look:'b_dagashi', start:'start_dagashi', sp:['dag_ramune', 'dag_tsukami', 'dag_kuji', 'dag_gacha'], noWaste:true, text:'売れ残りが腐りにくい（捨てるのは2割だけ）'},
  {id:'record', name:'レコード屋', icon:'', look:'b_record', start:'start_record', sp:['rec_cassette', 'rec_cd', 'rec_new', 'rec_player'], noWaste:true, text:'売れ残りが腐りにくい（捨てるのは2割だけ）'},
  {id:'salon', name:'美容室', icon:'', look:'b_salon', start:'start_salon', sp:['salon_color', 'salon_perm', 'salon_spa', 'salon_bridal'], noWaste:true, text:'仕込みは薬剤。腐りにくい（捨てるのは2割だけ）'},
  {id:'taiyaki', name:'たい焼き屋', icon:'', look:'b_taiyaki', start:'start_taiyaki', sp:['tai_custard', 'tai_cheese', 'tai_parfait', 'tai_matcha'], fast:true, text:'焼くのが速い。行列をどんどんさばける'},
  {id:'curry', name:'カレー屋', icon:'', look:'b_curry', start:'start_curry', sp:['curry_aigake', 'curry_katsu', 'curry_naan', 'curry_soup'], steady:true, text:'常連がつく。日がたつほどお客が増える'},
  {id:'furugi', name:'古着屋', icon:'', look:'b_furugi', start:'start_furugi', sp:['furu_aloha', 'furu_sukajan', 'furu_denim', 'furu_leather'], noWaste:true, text:'服は腐らない（捨てるのは2割だけ）'},
  {id:'photo', name:'写真館', icon:'', look:'b_photo', start:'start_photo', sp:['photo_film', 'photo_kimono', 'photo_album', 'photo_studio'], spill:true, text:'お客が集まりやすい。撮影帰りのお客が近所の店にも流れる'},
];
const GP = id => GENRES.find(g => g.id === id) || {};
// そのジャンルで使えるレシピか（ほかのジャンル専用のメニューは持ち越さない）
function recipeFits(k, g) {
  if (URA[g] === k) return true; const sp = GP(g).sp;
  if (sp) return sp.includes(k);
  return !GENRES.some(x => (x.sp || []).includes(k)) && !Object.values(URA).includes(k);
}
// 大口注文の分担に使う「系統」
const CATS = {パン:['start_bread', 'wheat+egg', 'wheat+milk', 'wheat+meat', 'wheat+cheese'], スイーツ:['wheat+fruit', 'start_cafe', 'start_wagashi', 'egg+milk', 'milk+fruit', 'milk+cheese', 'fruit+rice', 'start_taiyaki', 'tai_custard', 'tai_matcha', 'tai_ura', 'wheat+egg+fruit', 'egg+milk+fruit', 'milk+fruit+rice', 'milk+fruit+cheese']};
function catOf(k) { for (const c in CATS) if (CATS[c].includes(k)) return c; if (/^(start_(onsen|sauna|dagashi|record|salon|furugi|photo)|onsen_|sauna_(oropo|loyly|ura)|dag_|rec_|salon_|furu_|photo_)/.test(k)) return 'お楽しみ'; return '食事'; }
const EVENTS = [
  {id:'none', name:'ふつうの日', text:'お客の数も値段の感じ方もいつもどおり。ニワトリも逮捕されてない平和な日。'},
  {id:'sunny', name:'晴れの週末', text:'全員外に出たがってる。客が30%増える。仕込みは足りてるか！？', lam:1.3},
  {id:'rain', name:'雨', text:'みんな家で仮眠してる。客が30%減る。仕込みすぎると捨てる分が増える。', lam:0.7},
  {id:'cost', name:'材料が値上がり', text:'仕入れ先がブッチギレてる。今日の仕込み代が1.3倍。値上げする？利益を削る？', cost:1.3},
  {id:'gourmet', name:'グルメ雑誌の特集', text:'舌がうるさい客しか来ない。今日のお客は「おいしさ」を2倍重視する。', qw:2},
  {id:'payday', name:'給料日', text:'全員「今日は飲むべー！」状態。値段をあまり気にしない。', sens:0.6},
  {id:'saving', name:'節約ムード', text:'財布が仮眠してる。お客が値段にきびしい。', sens:1.5},
  {id:'tv', name:'テレビ取材', text:'どこか1店がテレビに出る！その店の評判が上がる。寝ぐせは直しとけ。', tv:1},
  {id:'chain', name:'駅前にチェーン店', text:'駅前にでかいチェーン店。客が20%減って、値段にもきびしくなる。ブッチギレ案件。', lam:0.8, sens:1.2},
];
const STAFF_NAMES = ['ハナ', 'ユウト', 'ミナ', 'ソラ', 'ケン', 'リコ', 'タク', 'ジウ', 'ミン', 'アオイ', 'レン', 'サキ', 'ハル', 'ユナ', 'ダイ', 'ジュン', 'セナ', 'コウ'];

// ===== 小道具 =====
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const yen = n => (n < 0 ? '-' : '') + '¥' + Math.abs(Math.round(n)).toLocaleString();
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function rkey(a, b) { return [a, b].sort((x, y) => ING_I[x] - ING_I[y]).join('+'); }
function menu(k) {
  const r = RECIPES[k] || FAIL;
  const fk = RECIPES[k] ? k.replace(/\+/g, '_') : 'fail';
  return {key:k, name:r[0], emoji:'', fk, ic:`<img class="fi" src="assets/f_${fk}.png" alt="">`, appeal:r[2], cost:r[3], ref:Math.round(r[3] / 0.32 / 50) * 50};
}
function rankOf(rev) { let r = 0; for (let i = 0; i < RANKS.length; i++) if (rev >= RANKS[i][1]) r = i; return r; }
function assets(s) { return s.cash - s.debt + s.stockVal; }
function score(s) { return Math.round(assets(s) - START_CASH + (s.projPaid || 0) + (s.festPaid || 0) + (s.jvIn || 0) + (s.shopVal || 0)); }
// お店の価値：設備・磨く・広げる・開発に使ったお金の6割はスコアに残る（育てるほど損、にならないように）
const SHOPVAL = 0.6;
const salePrice = s => s.saleT > 0 ? Math.round(s.price * 0.8 / 10) * 10 : s.price;

// ===== ホスト（計算役） =====
class Host {
  constructor() { this.shops = []; this.nextId = 1; this.toLobby(); }
  toLobby() {
    this.teamResult = null;
    this.phase = 'lobby'; this.day = 0; this.t = 0; this.ev = EVENTS[0]; this.nev = null;
    this.fest = {pool:0, target:0, ready:false, active:false};
    this.totalRev = 0; this.rank = 0; this.zukan = new Set(GENRES.map(g => g.start).concat(['start'])); this.news = [];
    if (!this.street) this.street = loadStreet() || newStreet();
    this.jvs = []; this.mvp = null; this.leaderHits = 0; this.deliveredTotal = {}; this.loans = {}; this.helpTotal = {}; this.rankPos = null;
    this.proj = {i:this.street.built.length, pool:0, by:{}}; this.live = false; this.doneToday = []; this.events = []; this.prevRank = {};
    this.inv = {f:null, pool:0, by:{}};
    this.ready = new Set(); this.gp = null; this.acc = 0; this.sendT = 0;
    for (const s of this.shops) { if (s.menus && !s.bot) s.profile = Object.assign({}, s.profile || {}, {menus:s.menus, reno:Math.min(3, s.reno || 1), decor:s.decor || [], combos:s.combos || []}); this.initShop(s); }
  }
  initShop(s) {
    s.perks = {}; s.cards = null;
    const G0 = GENRES.find(g => g.id === s.genre) || GENRES[0];
    Object.assign(s, {duel:null, duelWin:0, duelBy:[], runs:0, cheer:0, cheerTotal:0, temp:0, choiceDay:0, choice:null, cash:START_CASH, debt:0, spon:0, price:250, rep:0.5, stock:0, stockVal:0, staff:[], reno:1, ad:0, queue:0, servP:0,
      decor:[], decorPos:{}, combos:[], likes:0, likedBy:{}, menus:[G0.start], cur:G0.start, dev:null, hist:[], tips:[], festPaid:0, projPaid:0, jvIn:0, adTotal:0, revTotal:0, found:0, bankrupt:false, cands:genCands(), d:emptyDay()});
    const P = s.profile;
    if (P) {
      s.menus = [G0.start].concat((P.menus || []).filter(k => RECIPES[k] && !k.startsWith('start') && recipeFits(k, s.genre))).slice(0, 18);
      s.reno = clamp(P.reno | 0 || 1, 1, 3);
      s.decor = (P.decor || []).filter(id => DECOR.some(x => x.id === id)).slice(0, DECOR_SLOTS.length + 1);
      s.combos = COMBOS.filter(c => s.decor.includes(c.a) && s.decor.includes(c.b)).map(c => c.id);
      const bestM = s.menus.map(menu).sort((a, b) => b.appeal - a.appeal)[0]; if (bestM) { s.cur = bestM.key; s.price = bestM.ref; }
    }
  }
  newShop(o) {
    const s = {id:this.nextId++, key:o.key, conn:o.conn, name:o.name, shop:o.shop, color:o.color, genre:GENRES.some(g => g.id === o.genre) && !this.shops.some(x => x.genre === o.genre) ? o.genre : (GENRES.find(g => !this.shops.some(x => x.genre === g.id)) || GENRES[0]).id, avatar:AVATARS.includes(o.avatar) ? o.avatar : AVATARS[(this.nextId * 5) % AVATARS.length], bot:!!o.bot, online:true, profile:o.profile || null, titles:(o.profile && o.profile.titles || []).slice(0, 20)};
    this.initShop(s); s.nov = !s.bot && !((s.profile || {}).seasons >= 2); s.autoName = !!o.auto; if (s.autoName && s.name) s.shop = autoShop(s.genre, s.name); if (this.mode === 'team') s.team = this.shops.length % 2; this.shops.push(s); return s;
  }
  byConn(id) { return this.shops.find(s => s.conn === id); }
  harvestMvp() {
    for (let i = 0; i < (this.events || []).length; i++) { const n = ['わかる', 'ウケる', 'ずるい'].reduce((a, r) => a + ((this.reacts || {})[i + r] || 0), 0); if (n > 0 && (!this.mvp || n > this.mvp.n)) this.mvp = {text:this.events[i], n, day:this.day}; }
  }
  addEv(text) { this.reacts = this.reacts || {}; this.events.push(text); if (this.events.length > 12) this.events.shift(); }
  say(text) { this.news.push(text); if (this.news.length > 6) this.news.shift(); bcast({t:'news', text}); }
  toast(s, text) { if (s && !s.bot) send(s.conn, {t:'toast', text}); }

  handle(from, m) {
    if (!m || typeof m !== 'object') return;
    const s = this.byConn(from);
    switch (m.t) {
      case 'join': {
        const key = String(m.key || '');
        const old = key && this.shops.find(x => x.key === key && !x.bot);
        if (old) { old.conn = from; old.online = true; welcome(from, old.id); this.say(`${old.name} がもどってきたぜー！`); return; }
        if (this.phase !== 'lobby') { send(from, {t:'deny', text:'試合中だよ。終わるまで待ってね'}); return; }
        if (this.shops.length >= MAX_SHOPS) { send(from, {t:'deny', text:'満員（5店）だよ'}); return; }
        const color = COLORS.includes(m.color) && !this.shops.some(x => x.color === m.color) ? m.color : COLORS.find(c => !this.shops.some(x => x.color === c));
        const ns = this.newShop({key, conn:from, avatar:m.avatar, genre:m.genre, profile:(m.profile && typeof m.profile === 'object') ? m.profile : null, auto:!!m.auto, name:String(m.name || 'ななし').slice(0, 8), shop:String(m.shop || 'ななし商店').slice(0, 10), color});
        welcome(from, ns.id);
        if (m.genre && ns.genre !== m.genre) send(from, {t:'toast', text:`${(GENRES.find(g => g.id === m.genre) || {}).name}はもう選ばれていたので、${(GENRES.find(g => g.id === ns.genre) || {}).name}にした。待合室で変えられる`});
        this.say(`${ns.shop}（${ns.name}）が参戦するぜー！`);
        return;
      }
      case 'leave': if (s) { s.online = false; } return;
      case 'addbot': {
        if (from !== G.myConn || this.phase !== 'lobby' || this.shops.length >= MAX_SHOPS) return;
        const free = GENRES.filter(g => !this.shops.some(x => x.genre === g.id));
        const fg = (free[Math.floor(Math.random() * free.length)] || GENRES[0]).id;
        const BN = {bakery:['ゆか', 'こむぎ亭'], cafe:['みお', 'カフェ・ことり'], ramen:['たくや', 'まんぷくラーメン'], korean:['けんた', 'ソウル食堂'], wagashi:['あや', 'ほっこり堂'],
          onsen:['しずか', 'ゆけむり湯'], sauna:['ととのう', 'サウナ北風'], takoyaki:['まさる', 'たこ八'], izakaya:['ごろう', '居酒屋 ほろよい'], dagashi:['はな', 'まるや駄菓子店'], record:['じん', 'レコード 針音'], salon:['りな', 'ヘアサロン こもれび'],
          taiyaki:['こうた', 'たい焼き ふくふく'], curry:['ひかる', 'スパイスカレー 夕焼け'], furugi:['かい', '古着屋 ポケット'], photo:['まどか', '写真館 あおぞら']};
        const [nm, sh] = BN[fg];
        const color = COLORS.find(c => !this.shops.some(x => x.color === c));
        this.newShop({key:'', conn:null, name:nm, shop:sh, color, bot:true, genre:fg});
        this.say(`${sh} が参戦するぜー！`);
        return;
      }
      case 'setgenre': {
        const s0 = this.shops.find(x => x.conn === from); const G0 = GENRES.find(g => g.id === m.g); if (!s0 || !G0 || this.phase !== 'lobby') return;
        if (this.shops.some(x => x !== s0 && x.genre === m.g)) return send(from, {t:'toast', text:`${G0.name}はほかの人が選んでる`});
        s0.genre = m.g; if (s0.autoName) s0.shop = autoShop(m.g, s0.name); s0.menus = [G0.start].concat((s0.profile && s0.profile.menus || s0.menus || []).filter(k => RECIPES[k] && !k.startsWith('start') && recipeFits(k, m.g))); s0.cur = G0.start; s0.price = menu(G0.start).ref; this.say(`${s0.name}のお店が${G0.name}になったぜー！`); return;
      }
      case 'setmode': if (from === G.myConn && this.phase === 'lobby' && MODES[m.m]) { this.mode = m.m; if (m.m === 'team') this.shops.forEach((x, i) => x.team = i % 2); if (m.m === 'boss' && !this.shops.some(x => x.id === this.bossId)) this.bossId = (this.shops[0] || {}).id; this.say(`遊び方：${MODES[m.m][0]}`); } return;
      case 'setteam': if (from === G.myConn && this.phase === 'lobby') { const x = this.shops.find(y => y.id === m.id); if (x) { if (this.mode === 'boss') { this.bossId = x.id; this.say(`${x.shop}がボス（駅前の大型チェーン）になった！`); } else x.team = 1 - (x.team || 0); } } return;
      case 'kick': {
        if (from !== G.myConn || this.phase !== 'lobby') return;
        const i = this.shops.findIndex(x => x.id === m.id && x.bot); if (i >= 0) this.shops.splice(i, 1);
        return;
      }
      case 'start': if (from === G.myConn && this.phase === 'lobby' && this.shops.length >= 1) this.startGame(); return;
      case 'again': if (from === G.myConn && this.phase === 'end') this.toLobby(); return;
      case 'tact': if (s && m.op && (this.phase === 'lobby' || this.phase === 'end') && typeof townOp === 'function') { const T = this.townT(); const r = townOp(T, m.op, s.name); if (r.ok) saveStreet(this.street); bcast({t:'tres', r, to:s.id}); } return;
      case 'tdonate': if (s && m.mat && typeof townOp === 'function') { const T = this.townT(); const got = {}; for (const [k, v] of Object.entries(m.mat)) if (MAT_N[k]) got[k] = Math.max(0, Math.min(300, v | 0)); pay(T, got, 1); T.contrib = T.contrib || {}; T.contrib[s.name] = (T.contrib[s.name] || 0) + Object.values(got).reduce((a, b) => a + b, 0); for (const g of (m.played || [])) if (GENRES.some(x => x.id === g) && !T.played.includes(g)) T.played.push(g); T.ver = (T.ver || 0) + 1; saveStreet(this.street); this.say(`${s.name}が自分の街の素材を、みんなの商店街に持ってきた！（${costTxt(got)}）`); } return;
      case 'setdiff': if (from === G.myConn && this.phase === 'lobby' && DIFFS[m.d]) { this.diff = m.d; this.say(`CPUの強さ：${DIFFS[m.d][0]}`); } return;
      case 'setdays': if (from === G.myConn && this.phase === 'lobby' && (m.n === 8 || m.n === 16)) { this.days = m.n; DAYS = m.n; this.say(`今回は${m.n}日勝負だぜー！`); } return;
      case 'newstreet': if (from === G.myConn && this.phase === 'lobby') { this.street = newStreet(); saveStreet(this.street); this.toLobby(); this.say('新しい商店街から始めるべー！'); } return;
      case 'react': if (s) this.act(s, {a:'react', i:m.i, r:m.r}); return;
      case 'ready': if (s) { this.ready.add(s.id); if (this.unread) this.unread.delete(s.id); this.checkReady(); } return;
      case 'seen': if (s && this.unread) this.unread.delete(s.id); return;
      case 'act': if (s && !s.bankrupt && (this.phase === 'day' || this.phase === 'report')) this.act(s, m); return;
    }
  }
  checkReady() {
    if (this.phase !== 'report') return;
    const humans = this.shops.filter(s => !s.bot && s.online && !s.bankrupt);
    if (humans.length && humans.every(s => this.ready.has(s.id))) this.t = Math.min(this.t, 3);
  }
  curEv() { return this.phase === 'report' ? (this.nev || EVENTS[0]) : this.ev; }
  unitCost(s) { return Math.round((1 - Math.min(0.5, perk(s, 'cost'))) * menu(s.cur).cost * mktOf(this.phase === 'report' ? this.nmkt : this.mkt, s.cur) * ((modOf(this, 'cost') || {}).cost || 1) * ((this.phase === 'report' ? this.nshun : this.shun) && s.cur.split('+').includes(this.phase === 'report' ? this.nshun : this.shun) ? 0.75 : 1) * (this.curEv().cost || 1) * (this.hasFac('veg') ? 0.9 : 1) * (this.town && this.phase === 'day' ? 0.9 : 1)); }

  act(s, m) {
    const d = s.d;
    switch (m.a) {
      case 'buy': {
        const n = m.n === 30 ? 30 : m.exact ? clamp(m.n | 0, 1, 29) : 10;
        const cost = Math.round(this.unitCost(s) * n * (n === 30 ? 0.9 : 1));
        if (s.cash < cost) return this.toast(s, 'お金が足りん！財布が仮眠してる（借りることもできる）');
        s.cash -= cost; s.stock += n; s.stockVal += cost; d.buy += cost;
        return;
      }
      case 'price': s.price = clamp(s.price + (m.d > 0 ? 50 : -50), 50, 3000); return;
      case 'ad': {
        if (s.ad >= 3) return this.toast(s, '広告は1日3回まで！出しすぎて逮捕されるぞw');
        if (s.cash < AD_COST) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        s.cash -= AD_COST; s.ad++; d.ad += AD_COST; s.adTotal += AD_COST; return;
      }
      case 'hire': {
        const c = s.cands[m.i | 0]; if (!c) return;
        if (s.staff.length >= staffCap(s)) return this.toast(s, s.reno >= 5 ? `スタッフは${staffCap(s)}人まで！` : `いまの広さだとスタッフは${staffCap(s)}人まで。お店を広げると増やせる`);
        s.staff.push(c); s.cands.splice(m.i | 0, 1);
        this.toast(s, `${c.name} が参戦するぜー！（日給${yen(c.wage)}）`); return;
      }
      case 'fire': {
        const i = m.i | 0; if (!s.staff[i]) return;
        const c = s.staff.splice(i, 1)[0]; this.toast(s, `${c.name} とお別れした…また今度やるべ！`); return;
      }
      case 'eq': {
        if ((s.eq || 0) >= EQ_MAX) return this.toast(s, '設備はもう最高！');
        const cost = eqCost(s); if (s.cash < cost) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        s.cash -= cost; s.eq = (s.eq || 0) + 1; d.reno += cost; s.shopVal = (s.shopVal || 0) + cost * SHOPVAL; this.toast(s, `設備がLv${s.eq}に！会計が速くなって、行列も長く待ってもらえる`); return;
      }
      case 'polish': {
        if (!s.menus.includes(m.k)) return; s.mlv = s.mlv || {}; const lv = s.mlv[m.k] || 0;
        if (lv >= MLV_MAX) return this.toast(s, 'このメニューはもう極めた！');
        const cost = polishCost(s, m.k); if (s.cash < cost) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        s.cash -= cost; d.dev += cost; s.mlv[m.k] = lv + 1; s.shopVal = (s.shopVal || 0) + cost * SHOPVAL; this.toast(s, `「${menu(m.k).name}」を磨いた！Lv${lv + 1}（おいしさアップ）`); return;
      }
      case 'reno': {
        if (s.reno >= 5) return this.toast(s, 'もうこれ以上かっけぇ店はない！');
        const cost = s.reno === 1 ? 5000 : 10000 * s.reno;
        if (s.cash < cost) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        s.cash -= cost; s.reno++; d.reno += cost; s.shopVal = (s.shopVal || 0) + cost * SHOPVAL;
        this.say(`${s.shop} がお店を広げた！ ${EXPAND[s.reno]}ができたぜー！（Lv${s.reno}）`); return;
      }
      case 'dev': {
        if (s.dev) return this.toast(s, 'いま開発中！ちょい待ってくれい！');
        if (!ING_I.hasOwnProperty(m.x) || !ING_I.hasOwnProperty(m.y) || m.x === m.y || (m.z && (!ING_I.hasOwnProperty(m.z) || m.z === m.x || m.z === m.y))) return this.toast(s, 'ちがう材料を選んでくれい！');
        if (s.cash < DEV_COST) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        s.cash -= DEV_COST; d.dev += DEV_COST; s.shopVal = (s.shopVal || 0) + DEV_COST * 0.4; { const sp = GP(s.genre).sp; s.dev = {k:sp ? (sp.find(k => !s.menus.includes(k)) || 'none') : m.z ? [m.x, m.y, m.z].sort((a, b) => ING_I[a] - ING_I[b]).join('+') : rkey(m.x, m.y), t:DEV_SEC + (m.z ? 4 : 0)}; } return;
      }
      case 'menu': if (s.menus.includes(m.k)) { const was = s.price; s.cur = m.k; s.price = refPrice(m.k); this.toast(s, `看板メニューを「${menu(m.k).name}」にしたぜー！ 値段も目安の${yen(s.price)}に${was !== s.price ? `（前は${yen(was)}）` : ''}`); } return;
      case 'deco': { if (this.phase !== 'day' && this.phase !== 'report') return; if (this.mode === 'boss' && s.id === this.bossId) return this.toast(s, 'ボスは通りを飾れない'); const D = DECO.find(x => x.id === m.id); if (!D) return; const deco = this.street.deco = this.street.deco || {};
        const free = DECO_SLOTS.map((_, i) => i).filter(i => !deco[i]); if (!free.length) return this.toast(s, '通りの置き場がいっぱい！');
        if (s.cash < D.cost) return this.toast(s, 'お金が足りん！財布が仮眠してる'); const before = decoSpots(deco).map(x => x.id);
        s.cash -= D.cost; d.proj += D.cost; s.projPaid = (s.projPaid || 0) + Math.round(D.cost * 0.5); deco[free[0]] = D.id; saveStreet(this.street);
        this.say(`${s.shop}が通りに「${D.name}」を置いた！ 商店街のお客+1%`);
        for (const sp of decoSpots(deco)) if (!before.includes(sp.id)) { this.say(`名所「${sp.name}」ができた！ 商店街みんなのお客+3%`); this.addEv(`${s.shop}のおかげで名所「${sp.name}」ができた`); bcast({t:'surge', name:'名所はっけん！', text:`「${sp.name}」ができた！ みんなのお客+3%`}); }
        return; }
      case 'sale': if (this.phase !== 'day' || s.saleDay === this.day) return this.toast(s, 'タイムセールは1日1回！'); s.saleDay = this.day; s.saleT = 15; this.say(`${s.shop}がタイムセール開始！15秒だけ2割引き`); return;
      case 'special': { if (this.phase !== 'report' || this.day >= DAYS) return; if (s.specialDay === this.day + 1) return this.toast(s, 'あしたの限定メニューはもう決めた！'); const c = specialCost(this.day + 1); if (s.cash < c) return this.toast(s, 'お金が足りん！財布が仮眠してる'); s.cash -= c; d.ad += c; s.specialDay = this.day + 1; this.toast(s, `あしたは「${menu(s.cur).name}」の限定版！ 1日だけおいしさ+1.5`); return; }
      case 'pref': s.price = refPrice(s.cur); this.toast(s, `値段を目安の${yen(s.price)}にした`); return;
      case 'invest': { if (this.mode === 'boss' && s.id === this.bossId) return this.toast(s, 'ボスは商店街に出資できない');
        const P = PROJECTS[this.proj.i];
        if (!P) return this.toast(s, 'もう全部建った！おーいえー！！');
        if (s.cash < INVEST) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        s.cash -= INVEST; s.projPaid += INVEST; d.proj += INVEST; s.spon = (s.spon || 0) + 1;
        this.proj.pool += INVEST; this.proj.by[s.id] = (this.proj.by[s.id] || 0) + INVEST;
        if (this.proj.pool >= this.proj.cost) this.buildDone(P);
        return;
      }
      case 'invite': {
        const F = FACILITIES.find(x => x.id === m.f);
        if (!F || this.hasFac(F.id)) return this.toast(s, 'そのお店はもう来てるぜ！');
        const lots = this.emptyLots(); if (!lots.length) return this.toast(s, '空き店舗がもうない！満員ブッチギレ〜！');
        if (this.inv.f && this.inv.f !== F.id) return this.toast(s, `いまは${FACILITIES.find(x => x.id === this.inv.f).name}を呼んでる途中`);
        if (s.cash < INVEST) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        if (!this.inv.f) { this.inv.f = F.id; this.say(`${s.shop} が「${F.icon}${F.name}を呼ぶべー！」と言い出した！`); }
        s.cash -= INVEST; s.projPaid += INVEST; d.proj += INVEST; s.spon = (s.spon || 0) + 1;
        this.inv.pool += INVEST; this.inv.by[s.id] = (this.inv.by[s.id] || 0) + INVEST;
        if (this.inv.pool >= this.facCost(F)) {
          this.street.fac[lots[0]] = F.id; saveStreet(this.street);
          this.doneToday.push({id:F.id, by:this.inv.by, fac:true});
          this.addEv(`空き店舗に${F.icon}${F.name}がオープン！おーいえー！`);
          this.say(`空き店舗に${F.icon}${F.name}がオープン！おーいえー！！ ${F.text}`);
          this.inv = {f:null, pool:0, by:{}};
        }
        return;
      }
      case 'tease': {
        const T = TEASES[m.k]; const to = this.shops.find(x => x.id === m.to);
        const cost = T ? teaseCost(T, s, this.shops, to, this.day === DAYS) : 0;
        if (!T || !to || to.id === s.id || to.bankrupt) return;
        if (T.bad && sameSide(this, s, to)) return this.toast(s, '仲間にはちょっかいを出せない！');
        if (this.town && T.bad) return this.toast(s, '今日はとなり町との合戦で休戦！ 身内でケンカしてる場合じゃないぜー！');
        if ((s.teaseUsed || 0) >= 3) return this.toast(s, 'ちょっかいは1日3回まで！それ以上は逮捕される');
        if (s.cash < cost) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        if (m.k === 'share' && s.stock < 10) return this.toast(s, '仕込みが10個ないと分けられん！');
        s.cash -= cost; d.ad += cost; s.teaseUsed = (s.teaseUsed || 0) + 1; s.teaseTotal = (s.teaseTotal || 0) + (T.bad ? 1 : 0); s.helpTotal = (s.helpTotal || 0) + (T.bad ? 0 : 1); to.gotTeased = (to.gotTeased || 0) + (T.bad ? 1 : 0);
        let text = '', icon = T.icon, mine = '';
        if (m.k === 'lure') { s.fx = (s.fx || []).concat([{u:0.7, t:25}]); to.fx = (to.fx || []).concat([{u:-0.7, t:25}]); text = `${s.shop}が${to.shop}の前で客引き！ お客が流れていく`; mine = `${to.shop}の前で客引き中（25秒）`; }
        else if (m.k === 'gift') { to.rep = clamp(to.rep + 0.06, 0, 1); s.rep = clamp(s.rep + 0.03, 0, 1); text = `${s.shop}が${to.shop}に差し入れなかよし！`; mine = `${to.shop}に差し入れした。お互いの人気アップ`; }
        else if (m.k === 'spy') {
          const cand = to.menus.filter(k => !s.menus.includes(k) && !/_ura$/.test(k));
          if (cand.length) { const k = pick(cand); s.menus.push(k); text = `${s.shop}が${to.shop}のレシピを盗み見た！「${menu(k).emoji}${menu(k).name}」がバレた`; mine = `「${menu(k).emoji}${menu(k).name}」のレシピを手に入れた！`; }
          else { text = `${s.shop}が${to.shop}をこっそり偵察…でも新しいレシピはなかった`; mine = '知らないレシピはなかった…'; }
        }
        else if (m.k === 'share') { s.stock -= 10; const avg = s.stockVal / (s.stock + 10); s.stockVal -= avg * 10; to.stock += 10; to.stockVal += avg * 10; s.rep = clamp(s.rep + 0.04, 0, 1); text = `${s.shop}が${to.shop}に仕込みを10個おすそわけ`; mine = `${to.shop}に10個おすそわけした`; }
        else if (m.k === 'rumor') {
          if (Math.random() < 0.3) { s.rep = clamp(s.rep - 0.1, 0, 1); text = `${s.shop}が${to.shop}の悪いうわさを流そうとして…バレた！ ${s.shop}の人気がダウン`; mine = 'うわさがバレた…人気ダウン'; icon = ''; m.k = 'rumor_fail'; }
          else { to.rep = clamp(to.rep - 0.07, 0, 1); text = `${s.shop}が${to.shop}の悪いうわさを流した…`; mine = `${to.shop}の人気を下げた`; }
        }
        if (this.day === DAYS && T.bad && this.rankPos && this.rankPos[to.id] === 1) this.leaderHits = (this.leaderHits || 0) + 1;
        this.addEv(`${icon} ${text}`); this.say(`${icon} ${text}`);
        const you = {lure:`${s.shop}が、あなたの店の前で客引き。25秒間、あなたのお客が減る`, gift:`${s.shop}から差し入れ。あなたの人気が上がった`, spy:`${s.shop}に、あなたのレシピをのぞかれた`, share:`${s.shop}が作りおきを10個わけてくれた`, rumor:`${s.shop}が、あなたの店の悪いうわさを流した。あなたの人気が下がった`, rumor_fail:`${s.shop}があなたの悪いうわさを流そうとして、バレた。あなたは無事`}[m.k] || text;
        send(to.conn, {t:'poke', icon, k:m.k, from:s.shop, fromId:s.id, text:you});
        this.toast(s, `${icon} ${mine}`);
        return;
      }
      case 'duel': {
        const to = this.shops.find(x => x.id === m.to); if (!to || to.id === s.id || to.bankrupt) return;
        if (this.phase !== 'report' || this.day >= DAYS) return this.toast(s, '売上勝負は決算のあいだに申し込むべし！');
        if (s.duel) return this.toast(s, '勝負は1日1つまで！欲張ると逮捕w');
        if (isTruce(this.day + 1)) return this.toast(s, 'あしたはとなり町との合戦で休戦！勝負は気にせず休んでくれい！');
        if (this.shops.some(x => x !== s && x.duel && x.duel.to === to.id && x.duel.day === this.day + 1) || (to.duel && to.duel.day === this.day + 1)) return this.toast(s, 'その店はあしたもう別の勝負がある！モテモテかよw');
        const rk0 = [...this.shops].sort((a, b) => score(b) - score(a)); if (rk0[0] === s) return this.toast(s, '1位は指名できん！王者は挑まれるのを待つべし'); const up = rk0.indexOf(to) < rk0.indexOf(s); const lr = (to.hist[to.hist.length - 1] || {rev:20000}).rev;
        s.duel = {to:to.id, day:this.day + 1, up, stake:up ? Math.round(Math.max(5000, lr * 0.25) / 500) * 500 : Math.round(Math.max(1000, lr * 0.125) / 500) * 500};
        if (to.bot) { const mine = (s.hist[s.hist.length - 1] || {rev:0}).rev; const r = Math.random(); if (lr > mine * 1.2 && r < 0.4) s.duel.resp = 'double'; else if (lr < mine * 0.8 && r < 0.35) s.duel.resp = 'run'; }
        this.say(`${s.shop}が${to.shop}に売上勝負を申し込んだ！ ブッチギレ〜〜！！ あした売上が多いほうが${yen(s.duel.stake)}${up ? '（格上への挑戦：勝てば1.5倍）' : ''}`);
        send(to.conn, {t:'poke', icon:'', k:'duel', from:s.shop, fromId:s.id, text:`${s.shop}から売上勝負！ 決算で「受ける／倍にして受ける／逃げる」を選べる`});
        if (s.duel.resp) this.duelResp(to, s, s.duel.resp, true); return;
      }
      case 'duelresp': {
        const c = this.shops.find(x => x.id === m.from && x.duel && x.duel.to === s.id && x.duel.day === this.day + 1); if (!c || c.duel.done) return;
        this.duelResp(s, c, m.r); return;
      }
      case 'cheer': {
        if (!this.town || this.phase !== 'day') return; const to = this.shops.find(x => x.id === m.to); if (!to || to.id === s.id) return;
        if ((s.cheerDay || 0) === this.day) return this.toast(s, '応援は1日1回！のど潰れるぞw'); s.cheerDay = this.day;
        to.fx = (to.fx || []).concat([{u:0.8, t:20}]); s.cheerTotal = (s.cheerTotal || 0) + 1;
        this.say(`${s.shop}が${to.shop}を応援！「いけるぜー！」お客が流れていく（20秒）`); send(to.conn, {t:'poke', icon:'', k:'gift', from:s.shop, fromId:s.id, text:`${s.shop}が応援してくれた。20秒間、あなたのお客が増える`}); return;
      }
      case 'rush': {
        if (this.phase !== 'day' || (s.rushG || 0) < 1) return; const tg = m.to ? this.shops.find(x => x.id === m.to) : s; if (!tg || tg.bankrupt || !tg.queue) return this.toast(s, '行列がない！ヒマすぎて仮眠しそう');
        s.rushG = 0; let n = 0; while (n < 3 && tg.queue > 0) { tg.queue--; this.sell(tg); n++; }
        if (tg !== s) { const bonus = Math.round(n * tg.price * 0.1); s.cash += bonus; s.d.rev += bonus; s.cheerTotal = (s.cheerTotal || 0) + 1; tg.helpedBy = (tg.helpedBy || []).concat([{who:s.shop, n, y:n * tg.price}]); this.say(`${s.shop}が${tg.shop}のレジに参戦するぜー！ ${n}人まとめて会計`); send(tg.conn, {t:'poke', icon:'', k:'gift', from:s.shop, fromId:s.id, text:`${s.shop}${s.bot ? '（CPU）' : ''}がレジを手伝ってくれた。あなたのお客${n}人ぶんが売れた`}); }
        else this.toast(s, `まとめ会計！ ${n}人さばいたぜー！おーいえー！！`); return;
      }
      case 'temp': {
        if (this.phase !== 'day') return; if (s.temp === this.day) return this.toast(s, 'バイトはもう来てるぜ！');
        if (s.cash < 3000) return this.toast(s, 'お金が足りん！財布が仮眠してる'); s.cash -= 3000; d.wageTemp = 3000; d.wageTempPaid = 3000; s.temp = this.day; this.toast(s, '今日だけバイトが参戦するぜー！ 行列が速く進む'); return;
      }
      case 'bid': return this.bid(s);
      case 'bet': return this.bet(s, m.side === 'cho' ? 'cho' : 'han', m.amt);
      case 'perk': return this.takePerk(s, m.id);
      case 'raid': return this.raidTap(s);
      case 'jvask': return this.jvAsk(s, +m.to);
      case 'jvprice': { const j = (this.jvs || []).find(x => x.id === +m.id); if (j && j.owners[s.id]) { j.price = clamp(j.price + (m.d > 0 ? 50 : -50), 50, 3000); this.toast(s, `2号店の値段を${yen(j.price)}にした`); } return; }
      case 'jvbuy': return this.jvBuy(s, +m.id);
      case 'jvadd': return this.jvAdd(s, +m.id);
      case 'jvoffer': return this.jvOfferBuy(s, +m.id, +m.o);
      case 'choice': {
        if (m.k === 'jv') return this.jvAnswer(s, m.yes);
        if (m.k === 'jvsell') return this.jvSellAnswer(s, m.yes);
        const C = s.choice; if (!C || C.k !== m.k || this.phase !== 'day') return; s.choice = null;
        if (!m.yes) return this.toast(s, 'ことわった！すまない！また今度やるべ！');
        if (C.k === 'group') {
          if (s.stock >= 12) { for (let i = 0; i < 12; i++) this.sell(s); s.rep = clamp(s.rep + 0.04, 0, 1); s.queue += Math.max(0, 6 - s.staff.length * 2); this.say(`${s.shop}が団体客12人をさばいた！ブッチギレ〜〜！！`); this.addEv(`${s.shop}が団体客12人を受けて大成功！おーいえー！！`); }
          else { s.rep = clamp(s.rep - 0.07, 0, 1); this.toast(s, '仕込みが足りなくて団体客がブッチギレて帰った…人気ダウン'); this.addEv(`${s.shop}が団体客を受けたのに品切れ…団体がブッチギレてる`); }
        } else if (C.k === 'sale') {
          const cost = Math.round(this.unitCost(s) * 30 * 0.6); if (s.cash < cost) return this.toast(s, 'お金が足りん！財布が仮眠してる');
          s.cash -= cost; s.stock += 30; s.stockVal += cost; this.toast(s, `特売で30個を${yen(cost)}で仕入れたぜー！（4割引）`);
        } else if (C.k === 'regular') { s.price = Math.max(50, Math.round(s.price * 0.9 / 50) * 50); s.rep = clamp(s.rep + 0.06, 0, 1); this.toast(s, '常連さんが「おーいえー！！」値段を1割下げて人気アップ'); }
        return;
      }
      case 'react': {
        if (!s || !this.events[m.i] || !['わかる', 'ウケる', 'ずるい'].includes(m.r)) return;
        this.reacts = this.reacts || {}; const k = m.i + m.r; this.reacts[k] = (this.reacts[k] || 0) + 1; return;
      }
      case 'deliver': {
        const O = this.order; if (!O || O.done) return this.toast(s, 'いまは注文がない！平和すぎる');
        if (s.stock < 10) return this.toast(s, '仕込みが10個ないと納品できん！');
        let part = O.parts.find(p => p.c === catOf(s.cur) && p.got < p.need), helper = false;
        if (!part) { part = O.parts.filter(p => p.got < p.need).sort((a, b) => (a.got - a.need) - (b.got - b.need))[0]; helper = true; }
        if (!part) return this.toast(s, 'もう全部そろってる！かなりかっけぇよ〜');
        part.got += 10;
        const avg = s.stockVal / s.stock; s.stock -= 10; s.stockVal -= avg * 10;
        const pay = Math.round(O.pay * 10 * (helper ? 0.4 : 1)); s.cash += pay; d.rev += pay; d.cogs += avg * 10; s.revTotal += pay; this.totalRev += pay;
        if (helper) { const ow = this.shops.filter(y => y.id !== s.id && catOf(y.cur) === part.c).map(y => y.name); const lk = `${s.name} → ${ow.join('・') || 'みんな'}（${part.c}）`; this.loans = this.loans || {}; this.loans[lk] = (this.loans[lk] || 0) + 10; O.help = O.help || {}; O.help[s.id] = (O.help[s.id] || 0) + 10; this.say(`${s.shop}が${part.c}系を助っ人納品！参戦するぜー！（作り直しで買い取り4割）`); }
        O.got += 10; O.by[s.id] = (O.by[s.id] || 0) + 10; if (helper) { this.helpTotal = this.helpTotal || {}; this.helpTotal[s.id] = (this.helpTotal[s.id] || 0) + 10; } this.deliveredTotal = this.deliveredTotal || {}; this.deliveredTotal[s.id] = (this.deliveredTotal[s.id] || 0) + 10;
        if (O.parts.every(p => p.got >= p.need)) {
          this.street.memos = (this.street.memos || 0) + 1;
          bcast({t:'fireworks', text:`大成功！ ${Object.keys(O.by).map(id => (this.shops.find(y => y.id === +id) || {}).name).filter(Boolean).join('・')}${O.help ? `／助っ人：${Object.keys(O.help).map(id => (this.shops.find(y => y.id === +id) || {}).shop).join('・')}` : ''}`});
          O.done = true; this.street.bonus = (this.street.bonus || 0) + 3; saveStreet(this.street);
          const gots = [];
          for (const id in O.by) { const x = this.shops.find(y => y.id === +id); if (x) { x.cash += 4000; x.rep = clamp(x.rep + 0.04, 0, 1);
            const pool = DECOR.filter(D => !x.decor.includes(D.id) && D.id !== 'd_rug'); if (pool.length && x.decor.length < DECOR_SLOTS.length) { const r = Math.random(); const gid = 'gold_' + (x.genre || 'bakery'); let D; if (r < 0.15 && !x.decor.includes(gid) && DECOR.some(y => y.id === gid)) D = DECOR.find(y => y.id === gid); else { const tier = r < 0.5 ? 2 : 1; const cand = pool.filter(D => !D.gold && (D.cost >= 5000 ? 2 : 1) === tier); D = pick(cand.length ? cand : pool.filter(D => !D.gold)); } const st = D.gold ? '★★★' : D.cost >= 5000 ? '★★' : '★'; if (D.gold) this.say(`${x.shop}が★★★「${D.name}」を引いた！ ブッチギレ〜〜〜！！！ のぞきに行くべー！`); x.decor.push(D.id); gots.push(`${x.shop}${st}${D.name}`); send(x.conn, {t:'gacha', id:D.id, name:D.name, star:st}); } } }
          if (O.help) { const hs = Object.keys(O.help).map(id => (this.shops.find(y => y.id === +id) || {}).shop).filter(Boolean); if (hs.length) this.addEv(`${hs.join('・')}が助っ人納品でピンチを救った！かっけぇよ〜`); }
          this.addEv(`${O.icon} みんなで${O.name}${O.need}個を納品！ 大成功（参加した店に+¥4,000・人気アップ・限定の飾り）`); if (gots.length) this.addEv(`限定の飾りゲットだぜー！：${gots.join('／')}`);
          { const F = FACILITIES.find(x => !this.hasFac(x.id) && x.id !== this.inv.f); const lots = this.emptyLots(); if (F && lots.length) { this.street.fac[lots[0]] = F.id; saveStreet(this.street); this.doneToday.push({id:F.id, by:O.by, fac:true}); this.addEv(`うわさを聞いて${F.icon}${F.name}が空き店舗に引っ越してきた！参戦するぜー！`); this.say(`大口注文の成功を聞いて、${F.icon}${F.name}が空き店舗にオープン！ ${F.text}`); } }
          this.say(`${O.icon}${O.name}${O.need}個、納品完了！おーいえー！！ 協力した店にボーナス`);
        }
        return;
      }
      case 'decor': {
        const D = DECOR.find(x => x.id === m.id); if (!D || D.gold) return;
        if (s.decor.includes(D.id)) return this.toast(s, 'もう飾ってあるぜ！');
        if (s.decor.length >= DECOR_SLOTS.length + 1) return this.toast(s, 'もう置く場所がない！店がパンパン');
        if (s.cash < D.cost) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        s.cash -= D.cost; d.reno += D.cost; s.decor.push(D.id);
        const newC = COMBOS.filter(c => !s.combos.includes(c.id) && s.decor.includes(c.a) && s.decor.includes(c.b));
        if (newC.length) { for (const c of newC) { s.combos.push(c.id); this.addEv(`${s.shop}が飾りのコンボ「${c.name}」を発見！エンチャントつけたぜー！`); } send(s.conn, {t:'combo', names:newC.map(c => c.name), texts:newC.map(c => c.text)}); }
        else this.toast(s, `${D.name}を飾った！かなりかっけぇよ〜 かわいさ+${D.cute}`);
        return;
      }
      case 'decormove': {
        if (!s.decor.includes(m.id) || m.id === 'd_rug') return;
        const used = new Set(Object.entries(s.decorPos).filter(([k]) => k !== m.id).map(([, v]) => v));
        if (Number.isInteger(m.slot) && m.slot >= 0 && m.slot < DECOR_SLOTS.length) { const other = Object.keys(s.decorPos).find(k => k !== m.id && s.decorPos[k] === m.slot); const old = s.decorPos[m.id]; if (other) { if (old !== undefined) s.decorPos[other] = old; else delete s.decorPos[other]; } s.decorPos[m.id] = m.slot; return; }
        let cur = s.decorPos[m.id] ?? -1;
        for (let k = 1; k <= DECOR_SLOTS.length; k++) { const n = (cur + k) % DECOR_SLOTS.length; if (!used.has(n)) { s.decorPos[m.id] = n; break; } }
        return;
      }
      case 'like': {
        const to = this.shops.find(x => x.id === m.to); if (!to || to.id === s.id) return;
        to.likedBy = to.likedBy || {}; if (to.likedBy[s.id]) return this.toast(s, '今日はもうした！気にせず休んでくれい！');
        to.likedBy[s.id] = 1; to.likes = (to.likes || 0) + 1; to.rep = clamp(to.rep + 0.02, 0, 1);
        send(to.conn, {t:'poke', icon:'', k:'gift', from:s.shop, fromId:s.id, text:`${s.shop}があなたのお店に「いいね」！`});
        return;
      }
      case 'sos': {
        const O = this.order; if (!O || O.done) return;
        if (now() - (s.sosT || 0) < 20000) return this.toast(s, 'SOSは20秒に1回まで！叫びすぎw');
        s.sosT = now(); const P = O.parts.find(p => p.c === m.c); if (!P) return;
        const text = `🆘 ${s.shop}から：${P.c}系があと${P.need - P.got}個足りない！ ${P.c}系の看板の人、納品たのむ！`;
        for (const x of this.shops) if (x.id !== s.id) send(x.conn, {t:'poke', icon:'', k:'sos', from:s.shop, fromId:s.id, text});
        this.say(text); return;
      }
      case 'fest': {
        if (s.cash < FEST_UNIT) return this.toast(s, 'お金が足りん！財布が仮眠してる');
        if (this.fest.ready) return this.toast(s, 'もう資金は集まってる！おーいえー！');
        s.cash -= FEST_UNIT; s.festPaid += FEST_UNIT; d.fest += FEST_UNIT; this.fest.pool += FEST_UNIT;
        if (this.fest.pool >= this.fest.target) { this.fest.ready = true; this.say('商店街まつりの資金が集まった！ブッチギレ〜〜！！ 次の営業日は客が1.6倍'); }
        return;
      }
      case 'loan': {
        if (s.debt + LOAN > MAX_DEBT) return this.toast(s, 'これ以上は借りられん！逮捕されるぞw');
        s.debt += LOAN; s.cash += LOAN; return;
      }
      case 'repay': {
        const a = Math.min(LOAN, s.debt, s.cash);
        if (a <= 0) return this.toast(s, s.debt ? 'お金が足りん！財布が仮眠してる' : '借金はない');
        s.debt -= a; s.cash -= a; return;
      }
    }
  }

  get built() { return this.street.built; }
  isBuilt(id) { return this.street.built.includes(id); }
  hasFac(id) { return Object.values(this.street.fac).includes(id); }
  emptyLots() { const out = []; for (let i = 0; i < 10; i++) if (!PLAYER_LOTS.slice(0, this.shops.length).includes(i) && !this.street.fac[i] && !(this.jvs || []).some(j => j.lot === i)) out.push(i); return out; }
  facCost(F) { return Math.round(F.cost * Math.max(0.5, this.shops.length / 5) / 1000) * 1000; }
  buildDone(P) {
    this.street.built.push(P.id); saveStreet(this.street);
    const by = Object.entries(this.proj.by).map(([id, v]) => [this.shops.find(x => x.id === +id), v]).filter(x => x[0]).sort((a, b) => b[1] - a[1]);
    this.doneToday.push({id:P.id, by:this.proj.by});
    this.addEv(`${P.icon}${P.name}が完成！おーいえー！！`);
    this.say(`${P.icon}${P.name}が完成！ ${P.text}（いちばん出したのは ${by[0] ? by[0][0].shop : '—'}）`);
    this.proj = {i:this.proj.i + 1, pool:0, by:{}, cost:this.projCost(this.proj.i + 1)};
  }
  projCost(i) { const P = PROJECTS[i]; return P ? Math.round(P.cost * Math.max(0.4, this.shops.length / 5) / 1000) * 1000 : 0; }
  activity() { return Math.round((this.street.bonus || 0) + (this.street.rev + this.totalRev) / 80000 + this.street.built.length * 10 + Object.keys(this.street.fac).length * 3 + Object.keys(this.street.deco || {}).length * 2 + decoSpots(this.street.deco).length * 5); }
  startGame() {
    DAYS = this.days = this.days || 8;
    for (const s of this.shops) if (s.menus && !s.bot && s.hist && s.hist.length) s.profile = Object.assign({}, s.profile || {}, {menus:s.menus, reno:Math.min(3, s.reno || 1), decor:s.decor || [], combos:s.combos || []});
    if (this.street.done) { this.street.season++; this.street.done = false; saveStreet(this.street); }
    this.proj = {i:this.street.built.length, pool:0, by:{}, cost:0}; this.inv = {f:null, pool:0, by:{}};
    for (const s of this.shops) this.initShop(s);
    this.proj.cost = this.projCost(this.proj.i);
    this.curse = null; this.curseDraw = null; this.curseBack = 0; this.curseMatch = Math.random() < 0.4; this.curseStart = 3 + Math.floor(Math.random() * 3);
    this.jvs = []; this.day = 0; this.phase = 'report'; this.t = PREP_SEC; this.nev = EVENTS[0]; this.ready = new Set(); this.ntrend = null; this.nshun = null; this.gourmetDone = false; this.markUnread();
    this.mods = MODS.slice().sort(() => Math.random() - 0.5).slice(0, 2).map(m => m.id); this.nmkt = newMarket(); for (const s of this.shops) { if (s.bot) s.persona = pick(PERSONAS)[0]; s.fickle = this.mods.includes('fickle'); }
    this.fest = {pool:0, target:6000 * Math.max(2, this.shops.length), ready:false, active:false};
    this.say('開店準備するぜー！ 値段→仕込み→準備OKの順でいけるぜー！');
    { const fans = this.shops.filter(x => (x.townLv || 0) >= 1); if (fans.length) this.say(fans.map(x => `${x.shop}（街Lv${x.townLv + 1}）`).join('・') + 'の地元から応援団が来るぜー！ 最初の2日だけお客が少し増える'); }
    for (const s of this.shops) if (s.bot) this.botPlan(s); else if (this.away(s)) this.awayPlan(s);
  }
  startDay() {
    this.day++; this.ev = this.nev || EVENTS[0]; this.nev = null;
    this.trend = this.day >= 3 ? (this.ntrend || pickTrend()) : null; this.shun = this.day >= 3 ? (this.nshun || pick(ING)[0]) : null;
    for (const s of this.shops) { s.streak = s.lastCur === s.cur ? (s.streak || 1) + 1 : 1; s.lastCur = s.cur;
      const U = URA[s.genre], sp = GP(s.genre).sp; if (U && sp && sp.filter(k => s.menus.includes(k)).length >= 2 && s.rep >= 0.62 && this.day >= 4 && !s.menus.includes(U)) { s.menus.push(U); this.zukan.add(U); this.say(`${s.shop}の常連さんが「裏メニュー」をこっそり教えてくれた…！「${menu(U).name}」`); this.toast(s, `裏メニュー「${menu(U).name}」が開発された！メニュータブで看板にできる`); } }
    this.mkt = this.nmkt || newMarket(); this.peak = 8 + Math.random() * 36; this.surge = null;
    this.surgeAt = this.day >= 2 && Math.random() < 0.55 ? 12 + Math.random() * 34 : null;
    this.gourmetAt = !this.gourmetDone && this.day >= 3 && this.day < DAYS && Math.random() < 0.45 ? 20 + Math.random() * 25 : null;
    this.richAt = this.day >= 2 && Math.random() < 0.22 ? 15 + Math.random() * 35 : null;
    this.phase = 'day'; this.t = DAY_SEC; this.acc = 0; this.spurt = false; this.auc = null; this.raid = null;
    for (const x of this.shops) if (x.tmrw && x.tmrw.day === this.day) { if (x.tmrw.u) x.fx = (x.fx || []).concat([{u:x.tmrw.u, t:DAY_SEC}]); if (x.tmrw.rev) { x.boostDay = this.day; x.boostRev = x.tmrw.rev; } x.tmrw = null; }
    this.doneToday = [];
    this.live = this.isBuilt('stage') && Math.random() < 0.5;
    if (this.live) this.say('イベントステージでライブ！おーいえー！！ 今日はお客が多いぞ');
    if (this.fest.ready) { this.fest.active = true; this.fest.ready = false; this.fest.pool = 0; this.say('商店街まつり開催中！ブッチギレ〜〜！！ 客が1.6倍'); }
    for (const j of this.jvs || []) j.d = emptyDay();
    for (const s of this.shops) { s.d = emptyDay(); s.tips = []; s.teaseUsed = 0; s.likedBy = {}; s.helpedBy = []; }
    this.harvestMvp();
    this.rankPos = Object.fromEntries([...this.shops].sort((a, b) => score(b) - score(a)).map((x, i) => [x.id, i + 1]));
    this.events = []; this.reacts = {};
    this.order = null; this.town = null;
    if (isTruce(this.day)) { const tot = this.shops.reduce((a, x) => a + ((x.hist[x.hist.length - 1] || {rev:0}).rev), 0); this.town = {target:Math.round(Math.max(60000, tot * 1.12) / 1000) * 1000, name:pick(['となり町の駅前商店街', '川向こうの銀座通り', 'となり町のモール'])}; this.say(`今日は休戦！ 全員で${this.town.name}をブッチギるぜー！ 売上合戦。5店の合計で${yen(this.town.target)}を超えたら勝ち（8割で銅メダル）。今日は仕込み1割引`); }
    if (this.day >= 3 && this.day < DAYS && !isTruce(this.day) && (this.day % 8 === 3 || this.day % 8 === 6 || Math.random() < 0.25)) {
      const O = pick(ORDERS); const n = this.shops.filter(x => !x.bankrupt).length;
      const live2 = this.shops.filter(x => !x.bankrupt); const present = [...new Set(live2.map(x => catOf(x.cur)))];
      const parts = present.map(c => { const k = live2.filter(x => catOf(x.cur) === c).length; return {c, need:Math.max(20, Math.ceil(k * 15 / 10) * 10), got:0}; });
      const need = parts.reduce((a, p) => a + p.need, 0);
      this.order = {name:O.name, icon:O.icon, need, got:0, by:{}, pay:O.pay, done:false, parts};
      this.say(`大口注文！ ${O.icon}${O.name}${this.order.need}個を今日中に。1店じゃ無理、みんなで納品するべー！（まちづくりタブ）`);
    }
    this.prevRank = Object.fromEntries([...this.shops].sort((a, b) => score(b) - score(a)).map((x, i) => [x.id, i + 1]));
    if (this.ev.tv) {
      const live = this.shops.filter(s => !s.bankrupt);
      if (live.length) { const s = pick(live); s.rep = clamp(s.rep + 0.2, 0, 1); this.say(`${s.shop} がテレビに出た！寝ぐせのまま！評判アップ`); }
    }
    if (this.day === DAYS) { this.say('最終日・大勝負デー！ブッチギレ〜〜〜！！！ お客1.5倍・グランプリ賞金3倍。逆転いけるぜー！'); this.addEv('最終日・大勝負デー！'); }
    else if (isGP(this.day)) this.say('今日はグルメグランプリ！ 閉店後に審査があるぜー！');
    for (const s of this.shops) if (s.bot) this.botPlan(s); else if (this.away(s)) this.awayPlan(s);
  }

  tick(dt) {
    if (this.phase === 'day') {
      this.simulate(dt);
      for (const x of this.shops) if (!x.bankrupt) { x.rushG = Math.min(1, (x.rushG || 0) + dt / (this.day === DAYS ? 4 : 8)); if ((x.bot || this.away(x)) && x.rushG >= 1 && x.queue >= 3 && Math.random() < 0.3) this.act(x, {a:'rush'}); }
      if (this.town && !this.town.boost && this.t > 20) { const tot = this.shops.reduce((a, x) => a + (x.bankrupt ? 0 : x.d.rev), 0); if (tot >= this.town.target * 0.8) { this.town.boost = true; this.town.target = Math.round(this.town.target * 1.15 / 1000) * 1000; this.say(`${this.town.name}がブッチギレた！ 目標が${yen(this.town.target)}に上がった。追いこむべー！`); bcast({t:'poke', icon:'', k:'duel', from:this.town.name, fromId:-1, text:`${this.town.name}が本気を出した！ 目標${yen(this.town.target)}`}); } }
      if (this.town && this.t < DAY_SEC - 8) for (const b of this.shops) if (b.bot && !b.bankrupt && b.cheerDay !== this.day && Math.random() < dt / 15) { const lv = this.shops.filter(x => !x.bankrupt && x.id !== b.id).sort((a, c) => a.d.rev - c.d.rev)[0]; if (lv) this.act(b, {a:'cheer', to:lv.id}); }
      if (this.day >= 3) for (const s of this.shops) { if (s.bot || s.nov || s.bankrupt || s.choiceDay === this.day) continue; if (this.t < DAY_SEC - 12 && Math.random() < dt / 20) { s.choiceDay = this.day; const k = pick(['group', 'sale', 'regular']); const Q = {group:['団体客12人から予約！ 受ける？', '受ける', 'ことわる'], sale:[`業者の特売：仕込み30個が4割引（${yen(Math.round(this.unitCost(s) * 18))}）。買う？`, '買う', '見送る'], regular:['常連さんが「もうちょっと安くならない？」。値段を1割下げる？', '下げる', 'ことわる']}[k]; s.choice = {k}; send(s.conn, {t:'choice', k, q:Q[0], a:Q[1], b:Q[2]}); } }
      this.aucTick(dt); this.raidTick(dt);
      { const sp = this.day === DAYS && this.t <= 20; if (sp && !this.spurt) { this.say('ラストスパート！！ ここからはHOT LIMIT、最後の20秒は売上2倍！ よしやるか！！ ここからまくれ〜〜！！'); this.addEv('最終日のラストスパート（売上2倍）'); } this.spurt = sp; }
      this.t -= dt;
      if (this.t <= 0) this.endDay();
    } else if (this.phase === 'report') {
      for (const s of this.shops) this.devTick(s, dt);
      this.novWaiting = this.day < DAYS && this.shops.some(x => x.nov && x.online && !x.bankrupt && !this.ready.has(x.id)) && (this.novT || 0) < 120;
      if (this.unread && this.unread.size && (this.readT || 0) < 45) { this.readT = (this.readT || 0) + dt; for (const id of [...this.unread]) if (this.ready.has(id)) this.unread.delete(id); }
      else if (this.novWaiting) this.novT = (this.novT || 0) + dt;
      else this.t -= dt;
      if (this.t <= 0) { if (this.day >= DAYS) this.endGame(); else this.startDay(); }
    }
    this.sendT -= dt;
    if (this.sendT <= 0) { this.sendT = 0.25; bcast(this.snapshot()); }
  }
  devTick(s, dt) {
    if (!s.dev) return;
    s.dev.t -= dt;
    if (s.dev.t > 0) return;
    const k = RECIPES[s.dev.k] ? s.dev.k : null; s.dev = null;
    if (!k) { this.toast(s, '…チョコソーススーツみたいな料理ができた。これは売れん。別の組み合わせを試すべー'); return; }
    if (s.menus.includes(k)) { this.toast(s, `もう知ってるメニュー（${menu(k).name}）だったw`); return; }
    s.menus.push(k); s.found++;
    const mi = menu(k);
    if (!this.zukan.has(k)) {
      this.zukan.add(k); s.rep = clamp(s.rep + 0.05, 0, 1);
      this.addEv(`${s.shop}が「${mi.emoji}${mi.name}」を初発見`);
      this.say(`${s.shop} が新メニュー「${mi.emoji}${mi.name}」を初発見！ブッチギレ〜〜！！図鑑${this.zukan.size - GENRES.length - 1}/${ZUKAN_TOTAL}`);
    } else this.say(`${s.shop} が「${mi.emoji}${mi.name}」を開発したぜー！`);
    this.toast(s, `新メニュー「${mi.emoji}${mi.name}」ができた！ おいしさ${mi.appeal}・材料代${yen(mi.cost)}・目安の値段${yen(mi.ref)}。「メニュー」タブでタップすると切りかわる`);
  }
  appeal(s) {
    const cook = s.staff.reduce((a, c) => Math.max(a, c.cook), 0);
    return menu(s.cur).appeal + 0.5 * ((s.mlv || {})[s.cur] || 0) + (s.specialDay === this.day && this.phase === 'day' ? 1.5 : 0) + cook * 0.3 + (s.reno - 1) * 0.3 + (this.shun && s.cur.split('+').includes(this.shun) ? 1 : 0) - tired(s);
  }
  // レア客：伝説の食通（1試合に1回まで）
  gourmet(live) {
    const s = pick(live); if (!s) return; this.gourmetDone = true;
    const sc = this.appeal(s) + 2 * s.rep + (s.price <= menu(s.cur).ref * 1.2 ? 1 : 0);
    if (sc >= 8.5) { s.rep = clamp(s.rep + 0.12, 0, 1); s.cash += 3000; s.d.rev += 3000; this.say(`伝説の食通が${s.shop}に来店…「${menu(s.cur).name}」を絶賛！ 人気が大きく上がった`); this.addEv(`伝説の食通が${s.shop}を絶賛`); this.toast(s, '伝説の食通に認められた！人気アップ＋チップ¥3,000'); }
    else { s.rep = clamp(s.rep - 0.03, 0, 1); this.say(`伝説の食通が${s.shop}に来店…首をかしげて帰っていった`); this.addEv(`伝説の食通が${s.shop}で首をかしげた`); this.toast(s, '伝説の食通が来たけど、イマイチだったみたい。おいしいメニューで次こそ'); }
  }
  // レア客：謎の大富豪（「ぜんぶください」）
  rich(live) {
    const s = pick(live.filter(x => x.stock >= 5)); if (!s) return;
    const n = Math.min(s.stock, 12), pay = n * s.price * 2; s.stock -= n; s.stockVal = Math.max(0, s.stockVal - n * this.unitCost(s)); s.cash += pay; s.d.rev += pay; s.d.sold += n;
    this.say(`謎の大富豪が${s.shop}で「${menu(s.cur).name}、ぜんぶください。倍の値段で」 → ${n}個を${yen(pay)}で`); this.addEv(`謎の大富豪が${s.shop}で${n}個まとめ買い`); this.toast(s, `謎の大富豪が${n}個を倍の値段で買っていった！+${yen(pay)}`);
  }
  simulate(dt) {
    const live = this.shops.filter(s => !s.bankrupt);
    if (this.gourmetAt && this.t <= this.gourmetAt) { this.gourmetAt = null; this.gourmet(live); }
    if (this.richAt && this.t <= this.richAt) { this.richAt = null; this.rich(live); }
    const ev = this.ev;
    const evLam = (this.isBuilt('arcade') && (ev.lam || 1) < 1) ? 1 : (ev.lam || 1);
    const projMul = PROJECTS.filter(P => this.isBuilt(P.id)).reduce((m, P) => m * P.lam, 1) * (this.live ? 1.3 : 1) * (this.hasFac('book') ? 1.08 : 1) * (this.hasFac('bath') ? 1.1 : 1) * (this.hasFac('game') ? 1.12 : 1);
    // ハラハラ：毎日ちがう時間にラッシュ・最後の10秒は追い込み・突発イベント
    const el = DAY_SEC - this.t, peakMul = 1 + 0.55 * Math.exp(-((el - (this.peak || 30)) ** 2) / 50), lastMul = this.t < 10 ? 1.5 : 1;
    if (this.surgeAt && this.t <= this.surgeAt) { this.surgeAt = null; this.startSurge(live); }
    if (this.surge) { this.surge.t -= dt; if (this.surge.t <= 0) this.surge = null; }
    const sgLam = this.surge && this.surge.lam ? this.surge.lam : 1, M = modOf(this, 'lam'), nightMul = modOf(this, 'late') ? 0.75 + 0.5 * el / DAY_SEC : 1;
    const lam = (this.day === DAYS ? 1.5 : 1) * (0.45 + 0.4 * live.length) * evLam * (this.fest.active ? 1.6 : 1) * (1 + 0.15 * this.rank) * projMul * peakMul * lastMul * sgLam * (M ? M.lam : 1) * nightMul * decoLam(this.street.deco);
    this.acc += lam * dt;
    while (this.acc >= 1) { this.acc -= 1; this.customer(live, ev); }
    for (const j of this.jvs || []) if (j.stock < 4 && Math.random() < dt * 0.6) this.jvRestock(j);
    if (this.day >= 3 && Math.random() < dt / 140) this.botJv();
    for (const s of this.shops.concat(this.jvs || [])) {
      if (s.fx && s.fx.length) { for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0); }
      this.devTick(s, dt);
      if (s.bankrupt) continue;
      if (s.queue > 0) {
        if (s.saleT > 0) s.saleT -= dt;
        if (s.bot && this.day >= 2 && s.saleDay !== this.day && this.t < DAY_SEC - 10 && s.stock > 12 && s.queue < 3 && Math.random() < dt / 15) this.act(s, {a:'sale'});
        s.servP += (this.mode === 'boss' && s.id === this.bossId ? 1.35 : 1) * (GP(s.genre).fast ? 1.12 : 1) * (this.day === DAYS ? 1.3 : 1) * (0.7 + 0.1 * (s.reno - 1) + 0.15 * (s.eq || 0) + (s.temp === this.day ? 0.35 : 0) + s.staff.reduce((a, c) => a + 0.12 + 0.05 * c.spd, 0)) * (1 + perk(s, 'spd')) * dt;
        while (s.servP >= 1 && s.queue > 0) { s.servP -= 1; s.queue--; this.sell(s); }
      } else s.servP = 0;
    }
    if (this.day && Math.random() < dt * 0.5) for (const s of this.shops) if ((s.bot || this.away(s)) && (s.stock < 4 || (this.order && !this.order.done))) this.botRestock(s);
  }
  customer(live, ev) {
    const sens = (0.6 + Math.random()) * (ev.sens || 1) * ((modOf(this, 'sens') || {}).sens || 1) * (this.isBuilt('tourist') ? 0.75 : 1) * (this.hasFac('game') ? 1.1 : 1), qw = ev.qw || 1;
    let sum = Math.exp(0.3); const opts = [];
    for (const s of live.concat(this.jvs || [])) {
      const mi = menu(s.cur);
      const fxU = (s.fx || []).reduce((a, f) => a + f.u, 0);
      const cute = (s.decor || []).reduce((a, id) => a + (DECOR.find(x => x.id === id) || {cute:0}).cute, 0);
      const rb = this.rankPos ? (this.rankPos[s.id] === 1 ? -0.15 : this.rankPos[s.id] === live.length ? 0.2 : 0) : 0;
      const u = (s.bot ? DF(this)[1] : 0) + (s.joint ? (s.collab ? 0.1 : -0.35) : 0) + perk(s, 'u') + (GP(s.genre).late ? (0.5 - this.t / DAY_SEC) * 0.8 : 0) + (GP(s.genre).spill ? 0.33 : 0) + (GP(s.genre).sp ? 0 : 0.28) + (GP(s.genre).steady ? Math.min(0.12, 0.02 * (this.day - 1)) : 0) + (this.day <= 2 ? 0.07 * Math.min(5, s.townLv || 0) : 0) + rb + fxU + 0.05 * Math.min(8, cute) + 0.12 * (s.combos || []).length + (this.trend && catOf(s.cur) === this.trend ? 0.2 : 0) + (modsAll(this).some(m => m.cat && m.cat === catOf(s.cur)) ? 0.25 : 0) + (this.surge && this.surge.id === 'tv' && this.surge.shop === s.id ? 1.6 : 0) + (this.mode === 'boss' && s.id === this.bossId ? 0.55 : 0) + 0.28 * (this.appeal(s) - 3) * qw + 1.4 * s.rep + 0.45 * s.ad + 0.2 * (s.reno - 1) + 0.06 * Math.min(10, s.spon || 0)
        - 1.8 * sens * (1 - Math.min(0.5, perk(s, 'sens'))) * (salePrice(s) / mi.ref - 1) - 0.12 * s.queue + (s.saleT > 0 ? 0.5 : 0);
      const e = Math.exp(clamp(u, -8, 8)); opts.push([s, e]); sum += e;
    }
    let r = Math.random() * sum;
    for (const [s, e] of opts) {
      if (r < e) {
        s.d.cust++;
        if (s.queue >= 6 + s.reno * 2 + (s.eq || 0) * 2 + perk(s, 'q')) { s.d.lostQueue++; s.rep = clamp(s.rep - 0.008, 0, 1); }
        else s.queue++;
        return;
      }
      r -= e;
    }
  }
  sell(s) {
    if (s.stock <= 0) { s.d.lostStock++; s.rep = clamp(s.rep - 0.012, 0, 1); return; }
    const avg = s.stockVal / s.stock;
    s.stock--; s.stockVal -= avg;
    const P = Math.round(salePrice(s) * (this.spurt ? 2 : 1) * (1 + perk(s, 'rev') + (s.boostDay === this.day ? s.boostRev || 0 : 0))); s.cash += P; s.d.rev += P; s.d.cogs += avg; s.d.sold++; s.revTotal += P;
    { const g = growOf(s.revTotal); if (g > (s.grow || 0)) { s.grow = g; this.say(`${s.shop}が「${GROW[g][0]}」にランクアップ！ブッチギレ〜〜！！`); this.addEv(`${s.shop}が「${GROW[g][0]}」になった`); send(s.conn, {t:'growup', lv:g}); } }
    this.totalRev += P;
    if (this.isBuilt('parking') && !s._multi && s.stock > 0 && Math.random() < 0.25) { s._multi = true; this.sell(s); s._multi = false; }
    if (GP(s.genre).spill && Math.random() < 0.25) { const nb = this.shops.filter(x => x !== s && !x.bankrupt && !GP(x.genre).spill); if (nb.length) { const x = pick(nb); x.queue++; x.d.cust++; } }
    const mi = menu(s.cur);
    const val = (this.appeal(s) * 0.08 + 0.2) - 0.35 * (s.price / mi.ref);
    s.rep = clamp(s.rep + val * 0.02, 0, 1);
    if (s.staff.length) {
      const c = pick(s.staff); c.exp++;
      if (c.exp >= c.lv * 12) {
        c.exp = 0; c.lv++;
        const up = Math.random() < 0.5 ? 'spd' : 'cook';
        c[up] = Math.min(9, c[up] + 1); c.wage += 200;
        this.toast(s, `${c.name} がLv${c.lv}に！ ${up === 'spd' ? '接客' : '料理'}アップ！おーいえー！`);
      }
    }
    const nr = rankOf(this.totalRev);
    if (nr > this.rank) {
      this.rank = nr;
      this.say('みんなの売上で通りがにぎわってきた！いけるぜー！ お客がふえる');
    }
  }
  markUnread() { this.unread = new Set(this.shops.filter(x => !x.bot && x.online && !x.bankrupt).map(x => x.id)); this.readT = 0; this.novT = 0; }
  endDay() {
    this.markUnread();
    this.duelRes = [];
    if (this.town) { const T = this.town; T.total = this.shops.reduce((a, x) => a + (x.bankrupt ? 0 : x.d.rev), 0);
      if (T.total >= T.target) { T.win = true; this.street.memos = (this.street.memos || 0) + 1; this.street.bonus = (this.street.bonus || 0) + 3; saveStreet(this.street); for (const x of this.shops) if (!x.bankrupt) { x.cash += 3000; x.rep = clamp(x.rep + 0.03, 0, 1); } this.addEv(`${T.name}との売上合戦に勝った！ブッチギレ〜〜〜！！！ ${yen(T.total)}（目標${yen(T.target)}）・全員に+¥3,000、広場に記念品`); bcast({t:'fireworks', text:`${T.name}に勝った！ みんなで${yen(T.total)}`}); }
      else if (T.total >= T.target * 0.8) { T.bronze = true; for (const x of this.shops) if (!x.bankrupt) { x.cash += 1000; x.rep = clamp(x.rep + 0.01, 0, 1); } this.addEv(`${T.name}に惜しくも負け…でも8割こえで銅メダル！また今度やるべ！ ${yen(T.total)}（目標${yen(T.target)}）・全員に+¥1,000`); }
      else this.addEv(`${T.name}との売上合戦は負け…すまない！ ${yen(T.total)}（目標${yen(T.target)}まであと${yen(T.target - T.total)}）`); }
    for (const s of this.shops) { s.choice = null; const D = s.duel; if (!D || D.day !== this.day) continue; s.duel = null;
      const o = this.shops.find(x => x.id === D.to); if (!o || o.bankrupt || s.bankrupt) continue;
      const [w, l] = s.d.rev >= o.d.rev ? [s, o] : [o, s]; const amt = Math.min(Math.round((D.stake || 5000) * (w === s && D.up ? 1.5 : 1)), Math.max(0, Math.round(l.cash)));
      this.duelRes.push({a:s.id, b:o.id, ar:s.d.rev, br:o.d.rev, w:w.id, amt});
      w.cash += amt; l.cash -= amt; w.duelWin = (w.duelWin || 0) + 1;
      this.addEv(`売上勝負 ${s.shop} ${yen(s.d.rev)} vs ${o.shop} ${yen(o.d.rev)} → ${w.shop}の勝ち！おーいえー！！ ¥${amt.toLocaleString()}ゲット`); w.duelBy = w.duelBy || []; w.duelBy.push(l.shop);
      send(w.conn, {t:'poke', icon:'', k:'gift', from:l.shop, fromId:l.id, text:`売上勝負に勝った！ ${l.shop}から¥${amt.toLocaleString()}`}); }
    const prevCash = new Map(this.shops.map(s => [s.id, s.hist.length ? s.hist[s.hist.length - 1].cash : START_CASH]));
    for (const s of this.shops) {
      if (s.bankrupt) continue;
      const d = s.d;
      d.lostQueue += s.queue; s.queue = 0; s.servP = 0;
      d.rent = RENT; d.wage = s.staff.reduce((a, c) => a + c.wage, 0) + (d.wageTemp || 0); d.wageTemp = 0; d.interest = Math.round(s.debt * 0.05);
      d.waste = Math.floor(s.stock * (GP(s.genre).noWaste ? 0.2 : 0.5));
      d.wasteCost = s.stock ? s.stockVal / s.stock * d.waste : 0;
      s.stock -= d.waste; s.stockVal -= d.wasteCost;
      s.cash -= d.rent + d.wage - (d.wageTempPaid || 0) + d.interest;
      if (s.cash < 0) {
        const need = Math.ceil(-s.cash / 1000) * 1000;
        if (s.debt + need > MAX_DEBT) { s.bankrupt = true; this.say(`${s.shop} が倒産してしまった…気にせず休んでくれい！`); }
        else { s.debt += need; s.cash += need; d.emergency = need; }
      }
      s.ad = 0;
    }
    this.jvSettle();
    // グルメグランプリ
    this.gp = null;
    if (isGP(this.day)) {
      const live = this.shops.filter(s => !s.bankrupt);
      const sc = live.map(s => ({id:s.id, shop:s.shop, menu:menu(s.cur).emoji + menu(s.cur).name,
        score:Math.round(this.appeal(s) * 10 + s.rep * 30 + Math.min(40, s.d.sold) * 0.5)})).sort((a, b) => b.score - a.score);
      const prize = this.day === DAYS ? [45000, 15000, 6000] : [15000, 5000, 2000];
      sc.forEach((r, i) => { r.prize = prize[i] || 0; const s = this.shops.find(x => x.id === r.id); s.cash += r.prize; s.d.gp = r.prize; if (i === 0) s.rep = clamp(s.rep + 0.08, 0, 1); });
      this.gp = sc;
      if (sc[0]) this.say(`グルメグランプリ優勝は ${sc[0].shop}「${sc[0].menu}」！これさえ食っとけば間違いない！！`);
    }
    for (const s of this.shops) {
      if (s.bankrupt && s.hist.length && s.hist[s.hist.length - 1].day === this.day) continue;
      const d = s.d;
      const gross = d.rev - d.cogs - d.wasteCost;
      const sga = d.rent + d.wage + d.ad + d.fest + d.proj;
      const op = gross - sga;
      const net = op - d.interest + (d.gp || 0) + (d.jv || 0);
      const best = this.day >= 2 && d.rev > (s.best || 0); s.best = Math.max(s.best || 0, Math.round(d.rev));
      s.hist.push({best, day:this.day, ev:this.ev.name, rev:Math.round(d.rev), cogs:Math.round(d.cogs), waste:Math.round(d.wasteCost), gross:Math.round(gross),
        rent:d.rent, wage:d.wage, ad:d.ad, fest:d.fest, proj:d.proj, op:Math.round(op), interest:d.interest, gp:d.gp || 0, jv:d.jv || 0, net:Math.round(net),
        invest:d.reno + d.dev, cash:Math.round(s.cash), sold:d.sold, cust:d.cust, lostStock:d.lostStock, lostQueue:d.lostQueue, wasteN:d.waste, emergency:d.emergency || 0, price:s.price, cur:s.cur});
      s.tips = this.makeTips(s, prevCash.get(s.id));
      s.cands = genCands();
    }
    if (this.fest.active) this.fest.active = false;
    if (this.hasFac('flower')) for (const s of this.shops) s.rep = clamp(s.rep + 0.02, 0, 1);
    for (const s of this.shops) { const cute = (s.decor || []).reduce((a, id) => a + (DECOR.find(x => x.id === id) || {cute:0}).cute, 0); s.rep = clamp(s.rep + cute * 0.003, 0, 1); }
    this.nev = this.day + 1 > DAYS ? null : (this.mods && this.mods.includes('rainy') && Math.random() < 0.3 ? EVENTS.find(e => e.id === 'rain') : pickEvent()); this.nmkt = newMarket(); this.ntrend = this.day + 1 >= 3 ? pickTrend() : null; this.nshun = this.day + 1 >= 3 ? pick(ING)[0] : null;
    if (this.order && !this.order.done) { const lazy = this.shops.filter(x => !x.bankrupt && !this.order.by[x.id]).map(x => x.shop); this.addEv(`${this.order.icon} ${this.order.name}の注文、${this.order.got}/${this.order.need}個で間に合わなかった…${lazy.length ? `（1個も出さなかった：${lazy.join('・')}）` : ''}`); for (const x of this.shops) x.rep = clamp(x.rep - 0.02, 0, 1); }
    { const live = this.shops.filter(x => !x.bankrupt);
      const top = live.slice().sort((a, b) => b.d.rev - a.d.rev)[0]; if (top && top.d.rev > 0) this.addEv(`今日の売上No.1は ${top.shop}（${top.d.sold}個）！ブッチギレ〜〜！！`);
      for (const x of live) if (x.d.lostStock >= 8) this.addEv(`${x.shop}が品切れで${x.d.lostStock}人を逃した…客がブッチギレてる`);
      for (const x of live) if (x.d.lostQueue >= 12) this.addEv(`${x.shop}の行列が長すぎて${x.d.lostQueue}人が帰った…仮眠しに帰った`); }
    this.curseNight();
    this.drawPerks();
    this.phase = 'report'; this.t = REPORT_SEC; this.ready = new Set();
    for (const s of this.shops) if (s.bot) this.botPlan(s); else if (this.away(s)) this.awayPlan(s);
  }
  makeTips(s, prevCash) {
    const h = s.hist[s.hist.length - 1], d = s.d, mi = menu(s.cur);
    const unit = h.sold ? h.cogs / h.sold : mi.cost;
    const margin = s.price - unit;
    const others = this.shops.filter(x => x.id !== s.id && !x.bankrupt);
    const tips = [];
    if (margin <= 0) tips.push({k:'原価割れ', t:`1個${yen(s.price)}で売って、原価が約${yen(unit)}。売れば売るほど赤字になってる。`});
    if (h.lostStock >= 3) tips.push({k:'機会損失', t:`品切れで${h.lostStock}人に売れなかった（約${yen(h.lostStock * s.price)}の売上をのがした）。仕込みは「昨日売れた数＋少し」が目安。`});
    if (h.lostQueue >= 4) { const mg = Math.max(0, margin), wg = (s.cands && s.cands[0] ? s.cands[0].wage : 2500), gain = 18 * mg; tips.push({k:'キャパシティ', t:`行列で${h.lostQueue}人が帰った（1人あたりのもうけ約${yen(mg)}）。くらべると：スタッフ1人で1日約18人多くさばける→ +${yen(gain)} − 日給${yen(wg)} ＝ ${gain - wg >= 0 ? '+' : ''}${yen(gain - wg)}。今日だけバイトは¥3,000で約21人。店を広げると1段ごとに約6人。お店の絵をタップしてもレジが急ぐ`}); }
    if (h.wasteN >= 5) tips.push({k:'廃棄ロス', t:`売れ残りの半分（${h.wasteN}個）を捨てた＝${yen(h.waste)}が消えた。仕込みすぎも損。`});
    if (h.op > 0 && h.cash < prevCash && !h.emergency) tips.push({k:'黒字なのにお金が減る', t:'今日は黒字なのに、手元の現金は減った。お金が「在庫」や「投資」に姿を変えたから。利益と現金はちがう（キャッシュフロー）。'});
    if (h.emergency) tips.push({k:'資金ショート', t:`家賃と給料が払えなくて、自動で${yen(h.emergency)}借りた。黒字でも現金がなくなると、お店はつぶれる。`});
    if (others.length) {
      const avgP = others.reduce((a, x) => a + x.price / menu(x.cur).ref, 0) / others.length;
      const mine = s.price / mi.ref;
      if (mine < avgP * 0.8 && h.op < 0) tips.push({k:'薄利多売', t:`ライバルより安くして客は来たけど、利益が残ってない。粗利率＝(売値−原価)÷売値。いまは${Math.round(margin / s.price * 100)}%。`});
      if (mine > avgP * 1.25 && h.sold < 8) tips.push({k:'価格と需要', t:'値段が高めで、お客がライバルに流れた。値上げすると1個のもうけは増えるけど、売れる数は減る。'});
    }
    for (const D of this.doneToday) {
      const P = D.fac ? FACILITIES.find(x => x.id === D.id) : PROJECTS.find(x => x.id === D.id);
      if (!D.by[s.id]) tips.push({k:'ただ乗り（公共財）', t:`${P.name}はほかのお店のお金で完成した。あなたは出してないけど、お客がふえる恩恵は受けられる。全員がそうすると、何も建たない。`});
      else tips.push({k:'共同投資', t:`${P.name}にあなたが出したのは${yen(D.by[s.id])}。1店では払えない金額でも、みんなで出せば建てられる。これからは毎日、全員のお客がふえる。`});
    }
    if (h.fest === 0 && this.fest.active === true) tips.push({k:'ただ乗り', t:'まつりの資金を出してないのに、客が増えた恩恵は受けた。全員がそうすると、まつりは開かれない（公共財のジレンマ）。'});
    if (h.ad > 0 && margin > 0) tips.push({k:'広告の費用対効果', t:`広告に${yen(h.ad)}。この広告代を取りもどすには、粗利${yen(margin)}の商品をあと${Math.ceil(h.ad / margin)}個多く売る必要がある。`});
    if (s.debt > 0) tips.push({k:'借金と利息', t:`借金${yen(s.debt)}に毎日5%（${yen(Math.round(s.debt * 0.05))}）の利息。借りたお金で利息より多く稼げるならアリ。`});
    const fixed = RENT + s.staff.reduce((a, c) => a + c.wage, 0);
    if (margin > 0) tips.push({k:'損益分岐点', t:`家賃と給料で毎日${yen(fixed)}かかる。1個の粗利が${yen(margin)}だから、${Math.ceil(fixed / margin)}個売ってやっとトントン。今日は${h.sold}個。`});
    const prevK = s.lastTipK; const out = tips.filter(t => t.k !== prevK).concat(tips.filter(t => t.k === prevK)); s.lastTipK = out[0] && out[0].k; return out.slice(0, 3);
  }
  startSurge(live) {
    const S = pick(SURGES); const x = pick(live); if (!x) return; let text = S.text;
    if (S.id === 'bus') { x.queue += 10; x.d.cust += 10; text = `${x.shop}に10人がどっと来た！ 行列をさばけるか`; }
    else if (S.id === 'tv') { this.surge = {id:'tv', shop:x.id, t:15}; text = `${x.shop}に生中継！ 15秒だけお客が殺到`; }
    else this.surge = {id:S.id, t:S.dur, lam:S.lam};
    this.say(`${S.name} ${text}`); bcast({t:'surge', name:S.name, text});
  }
  townT() { if (!this.street.town) { this.street.town = streetTownInit(); saveStreet(this.street); } return this.street.town; }
  // 試合が終わったら、遊んだ人みんなの素材を「みんなの商店街」へ
  townAwardAll() {
    if (typeof townOp !== 'function') return; const T = this.townT(); const rk = [...this.shops].sort((a, b) => score(b) - score(a)); const n = rk.length, k = DAYS / 8;
    const hum = this.shops.filter(x => !x.bot); this.townGot = {}; if (!T.order) newOrder(T); const od = orderOf(T); let done = null;
    for (const s of hum) { const r = rk.indexOf(s), aw = (this.awards || []).filter(a => a[1] === s.shop).length;
      const got = {wood:Math.round((6 + 2 * (n - 1 - r)) * k), brick:Math.round((4 + (n - 1 - r)) * k), flower:Math.round(3 * k) + aw, light:1 + aw + (r === 0 ? 2 : 0), coin:Math.round((4 + 3 * (n - 1 - r)) * k)};
      if (od && !done && od.ok(T.order, {r, n, genre:s.genre, aw})) done = s;
      pay(T, got, 1); T.contrib = T.contrib || {}; T.contrib[s.name] = (T.contrib[s.name] || 0) + Object.values(got).reduce((a, b) => a + b, 0);
      if (s.genre && !T.played.includes(s.genre)) T.played.push(s.genre); this.townGot[s.id] = got; }
    let msg = '';
    if (od && done) { pay(T, od.rew, 1); msg = `${done.name}が街からの注文「${od.t(T.order)}」をかなえた！（${costTxt(od.rew)}）`; T.order = null; }
    else if (od && --T.order.left <= 0) T.order = null;
    if (!T.order) newOrder(T);
    const top = rk.find(x => !x.bot); if (top) T.lastRes = {r:rk.indexOf(top) + 1, n, genre:top.genre, who:top.name};
    for (const id in this.townGot) this.townGot[id]._msg = msg;
    T.ver = (T.ver || 0) + 1; saveStreet(this.street);
  }
  endGame() {
    this.phase = 'end'; this.t = 0;
    const live = this.shops;
    const best = (f) => live.reduce((a, s) => (!a || f(s) > f(a)) ? s : a, null);
    const awards = [];
    const ranking = [...live].sort((a, b) => score(b) - score(a));
    const cute = x => (x.decor || []).reduce((a, id) => a + (DECOR.find(y => y.id === id) || {cute:0}).cute, 0) + (x.likes || 0) + (x.combos || []).length * 2;
    const delivered = x => this.deliveredTotal ? (this.deliveredTotal[x.id] || 0) : 0;
    const AW = [
      ['総合優勝（ブッチギレ優勝）', x => ranking[0] === x ? 1 : 0, x => `${DAYS}日間のもうけ ${yen(score(x))}`],
      ['助っ人王（参戦するぜー賞）', x => Object.values(this.helpTotal || {}).length ? (this.helpTotal[x.id] || 0) : 0, x => `助っ人納品 ${this.helpTotal[x.id]}個`, true],
      ['納品王（運び屋）', delivered, x => `大口注文に${delivered(x)}個`, true],
      ['いちばんかっけぇ店', cute, x => `飾り${(x.decor || []).length}個・いいね${x.likes || 0}`],
      ['売上王（財布おーいえー賞）', x => x.revTotal, x => yen(x.revTotal)],
      ['応援王（声デカ賞）', x => x.cheerTotal || 0, x => `合戦の日に${x.cheerTotal}回応援した`, true],
      ['勝負師（逃げない男）', x => (x.duelWin || 0) >= 2 ? x.duelWin : 0, x => `売上勝負に${x.duelWin}勝（${[...new Set(x.duelBy || [])].join('・')}に勝った）`, true],
      ['ちょっかい王（逮捕寸前）', x => (x.teaseTotal || 0) >= 2 ? x.teaseTotal : 0, x => `${x.teaseTotal}回しかけた`],
      ['いちばんやられた人（気にせず休んでくれい賞）', x => (x.gotTeased || 0) >= 2 ? x.gotTeased : 0, x => `${x.gotTeased}回やられた`],
      ['商店街の功労者（街の親分）', x => x.projPaid || 0, x => `出資 ${yen(x.projPaid)}`],
      ['開発王（チョコソーススーツ職人）', x => x.found, x => `新メニュー ${x.found}品`],
      ['人気王（モテすぎて逮捕）', x => x.rep, x => `人気 ${Math.round(x.rep * 100)}点`],
      ['商店街の顔', x => x.festPaid || 0, x => `まつり協賛 ${yen(x.festPaid)}`],
    ];
    const got = new Set(), gotM = new Set();
    for (const [t, f, d, multi] of AW) {
      const pool = live.filter(x => (multi || !got.has(x.id)) && f(x) > 0).sort((a, b) => f(b) - f(a));
      const cand = multi ? (pool.find(x => x !== ranking[0] && !got.has(x.id) && !gotM.has(x.id)) || pool.find(x => x !== ranking[0] && !gotM.has(x.id)) || pool.find(x => x !== ranking[0]) || pool[0]) : pool[0];
      if (cand && multi) gotM.add(cand.id);
      if (cand) { if (!multi) got.add(cand.id); awards.push([t, cand.shop, d(cand) + (multi && cand !== pool[0] ? `（いちばん多いのは優勝した${pool[0].shop}。賞はほかの人へ）` : '')]); }
    }
    for (const x of ranking) if (!got.has(x.id)) { got.add(x.id); awards.push(['がんばったで賞', x.shop, `${ranking.indexOf(x) + 1}位まで踏んばった`]); }
    this.harvestMvp();
    for (const s of live) s.style = styleOf(s, live);
    this.awards = awards;
    const stg = stageOf(this.activity());
    this.teamResult = {stage:stg, act:this.activity(), built:this.street.built.slice(), season:this.street.season, fac:Object.values(this.street.fac)};
    this.street.history.push({season:this.street.season, act:this.activity(), stage:stg[1]}); this.street.rev += this.totalRev; this.totalRev = 0; this.street.done = true; saveStreet(this.street);
    this.say(`${DAYS}日間おつ〜！ 商店街は「${stg[1]}」になったぜー！`);
    ranking.forEach((s, i) => {
      if (s.bot) return;
      const got = awards.filter(a => a[1] === s.shop).map(a => a[0]);
      send(s.conn, {t:'result', rank:i + 1, n:ranking.length, menus:s.menus, reno:s.reno, decor:s.decor, combos:s.combos, titles:got, stage:stg[1], assets:score(s)});
    });
  }
  // ===== 2号店（共同経営） =====
  // ===== 競り（営業中に掘り出し物が出る。ネタバレは台帳） =====
  aucTick(dt) {
    const A = this.auc;
    if (!A) {
      if ((this.day === 3 || this.day >= 5) && this.aucDay !== this.day && this.t < DAY_SEC - 12 && this.t > 40) {
        this.aucDay = this.day;
        const k = pick(Object.keys(AUC).filter(x => x !== this.aucLast)); this.aucLast = k; const L = AUC[k];
        this.auc = {k, price:0, lead:null, left:12, cap:{}};
        for (const b of this.shops) if (b.bot && !b.bankrupt) b.aucCap = L.val * (0.45 + Math.random() * 0.9);
        this.say(`古道具屋のじいさんが登場！「${L.name}」を競りにかけるぞ！ これは競り落とすしかないな！ 12秒の勝負！`); this.addEv(`競り「${L.name}」が始まった`);
      }
      return;
    }
    A.left -= dt;
    for (const b of this.shops) {
      if (!b.bot || b.bankrupt || A.lead === b.id || Math.random() > dt / 2.2) continue;
      const nx = A.price + 2000; if (nx <= (b.aucCap || 0) && b.cash > this.aucPay(b, nx) + 12000) this.bid(b);
    }
    if (A.left <= 0) this.aucEnd();
  }
  raidTick(dt) {
    const R = this.raid;
    if (!R) {
      if (this.day >= DAYS - 1 && this.day >= 3 && this.raidDay !== this.day && !this.auc && this.t < 36 && this.t > 24) {
        this.raidDay = this.day; this.raid = {left:8, taps:{}};
        this.say('大食い団が商店街に来た！！ ギリギリchopの連打合戦だ！！ 8秒、いちばん呼びこんだ店に全員なだれこむぞ！！'); this.addEv('大食い団の取り合い');
      }
      return;
    }
    R.left -= dt;
    for (const b of this.shops) if (b.bot && !b.bankrupt) { const r = (b.raidR = b.raidR || 2.5 + Math.random() * 3); if (Math.random() < dt * r) R.taps[b.id] = (R.taps[b.id] || 0) + 1; }
    if (R.left <= 0) {
      this.raid = null; const ids = Object.keys(R.taps).sort((a, b) => R.taps[b] - R.taps[a]); const w = ids.length && this.shops.find(x => x.id === +ids[0]);
      if (!w) return this.say('大食い団はだれにも呼ばれず、コンビニでお腹と戦いに行った…');
      let n = 0; while (n < 30 && w.stock > 0) { this.sell(w); n++; }
      this.say(n ? `大食い団は${w.shop}へ！ ${R.taps[w.id]}連打で${n}人ぶん一気に売れた！ おういぇーーーいっ！` : `大食い団は${w.shop}へ…でも作りおきが0個！ 何も売れず帰っていった`);
      this.addEv(`大食い団が${w.shop}に（${n}人）`); this.toast(w, n ? `大食い団ゲット！ ${n}個売れた` : '大食い団が来たのに作りおきが0個…！');
    }
  }
  raidTap(s) { const R = this.raid; if (!R || s.bankrupt) return; R.taps[s.id] = Math.min((R.taps[s.id] || 0) + 1, 200); }
  // ===== さむがり様（お金持ちに取りつく神様）と夜の運だめし =====
  // 毎晩（3日目の夜〜）くじを1枚引いて、書いてある店に取りつく。1位ほど枚数が多い。「だれにもつかない」「消える」もある
  curseNight() {
    const live = this.shops.filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)); if (live.length < 2) return;
    const C = this.curse;
    // ① ゆうべ取りついた店から、今日の分を持っていく
    if (C && C.on) {
      const o = this.shops.find(x => x.id === C.on);
      if (o && !o.bankrupt) {
        const take = Math.round((o.d.rev || 0) * 0.12 * C.lv / 100) * 100; o.cash -= take; o.d.curse = take;
        let extra = '';
        if (C.lv >= 2 && Math.random() < 0.5) { const lost = Math.floor(o.stock / 2); o.stock -= lost; o.stockVal = o.stock ? o.stockVal * (o.stock / (o.stock + lost)) : 0; extra = `さらに作りおきを${lost}個つまみ食い！`; }
        if (C.lv >= 3 && Math.random() < 0.4) { const t = Math.min(o.cash, 15000); if (t > 0) { o.cash -= t; extra += `${yen(t)}を川に投げた！`; } }
        this.say(`さむがり様が${o.shop}から${yen(take)}持っていった…${extra}`);
      }
    }
    // ② あしたの分のくじ
    this.curseDraw = null;
    if (!this.curseMatch || this.day >= DAYS || this.day < Math.min(this.curseStart, DAYS - 2)) return;
    if (this.curseBack) return;
    const first = !C; if (first) { this.say('出たーーー！！ さむがり様が商店街にやってきた！！ 今夜からくじで、取りつくお店が決まるぞ…！'); this.addEv('さむがり様が商店街にあらわれた'); }
    const deck = [];
    live.forEach(x => deck.push(x.id));
    for (let k = 0; k < 2; k++) deck.push('none'); deck.push('vanish');
    const odds = [...live.map(x => [x.shop, x.id]), ['だれにもつかない', 'none'], ['さむがり様が成仏', 'vanish']].map(([nm, id]) => [nm, Math.round(deck.filter(d => d === id).length / deck.length * 100)]);
    const r = deck[Math.floor(Math.random() * deck.length)], prev = C && C.on;
    if (r === 'none') { this.curse = {on:null, lv:1}; this.curseDraw = {day:this.day, res:'none', odds}; this.say('さむがり様くじ…「だれにもつかない」！ さむがり様は今夜、入口前のベンチで光合成してる'); return; }
    if (r === 'vanish') { this.curse = {on:null, lv:1}; this.curseBack = 1; this.curseDraw = {day:this.day, res:'vanish', odds}; this.say('さむがり様くじ…「消える」！！ さむがり様は成仏した！ この試合はもう出てこない！ おういぇーーーいっ！'); return; }
    const t = this.shops.find(x => x.id === r), lv = prev === r ? Math.min(3, ((C && C.lv) || 1) + 1) : 1;
    this.curse = {on:r, lv}; this.curseDraw = {day:this.day, res:'shop', id:r, lv, odds};
    this.say(`さむがり様くじ…「${t.shop}」！！ ${lv >= 3 ? '大さむがり様に育ってしまった！' : lv === 2 ? '2晩つづけて取りついた。ちょっと育った…' : 'あした1日、取りつくぞ…！'}`);
    this.addEv(`さむがり様くじで${t.shop}に取りついた`);
    this.toast(t, `さむがり様に取りつかれた！（${lv >= 3 ? '大' : 'Lv' + lv}） あしたの売上の${12 * lv}%を夜に持っていかれる`);
  }
  bet(s, side, amt) {
    if ((this.phase !== 'report' && !s.bot) || s.bankrupt) return; if (s.betDay === this.day + 1) return this.toast(s, '運だめしは一晩1回まで！');
    amt = Math.floor(+amt || 0); const max = Math.min(BET_MAX, Math.floor(Math.max(0, s.cash) / 1000) * 1000); if (amt < 1000 || amt > max) return this.toast(s, `かけられるのは¥1,000〜${yen(max)}（みんな同じで最大${yen(BET_MAX)}）`);
    const live = this.shops.filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)), p = live.indexOf(s) + 1, mult = p === live.length && live.length >= 3 ? 4 : p > live.length / 2 ? 3 : 2;
    s.betDay = this.day + 1; const roll = 1 + Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6), res = roll % 2 === 0 ? 'cho' : 'han';
    if (res === side) { s.cash += amt * (mult - 1); this.say(`${s.shop}が運だめしで${roll}の${res === 'cho' ? '丁' : '半'}！ 大当たり${mult}倍、${yen(amt * mult)}ゲット！！ ブッチギレ〜〜！！`); if (mult >= 3) this.addEv(`${s.shop}が運だめしで${yen(amt * mult)}`); }
    else { s.cash -= amt; this.toast(s, `${roll}の${res === 'cho' ? '丁' : '半'}…ハズレ。${yen(amt)}が光合成しに行った`); if (amt >= 20000) this.say(`${s.shop}が運だめしで${yen(amt)}溶かした…！`); }
  }
  drawPerks() {
    const next = this.day + 1; if (next > DAYS) return;
    for (const s of this.shops) {
      s.cards = null; if (s.bankrupt || next < (s.nov ? 3 : 2)) continue;
      s.perks = s.perks || {};
      const pool = Object.keys(PERKS).filter(id => (s.perks[id] || 0) < PERK_MAX), norm = pool.filter(id => !PERKS[id].rare), rare = pool.filter(id => PERKS[id].rare);
      const cards = [];
      while (cards.length < 3 && (norm.length || rare.length)) { const useR = next >= 5 && rare.length && Math.random() < 0.3; const src = useR ? rare : norm.length ? norm : rare; const id = src.splice(Math.floor(Math.random() * src.length), 1)[0]; cards.push(id); }
      const live = this.shops.filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)); s.rk = {p:live.indexOf(s) + 1, n:live.length};
      if (s.rk.n >= 3 && s.rk.p > s.rk.n / 2 && Math.random() < (s.rk.p === s.rk.n ? 0.8 : 0.5)) { const ks = Object.keys(UPSET); cards[cards.length - 1] = ks[Math.floor(Math.random() * ks.length)]; }
      s.cards = cards;
      if (s.bot && s.rk.p > s.rk.n / 2 && Math.random() < 0.3 && s.cash > 6000) this.bet(s, Math.random() < 0.5 ? 'cho' : 'han', Math.min(BET_MAX, Math.floor(s.cash * 0.3 / 1000) * 1000));
      if (s.bot) { const up = cards.find(id => UPSET[id]); const ok = cards.filter(id => PERKS[id] && perkPrice(s, id) <= s.cash - 8000); if (up && Math.random() < 0.6) this.takePerk(s, up, true); else if (ok.length) this.takePerk(s, ok.sort((a, b) => perkPrice(s, b) - perkPrice(s, a))[0], true); }
    }
  }
  takePerk(s, id, quiet) {
    if (UPSET[id]) return this.takeUpset(s, id);
    const P = PERKS[id]; if (!P || !s.cards || !s.cards.includes(id)) return;
    const cost = perkPrice(s, id);
    if (s.cash < cost) return this.toast(s, `お金が足りん！ ${P.name}は${yen(cost)}`);
    s.perks = s.perks || {}; const lv = (s.perks[id] || 0) + 1; s.perks[id] = lv; s.cards = null;
    s.cash -= cost; s.shopVal = (s.shopVal || 0) + cost * SHOPVAL; if (s.d) s.d.dev = (s.d.dev || 0) + cost;
    if (P.e.rep) s.rep = clamp(s.rep + P.e.rep, 0, 1);
    if (P.rare) this.say(`${s.shop}が「${P.name}」を手に入れた！ これは勝つしかないな！！`);
    if (!quiet) this.toast(s, `「${P.name}」${lv > 1 ? 'Lv' + lv : ''}をつけた！ ${P.text}${cost ? `（−${yen(cost)}）` : ''}。${lv >= PERK_MAX ? 'ボード壊れるまでやりこんだな！' : 'よっしゃ！はしゃぐぜ〜！'}`);
  }
  takeUpset(s, id) {
    const U = UPSET[id]; if (!s.cards || !s.cards.includes(id)) return;
    if (s.cash < U.cost) return this.toast(s, `お金が足りん！ ${U.name}は${yen(U.cost)}`);
    s.cash -= U.cost; s.cards = null; const nd = this.phase === 'day' ? this.day + 1 : this.day + 1;
    if (id === 'fukubiki') { const r = Math.random();
      if (r < 0.4) { this.toast(s, '福引はハズレ…ティッシュ1個もらった。また次回遊ぶべ！'); }
      else if (r < 0.8) { s.tmrw = {day:nd, u:0.8}; this.say(`${s.shop}が福引で「あした大行列券」を当てた！ どん底から上がってくるぞ！`); }
      else { s.perks = s.perks || {}; s.perks.noren = (s.perks.noren || 0) + 1; this.say(`${s.shop}が福引で「伝説ののれん」を引き当てた！！ 下剋上しかないな！！ ブッチギレ〜〜！！`); } }
    else if (id === 'sokojikara') { s.tmrw = {day:nd, rev:0.4}; this.toast(s, 'どん底の底力！ あした1日、売上+40%。はしゃぐぜ〜！'); }
    else if (id === 'takarakuji') { if (Math.random() < 0.1) { s.cash += 60000; this.say(`${s.shop}が拾った宝くじが当たった！！ ¥60,000！！ おういぇーーーいっ！`); } else this.toast(s, '宝くじはハズレ…紙くずは光合成させとく'); }
    else if (id === 'gyakubazu') { s.tmrw = {day:nd, u:1.1}; this.say(`${s.shop}が炎上して逆にバズった！ あしたはお客が押しよせるぞ！ これバズりそうwww`); }
  }
  aucPay(s, price) { const live = this.shops.filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)); return Math.round(price * PRICE_MULT({p:live.indexOf(s) + 1, n:live.length}) / 100) * 100; }
  bid(s) {
    const A = this.auc; if (!A || this.phase !== 'day' || s.bankrupt) return;
    if (A.lead === s.id) return this.toast(s, 'いまあなたがトップ！ だれかが上げたらまた競れる');
    const nx = A.price + 2000; if (s.cash < this.aucPay(s, nx)) return this.toast(s, `お金が足りん！ あなたの支払いは${yen(this.aucPay(s, nx))}`);
    const prev = this.shops.find(x => x.id === A.lead);
    A.price = nx; A.lead = s.id; if (A.left < 3) A.left = 3;
    if (prev) this.toast(prev, `${s.name}に${yen(nx)}で抜かれた！ 競り返すしかないな！`);
  }
  aucEnd() {
    const A = this.auc; this.auc = null; const L = AUC[A.k], w = this.shops.find(x => x.id === A.lead);
    if (!w) { this.say(`だれも「${L.name}」を競らなかった…じいさんは入口前のベンチで光合成して帰っていった`); return; }
    const pay = this.aucPay(w, A.price); w.cash -= pay; w.d.auc = (w.d.auc || 0) + pay;
    if (A.k === 'mic') { w.fx = (w.fx || []).concat([{u:0.9, t:Math.max(12, this.t)}]); this.say(`${w.shop}が伝説のマイクスタンドを競り落とした！ 店先でスタンドを足で蹴り上げて、ハイトーンで客寄せ開始！ これはultra soulな一日になるしかないな！`); }
    else if (A.k === 'fan') { this.surge = {id:'tv', shop:w.id, t:15}; this.say(`${w.shop}が業務用扇風機を競り落とした！ 店主が強風を全身で浴びながら熱唱！ 通りのお客が吹き寄せられてくる！`); }
    else if (A.k === 'kanban') { w.fx = (w.fx || []).concat([{u:0.9, t:Math.max(12, this.t)}]); this.say(`${w.shop}が${yen(A.price)}で「${L.name}」を競り落とした！ 今日はお客が吸いこまれていく！`); }
    else if (A.k === 'tv') { this.surge = {id:'tv', shop:w.id, t:15}; this.say(`${w.shop}が${yen(A.price)}で「${L.name}」を競り落とした！ いきなり生中継スタート！`); }
    else if (A.k === 'fuku') {
      const r = Math.random(), m = r < 0.35 ? 0 : r < 0.75 ? 1.5 : r < 0.95 ? 3 : 6, g = Math.round(pay * m / 100) * 100; w.cash += g; w.d.auc -= g;
      this.say(m === 0 ? `${w.shop}が${yen(A.price)}で福袋を開けたら…中身は空っぽ！！ ブッチギレ〜〜！！` : m >= 3 ? `${w.shop}の福袋から${yen(g)}！！ ${m}倍の大当たり！ おういぇーーーいっ！` : `${w.shop}の福袋から${yen(g)}。ちょっとだけ得した`);
    } else if (A.k === 'steal') {
      const tops = this.shops.filter(x => x.id !== w.id && !x.bankrupt).sort((a, b) => score(b) - score(a)); const t = tops[0];
      if (t) { t.fx = (t.fx || []).concat([{u:-0.8, t:20}]); w.fx = (w.fx || []).concat([{u:0.5, t:20}]); this.say(`${w.shop}が${yen(A.price)}で「${L.name}」を競り落とした！ ${t.shop}の前の道が工事中に…お客が流れてくる！`); this.toast(t, `${w.name}の仕業で、店の前が工事中！ 20秒お客が来にくい`); }
    }
    this.toast(w, `競り落とした！ −${yen(pay)}（${L.name}）`); this.addEv(`${w.shop}が競りで「${L.name}」を落とした（${yen(A.price)}）`);
  }
  jvOf(s) { return (this.jvs || []).find(j => j.owners[s.id]); }
  jvRestock(j) { const cost = this.unitCost(j) * 10; if (j.cash >= cost) { j.cash -= cost; j.stock += 10; j.stockVal += cost; j.d.buy += cost; } }
  jvNew(a, b, amt) {
    const lot = this.emptyLots()[0]; if (lot === undefined) { this.toast(a, '空き店舗がもうない！'); return; }
    const j = {id:100 + this.jvs.length, joint:true, lot, owners:{[a.id]:amt, [b.id]:amt}, shop:`${a.shop.slice(0, 4).trim()}×${b.shop.slice(0, 4).trim()}`, name:'2号店', genre:a.genre, color:'#e0b25a', collab:a.genre !== b.genre, addDay:{},
      menus:a.genre !== b.genre ? [a.cur, b.cur] : [a.cur], cur:a.cur, price:a.price, cash:amt * 2, stock:0, stockVal:0, queue:0, servP:0, rep:0.55, ad:0, reno:1, staff:[], decor:[], combos:[], fx:[], hist:[], d:emptyDay(), revTotal:0, bankrupt:false, grow:0, online:true};
    a.cash -= amt; b.cash -= amt; a.jvIn = (a.jvIn || 0) + amt; b.jvIn = (b.jvIn || 0) + amt;
    this.jvs.push(j); this.jvRestock(j); this.jvRestock(j);
    this.say(j.collab ? `${a.name}と${b.name}がジャンルの壁をこえてコラボ店「${j.shop}」を出した！ 見たことない組み合わせにお客がざわついてる！` : `${a.name}と${b.name}が2号店「${j.shop}」を共同で出した！ 組んだぜー！`); this.addEv(`${a.name}×${b.name}の2号店がオープン`);
    for (const x of [a, b]) this.toast(x, `2号店オープン！ もうけは出したお金の割合で毎日分ける。値段はお店タブの下でいじれる`);
  }
  jvSettle() {
    for (const j of this.jvs || []) {
      const d = j.d; d.lostQueue += j.queue; j.queue = 0; j.servP = 0;
      d.waste = Math.floor(j.stock * 0.5); d.wasteCost = j.stock ? j.stockVal / j.stock * d.waste : 0; j.stock -= d.waste; j.stockVal -= d.wasteCost;
      const rent = 2000; j.cash -= rent;
      const net = Math.round(d.rev - d.cogs - d.wasteCost - rent), pay = net > 0 ? Math.round(net * 0.7) : 0;
      const ids = Object.keys(j.owners), tot = ids.reduce((a, id) => a + j.owners[id], 0);
      j.cash -= pay;
      for (const id of ids) { const o = this.shops.find(x => x.id === +id); if (!o) continue; const v = Math.round(pay * j.owners[id] / tot); o.cash += v; o.d.jv = (o.d.jv || 0) + v;
        if (j.cash < 0) { const dv = Math.round(-j.cash * j.owners[id] / tot); o.cash -= dv; o.d.jv = (o.d.jv || 0) - dv; } }
      if (j.cash < 0) j.cash = 0;
      j.hist.push({day:this.day, rev:Math.round(d.rev), sold:d.sold, net, pay});
    }
  }
  jvAsk(s, to) {
    if (this.phase !== 'day' || this.day < 3) return this.toast(s, '2号店は3日目の営業中から出せる');
    const t = this.shops.find(x => x.id === to), amt = 10000;
    if (!t || t === s || t.bankrupt || s.bankrupt) return;
    if (this.jvOf(s) || this.jvOf(t)) return this.toast(s, 'どっちかがもう2号店をやってる');
    if ((this.jvs || []).length >= 2 || !this.emptyLots().length) return this.toast(s, '空き店舗がもうない！');
    if (s.cash < amt) return this.toast(s, `お金が足りん！ 2号店は1人${yen(amt)}ずつ出す`);
    if (t.bot || this.away(t)) { if (t.cash >= amt + 5000 && Math.random() < 0.8) this.jvNew(s, t, amt); else this.toast(s, `${t.name}にことわられた…すまない！`); return; }
    if (t.jvOffer && Date.now() < t.jvOffer.until) return this.toast(s, `${t.name}はいま別の誘いを考え中`);
    t.jvOffer = {from:s.id, amt, until:Date.now() + 16000};
    send(t.conn, {t:'choice', k:'jv', q:`${s.name}（${s.shop}）から「2号店を一緒にやろう」！ お互い${yen(amt)}出して、もうけは半分ずつ`, a:'組む', b:'ことわる'});
    this.toast(s, `${t.name}に2号店を持ちかけた。返事待ち…`);
  }
  jvAnswer(s, yes) {
    const O = s.jvOffer; s.jvOffer = null; if (!O || Date.now() > O.until + 2000) return;
    const a = this.shops.find(x => x.id === O.from); if (!a) return;
    if (!yes) { this.toast(a, `${s.name}にことわられた…すまない！`); return; }
    if (this.jvOf(a) || this.jvOf(s)) return; if (a.cash < O.amt || s.cash < O.amt) { this.toast(s, 'お金が足りなくて組めなかった'); this.toast(a, 'お金が足りなくて組めなかった'); return; }
    this.jvNew(a, s, O.amt);
  }
  jvBuyPrice(j, s) { const o = Object.keys(j.owners).filter(id => +id !== s.id); return o.length ? Math.round(o.reduce((a, id) => a + j.owners[id], 0) * 1.5 / 1000) * 1000 : 0; }
  jvBuy(s, id) {
    const j = (this.jvs || []).find(x => x.id === id); if (!j || !j.owners[s.id]) return;
    const price = this.jvBuyPrice(j, s); if (!price) return this.toast(s, 'もうひとりじめしてる');
    if (s.cash < price) return this.toast(s, `お金が足りん！ 乗っ取りには${yen(price)}いる`);
    s.cash -= price; s.jvIn = (s.jvIn || 0) + price;
    const otherTot = Object.keys(j.owners).filter(id => +id !== s.id).reduce((t, id) => t + j.owners[id], 0) || 1;
    for (const oid of Object.keys(j.owners)) { if (+oid === s.id) continue; const o = this.shops.find(x => x.id === +oid); const share = j.owners[oid]; if (o) { o.cash += Math.round(price * share / otherTot); o.jvIn = Math.max(0, (o.jvIn || 0) - share); this.toast(o, `${s.name}に2号店を乗っ取られた！ 持ち分の代わりに${yen(price)}もらった`); } j.owners[s.id] += share; delete j.owners[oid]; }
    this.say(`${s.name}が2号店「${j.shop}」を乗っ取った！ ブッチギレ〜〜〜！！！ もうけはひとりじめ`); this.addEv(`${s.name}が2号店を乗っ取った`);
  }
  jvAdd(s, id) {
    const j = (this.jvs || []).find(x => x.id === id), amt = 5000; if (!j || !j.owners[s.id] || this.phase === 'end') return;
    if (Object.keys(j.owners).length < 2) return this.toast(s, 'ひとりじめ中は増資しなくても全部あなたのもの');
    j.addDay = j.addDay || {}; if (j.addDay[s.id] === this.day) return this.toast(s, '増資は1日1回まで！ また明日');
    if (s.cash < amt) return this.toast(s, `お金が足りん！ 増資は${yen(amt)}`);
    s.cash -= amt; s.jvIn = (s.jvIn || 0) + amt; j.owners[s.id] += amt; j.cash += amt; j.addDay[s.id] = this.day;
    const tot = Object.values(j.owners).reduce((a, v) => a + v, 0), pct = id2 => Math.round(j.owners[id2] / tot * 100);
    this.toast(s, `増資した！ 2号店の持ち分が${pct(s.id)}%に。分け前が増える`);
    for (const oid of Object.keys(j.owners)) { if (+oid === s.id) continue; const o = this.shops.find(x => x.id === +oid); if (o) this.toast(o, `${s.name}が2号店に増資！ あなたの持ち分は${pct(oid)}%に減った。取り返すなら増資で`); }
    this.addEv(`${s.name}が2号店「${j.shop}」に増資（持ち分${pct(s.id)}%）`);
  }
  jvSellPrice(j, oid) { return Math.max(1000, Math.round((j.owners[oid] || 0) * 2 / 1000) * 1000); }
  jvOfferBuy(s, id, oid) {
    const j = (this.jvs || []).find(x => x.id === id), o = this.shops.find(x => x.id === oid);
    if (!j || !o || !j.owners[oid] || j.owners[s.id] || s.bankrupt || this.phase !== 'day') return;
    if (this.jvOf(s)) return this.toast(s, 'あなたはもう2号店をやってる');
    const price = this.jvSellPrice(j, oid); if (s.cash < price) return this.toast(s, `お金が足りん！ ${o.name}の持ち分は${yen(price)}`);
    if (o.bot || this.away(o)) { if (Math.random() < 0.5) this.jvSellDo(j, o, s, price); else this.toast(s, `${o.name}「この店は手放さねえ！」ことわられた…`); return; }
    if (o.jvSell && Date.now() < o.jvSell.until) return this.toast(s, `${o.name}はいま別の話を考え中`);
    o.jvSell = {from:s.id, id, price, until:Date.now() + 16000};
    send(o.conn, {t:'choice', k:'jvsell', q:`${s.name}（${s.shop}）が、あなたの2号店の持ち分を${yen(price)}で買いたいって！`, a:'売る', b:'売らない'});
    this.toast(s, `${o.name}に持ち分の買い取りを持ちかけた。返事待ち…`);
  }
  jvSellAnswer(s, yes) {
    const O = s.jvSell; s.jvSell = null; if (!O || Date.now() > O.until + 2000) return;
    const b = this.shops.find(x => x.id === O.from), j = (this.jvs || []).find(x => x.id === O.id); if (!b || !j || !j.owners[s.id]) return;
    if (!yes) { this.toast(b, `${s.name}「この店は手放さねえ！」ことわられた…`); return; }
    if (this.jvOf(b) || b.cash < O.price) { this.toast(s, '相手のお金が足りなくて話が流れた'); this.toast(b, 'お金が足りなくて買えなかった'); return; }
    this.jvSellDo(j, s, b, O.price);
  }
  jvSellDo(j, o, b, price) {
    const share = j.owners[o.id];
    b.cash -= price; b.jvIn = (b.jvIn || 0) + share; o.cash += price; o.jvIn = Math.max(0, (o.jvIn || 0) - share);
    j.owners[b.id] = share; delete j.owners[o.id];
    this.say(`${o.name}が2号店「${j.shop}」の持ち分を${b.name}に${yen(price)}で売った！ 相方が入れかわったぜー！`); this.addEv(`2号店の持ち分が${o.name}から${b.name}へ`);
    this.toast(o, `持ち分を売って${yen(price)}入った！`); this.toast(b, `2号店の持ち分を買った！ あしたから分け前が入る`);
    for (const id of Object.keys(j.owners)) { if (+id === b.id) continue; const x = this.shops.find(y => y.id === +id); if (x) this.toast(x, `2号店の相方が${o.name}から${b.name}に入れかわった！`); }
  }
  botJv() {
    const free = this.shops.filter(x => !x.bankrupt && !this.jvOf(x));
    const b = pick(free.filter(x => x.bot && x.cash > 22000)); if (!b) return;
    const to = pick(free.filter(x => x !== b)); if (to && Math.random() < 0.7) this.jvAsk(b, to.id);
    else if (this.day >= 5 && b.cash > 30000) { const j = pick((this.jvs || []).filter(x => Object.keys(x.owners).length > 1)); const oid = j && pick(Object.keys(j.owners).map(Number)); if (oid) this.jvOfferBuy(b, j.id, oid); }
    for (const x of this.shops) { const j = x.bot && this.jvOf(x); if (j && this.day >= 6 && Math.random() < 0.08) { const pr = this.jvBuyPrice(j, x); if (pr && x.cash > pr * 1.6) this.jvBuy(x, j.id); } }
  }
  away(s) { return !s.bot && !s.online && !s.bankrupt; }
  // いない人の店：CPUが仕込みと値段だけ回す（おまかせ営業）
  awayPlan(s) {
    const h = s.hist[s.hist.length - 1];
    // 値段は目安に。仕込みは「きのう売れた数」の1.2倍まで、お金の半分まで
    s.price = refPrice(s.cur);
    const base = h ? Math.min(h.sold + h.lostStock, Math.max(10, h.sold * 1.5)) : 15;
    let need = Math.ceil(base * 1.2) - s.stock, budget = s.cash * 0.5;
    while (need > 0 && s.cash > 8000) { const n = need >= 25 ? 30 : 10, c = this.unitCost(s) * n * (n === 30 ? 0.9 : 1); if (c > budget) break; this.act(s, {a:'buy', n}); budget -= c; need -= n; }
  }
  botPlan(s) {
    if (s.bankrupt) return;
    const h = s.hist[s.hist.length - 1];
    const want = h ? Math.ceil((h.sold + h.lostStock) * 1.0) : 15;
    let need = want - s.stock;
    while (need > 0 && s.cash > 8000) { this.act(s, {a:'buy', n:need >= 25 ? 30 : 10}); need -= need >= 25 ? 30 : 10; }
    if (h) {
      if (h.lostStock + h.lostQueue > 6) this.act(s, {a:'price', d:1});
      else if (h.sold < 10) this.act(s, {a:'price', d:-1});
      if (h.lostQueue > 8 && s.staff.length < 2 && s.cands.length) this.act(s, {a:'hire', i:0});
      if (h.lostQueue > 6 && (s.eq || 0) < 3 && s.cash > eqCost(s) + 12000 && Math.random() < 0.5) this.act(s, {a:'eq'});
      else if (this.day >= 3 && s.cash > 25000 && Math.random() < 0.35) this.act(s, {a:'polish', k:s.cur});
    } else {
      s.price = menu(s.cur).ref;
    }
    const GOOD = GP(s.genre).sp ? GP(s.genre).sp : {bakery:['wheat+egg', 'wheat+cheese', 'wheat+fruit'], cafe:['egg+milk', 'milk+cheese', 'milk+fruit'], ramen:['meat+rice', 'egg+rice', 'meat+cheese'], korean:['veg+rice', 'meat+rice', 'meat+cheese'], wagashi:['fruit+rice', 'egg+milk']}[s.genre] || [];
    const next = GOOD.find(k => !s.menus.includes(k));
    if (!s.dev && this.day >= 1 && s.cash > 9000 && next && Math.random() < (s.persona === 'dev' ? 0.8 : 0.45)) { const [x, y] = next.includes('+') ? next.split('+') : ['wheat', 'egg']; this.act(s, {a:'dev', x, y}); }
    { const T3 = Object.keys(RECIPES).filter(k => { const p = k.split('+'); return p.length === 3 && !s.menus.includes(k) && !GP(s.genre).sp && [[0, 1], [0, 2], [1, 2]].some(([i, j]) => s.menus.includes(p[i] + '+' + p[j])); });
      if (!s.dev && this.day >= 3 && s.cash > 15000 && T3.length && Math.random() < 0.25) { const [x, y, z] = pick(T3).split('+'); this.act(s, {a:'dev', x, y, z}); } }
    const best = s.menus.filter(k => k.startsWith('start') || GOOD.includes(k) || k.split('+').length === 3 || /_ura$/.test(k)).map(menu).sort((x, y) => y.appeal - x.appeal)[0];
    const smart = DF(this)[3], pm = DF(this)[2] * ((PERSONAS.find(p => p[0] === s.persona) || [0, 0, 1])[2]);
    if (smart >= 1 && best) { const sc = k => menu(k).appeal + 0.5 * ((s.mlv || {})[k] || 0) + (this.nshun && k.split('+').includes(this.nshun) ? 1 : 0) + (catOf(k) === this.ntrend ? 0.6 : 0) - (k === s.cur && (s.streak || 1) >= 3 ? 1 : 0);
      const b2 = s.menus.slice().sort((a, b) => sc(b) - sc(a))[0]; if (b2 && b2 !== s.cur) { s.cur = b2; s.price = Math.round(menu(b2).ref * pm / 50) * 50; } }
    else if (best && best.key !== s.cur && Math.random() < 0.5) { s.cur = best.key; s.price = Math.round(best.ref * pm / 50) * 50; }
    if (smart >= 1 && h && Math.abs(s.price - menu(s.cur).ref * pm) > menu(s.cur).ref * 0.3) s.price = Math.round(menu(s.cur).ref * pm / 50) * 50;
    if (smart >= 2 && h) { if (h.lostQueue > 4 && s.staff.length < staffCap(s) && s.cands.length) this.act(s, {a:'hire', i:0}); if (h.lostQueue > 3 && (s.eq || 0) < 4 && s.cash > eqCost(s) + 8000) this.act(s, {a:'eq'}); if (s.cash > 18000) this.act(s, {a:'polish', k:s.cur}); }
    if (tired(s) > 0 && s.menus.length > 1 && Math.random() < 0.6) { const alt = s.menus.filter(k => k !== s.cur).map(menu).sort((x, y) => y.appeal - x.appeal)[0]; if (alt) { s.cur = alt.key; s.price = Math.round(alt.ref * DF(this)[2] / 50) * 50; } }
    if (this.day >= 2 && this.day < DAYS && s.cash > specialCost(this.day + 1) * 5 && Math.random() < 0.45) this.act(s, {a:'special'});
    if (Math.random() < 0.15 && s.cash > 20000 && h && h.net > 0) this.act(s, {a:'ad'});
    if (Math.random() < 0.3 && s.cash > 12000 && !this.fest.ready) this.act(s, {a:'fest'});
    if (this.day >= 3 && !this.town && Math.random() < (s.persona === 'tease' ? 0.85 : s.persona === 'coop' ? 0.25 : 0.5) && s.cash > 7000) { const k = pick(['lure', 'gift', 'rumor', 'gift', 'spy']); const hum = this.shops.filter(x => x.id !== s.id && !x.bankrupt && (TEASES[k].bad ? !sameSide(this, s, x) : (this.mode === 'ffa' || !this.mode || sameSide(this, s, x)))); if (hum.length) this.act(s, {a:'tease', k, to:pick(hum).id}); }
    if (this.day >= 1 && Math.random() < (s.persona === 'coop' ? 0.7 : 0.3) && s.cash > 15000) this.act(s, {a:'invest'});
    if (this.day >= 1 && Math.random() < 0.5) { const o = pick(this.shops.filter(x => x.id !== s.id)); if (o) this.act(s, {a:'like', to:o.id}); }
    if (this.day >= 3 && this.day <= DAYS && !isTruce(this.day) && !s.duel && Math.random() < 0.5) { const rk = [...this.shops].filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)); const i = rk.indexOf(s); const o0 = i > 0 ? rk[i - 1] : null; const o = o0 && !this.shops.some(x => x.duel && x.duel.day === this.day && (x.duel.to === o0.id || x === o0)) ? o0 : null; if (o) { s.duel = {to:o.id, day:this.day, up:rk.indexOf(o) < i, stake:Math.round(Math.max(5000, ((o.hist[o.hist.length - 1] || {rev:20000}).rev) * 0.25) / 500) * 500}; this.say(`${s.shop}が${o.shop}に売上勝負を申し込んだ！ 今日の売上が多いほうが${yen(s.duel.stake)}`); send(o.conn, {t:'poke', icon:'', k:'duel', from:s.shop, fromId:s.id, text:`${s.shop}から売上勝負！ 今日の売上で勝てば${yen(s.duel.stake)}`}); } }
    if (s.cash > 22000 && Math.random() < 0.3 && s.decor.length < 5) { const D = pick(DECOR.filter(x => !x.gold && !s.decor.includes(x.id) && x.cost <= 6000)); if (D) this.act(s, {a:'decor', id:D.id}); }
    if (this.day >= 2 && Math.random() < 0.2 && s.cash > 35000) { const F = FACILITIES.find(x => x.id === this.inv.f) || pick(FACILITIES.filter(x => !this.hasFac(x.id))); if (F) this.act(s, {a:'invite', f:F.id}); }
    if (this.day >= 3 && Math.random() < 0.25 && s.cash > 30000) this.act(s, {a:'invest'});
  }
  duelResp(t, c, r, force) {
    const D = c.duel; if (!D || (D.done && !force)) return; D.done = true; D.resp = r;
    if (r === 'double') { D.stake *= 2; this.say(`${t.shop}が倍にして受けた！ブッチギレ〜〜〜！！！ ${c.shop} vs ${t.shop}、賭け金${yen(D.stake)}`); send(c.conn, {t:'poke', icon:'', k:'duel', from:t.shop, fromId:t.id, text:`${t.name}が倍で受けた！ 賭け金${yen(D.stake)}`}); }
    else if (r === 'run') { t.runs = (t.runs || 0) + 1; const pay = Math.round(D.stake * 0.5 * t.runs / 100) * 100; t.cash -= pay; c.cash += pay; c.duel = null; t.ranAway = this.day + 1; this.addEv(`${t.shop}が${c.shop}の勝負から逃げた！すまない！（${t.runs}回目・${yen(pay)}払った）`); this.say(`${t.shop}が勝負から逃げた！（${t.runs}回目）`); }
    else this.say(`${t.shop}が勝負を受けた！いけるぜー！`);
  }
  botRestock(s) { if (this.town && s.cheerDay !== this.day && Math.random() < 0.5) { const lv = this.shops.filter(x => !x.bankrupt && x.id !== s.id).sort((a, b) => a.d.rev - b.d.rev)[0]; if (lv) this.act(s, {a:'cheer', to:lv.id}); } if (s.cash > 4000) this.act(s, {a:'buy', n:10}); const O = this.order; if (O && !O.done && s.stock >= 10) { const own = O.parts.some(p => p.c === catOf(s.cur) && p.got < p.need); if ((own && Math.random() < 0.95) || (!own && this.t < 22 && Math.random() < 0.35)) this.act(s, {a:'deliver'}); } }
  snapshot() {
    return {
      t:'s', mode:this.mode || 'ffa', bossId:this.bossId || 0, deco:this.street.deco || {}, mods:this.mods || [], nmkt:this.nmkt || null, mkt:this.mkt || null, surge:this.surge ? {id:this.surge.id, t:Math.ceil(this.surge.t), shop:this.surge.shop} : null, peak:this.peak || 0, townLvAll:typeof townLv === 'function' && this.street && this.street.town ? townLv(this.street.town) : 0, townGot:this.phase === 'end' ? this.townGot || null : null, diff:this.diff || 'normal', days:this.days || DAYS, ph:this.phase, day:this.day, tl:Math.max(0, Math.ceil(this.t)), reading:this.phase === 'report' && this.unread && (this.readT || 0) < 45 ? this.unread.size : 0, novWait:this.phase === 'report' && this.novWaiting ? 1 : 0, tmax:this.phase === 'day' ? DAY_SEC : (this.day === 0 ? PREP_SEC : REPORT_SEC),
      town:this.town ? Object.assign({}, this.town, {total:this.shops.reduce((a, x) => a + (x.bankrupt ? 0 : x.d.rev), 0)}) : null, events:this.events, duelRes:this.duelRes || [], loans:this.loans || {}, prevRank:this.prevRank, mvp:this.mvp || null, memos:this.street.memos || 0, leaderHits:this.leaderHits || 0, reacts:this.reacts || {}, order:this.order,
      proj:this.proj, built:this.street.built, act:this.activity(), inv:this.inv, invCost:this.inv.f ? this.facCost(FACILITIES.find(x => x.id === this.inv.f)) : 0, empty:this.emptyLots().length,
      street:{season:this.street.season + (this.street.done && this.phase !== 'end' ? 1 : 0), built:this.street.built, fac:this.street.fac, saved:this.street.rev > 0 || this.street.built.length > 0}, live:this.live, team:this.teamResult || null,
      ev:this.ev, nev:this.nev, trend:this.trend, shun:this.shun, ntrend:this.ntrend, nshun:this.nshun, fest:this.fest, rank:this.rank, totalRev:Math.round(this.totalRev), zukan:[...this.zukan],
      spurt:!!this.spurt,
      curse:this.curse ? {on:this.curse.on, lv:this.curse.lv} : null, curseDraw:this.curseDraw || null,
      raid:this.raid ? {left:Math.max(0, Math.ceil(this.raid.left)), taps:this.raid.taps} : null,
      auc:this.auc ? {k:this.auc.k, price:this.auc.price, lead:this.auc.lead, left:Math.max(0, Math.ceil(this.auc.left))} : null,
      jvs:(this.jvs || []).map(j => ({id:j.id, shop:j.shop, genre:j.genre, cur:j.cur, price:j.price, stock:j.stock, queue:j.queue, lot:j.lot, owners:j.owners, cash:Math.round(j.cash), rev:Math.round(j.d.rev), sold:j.d.sold, hist:j.hist.slice(-3), grow:j.grow || 0, unit:this.unitCost(j), color:j.color, joint:true, collab:!!j.collab, addDay:j.addDay || {}})),
      gp:this.gp, awards:this.awards || null, ready:[...this.ready], news:this.news,
      shops:this.shops.map(s => ({id:s.id, perks:s.perks || {}, cards:s.cards || null, rk:s.rk || null, betDay:s.betDay || 0, spon:s.spon || 0, team:s.team || 0, persona:s.persona || '', fickle:!!s.fickle, shopVal:Math.round(s.shopVal || 0), saleT:s.saleT > 0 ? Math.ceil(s.saleT) : 0, saleDay:s.saleDay || 0, specialDay:s.specialDay || 0, eq:s.eq || 0, mlv:s.mlv || {}, streak:s.streak || 0, lastCur:s.lastCur || '', townLv:s.townLv || 0, helpedBy:s.helpedBy || [], rushG:+(s.rushG || 0).toFixed(2), cheerDay:s.cheerDay || 0, temp:s.temp || 0, runs:s.runs || 0, duel:s.duel || null, duelWin:s.duelWin || 0, name:s.name, shop:s.shop, color:s.color, avatar:s.avatar, genre:s.genre, decorPos:s.decorPos || {}, combos:s.combos || [], likes:s.likes || 0, likedToday:Object.keys(s.likedBy || {}), bot:s.bot, online:s.online, grow:s.grow || 0, best:s.best || 0,
        cash:Math.round(s.cash), debt:s.debt, price:s.price, rep:+s.rep.toFixed(3), stock:s.stock, stockVal:Math.round(s.stockVal),
        decor:s.decor || [], staff:s.staff, reno:s.reno, cute:(s.decor || []).reduce((a, id) => a + (DECOR.find(x => x.id === id) || {cute:0}).cute, 0), ad:s.ad, queue:s.queue, menus:s.menus, cur:s.cur, dev:s.dev ? {t:Math.ceil(s.dev.t)} : null,
        hist:s.hist, tips:s.tips, festPaid:s.festPaid, projPaid:s.projPaid, teaseUsed:s.teaseUsed || 0, fxU:+(s.fx || []).reduce((a, f) => a + f.u, 0).toFixed(1), revTotal:s.revTotal, found:s.found, bankrupt:s.bankrupt, cands:s.cands,
        unit:this.unitCost(s), appeal:+this.appeal(s).toFixed(1), style:s.style || null,
        d:{cust:s.d.cust, sold:s.d.sold, lostStock:s.d.lostStock, lostQueue:s.d.lostQueue, rev:Math.round(s.d.rev)}})),
    };
  }
}
function emptyDay() { return {proj:0, cust:0, sold:0, lostStock:0, lostQueue:0, rev:0, cogs:0, waste:0, wasteCost:0, ad:0, wage:0, rent:0, interest:0, fest:0, buy:0, reno:0, dev:0}; }
const TRENDS = ['パン', 'スイーツ', '食事', 'お楽しみ'];
function pickTrend() { return pick(TRENDS); }
// 飽き：同じ看板メニューを4日以上続けると、おいしさが少しずつ下がる
function tired(s) { return s.lastCur === s.cur ? Math.min(2, Math.max(0, (s.streak || 1) - (s.fickle ? 2 : 3)) * 0.5) : 0; }
const ING_N = Object.fromEntries(ING.map(g => [g[0], g[1]]));
// 材料の相場：毎日、2つが安く・2つが高く（特別メニューのジャンルは「その他」として1つの値）
function newMarket() { const m = {}; const ks = ING.map(g => g[0]).sort(() => Math.random() - 0.5); ks.slice(0, 2).forEach(k => m[k] = 0.7); ks.slice(2, 4).forEach(k => m[k] = 1.35); m._sp = pick([0.85, 1, 1, 1.15]); return m; }
const mktOf = (M, k) => { if (!M) return 1; const p = k.split('+').filter(x => ING_I.hasOwnProperty(x)); if (!p.length) return k.startsWith('start') && !k.includes('_') ? 1 : (M._sp || 1); return p.reduce((a, x) => a + (M[x] || 1), 0) / p.length; };
function trendNow(st) { return st.ph === 'day' ? st.trend : st.ntrend; }
function shunNow(st) { return st.ph === 'day' ? st.shun : st.nshun; }
// 中盤からのお金の使い道：店を広げるほどスタッフを増やせる・設備・メニューを磨く
const staffCap = s => Math.min(6, Math.max(3, (s.reno || 1) + 1));
const EQ_MAX = 5, eqCost = s => 3500 * ((s.eq || 0) + 1);
const MLV_MAX = 5, polishCost = (s, k) => 2000 * (((s.mlv || {})[k] || 0) + 1);
const specialCost = day => 2000 + 500 * day;
const refPrice = k => Math.max(50, Math.round(menu(k).ref / 50) * 50);
// CPUの強さ：[名前, 集客の不利, 値段の倍率, かしこさ]
const DIFFS = {easy:['やさしい', -0.5, 1.25, 0], normal:['ふつう', -0.15, 1.04, 1], hard:['つよい', -0.05, 1.0, 2]};
const DF = h => DIFFS[(h && h.diff) || 'normal'];
// ===== 毎回ちがう：今期のルール（試合ごとに2つ）・材料の相場（毎日）・CPUの性格 =====
// ===== 通りの飾り（みんなの商店街。試合のマップに出て、次の試合にも残る） =====
const DECO = [
  {id:'p_lantern', name:'ちょうちん', cost:3000, w:55, g:'light'}, {id:'d_lamp', name:'街灯', cost:3000, w:42, g:'light'},
  {id:'d_planter', name:'花のプランター', cost:2000, w:60, g:'flower'}, {id:'plant', name:'植木', cost:2000, w:62, g:'flower'}, {id:'d_tree', name:'もみの木', cost:4000, w:70, g:'flower'},
  {id:'d_cat', name:'招き猫', cost:4000, w:46, g:'cat'}, {id:'g_cafe_table', name:'テラス席', cost:4000, w:78, g:'terrace'}, {id:'x_parasol', name:'パラソル', cost:3500, w:72, g:'terrace'},
  {id:'g_tai_deco', name:'のぼり旗', cost:2500, w:52, g:'flag'}, {id:'g_dag_gacha', name:'ガチャ', cost:4000, w:44, g:'game'}, {id:'d_juke', name:'ジュークボックス', cost:6000, w:52, g:'game'}, {id:'d_fish', name:'金魚鉢', cost:3000, w:42, g:'flower'},
];
// 置き場（マップの元画像の座標）
const DECO_SLOTS = [[545, 505], [710, 505], [470, 600], [785, 600], [395, 715], [860, 715], [560, 655], [695, 655], [505, 905], [750, 905], [565, 975], [690, 975]];
const DECO_SPOTS = [
  {id:'yokocho', name:'ちょうちん横丁', hint:'明かりを3つ', g:'light', n:3}, {id:'neko', name:'招き猫通り', hint:'招き猫を2匹', g:'cat', n:2},
  {id:'terrace', name:'テラス通り', hint:'テラス席とパラソルを3つ', g:'terrace', n:3}, {id:'hana', name:'花の小道', hint:'花や木を3つ', g:'flower', n:3},
  {id:'gamey', name:'遊び横丁', hint:'ガチャとジュークボックスを2つ', g:'game', n:2}, {id:'matsuri', name:'お祭り通り', hint:'のぼり旗2つと明かり2つ', fn:c => (c.flag || 0) >= 2 && (c.light || 0) >= 2},
];
const decoCount = deco => { const c = {}; for (const id of Object.values(deco || {})) { const D = DECO.find(x => x.id === id); if (D) c[D.g] = (c[D.g] || 0) + 1; } return c; };
const decoSpots = deco => { const c = decoCount(deco); return DECO_SPOTS.filter(sp => sp.fn ? sp.fn(c) : (c[sp.g] || 0) >= sp.n); };
// 飾り1つでお客+1%、名所1つで+3%（全員）
const decoLam = deco => 1 + 0.01 * Object.keys(deco || {}).length + 0.03 * decoSpots(deco).length;
// ===== 遊び方：個人戦・チーム戦・ボス戦 =====
const MODES = {ffa:['個人戦', 'いちばんもうけた店が優勝'], team:['チーム戦', 'チームの平均のもうけが多いほうの勝ち。仲間にはちょっかいを出せない'], boss:['ボス戦', '1人が駅前の大型チェーン（ボス）。ボスのもうけ vs 商店街の平均×1.55']};
const BOSS_K = 1.55, TEAM_N = ['チームあか', 'チームあお'], TEAM_C = ['#e05a4f', '#4a90d9'];
function modeResult(st) {
  const live = st.shops.filter(x => !x.bankrupt); const avg = a => a.length ? a.reduce((t, x) => t + score(x), 0) / a.length : 0;
  if (st.mode === 'team') { const A = live.filter(x => (x.team || 0) === 0), B = live.filter(x => (x.team || 0) === 1); const a = avg(A), b = avg(B); return {kind:'team', a, b, la:TEAM_N[0], lb:TEAM_N[1], win:a >= b ? 0 : 1}; }
  if (st.mode === 'boss') { const boss = live.find(x => x.id === st.bossId); const town = live.filter(x => x.id !== st.bossId); const b = boss ? score(boss) : 0, t = avg(town) * BOSS_K; return {kind:'boss', a:b, b:t, la:'ボス' + (boss ? '（' + boss.shop + '）' : ''), lb:'商店街（平均×' + BOSS_K + '）', win:b >= t ? 0 : 1}; }
  return null;
}
// 仲間の印（チーム戦・ボス戦）
function sideTag(st, me, x) {
  if (st.mode === 'team') { const t = x.team || 0, same = t === (me.team || 0); return `<span class="sidetag" style="background:${TEAM_C[t]}">${same ? '仲間' : '相手'}</span>`; }
  if (st.mode === 'boss') return x.id === st.bossId ? '<span class="sidetag" style="background:#6b3fa0">ボス</span>' : me.id === st.bossId ? '' : '<span class="sidetag" style="background:#4a9a5a">仲間</span>';
  return '';
}
function teamLine(st, me) {
  if (st.mode === 'team') { const t = me.team || 0, mates = st.shops.filter(x => x.id !== me.id && (x.team || 0) === t);
    return `あなたは <b style="color:${TEAM_C[t]}">${TEAM_N[t]}</b>・仲間：${mates.length ? mates.map(x => esc(x.shop)).join('・') : 'なし'}`; }
  if (st.mode === 'boss') { const b = st.shops.find(x => x.id === st.bossId); return me.id === st.bossId ? 'あなたが<b>ボス</b>。ほかの4店はみんな敵' : `ボスは <b>${esc(b ? b.name : '')}</b>。ほかの店はみんな仲間`; }
  return '';
}
const PERKS = {
  yobi:{name:'呼びこみ名人', text:'お客が少し寄ってくる', cost:4000, e:{u:0.05}, item:'のぼり旗'},
  hayate:{name:'早わざ会計', text:'さばく速さ+5%', cost:4000, e:{spd:0.05}, item:'新しいレジ'},
  narabi:{name:'行列のプロ', text:'行列があと2人長くても帰られない', cost:3000, e:{q:2}, item:'待ち合いベンチ'},
  nebari:{name:'ねばり腰', text:'値段が高くても逃げられにくい', cost:3000, e:{sens:0.08}, item:'手書きのおすすめ黒板'},
  shiire:{name:'仕入れ上手', text:'材料代−4%', cost:4000, e:{cost:0.04}, item:'仕入れの木箱'},
  kanban:{name:'看板みがき', text:'人気がちょっと上がる（タダ。瓶コーラで磨く）', cost:0, e:{rep:0.03}, item:'ピカピカの看板'},
  chip:{name:'チップ箱', text:'売上+1.2%', cost:5000, e:{rev:0.012}, item:'チップの瓶'},
  noren:{name:'伝説ののれん', text:'お客がかなり寄ってくる', cost:12000, e:{u:0.12}, rare:1, item:'伝説ののれん'},
  kami:{name:'神の手', text:'さばく速さ+15%', cost:12000, e:{spd:0.15}, rare:1, item:'金の招き手'},
  renkin:{name:'材料錬金術', text:'材料代−10%', cost:10000, e:{cost:0.1}, rare:1, item:'錬金術の大釜'},
  ougon:{name:'黄金のレジ', text:'売上+3%', cost:14000, e:{rev:0.03}, rare:1, item:'黄金のレジ'},
};
const PERK_MAX = 5;
// 下剋上カード：下の順位の店にだけ出る。安いけど当たればデカい（その場で使い切り）
const UPSET = {
  fukubiki:{name:'一発逆転の福引', text:'40%ハズレ／40%あした客が殺到／20%「伝説ののれん」が永久に', cost:1000},
  sokojikara:{name:'どん底の底力', text:'あした1日、売上+40%', cost:0},
  takarakuji:{name:'拾った宝くじ', text:'10%で¥60,000。ハズレたら紙くず', cost:500},
  gyakubazu:{name:'炎上の逆バズ', text:'あした1日、お客がめちゃくちゃ来る', cost:2000},
};
const BET_MAX = 20000;
const PRICE_MULT = rk => rk.p === 1 ? 1.6 : rk.p === 2 ? 1.25 : rk.p === rk.n ? 0.6 : rk.p > rk.n / 2 ? 0.8 : 1;
function perkPrice(s, id) { const P = PERKS[id] || UPSET[id]; if (!P) return 0; return UPSET[id] ? P.cost : Math.round(P.cost * (1 + 0.6 * ((s.perks || {})[id] || 0)) * PRICE_MULT(s.rk || {p:1, n:1}) / 500) * 500; }
function perk(s, k) { let v = 0; for (const id in (s && s.perks) || {}) { const P = PERKS[id]; if (P && P.e[k]) v += P.e[k] * s.perks[id]; } return v; }
const AUC = {kanban:{name:'伝説の看板', text:'今日の残りずっと、お客が吸いこまれる', val:14000}, tv:{name:'生中継の権利', text:'競り落とした瞬間から15秒、テレビが来る', val:11000}, fuku:{name:'謎の福袋', text:'中身は開けるまで分からない', val:9000}, steal:{name:'1位の店の前の道路工事', text:'1位の店に20秒お客が来にくくなる', val:10000}, mic:{name:'伝説のマイクスタンド', text:'今日の残りずっと、ハイトーンでお客が集まる', val:14000}, fan:{name:'超強力な業務用扇風機', text:'15秒、店先に強風。通りのお客が吹き寄せられる', val:11000}};
const sameSide = (H, a, b) => H.mode === 'team' ? (a.team || 0) === (b.team || 0) : H.mode === 'boss' ? (a.id !== H.bossId && b.id !== H.bossId) : false;
const MODS = [
  {id:'ramen', name:'食事ブーム', text:'食事のメニューにお客が寄る', cat:'食事'},
  {id:'sweets', name:'スイーツの季節', text:'スイーツのメニューにお客が寄る', cat:'スイーツ'},
  {id:'fun', name:'遊びたい街', text:'お楽しみのお店にお客が寄る', cat:'お楽しみ'},
  {id:'bread', name:'パンの街', text:'パンのメニューにお客が寄る', cat:'パン'},
  {id:'infl', name:'物価高', text:'仕込み代がいつも1.2倍。値上げの判断が大事', cost:1.2},
  {id:'tour', name:'観光シーズン', text:'お客が15%多く、値段をあまり気にしない', lam:1.15, sens:0.85},
  {id:'save', name:'節約の街', text:'お客が値段にきびしい', sens:1.25},
  {id:'night', name:'夜ふかしの街', text:'営業の後半ほどお客が増える', late:true},
  {id:'rainy', name:'雨の多い季節', text:'雨の日がよく来る（アーケードがあると強い）', rain:true},
  {id:'fickle', name:'飽きっぽい街', text:'同じメニューに飽きるのが早い（3日目から）', fickle:true},
];
const PERSONAS = [['cheap', '安売り型', 0.88], ['lux', '高級路線', 1.18], ['tease', 'ちょっかい好き', 1.0], ['coop', '協力好き', 1.0], ['dev', '研究熱心', 1.02]];
const SURGES = [
  {id:'bus', name:'団体バスが到着！', text:'どこかの店に10人がどっと来る', dur:1},
  {id:'rain', name:'にわか雨！', text:'15秒だけお客が半分', dur:15, lam:0.5},
  {id:'lunch', name:'ランチラッシュ！', text:'15秒だけお客が1.6倍', dur:15, lam:1.6},
  {id:'tv', name:'生中継が来る！', text:'1つの店にだけ15秒お客が殺到', dur:15},
];
const modOf = (st, k) => (st && st.mods || []).map(id => MODS.find(m => m.id === id)).filter(Boolean).find(m => m[k]);
const modsAll = st => (st && st.mods || []).map(id => MODS.find(m => m.id === id)).filter(Boolean);
function pickEvent() { if (new Date().getMonth() === 11 && Math.random() < 0.2) return XMAS; return Math.random() < 0.3 ? EVENTS[0] : pick(EVENTS.slice(1)); }
const XMAS = {id:'xmas', name:'クリスマス', text:'街じゅうがクリスマス。お客が多くて、財布のひももゆるい。スイーツが大流行', lam:1.2, sens:0.8};
function genCands() {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const spd = rnd(1, 5), cook = rnd(1, 5);
    out.push({name:pick(STAFF_NAMES), spd, cook, lv:1, exp:0, wage:Math.round((1800 + (spd + cook) * 350) / 100) * 100});
  }
  return out;
}
function styleOf(s, all) {
  const avgP = all.reduce((a, x) => a + x.price / menu(x.cur).ref, 0) / all.length;
  const mine = s.price / menu(s.cur).ref;
  const waste = s.hist.reduce((a, h) => a + h.wasteN, 0), lost = s.hist.reduce((a, h) => a + h.lostStock, 0);
  if (s.bankrupt) return ['チャレンジャー', '攻めすぎて倒産。でも失敗から一番学べるのはこのタイプ。'];
  if (s.festPaid >= 8000 && all.reduce((a, x) => (x.festPaid || 0) > (a.festPaid || 0) ? x : a).id === s.id) return ['商店街のリーダー', 'みんなのために投資して、全体を大きくした。'];
  if (s.adTotal >= 15000) return ['広告で攻めるタイプ', '知ってもらうことにお金を使った。回収できたかは決算を見よう。'];
  if (mine < avgP * 0.85) return ['薄利多売タイプ', '安さで客を集めた。粗利率に気をつけて。'];
  if (mine > avgP * 1.2) return ['高級路線タイプ', '値段を上げて、1個のもうけを大きくした。'];
  if (waste + lost < 15) return ['在庫の達人', '仕込みの読みがうまい。ムダが少ない。'];
  return ['堅実タイプ', 'バランスよく回した。'];
}

// ===== 通信 =====
const G = {view:'shop', isHost:false, host:null, peer:null, conns:new Map(), hostConn:null, myConn:null, myShop:null, code:'', st:null, started:false, key:'', name:'', shop:'', color:COLORS[0], rejoinT:null};
function send(id, msg) {
  if (!id) return;
  if (id === G.myConn) { onMsg(msg); return; }
  const c = G.conns.get(id); if (c && c.open) try { c.send(J(msg)); } catch (e) {}
}
// 試合の中身（s）は、友だちには0.45秒に1回まで。日や場面が変わったときはすぐ送る。回線がつまっているときは1回見送る
// 通信は文字にして送る（ライブラリの json 送信は 16KB をこえると黙って送られなくなるため）
const J = m => JSON.stringify(m);
const PJ = d => { if (typeof d !== 'string') return d; try { return JSON.parse(d); } catch (e) { return null; } };
function bcast(msg) {
  let go = true, str = null;
  if (msg && msg.t === 's') { const now = performance.now(), key = msg.ph + ':' + msg.day; go = now - (G.lastSendAt || 0) >= 450 || key !== G.lastSendKey; if (go) { G.lastSendAt = now; G.lastSendKey = key; } }
  if (go) for (const c of G.conns.values()) if (c.open) { try { if (msg.t === 's' && c.dataChannel && c.dataChannel.bufferedAmount > 200000) continue; c.send(str || (str = J(msg))); } catch (e) {} }
  onMsg(msg);
}
function welcome(id, shopId) { send(id, {t:'welcome', shopId, code:G.code}); }
function toHost(msg) {
  if (G.isHost) G.host.handle(G.myConn, msg);
  else if (G.hostConn && G.hostConn.open) try { G.hostConn.send(J(msg)); } catch (e) {}
  else toast('つながってない…仮眠してた！再接続中');
}
function makeCode() { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += L[Math.floor(Math.random() * L.length)]; return s; }
const AVATARS = ['s1', 's2', 's3', 's4', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
const ME_KEY = 'shotengai_me_v1';
function loadMe() { try { return JSON.parse(localStorage.getItem(ME_KEY)) || {menus:[], reno:1, titles:[], seasons:0, wins:0}; } catch (e) { return {menus:[], reno:1, titles:[], seasons:0, wins:0}; } }
function saveMe(r) {
  const m = loadMe();
  m.menus = [...new Set((m.menus || []).concat(r.menus || []))].filter(k => k !== 'start');
  m.reno = Math.max(m.reno || 1, Math.min(3, r.reno || 1));
  m.decor = [...new Set((m.decor || []).concat(r.decor || []))];
  m.combos = [...new Set((m.combos || []).concat(r.combos || []))];
  m.titles = [...new Set((m.titles || []).concat(r.titles || []))];
  m.seasons = (m.seasons || 0) + 1; if (r.rank === 1) m.wins = (m.wins || 0) + 1;
  m.last = {rank:r.rank, n:r.n, assets:r.assets, stage:r.stage};
  localStorage.setItem(ME_KEY, JSON.stringify(m)); G.myResult = r;
}
function lmsg(t) { $('#lmsg').textContent = t; }

// ===== 試合の途中保存（ホストが閉じても続きから） =====
const GAME_KEY = 'shotengai_game_v1';
const hostId = (code, ep) => PEER_PREFIX + code + (ep ? '-' + ep : '');
const toJSONState = H => JSON.stringify(H, (k, v) => v instanceof Set ? {__set:[...v]} : v);
const fromJSONState = j => JSON.parse(j, (k, v) => v && v.__set ? new Set(v.__set) : v);
function saveGame() {
  const H = G.host; if (!H || !G.isHost) return;
  if (H.phase !== 'day' && H.phase !== 'report') { try { localStorage.removeItem(GAME_KEY); } catch (e) {} return; }
  try { localStorage.setItem(GAME_KEY, JSON.stringify({code:G.code, ep:G.epoch || 0, at:Date.now(), day:H.day, host:H}, (k, v) => v instanceof Set ? {__set:[...v]} : v)); } catch (e) {}
}
function loadGame() {
  try { const g = JSON.parse(localStorage.getItem(GAME_KEY), (k, v) => v && v.__set ? new Set(v.__set) : v);
    if (g && g.host && Date.now() - g.at < 12 * 3600 * 1000 && (g.host.phase === 'day' || g.host.phase === 'report')) return g; } catch (e) {}
  return null;
}
function restoreHost(data) {
  const H = Object.assign(new Host(), data); if (H.days) DAYS = H.days;
  for (const sh of H.shops) if (!sh.bot) { sh.online = false; sh.conn = null; }
  H.sendT = 0; H.ready = H.ready instanceof Set ? H.ready : new Set();
  return H;
}
addEventListener('pagehide', saveGame);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { saveGame(); G.hostHiddenAt = Date.now(); } else { keepAwake(); if (G.isHost && G.hostHiddenAt && Date.now() - G.hostHiddenAt > 4000 && G.host && G.host.phase !== 'lobby' && G.host.phase !== 'end') toast('おかえり！ あなたの画面が裏にある間、みんなの試合が止まってた。試合中はこの画面を開いたままにしてね'); G.hostHiddenAt = 0; } });
// 試合中は画面を消さない（スマホが眠ると、ホストならみんなの試合が止まる）
document.addEventListener('click', () => keepAwake());
async function keepAwake() {
  try { if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || !G.started) return; if (G.wake && !G.wake.released) return; G.wake = await navigator.wakeLock.request('screen'); } catch (e) {}
}
function startHost(fixedCode, resume, tries = 0, ep = 0, takeover = false) {
  guardBack();
  const code = fixedCode || makeCode();
  lmsg(resume ? '試合を復活させてる…（友だちは自動でもどってくる）' : '部屋をつくってる…');
  const peer = new Peer(hostId(code, ep), {debug:1});
  peer.on('open', () => {
    if (G.host) return; // 通信が切れてつなぎ直したときは、ゲームを作り直さない
    G.peer = peer; G.isHost = true; G.code = code; G.epoch = ep; G.migrating = false; G.hostLost = null; G.myConn = 'host'; G.host = resume ? restoreHost(resume.host) : new Host();
    peer.on('connection', conn => {
      // 宛先は「データを送ってきた接続」にする（友だちが一瞬だけ開いて閉じた予備の接続で上書きしない）
      conn.on('data', d => { d = PJ(d); if (!d) return; if (G.conns.get(conn.peer) !== conn) G.conns.set(conn.peer, conn); G.host.handle(conn.peer, d); });
      conn.on('close', () => { if (G.conns.get(conn.peer) !== conn) return; G.conns.delete(conn.peer); if (!G.host) return; const s = G.host.byConn(conn.peer); if (s) { s.online = false; G.host.checkReady(); } });
      conn.on('error', () => {});
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    G.host.handle('host', {t:'join', key:G.key, name:G.name, shop:G.shop, color:G.color, avatar:G.avatar, genre:G.genre, profile:profSend(), auto:!!G.autoName});
    if (takeover) { G.host.say(`${G.name}のスマホがホストを引き継いだ！ いない人の店はおまかせ営業で回すぜー`); G.host.addEv(`ホストが落ちたので${G.name}が引き継いだ`); }
    else if (resume) G.host.say(`${G.name || 'ホスト'}がもどってきた！ 試合再開するぜー！`);
    let last = performance.now(), saveT = 0;
    const step = () => { if (!G.isHost || !G.host) return; const now = performance.now(); const dt = Math.min(0.5, (now - last) / 1000); G.host.tick(dt); last = now; saveT += dt; if (saveT > 3) { saveT = 0; saveGame(); shareFull(); G.probeN = (G.probeN || 0) + 1; if (G.probeN % 4 === 0 && !G.probing && G.host.shops.some(x => !x.bot && !x.online && !x.bankrupt)) { G.probing = true; const ep0 = G.epoch || 0; probeSuccessor(G.code, ep0, (c, pr) => { G.probing = false; if (G.isHost) demoteToClient(c, pr); }, () => { G.probing = false; }); } } };
    stopStepper();
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], {type:'text/javascript'}))); w.onmessage = step; G.stepper = w; }
    catch (e) { G.stepper = setInterval(step, 100); }
    history.replaceState(null, '', '?room=' + code);
  });
  peer.on('error', e => {
    if (e.type === 'unavailable-id' && takeover) { peer.destroy(); G.migrating = false; G.peer = null; connectHost(code, ep); return; } // ほかの人が先に引き継いだ → そっちに入る
    if (e.type === 'unavailable-id') { peer.destroy(); if (fixedCode && tries < 40) { lmsg('部屋を取りもどしてる…（' + (tries + 1) + '）'); setTimeout(() => startHost(fixedCode, resume, tries + 1, ep), 3000); } else startHost(); }
    else if (!G.started) { lmsg('つながらなかった：' + e.type); $('#bHost').disabled = false; }
  });
}
// スマホの「戻る」で試合から抜けないように、履歴を1つ足しておく
function guardBack() { if (G.backGuard) return; G.backGuard = true; try { history.pushState({g:1}, '', location.href); } catch (e) {} }
function goHome(ask) {
  if (ask && !confirm(ask)) return;
  try { if (G.isHost) { G.isHost = false; stopStepper(); localStorage.removeItem(GAME_KEY); } localStorage.removeItem('shotengai_guest'); } catch (e) {}
  try { G.peer && G.peer.destroy(); } catch (e) {}
  G.st = null; location.href = location.pathname;
}
function stopStepper() { if (!G.stepper) return; if (G.stepper.terminate) G.stepper.terminate(); else clearInterval(G.stepper); G.stepper = null; }
// ホストが3秒ごとに、試合の全部を友だちに配る（ホストが落ちたら、これを使って引き継ぐ）
function shareFull() {
  if (!G.isHost || !G.host || (G.host.phase !== 'day' && G.host.phase !== 'report')) return;
  const json = toJSONState(G.host);
  for (const c of G.conns.values()) if (c.open) try { c.send(J({t:'full', ep:G.epoch || 0, json})); } catch (e) {}
}
// 引き継ぐ順番：参加した順（ホストとCPUと、もういない人をのぞく）
function succOrder() {
  if (!G.full) return [];
  try { const H = G.full.H || (G.full.H = fromJSONState(G.full.json)); return H.shops.filter(x => !x.bot && x.conn !== 'host' && x.online && !x.bankrupt).sort((a, b) => a.id - b.id).map(x => x.key); } catch (e) { return []; }
}
// ホストにつなぐ（ep＝何代目のホストか）
function connectHost(code, ep) {
  const go = peer => {
    const conn = peer.connect(hostId(code, ep), {reliable:true, serialization:'raw'});
    setTimeout(() => { if (!conn.open && conn !== G.hostConn) try { conn.close(); } catch (e) {} }, 6000); // つながらなかった試しの接続は片づける
    conn.on('open', () => {
      if (G.isHost || (G.hostConn && G.hostConn.open && G.hostConn !== conn)) { conn.close(); return; }
      G.hostConn = conn; G.epoch = ep; G.hostLost = null; G.lastRx = Date.now();
      conn.send(J({t:'join', key:G.key, name:G.name, shop:G.shop, color:G.color, avatar:G.avatar, genre:G.genre, profile:profSend(), auto:!!G.autoName}));
    });
    conn.on('data', m => { if (conn !== G.hostConn) return; m = PJ(m); if (!m) return; if (m && (m.t === 's' || m.t === 'full' || m.t === 'welcome')) G.lastRx = Date.now(); onMsg(m); });
    conn.on('error', () => {});
  };
  let peer = G.peer && !G.peer.destroyed ? G.peer : null;
  if (!peer) { peer = new Peer({debug:1}); G.peer = peer; peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} }); peer.on('error', e => { if (!G.started && e.type === 'peer-unavailable') { lmsg('部屋が見つからない。コードを確認してね'); $('#bJoin').disabled = false; } }); }
  G.myConn = peer.id;
  if (peer.open) go(peer); else peer.once('open', () => { G.myConn = peer.id; go(peer); });
}
function startJoin(code) {
  lmsg('つないでる…');
  G.code = code; G.epoch = G.epoch || 0;
  connectHost(code, G.epoch);
  setTimeout(() => { if (!G.started) { lmsg('部屋が見つからない。コードを確認してね'); $('#bJoin').disabled = false; } }, 12000);
}
// 友だち側：ホストから6秒届かない → 30秒待つ → 参加した順に1人がホストを引き継ぐ
setInterval(() => {
  if (G.isHost || !G.started || !G.code || G.migrating) return;
  const away = Date.now() - (G.lastRx || Date.now());
  if (away < 6000) { if (G.hostLost) G.hostLost = null; return; }
  if (!G.hostLost) { G.hostLost = G.lastRx; try { G.hostConn && G.hostConn.close(); } catch (e) {} G.hostConn = null; SND.play('alarm'); }
  const lost = Date.now() - G.hostLost;
  const order = succOrder(), i = order.indexOf(G.key);
  const left = Math.max(0, Math.ceil((30000 - lost) / 1000));
  $('#msgbar').textContent = left > 0 ? `部屋を作った人のスマホが止まってるみたい。待ってる…（あと${left}秒で、だれかのスマホが引き継ぐ）` : '部屋を引き継ぎ中…そのまま待ってて';
  if (G.full && i >= 0 && lost >= 30000 + i * 15000) { takeOver(); return; }
  if (!G.joinTry || Date.now() - G.joinTry > 3000) { G.joinTry = Date.now(); connectHost(G.code, G.epoch || 0); connectHost(G.code, (G.epoch || 0) + 1); }
}, 1000);
function takeOver() {
  G.migrating = true;
  const ep = (G.full.ep || 0) + 1, data = G.full.H || fromJSONState(G.full.json);
  try { G.peer && G.peer.destroy(); } catch (e) {} G.peer = null; G.hostConn = null; G.conns = new Map();
  startHost(G.code, {host:data}, 0, ep, true);
}
// 元のホストが戻ってきたとき：もうだれかが引き継いでいたら、プレイヤーとして入り直す
function probeSuccessor(code, ep, onFound, onNone) {
  const peer = G.peer && !G.peer.destroyed && G.peer.open ? G.peer : new Peer({debug:1});
  let done = false; const fin = (f, c) => { if (done) return; done = true; f(c, peer); };
  const go = () => { const c = peer.connect(hostId(code, ep + 1), {reliable:true, serialization:'raw'}); c.on('open', () => fin(onFound, c)); };
  peer.on('error', e => { if (e.type === 'peer-unavailable') fin(onNone); });
  if (peer.open) go(); else peer.once('open', go);
  setTimeout(() => fin(onNone), 6000);
}
function demoteToClient(c, peer) {
  stopStepper(); G.isHost = false; G.host = null; for (const x of G.conns.values()) try { x.close(); } catch (e) {} G.conns = new Map();
  try { localStorage.removeItem(GAME_KEY); } catch (e) {}
  if (G.peer && G.peer !== peer) try { G.peer.destroy(); } catch (e) {}
  G.peer = peer; G.myConn = peer.id; G.epoch = (G.epoch || 0) + 1; G.hostConn = c; G.lastRx = Date.now(); G.started = true;
  c.on('data', m => { if (c !== G.hostConn) return; m = PJ(m); if (!m) return; if (m && (m.t === 's' || m.t === 'full' || m.t === 'welcome')) G.lastRx = Date.now(); onMsg(m); });
  c.send(J({t:'join', key:G.key, name:G.name, shop:G.shop, color:G.color, avatar:G.avatar, genre:G.genre, profile:profSend(), auto:!!G.autoName}));
  toast('留守の間に、ほかの人がホストを引き継いでた。プレイヤーとしてもどったぜー');
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { G.hiddenAt = Date.now(); return; }
  if (G.isHost && G.host && G.hiddenAt && Date.now() - G.hiddenAt > 25000 && G.host.phase !== 'lobby' && G.host.phase !== 'end') {
    const ep = G.epoch || 0; try { if (G.peer && G.peer.disconnected) G.peer.reconnect(); } catch (e) {}
    setTimeout(() => probeSuccessor(G.code, ep, (c, peer) => { G.epoch = ep; demoteToClient(c, peer); }, () => {}), 1500);
  }
});

// ===== 受け取る =====
function onMsg(m) {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'growup': { const g = GROW[m.lv] || GROW[1]; celebrate('ランクアップ！', '', `「${g[0]}」になった！ 店の壁に「${g[2]}」が飾られて、街のマップの店も変わったぜー`); break; }
    case 'full': G.full = m; G.epoch = m.ep || 0; break;
    case 'welcome': G.myShop = m.shopId; G.code = m.code || G.code; G.started = true; if (!G.st || G.st.ph === 'lobby' || G.st.ph === 'end') show('sWait'); if (!G.isHost) try { localStorage.setItem('shotengai_guest', JSON.stringify({code:G.code, at:Date.now(), name:G.name})); } catch (e) {} guardBack(); break;
    case 'deny': lmsg(m.text); $('#bJoin').disabled = false; break;
    case 's': onState(m); break;
    case 'news': addNews(m.text); break;
    case 'toast': onToast(m.text); break;
    case 'surge': SND.play('alarm'); celebrate(m.name, '', m.text); break;
    case 'tres': if (typeof townShow === 'function' && typeof TV !== 'undefined' && TV && TV.mode === 'room') { townShow(m.r, m.to === G.myShop); townUI(); } break;
    case 'result': saveMe(m); break;
    case 'fireworks': SND.play('oiei'); burst(60); celebrate('おーいえー！！', '', m.text); { const w = $('#roomWrap'); w.classList.remove('flash'); void w.offsetWidth; w.classList.add('flash'); } G.fw = 3.5; if (navigator.vibrate) navigator.vibrate([30, 30, 30, 30, 60]); break;
    case 'combo': celebrate('エンチャント発見！', '', m.names.map((n, i) => `「${n}」${m.texts[i].split('：')[1] || ''}`).join(' ')); break;
    case 'choice': SND.play('choice'); G.choice = {k:m.k, q:m.q, a:m.a, b:m.b, until:Date.now() + 15000}; if (navigator.vibrate) navigator.vibrate(40); renderGame(); break;
    case 'gacha': celebrate(`${m.star} GET!`, `<img src="${ART.img[m.id] ? ART.img[m.id].src : 'assets/' + m.id + '.png'}" style="height:${m.star.length >= 3 ? 84 : 60}px;vertical-align:middle${m.star.length >= 3 ? ';filter:drop-shadow(0 0 8px #ffe04a)' : ''}">`, `限定の飾り「${m.name}」・お店に飾ったよ`); if (0) toast(`${m.star} 限定の飾り「${m.name}」が届いた！ お店に飾ったぜー！`); break;
    case 'poke': if (m.k === 'sos') { celebrate('SOS！', '', m.text); break; }
      if (m.k === 'duel') { celebrate('ブッチギレ勝負！', '', m.text); toast(m.text); break; }
      if (m.k !== 'rumor_fail' && TEASES[m.k] && TEASES[m.k].bad) G.revenge = {to:m.fromId, from:m.from, until:Date.now() + 15000};
      toast(m.text); celebrate(m.k === 'rumor_fail' ? 'セーフ！w' : TEASES[m.k] && TEASES[m.k].bad ? 'ブッチギレ〜！' : 'あざーす！！', m.icon, m.text); break;
  }
}
let lastPh = null, lastDay = -1, sheetSeen = '';
const pixCache = {};
function pixEmoji(e, src = 14) {
  const k = e + src; if (pixCache[k]) return pixCache[k];
  const c = document.createElement('canvas'); c.width = c.height = src;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${src - 2}px sans-serif`; g.fillText(e, src / 2, src / 2 + 1);
  const d = g.getImageData(0, 0, src, src); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; g.putImageData(d, 0, 0);
  return pixCache[k] = c.toDataURL();
}
const COOK = [['', '材料'], ['', '生地'], ['', '焼く'], ['', '仕上げ'], ['', '完成']];
let cookT = null;
function showCook(n) {
  if (G.peek) return;
  const el = $('#cook'); el.classList.add('on');
  $('#cook .ttl').textContent = tx(`${n}個 仕込み中…`);
  let i = 0; clearInterval(cookT);
  const tick = () => {
    $('#cookBig').innerHTML = `<img src="${pixEmoji(COOK[Math.min(i, COOK.length - 1)][0], 18)}">`;
    $('#cookSteps').innerHTML = COOK.map((c, k) => `<span class="${k <= i ? 'on' : ''}"><b><img src="${pixEmoji(c[0], 12)}"></b>${c[1]}</span>`).join('');
    $('#cookBar').style.width = ((i + 1) / COOK.length * 100) + '%';
    if (++i > COOK.length) { clearInterval(cookT); setTimeout(() => el.classList.remove('on'), 400); }
  };
  tick(); cookT = setInterval(tick, 340);
}
function onState(st) {
  const prev = G.st; G.st = st; if (st.days && !G.isHost) DAYS = st.days; if (typeof townSyncRoom === 'function') townSyncRoom();
  if (prev && G.started) { const a = prev.shops.find(x => x.id === G.myShop), b = st.shops.find(x => x.id === G.myShop); if (a && b && b.stock > a.stock) { SND.play('cook'); if (!G.peek) toast(`${b.stock - a.stock}個 仕込んだぜー！（いま${b.stock}個）`); bakeT = 2.2; } }
  if (!G.started) return;
  if (st.ph === 'lobby') { show('sWait'); renderWait(); closeSheet(); }
  else {
    show('game'); if (!G.wake || G.wake.released) keepAwake();
    animDiff(prev, st);
    if (typeof mapAnim === 'function') mapAnim(prev, st);
    renderViewBar();
    renderGame();
    const tag = st.ph + ':' + st.day;
    if ((st.ph === 'report' || st.ph === 'end') && sheetSeen !== tag) { sheetSeen = tag; openSheet(st.ph === 'end' ? 'end' : 'report'); const mh = me() && me().hist[me().hist.length - 1]; if (mh && mh.best && st.ph === 'report') { celeQ.push(['売上の自己ベスト！', '', `今日の売上${yen(mh.rev)}。きのうまでの最高をこえたぜー！`, Date.now()]); } }
    if (st.ph === 'day' && $('#sheet').classList.contains('on') && sheetMode === 'report') closeSheet();
    if (sheetMode === 'report' || sheetMode === 'end') renderSheet();
    else if (sheetMode) renderSheet();
  }
  if (G.started) {
    if (st.ph !== lastPh) {
      if (st.ph === 'day') { G.drawer = false; SND.play('open'); SND.bgm('rush'); const left = DAYS - st.day + 1; if (left === 3) celebrate('あと3日！', '', `${DAYS}日勝負もラストスパート。今のうちに追い上げろー！`); else if (left === 1) celebrate('最終決戦！', '', 'きょうで決着。お客1.5倍・グランプリ賞金3倍。まくれるぜー！'); }
      else if (st.ph === 'end') { SND.play('end'); SND.bgm('town'); }
      else if (st.ph === 'report' && lastPh === 'day') { SND.play('close'); SND.bgm('town'); }
      else SND.bgm('town');
    }
    SND.hurry(st.ph === 'day' && st.tl <= 10);
  }
  if (G.started && st.ph !== lastPh && st.ph !== 'lobby') {
    const m = st.ph === 'day' ? `${st.day}日目、開店！ お客さんが来てるよ` : st.ph === 'end' ? `${DAYS}日間おつかれさま！` : st.day === 0 ? '開店準備するぜー！ 値段→仕込み→準備OKの順でいけるぜー！' : `${st.day}日目おしまい。決算を見て、あしたの準備をしよう`;
    $('#msgbar').textContent = tx(m);
  }
  if (st.ph === 'day' && lastPh !== 'day') G.voices = [];
  lastPh = st.ph; lastDay = st.day;
}
function renderViewBar() {
  const v = G.view || 'shop';
  if (G.peek && G.st) { const x = G.st.shops.find(y => y.id === G.peek); if (x && v === 'shop') { setHTML($('#viewbar'), `<button class="vb on ell" style="flex:2;min-width:0">${esc(x.shop)}</button><button class="vb pink" data-v="like">${ico('heart')}いいね</button><button class="vb go" data-v="back">自分の店にもどる</button>`); return; } G.peek = null; }
  setHTML($('#viewbar'), v === 'map' ? '<button class="vb go" data-v="shop">自分の店にもどる</button>' : NOV() ? '' : '<button class="vb" data-v="map">街を見る</button><button class="vb" data-v="photo" style="flex:.55">写真</button>');
}
function setView(v) { G.view = v; renderViewBar(); resize(); }
function capShop(clean) {
  const s = me(), st = G.st; if (!s) return null; const pv = G.view, pp = G.peek; G.snapClean = !!clean; G.peek = null; if (pv !== 'shop') setView('shop');
  let url = null; try { drawRoomArt(0.016); const src = $('#room'); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height + Math.round(src.width * 0.14); const x = c.getContext('2d');
    x.fillStyle = '#fff8e8'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0); const bh = c.height - src.height; x.fillStyle = '#6b4226'; x.fillRect(0, src.height, c.width, 4);
    const rk = [...st.shops].sort((a, b) => score(b) - score(a)).findIndex(y => y.id === s.id) + 1; x.fillStyle = '#4a2f1b'; x.textBaseline = 'middle';
    x.font = `${Math.round(bh * 0.36)}px "DotGothic16",sans-serif`; x.fillText(`${s.shop}（${s.name}）`, bh * 0.25, src.height + bh * 0.36);
    x.font = `${Math.round(bh * 0.26)}px "DotGothic16",sans-serif`; x.fillStyle = '#8a5a12'; x.fillText(`商店街ラッシュ　第${st.street.season}期 ${Math.max(1, st.day)}日目　いま${rk}位　いいね${s.likes || 0}`, bh * 0.25, src.height + bh * 0.74);
    url = c.toDataURL('image/jpeg', 0.9); } catch (e) {}
  G.snapClean = false; G.peek = pp; if (pv !== 'shop') setView(pv); return url;
}
function snapShop() {
  const st = G.st; G.album = G.album || [];
  if (st.ph === 'day') { const u = capShop(false); if (u) { G.album.unshift(u); G.album = G.album.slice(0, 6); toast('パシャッ！ お客ごと撮ったぜー！ 決算の「写真」で見られる'); } return; }
  G.photo = G.album[0] || capShop(true); openSheet('photo');
}
async function sharePhoto() {
  if (!G.photo) return; try { const blob = await (await fetch(G.photo)).blob(); const f = new File([blob], 'shotengai.jpg', {type:'image/jpeg'}); if (navigator.canShare && navigator.canShare({files:[f]})) { await navigator.share({files:[f], text:`${me().shop}のお店（商店街ラッシュ）`}); return; } } catch (e) {}
  const a = document.createElement('a'); a.href = G.photo; a.download = 'shotengai.jpg'; a.click();
}
async function snapCute() {
  const aw = (G.st.awards || []).find(a => a[0].includes('かわいい')); if (!aw || G.cuteBusy) return; const x = G.st.shops.find(y => y.shop === aw[1]); if (!x) return;
  G.cuteBusy = true; G.snapClean = true; const pv = G.view, pp = G.peek; G.peek = x.id; setView('shop');
  await new Promise(r => setTimeout(r, 300)); try { drawRoomArt(0.016); G.cuteImg = $('#room').toDataURL('image/jpeg', 0.85); } catch (e) {}
  G.snapClean = false; G.peek = pp; setView(pv || 'map'); G.cuteBusy = false; if (sheetMode === 'end') renderSheet();
}
function me() { return G.st && G.st.shops.find(s => s.id === G.myShop); }

// ===== 画面 =====
// 飲食店以外のジャンルでは、画面の言葉を差しかえる（仕込み→受付、品切れ→満員 など）
const GWORDS = (() => {
  const svc = (stock, sold, unit, mat, skill, verb, buy, bought, prep, buyPh) => ({unit, list:[
    ['仕込みを買う', buyPh], ['仕込みを買うぜ', buyPh + 'ぜ'],
    ['料理が高い→おいしくなる', skill + 'が高い→満足度が上がる'], ['仕込みは「昨日売れた数＋少し」が目安', stock + 'は「昨日来た数＋少し」が目安'], ['仕込みの読みがうまい', stock + 'の読みがうまい'],
    ['仕込みすぎ', stock + 'を多くしすぎ'], ['仕込み代', stock + 'の費用'], ['仕込み中…', prep], ['仕込み多め', stock + '多め'], ['仕込んだ', bought], ['しこむ', buy], ['仕込み', stock],
    ['品切れ', sold], ['売れ残り', 'あまった' + stock], ['捨てた', 'ムダにした'], ['捨てる', 'ムダになる'], ['廃棄', 'ムダ'],
    ['おいしさ', '満足度'], ['料理アップ', skill + 'アップ'], ['料理 ', skill + ' '], ['材料', mat], ['実際の飲食店', '実際のお店'], ['で注文・', 'で' + verb + '・'], ['売れた', verb === '購入' ? '売れた' : '来た'],
  ]});
  const bath = svc('タオル', '満員', '人分', '備品', '技術', '利用', '用意', '用意した', 'タオルを準備中…', 'タオルを用意する');
  const shop = svc('商品', '売り切れ', '個', '仕入れ', '目利き', '購入', '入荷', '入荷した', '入荷中…', '在庫を入荷する');
  return {onsen:bath, sauna:bath, salon:svc('予約枠', '予約いっぱい', '枠', '薬剤', '技術', '利用', '枠を足す', '枠を足した', '予約枠を準備中…', '予約枠を用意する'),
    record:Object.assign({}, shop, {unit:'枚'}), dagashi:shop, furugi:Object.assign({}, shop, {unit:'着'}),
    photo:svc('撮影枠', '予約いっぱい', '枠', 'フィルム', '腕前', '利用', '枠を足す', '枠を足した', '撮影枠を準備中…', '撮影枠を用意する')};
})();
function viewGenre() { const st = G.st; if (!st || !st.shops) return ''; const s = (G.peek && st.shops.find(x => x.id === G.peek)) || me(); return s ? s.genre : ''; }
const WFOOD = {unit:'個', list:[['仕込みを買う', '作っておく'], ['仕込み中…', '作ってる…'], ['仕込みすぎ', '作りすぎ'], ['仕込み代', '作る費用'], ['仕込んだ', '作った'], ['しこんで', '作って'], ['しこむ', 'つくる'], ['仕込み', '作りおき']]};
const WBASE = [['売上原価', '材料代'], ['原価率', '材料代の割合'], ['原価', '材料代'], ['在庫', '残り']];
function tx(str, g = viewGenre()) { if (typeof str !== 'string') return str; const W = GWORDS[g] || WFOOD; for (const [a, b] of W.list) str = str.split(a).join(b); for (const [a, b] of WBASE) str = str.split(a).join(b); return W.unit === '個' ? str : str.replace(/(\d)個/g, '$1' + W.unit); }
function setHTML(el, html) { html = tx(html); if (el._h !== html) { el.innerHTML = html; el._h = html; } }
function show(id) { if (id !== 'sTown' && typeof TV !== 'undefined' && TV && !show.force && $('#sTown').classList.contains('on')) { if (G.st && (G.st.ph === 'lobby' || G.st.ph === 'end')) { TV.from = id; return; } closeTown(); } for (const e of document.querySelectorAll('.screen')) e.classList.toggle('on', e.id === id); const ig = id === 'game'; if (document.body.classList.contains('ingame') !== ig) { document.body.classList.toggle('ingame', ig); if (ig) scrollTo(0, 0); setTimeout(() => { try { resize(); } catch (e) {} }, 0); } }
let toastT = null, celeT = null;
function toast(t) { t = tx(t); const e = $('#msgbar'); e.textContent = t; e.animate([{background:'#ffd1a8'}, {background:'#fff8e8'}], {duration:1400}); }
function addNews(t) {
  t = tx(t); const e = $('#msgbar'); e.textContent = t;
  e.animate([{background:'#ffe08a'}, {background:'#fff8e8'}], {duration:900});
  if (t.includes('が完成')) celebrate('完成！おーいえー！', '', t.replace(/^\s*/, '').replace(/（.*$/, ''));
  else if (t.includes('グランプリ優勝')) celebrate('GRAND PRIX!', '', t.replace(/^\s*/, ''));
  else if (t.includes('テレビに出た') && me() && t.includes(me().shop)) celebrate('ON TV!', '', t.replace(/^\s*/, ''));
}
function onToast(t) {
  if (t.startsWith('新メニュー')) celebrate('NEW MENU!', '', t);
  else if (/がLv\d+に！/.test(t)) celebrate('LEVEL UP!', '', t);
  else toast(t);
}
const celeQ = [];
function celebrate(big, icon, msg) {
  if ($('#sheet').classList.contains('on') || $('#cele').classList.contains('on') || (G.choice && Date.now() < G.choice.until)) { if (celeQ.length < 4) celeQ.push([big, icon, msg, Date.now()]); if (G.choice) setTimeout(flushCele, 2000); return; }
  if (/ランクアップ|自己ベスト|LEVEL|NEW|GET/.test(big)) burst(34);
  if (big !== 'おーいえー！！') SND.play(big === 'LEVEL UP!' ? 'level' : /GET/.test(big) ? 'sparkle' : /SOS/.test(big) ? 'alarm' : 'fanfare');
  const c = $('#cele');
  $('#celeBig').textContent = big; if (String(icon).startsWith('<img')) $('#celeIcon').innerHTML = icon; else $('#celeIcon').textContent = icon; c.classList.toggle('huge', big === 'おーいえー！！' || String(icon).startsWith('<img')); c.classList.toggle('dark', String(icon).startsWith('<img')); $('#celeMsg').textContent = msg; if (msg && !(big === 'おーいえー！！' || String(icon).startsWith('<img'))) $('#msgbar').textContent = icon + ' ' + msg;
  c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
  clearTimeout(celeT); celeT = setTimeout(() => { c.classList.remove('on'); flushCele(); }, c.classList.contains('huge') ? 3000 : 1800);
  if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
}

function flushCele() { setTimeout(() => { while (celeQ.length && celeQ[0][3] && Date.now() - celeQ[0][3] > 12000) celeQ.shift(); if (celeQ.length && !$('#sheet').classList.contains('on') && !$('#cele').classList.contains('on')) { const q = celeQ.shift(); celebrate(q[0], q[1], q[2]); } }, 300); }

function renderWait() {
  const st = G.st;
  if (!G.isHost && !G.donated && typeof townDonate === 'function') { G.donated = true; try { townDonate(); } catch (e) {} }
  $('#wCode').textContent = G.code;
  setHTML($('#wCount'), `${st.shops.length}/${MAX_SHOPS}`);
  { const mine = st.shops.find(x => x.id === G.myShop); let gp = $('#wGenre'); if (!gp) { gp = document.createElement('div'); gp.id = 'wGenre'; gp.className = 'win'; $('#wList').closest('.win').parentElement.appendChild(gp); }
    setHTML(gp, mine ? `<div class="ttl">あなたのジャンル</div><div class="bd"><div class="gns">${GENRES.map(g => { const by = st.shops.find(x => x.genre === g.id); const me_ = by && by.id === mine.id; return `<div class="gn ${me_ ? 'on' : ''}" style="${by && !me_ ? 'opacity:.4' : ''}" onclick="${by ? '' : `toHost({t:'setgenre',g:'${g.id}'});G.genre='${g.id}'`}"><img src="assets/${g.look}.png"><span>${g.name}${by && !me_ ? `<br><small>${esc(by.name)}</small>` : ''}</span></div>`; }).join('')}</div><div class="gnote"><b>${GP(mine.genre).name}の得意なこと</b>：${GP(mine.genre).text || ''}</div><div class="note">うすいジャンルは、ほかの人が選んでる</div></div>` : ''); }
  setHTML($('#wList'), st.shops.map(s => `<div ${G.isHost && (st.mode === 'team' || st.mode === 'boss') ? `onclick="toHost({t:'setteam',id:${s.id}})" style="cursor:pointer"` : ''}><span>${st.mode === 'team' ? `<span class="mtag" style="background:${TEAM_C[s.team || 0]}">${TEAM_N[s.team || 0].replace('チーム', '')}</span>` : st.mode === 'boss' ? (s.id === st.bossId ? '<span class="mtag" style="background:#4a2f1b">ボス</span>' : '<span class="mtag" style="background:#5fae5a">商店街</span>') : ''}<span class="chip" style="background:${s.color}"></span>${esc(s.shop)} <span style="opacity:.6;font-size:12px">${s.bot ? 'CPU・' : ''}${esc(s.name)}・${esc((GENRES.find(g => g.id === s.genre) || {}).name || '')}</span></span>${s.bot && G.isHost ? `<span onclick="toHost({t:'kick',id:${s.id}})" style="font-size:12px;text-decoration:underline;cursor:pointer">外す</span>` : (s.online ? '' : '<span style="opacity:.5">切断</span>')}</div>`).join(''));
  const sg = stageOf2(st.act || 0);
  setHTML($('#wRules'), rulesHTML());
  { const dd = st.days || 8; setHTML($('#wDays'), G.isHost ? `<div class="grid2">${[8, 16].map(n => `<button class="pbtn ${dd === n ? 'go' : 'sub'}" style="margin:0" onclick="toHost({t:'setdays',n:${n}})">${n}日勝負<small>約${n === 8 ? 10 : 20}分</small></button>`).join('')}</div>` + (st.shops.some(x => x.bot) ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px">${Object.entries(DIFFS).map(([k, v]) => `<button class="pbtn ${(st.diff || 'normal') === k ? 'on2' : 'sub'}" style="margin:0;padding:5px 0;font-size:13px" onclick="toHost({t:'setdiff',d:'${k}'})">CPU ${v[0]}</button>`).join('')}</div>` : '') + `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px">${Object.entries(MODES).map(([k, v]) => `<button class="pbtn ${(st.mode || 'ffa') === k ? 'on2' : 'sub'}" style="margin:0;padding:5px 0;font-size:13px" onclick="toHost({t:'setmode',m:'${k}'})">${v[0]}</button>`).join('')}</div><div class="note" style="margin:4px 0 0">${esc(MODES[st.mode || 'ffa'][1])}${st.mode === 'team' ? '。「参加しているお店」の名前をタップでチームを入れかえ' : st.mode === 'boss' ? '。「参加しているお店」の名前をタップでボスを選ぶ' : ''}</div>` : `<div style="text-align:center;font-size:16px">今回は <b>${dd}日勝負</b>（約${dd === 8 ? 10 : 20}分）</div><div style="text-align:center;font-size:15px;margin-top:4px">遊び方：<b>${esc(MODES[st.mode || 'ffa'][0])}</b>${st.shops.some(x => x.bot) ? `・CPU <b>${esc(DIFFS[st.diff || 'normal'][0])}</b>` : ''}</div><div class="note" style="margin:4px 0 0">${esc(MODES[st.mode || 'ffa'][1])}</div><div class="note" style="margin:2px 0 0;opacity:.8">ルール（日数・遊び方・CPUの強さ）は、部屋を作った人が決める。変えたいときは部屋を作った人に言ってね</div>`); }
  setHTML($('#wStreet'), st.street ? (st.street.saved ? `この商店街：<b>第${st.street.season}期</b>・${sg.cur[2]} ${sg.cur[1]}（活性度${st.act}）<br>前回の続きから遊ぶ（期＝何回目の試合か、活性度＝街のにぎわい。建てた施設は残る）。<br><b>長いゴール</b>：何試合もかけて「${STAGE_GOAL()}」まで育てる（あと${Math.max(0, STAGES.length - 1 - STAGES.indexOf(sg.cur))}段階）。${G.isHost ? '<span style="text-decoration:underline" onclick="if(confirm(\'商店街をリセットして、シャッター街から始める？\'))toHost({t:\'newstreet\'})">新しい商店街にする（いまの街は消える）</span>' : ''}` : '新しい商店街（シャッター街）から始まる') : '');
  $('#hostCtl').style.display = G.isHost ? 'block' : 'none';
  $('#wWait').style.display = G.isHost ? 'none' : 'block';
  $('#bBot').disabled = st.shops.length >= MAX_SHOPS;
}

// お金のカウントアップと、売れた時に小銭が飛ぶ
let cashShown = null, cashAnim = 0, coinLast = 0;
function cashTo(v, live) {
  const el = $('#cash'); if (!el) return;
  if (cashShown === null || Math.abs(v - cashShown) > 500000) { cashShown = v; setHTML(el, `<span class="coin"></span>${v.toLocaleString()}`); return; }
  const from = cashShown, d = v - from; if (!d) return;
  cashShown = v; cancelAnimationFrame(cashAnim); const t0 = performance.now(), dur = Math.min(700, 250 + Math.abs(d) / 20);
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.innerHTML = `<span class="coin"></span>${Math.round(from + d * e).toLocaleString()}`; if (k < 1) cashAnim = requestAnimationFrame(step); };
  cashAnim = requestAnimationFrame(step);
  if (d < 0) { const c = el.getBoundingClientRect(); if (c.width) { const p = document.createElement('div'); p.className = 'plusyen minus'; p.textContent = '−' + (-d).toLocaleString(); p.style.left = (c.left + 8) + 'px'; p.style.top = (c.bottom + 2) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 1400); } }
  if (d > 0) { el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); if (live && document.body.classList.contains('bigview')) coinFly(d); }
}
function coinFly(d) {
  const now = Date.now(); if (now - coinLast < 350) return; coinLast = now;
  const rw = $('#roomWrap').getBoundingClientRect(), c = $('#cash').getBoundingClientRect(); if (!rw.width || !c.width) return;
  const x0 = rw.left + rw.width * (0.35 + Math.random() * 0.3), y0 = rw.top + rw.height * (0.45 + Math.random() * 0.2);
  const p = document.createElement('div'); p.className = 'plusyen'; p.textContent = '+' + d.toLocaleString(); p.style.left = (x0 - 10) + 'px'; p.style.top = (y0 - 30) + 'px'; document.body.appendChild(p); setTimeout(() => p.remove(), 1000);
  for (let i = 0; i < Math.min(3, 1 + Math.floor(d / 800)); i++) {
    const f = document.createElement('div'); f.className = 'cfly'; f.style.left = (x0 + i * 8) + 'px'; f.style.top = y0 + 'px'; document.body.appendChild(f);
    setTimeout(() => { f.style.transform = `translate(${c.left + c.width - 30 - x0 - i * 8}px,${c.top + 4 - y0}px) scale(.7)`; f.style.opacity = '.3'; }, 30 + i * 90);
    setTimeout(() => f.remove(), 760 + i * 90);
  }
}

// なれ具合：本人が選ぶ（はじめて／ちょっと慣れた／全部使う）。選んでいなければ、遊んだ試合の数で決める
const LV_KEY = 'shotengai_lvl';
function expSeasons() { const v = localStorage.getItem(LV_KEY); return v === 'new' ? 0 : v === 'mid' ? 1 : v === 'pro' ? 2 : (loadMe().seasons || 0); }
function profSend() { return Object.assign({}, loadMe(), {seasons:expSeasons()}); }
function lvSelEl() {
  const d = document.createElement('div'); d.className = 'lvsel';
  const paint = () => { const n = expSeasons(), cur = n < 1 ? 'new' : n < 2 ? 'mid' : 'pro'; d.innerHTML = `<div class="lvh">ゲームのなれ具合</div><div class="lvb">${[['new', 'はじめて', 'ゆっくり教える'], ['mid', 'ちょっと慣れた', '少し早め'], ['pro', '全部使う', '最初から全部']].map(([k, a, b]) => `<button data-l="${k}" class="${k === cur ? 'on' : ''}">${a}<small>${b}</small></button>`).join('')}</div>`; };
  d.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; localStorage.setItem(LV_KEY, b.dataset.l); document.querySelectorAll('.lvsel').forEach(x => x._paint && x._paint()); });
  d._paint = paint; paint(); return d;
}
const NOV = () => expSeasons() < 1;
const UNLOCK_DAY = {shop:1, menu:2, bank:3, staff:3, friends:4, rival:5};
// 1試合目はゆっくり、2試合目は少し早く解放。3試合目からは最初から全部
function unlockDays() { const n = expSeasons(); return n < 1 ? UNLOCK_DAY : n < 2 ? {shop:1, menu:1, bank:2, staff:2, friends:3, rival:3} : null; }
const UNLOCK_TXT = {
  menu:['メニュー開発ができるようになった', '「メニュー」タブで¥5,000払うと、新しいメニューができる（すぐできる）。おいしいメニューほど、高い値段でも売れる。できたらタップで切りかえる'],
  bank:['お金の出入りが見られるようになった', '「お金」タブで、毎日いくら入って、何にいくら出ていったかが見られる。足りないときは借りることもできる（利息あり）'],
  staff:['スタッフを雇えるようになった', '雇うと会計が速くなって、行列で帰るお客が減る。そのかわり毎日の終わりに日給が引かれる'],
  friends:['ほかの店にちょっかいを出せるようになった', '「ともだち」タブで、客引き・うわさで相手のお客を減らしたり、差し入れで助けたりできる。1日3回まで・お金がかかる'],
  rival:['みんなで街を育てられるようになった', '「まちづくり」タブで、お金を出し合って施設を建てると、全員のお店にお客が増える'],
};
function showUnlock(k) {
  G.unlSeen = (G.unlSeen || []).concat([k]); try { localStorage.setItem('shotengai_unl', JSON.stringify({code:G.code, seen:G.unlSeen})); } catch (e) {} const [t, b] = UNLOCK_TXT[k];
  let el = $('#unlPop'); if (!el) { el = document.createElement('div'); el.id = 'unlPop'; document.body.appendChild(el); }
  el.innerHTML = `<div class="unlw"><div class="unlh">できることが増えた</div><img src="assets/i_${k === 'rival' ? 'town' : k}.png" alt=""><b>${t}</b><p>${b}</p><div class="grid2"><button class="pbtn sub" data-u="later">あとで</button><button class="pbtn go" data-u="open">見てみる</button></div></div>`;
  el.classList.add('on'); SND.play('sparkle');
  el.onclick = e => { const u = e.target.closest('[data-u]'); if (!u) return; el.classList.remove('on'); if (u.dataset.u === 'open') { curTab = k; G.drawer = true; renderGame(); } };
}

const TABS = [['shop', '', 'お店'], ['friends', '', 'ともだち'], ['rival', '', 'まちづくり'], ['menu', '', 'メニュー'], ['staff', '', 'スタッフ'], ['bank', '', 'お金']];
let curTab = 'shop';
function renderGame() {
  const st = G.st, s = me(); if (!s) return;
  if (st.ph !== 'end' && G.cuteImg) G.cuteImg = null;
  if (st.ph === 'end' && !G.isHost && !G.guestCleared) { G.guestCleared = true; try { localStorage.removeItem('shotengai_guest'); } catch (e) {} }
  setHTML($('#dayl'), st.ph === 'end' ? 'おしまい' : st.day === 0 ? `準備・全${DAYS}日` : `${st.day}/${DAYS}日`); $('#dayl').classList.toggle('hot', (st.ph !== 'end' && st.day > 0 && DAYS - st.day <= 1) || (st.ph === 'day' && st.tl <= 10)); $('#tleft').style.color = st.ph === 'day' && st.tl <= 10 ? '#e05a4f' : ''; if (st.ph === 'day' && st.tl <= 10 && G.last10 !== st.day) { G.last10 = st.day; SND.play('alarm'); toast('ラスト10秒！ お客が押し寄せる'); }
  $('#timebar i').style.width = (st.tmax ? st.tl / st.tmax * 100 : 0) + '%';
  setHTML($('#tleft'), st.ph === 'end' ? '試合終了' : st.ph !== 'day' && st.reading ? (st.day === 0 ? 'ルールを読んでる' : '決算を読んでる') : st.ph !== 'day' && st.novWait ? '時間ストップ中' : st.spurt ? `<b style="color:#ff6b5b">ラストスパート 売上2倍 ${st.tl}秒</b>` : `${st.ph === 'day' ? '営業' : '準備'}${st.tl}秒`);
  cashTo(Math.round(s.cash), st.ph === 'day');
  $('#repbar i').style.width = Math.round(s.rep * 100) + '%';
  { const sg = stageOf2(st.act || 0); setHTML($('#rankl'), `${sg.cur[2]} ${sg.cur[1]}`); }
  { const cc = $('#curseChip'); if (cc) { const on = st.curse && st.curse.on === s.id; cc.style.display = on ? '' : 'none'; if (on) setHTML(cc, `さむがり様${st.curse.lv >= 3 ? '（大）' : ''}`); } }
  { const tc = $('#teamChip'); if (tc) { const on = st.mode === 'team' || st.mode === 'boss'; tc.style.display = on ? '' : 'none';
    if (on) { const t = s.team || 0; tc.style.background = st.mode === 'team' ? TEAM_C[t] : s.id === st.bossId ? '#6b3fa0' : '#4a9a5a'; setHTML(tc, st.mode === 'team' ? TEAM_N[t] : s.id === st.bossId ? 'ボス' : '商店街チーム'); } } }
  const ev = st.ph === 'day' ? st.ev : st.nev;
  { const dd = st.ph === 'day' ? st.shops.find(x => x.duel && x.duel.day === st.day && (x.id === s.id || x.duel.to === s.id)) : null; const o = dd && st.shops.find(y => y.id === (dd.id === s.id ? dd.duel.to : dd.id));
    if (o) { const my = s.d.rev, th = o.d ? o.d.rev : 0, lead = my >= th; if (G.duelLead !== undefined && G.duelLead !== lead && st.tl <= 12) celebrate(lead ? 'まくった！' : 'まくられた！', '', ''); G.duelLead = lead;
      setHTML($('#evline'), `<span class="ell" style="display:block"><span class="duelline">${ico('duel')}<b class="${lead ? 'pos' : 'neg'}">${lead ? '勝ち中' : '負け中'} ${lead ? '+' : '−'}${yen(Math.abs(my - th))}</b> vs ${esc(o.name)}</span></span>`); }
    else { G.duelLead = undefined; setHTML($('#evline'), ev ? `${st.ph === 'day' || st.day === 0 ? '今日' : 'あした'}：<b>${esc(ev.name)}</b>${trendNow(st) ? `・流行<b>${esc(trendNow(st))}</b>` : ''}${shunNow(st) ? `・旬<b>${esc(ING_N[shunNow(st)] || '')}</b>` : ''}` : ''); } }
  if (!$('#msgbar').textContent && st.news.length) $('#msgbar').textContent = tx(st.news[st.news.length - 1]);
  const dayNow = Math.max(1, st.ph === 'report' ? st.day + 1 : st.day); const UD = unlockDays(); const vet = !UD;
  const unlock = UD || {};
  G.locked = k => !vet && dayNow < (unlock[k] || 1) && st.ph !== 'end';
  if (!G.unlSeen) { try { const u = JSON.parse(localStorage.getItem('shotengai_unl')); if (u && u.code === G.code) G.unlSeen = u.seen; } catch (e) {} }
  if (!vet && st.ph === 'report' && st.day >= 1) { const nk = Object.keys(UNLOCK_TXT).find(k => unlock[k] > 1 && unlock[k] <= dayNow && !(G.unlSeen || []).includes(k)); if (nk && !G.unlWait) { G.unlWait = true; setTimeout(() => { G.unlWait = false; if (!$('#sheet').classList.contains('on') && G.st && G.st.ph === 'report' && !(G.unlSeen || []).includes(nk)) showUnlock(nk); }, 600); } }
  if (G.locked(curTab)) curTab = 'shop';
  setHTML($('#tabs'), TABS.map(([k, i, n]) => G.locked(k) ? `<div class="tb" data-t="${k}" style="opacity:.45"><img class="ti" src="assets/i_${k === 'rival' ? 'town' : k}.png" alt="">${n}<br><span style="font-size:9px">${unlock[k]}日目〜</span></div>` : `<div class="tb ${k === curTab ? 'on' : ''}" data-t="${k}"><img class="ti" src="assets/i_${k === 'rival' ? 'town' : k}.png" alt="">${n}</div>`).join(''));
  if (st.ph === 'day' && (s.rushG || 0) >= 1 && !G.rushHint) { G.rushHint = true; toast(expSeasons() < 1 ? 'まとめ会計が光ったら押す：行列のお客3人を一気に会計できる' : 'まとめ会計が使える：押すと行列のお客3人を一気に会計。友だちの店をのぞいて押すと、その店の会計を手伝える'); }
  { const big = st.ph === 'day' && !G.drawer && !G.peek && !s.bankrupt; const B = document.body;
    B.classList.toggle('isday', st.ph === 'day' && !s.bankrupt); B.classList.toggle('mapview', G.view === 'map');
    if (B.classList.contains('bigview') !== big) { B.classList.toggle('bigview', big); setTimeout(resize, 0); }
    if (st.ph === 'day') { const h = G.drawer ? 'タブを見ている間も、営業は進んでる' : tx(nextHint(s, st).replace(/<b>[^<]*<\/b>/, '').replace(/<[^>]+>/g, '')); if ($('#dayHint').textContent !== h) $('#dayHint').textContent = h;
      const bt = G.drawer ? '▼ お店にもどる' : '▲ ほかの操作'; if ($('#drawerBtn').textContent !== bt) $('#drawerBtn').textContent = bt;
      const mb = G.mapAll ? '自分の店へ' : '全体を見る'; if ($('#mapAllBtn').textContent !== mb) $('#mapAllBtn').textContent = mb;
      { const rk = [...st.shops].filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)); const i = rk.findIndex(x => x.id === s.id), up = rk[i - 1];
        let lr = $('#liveRank'); if (!lr) { lr = document.createElement('div'); lr.id = 'liveRank'; $('#roomWrap').appendChild(lr); }
        const sg = st.surge ? `<br><small>${esc((SURGES.find(x => x.id === st.surge.id) || {}).name || '')} あと${st.surge.t}秒</small>` : '';
        const MR = modeResult(st); const mline = MR ? `<br><small style="color:${MR.win === 0 ? TEAM_C[0] : TEAM_C[1]}">${esc(MR.la)} ${yen(MR.a)} vs ${esc(MR.lb)} ${yen(MR.b)}</small>` : '';
        const txt = `<b>いま${i + 1}位</b>${up ? ` ${esc(up.shop)}まで${yen(score(up) - score(s))}` : ' トップ！'}${mline}${sg}`; if (lr._h !== txt) { lr.innerHTML = txt; lr._h = txt; }
        if (G.lastRank && i + 1 !== G.lastRank && st.ph === 'day') { if (i + 1 < G.lastRank) { SND.play('sparkle'); toast(`抜いた！ いま${i + 1}位`); lr.classList.remove('flash'); void lr.offsetWidth; lr.classList.add('flash'); } else { SND.play('soldout'); toast(`抜かれた… いま${i + 1}位`); } } G.lastRank = i + 1; }
      const sb = $('#saleBtn'), used = s.saleDay === st.day && !(s.saleT > 0); sb.hidden = used || (NOV() && st.day < 3); sb.classList.toggle('on', s.saleT > 0); const stx = s.saleT > 0 ? `セール中 ${s.saleT}秒` : 'タイムセール'; if (sb.textContent !== stx) sb.textContent = stx; } }
  { const q = $('#quick'); const prep = st.ph === 'report' && st.day < DAYS; const fin = st.ph === 'end'; const on = ((st.ph === 'day' || prep) && !G.peek && !s.bankrupt) || fin; q.classList.toggle('on', on); document.body.classList.toggle('quickpad', on);
    if (fin) setHTML(q, `<button style="flex:1" data-q="endres">結果を見る</button>${G.isHost ? '<button class="qgo" style="flex:1.4" data-q="again">もう一回あそぶ</button>' : ''}<button style="flex:1" data-q="home">ホームへ</button>`);
    else if (on && prep) { const rd = (st.ready || []).includes(s.id), nd = recStock(s, st).need; setHTML(q, `<button style="flex:.6" data-q="pdown">−</button><div class="qp" data-q="pref">${Math.abs(s.price - refPrice(s.cur)) > refPrice(s.cur) * 0.25 ? `<span style="color:#c0392b">${yen(s.price)}</span><small>タップで目安${yen(refPrice(s.cur))}</small>` : `${yen(s.price)}<small>仕込み${s.stock}個</small>`}</div><button style="flex:.6" data-q="pup">＋</button>${nd > 0 && s.stock > 0 ? `<button style="flex:1.1" data-q="rec">しこむ<br><small>あと${nd}個</small></button>` : ''}<button class="qgo${!rd && s.stock === 0 ? ' pulse' : ''}" style="flex:${nd > 0 && s.stock > 0 ? 1.6 : 2.6}" data-q="${nd > 0 && s.stock > 0 ? 'readynow' : 'ready'}" ${rd ? 'disabled' : ''}>${rd ? 'みんなを待ってる' : nd > 0 && s.stock === 0 ? 'おすすめで準備OK' : '準備OK'}<br><small>${rd ? '' : nd > 0 && s.stock === 0 ? `${nd}個しこんで開店・${st.tl}秒` : st.tl + '秒'}</small></button>`); }
    else if (on && expSeasons() < 1 && st.day <= 1) { const rg = s.rushG || 0, rdy = rg >= 1 && (s.queue || 0) > 0; setHTML(q, `<div class="qp" style="flex:1">仕込み<br>${s.stock}個</div><button style="flex:1" data-q="buy10">10個たす<br><small>−${yen(s.unit * 10)}</small></button><button class="${rdy ? 'qgo pulse' : 'qgauge'}" style="flex:2.4;--g:${Math.round(Math.min(1, rg) * 100)}%" data-q="rush">まとめ会計<br><small>${rdy ? `いま押せる！行列${s.queue || 0}人` : rg >= 1 ? '行列ができたら押せる' : `たまるまで ${Math.round(rg * 100)}%`}</small></button>`); }
    else if (on) setHTML(q, `<button style="flex:.6" data-q="pdown">−</button><div class="qp" data-q="pref">${Math.abs(s.price - refPrice(s.cur)) > refPrice(s.cur) * 0.25 ? `<span style="color:#c0392b">${yen(s.price)}</span><small>タップで目安${yen(refPrice(s.cur))}</small>` : `${yen(s.price)}<small>仕込み${s.stock}個</small>`}</div><button style="flex:.6" data-q="pup">＋</button><button style="flex:1" data-q="buy10">10個<br><small>−${yen(s.unit * 10)}</small></button><button style="flex:1" data-q="buy30">30個<br><small>−${yen(Math.round(s.unit * 27))}</small></button><button class="${(s.rushG || 0) >= 1 && (s.queue || 0) > 0 ? 'qgo pulse' : 'qgauge'}" style="flex:1.1;--g:${Math.round(Math.min(1, s.rushG || 0) * 100)}%" data-q="rush">まとめ<br><small>${(s.rushG || 0) >= 1 ? ((s.queue || 0) > 0 ? '会計3人' : '行列なし') : Math.round((s.rushG || 0) * 100) + '%'}</small></button>`); }
  // 大口注文の進み具合（営業中ずっと上に出す）
  const O = st.order;
  if (O && st.ph === 'day' && !O.done) {
    const who = Object.entries(O.by).map(([id, v]) => { const x = st.shops.find(y => y.id === +id); return x ? `${esc(x.name)}${v}` : ''; }).join('・');
    $('#orderbar').style.display = 'block';
    const hurry = st.tl <= 15;
    const partTxt = p => { const ws = st.shops.filter(x => !x.bankrupt && catOf(x.cur) === p.c); const done = p.got >= p.need; return `<span style="white-space:nowrap;${done ? 'opacity:.55' : hurry ? 'color:#c0392b;font-weight:bold' : ''}">${p.c}${done ? '済み' : `${p.got}/${p.need}(${ws.map(x => esc(x.name)).join('・') || '?'})`}</span>`; };
    const ownOpen = O.parts.some(p => p.c === catOf(s.cur) && p.got < p.need);
    const dbtn = `<button class="obtn" data-a="deliver" ${s.stock < 10 ? 'disabled' : ''}>${ownOpen ? '納品10個' : '助っ人'}</button>`;
    $('#orderbar').style.background = hurry ? '#ffb8a8' : '';
    setHTML($('#orderbar'), `<div style="display:flex;gap:6px;align-items:center"><div style="flex:1;min-width:0;line-height:1.35">${hurry ? `あと${st.tl}秒！ ` : ico('order')}${O.parts.map(partTxt).join(' ')}</div>${dbtn}</div>${G.orderOpen ? `<div>${esc(O.name)}・1個¥${O.pay}で買い取り。自分の系統がそろったら、ほかの系統に助っ人納品もできる（買い取り4割）。全部そろうと参加した店に+¥4,000と限定の飾り</div>` : ''}<div class="prog"><i style="width:${Math.round(O.got / O.need * 100)}%"></i></div>`);
  } else if (st.town && st.ph === 'day') { const T = st.town; const p = Math.min(100, Math.round(T.total / T.target * 100));
    $('#orderbar').style.display = 'block'; $('#orderbar').style.background = p >= 100 ? '#d8f5c8' : '#e3ecff';
    const live = st.shops.filter(x => !x.bankrupt); const low = live.reduce((a, x) => (x.d ? x.d.rev : 0) < (a.d ? a.d.rev : 0) ? x : a, live[0]);
    setHTML($('#orderbar'), `<div class="ell" style="display:block">${ico('town')}休戦！${esc(T.name)}と合戦 <b>${yen(T.total)}</b>/${yen(T.target)} ${p >= 100 ? '<b class="pos">勝ってる</b>' : p >= 80 ? '銅メダル圏' : ''}</div>${low && low.id !== s.id && s.cheerDay !== st.day ? `<button class="obtn" style="min-height:30px;margin:3px 0;width:100%" data-a="cheer" data-to="${low.id}">${ico('cheer')}いちばん苦戦中の${esc(low.name)}を応援（お客を回す）</button>` : ''}<div class="prog" style="height:5px"><i style="width:${p}%"></i></div>`);
  } else $('#orderbar').style.display = 'none';
  // 1日目だけの案内
  let tut = '';
  const chOn = G.choice && Date.now() < G.choice.until && st.ph === 'day' && !G.peek;
  if (st.raid && st.ph === 'day' && !s.bankrupt) { const R = st.raid, ids = Object.keys(R.taps).sort((a, b) => R.taps[b] - R.taps[a]), top = ids.length && st.shops.find(x => x.id === +ids[0]), me = R.taps[s.id] || 0;
    tut = `<div class="aucbox"><div class="ell"><b>大食い団の取り合い</b> <span style="color:#fff36b">${R.left}秒</span></div><div style="font-size:12px">あなた <b>${me}回</b>${top ? `・1位 ${top.id === s.id ? '<b>あなた</b>' : esc(top.shop)}（${R.taps[top.id]}回）` : ''}・作りおき${s.stock}個</div><button class="pbtn go" style="margin:4px 0 0;padding:10px 0;font-size:16px" data-raid="1">連打で呼びこむ！</button></div>`; }
  else if (!chOn && st.auc && st.ph === 'day' && !s.bankrupt) { const liv = st.shops.filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)), pm = PRICE_MULT({p:liv.findIndex(x => x.id === s.id) + 1, n:liv.length}); const A = st.auc, L = AUC[A.k], ld = st.shops.find(x => x.id === A.lead), mine = A.lead === s.id, nx = A.price + 2000;
    tut = `<div class="aucbox"><div class="ell"><b>競り：${esc(L.name)}</b> <span style="color:#fff36b">${A.left}秒</span></div><div style="font-size:11px">${esc(L.text)}</div><div style="font-size:12px">いま <b>${A.price ? yen(A.price) : 'まだだれも'}</b>${ld ? `（${mine ? 'あなた' : esc(ld.name)}）` : ''}</div><button class="pbtn ${mine ? 'sub' : 'go'}" style="margin:4px 0 0;padding:4px 0;font-size:14px" data-bid="1" ${mine || s.cash < nx * pm ? 'disabled' : ''}>${mine ? 'あなたがトップ！' : `${yen(nx)}で競る`}<small>${pm !== 1 ? `あなたの支払いは×${pm}（順位しだい）` : ''}</small></button></div>`; }
  else if (!chOn && G.revenge && Date.now() < G.revenge.until && st.ph === 'day' && !G.peek) { const T = TEASES.lure; const to = st.shops.find(x => x.id === G.revenge.to); tut = `<button class="revbtn" data-rev="1">${esc(G.revenge.from)}に仕返し（${yen(teaseCost(T, s, st.shops, to, st.day === DAYS))}）<i style="width:${Math.max(0, (G.revenge.until - Date.now()) / 150)}%"></i></button>`; }
  else if (G.placing && G.view === 'shop' && !G.peek) { const D = DECOR.find(x => x.id === G.placing); tut = `<div style="display:flex;align-items:center;gap:6px"><span style="flex:1">「${esc(D ? D.name : '')}」を置く○をタップ</span><button class="pbtn sub" style="margin:0;padding:3px 8px;width:auto;font-size:11px" onclick="G.placing=null;renderGame()">やめる</button></div>`; }
  else if (chOn) { const C = G.choice; const sec = Math.ceil((C.until - Date.now()) / 1000); const mg0 = Math.max(0, s.price - s.unit), ex0 = Math.max(0, 6 - s.staff.length * 2); const hint = C.k === 'group' ? `受けると+${yen(12 * mg0)}／行列が${ex0}人伸びて最大−${yen(ex0 * mg0)}・仕込み${s.stock}個${s.stock >= 12 ? '' : '（足りない！）'}` : C.k === 'sale' ? `いま仕込み${s.stock}個・きのう売れた${(s.hist[s.hist.length - 1] || {}).sold || 0}個` : C.k === 'jv' ? `いま手元${yen(s.cash)}。空き店舗に2号店を出して、売上が出たら毎日分け前が入る` : C.k === 'jvsell' ? `売るとすぐ手元に入る。そのかわり2号店の分け前はもうもらえない` : `いま${yen(s.price)} → ${yen(Math.max(50, Math.round(s.price * 0.9 / 50) * 50))}`; tut = `<div class="chq">${esc(C.q)} <span style="color:#fff36b">${sec}秒</span></div><div style="font-size:11px">${hint}</div><div class="grid2" style="margin-top:3px"><button class="pbtn" style="margin:0;padding:4px 0;font-size:13px" data-ch="1">${esc(C.a)}</button><button class="pbtn sub" style="margin:0;padding:4px 0;font-size:13px" data-ch="0">${esc(C.b)}</button></div><div class="prog" style="height:5px;margin-top:4px"><i style="width:${Math.max(0, (C.until - Date.now()) / 150)}%"></i></div>`; }
  else
  if (!G.tutDone && NOV() && st.day <= 1 && (st.ph === 'day' || st.day === 0) && !s.bankrupt) {
    if (s.stock === 0) tut = st.ph === 'day' ? '② 仕込みが0個！ 下の「10個たす」を押そう' : '② やること：右下のオレンジのボタンを押すだけ';
    else if (st.ph === 'day') { tut = '③ 開店！ お店の中でお客が来るのを見よう'; if (!G.tutT) G.tutT = Date.now(); if (Date.now() - G.tutT > 7000) { G.tutDone = true; tut = ''; } }
    else tut = (st.ready || []).includes(s.id) ? '③ 準備OK！ みんながそろったら開店' : '③ 右下の「準備OK」を押すと開店';
  }
  G.tutStep = tut && !tut.startsWith('<button') ? (tut[0] === '①' ? 1 : tut[0] === '②' ? 2 : 3) : 0;
  $('#tut').style.display = tut ? 'block' : 'none'; $('#tut').classList.toggle('top', !!tut); $('#tut').style.padding = tut.startsWith('<') ? '6px 8px' : ''; setHTML($('#tut'), tut.replace(/^[①②③] /, ''));
  if (G.tutStep && G.tutStep < 3 && curTab !== 'shop') curTab = 'shop';
  const pk = G.peek && st.shops.find(x => x.id === G.peek);
  document.body.classList.toggle('tabfull', !pk && curTab !== 'shop' && !document.body.classList.contains('bigview'));
  if (G.lastTab !== curTab) { G.lastTab = curTab; $('#panel').scrollTop = 0; }
  $('#tabs').style.display = pk ? 'none' : ''; setHTML($('#panel'), pk ? peekHTML(pk, s, st) : (G.tutStep ? '' : tabHelpHTML(curTab)) + (curTab === 'shop' ? (G.tutStep ? '' : nextHint(s, st)) + readyHTML(s, st) : '') + panelHTML(curTab, s, st));
}
// ===== はじめての人向けの説明 =====
function rulesHTML() {
  const md = (G.st && G.st.mode) || 'ffa';
  const win = md === 'team' ? ['チームの平均のもうけが多いほうの勝ち', '同じチームの仲間にはちょっかいを出せない。助け合おう'] : md === 'boss' ? ['商店街のみんなで、ボス（駅前の大型チェーン）に勝つ', 'ボスはお客を集める力が強い。客引き・うわさはボスに使おう'] : [`${DAYS}日で、いちばんもうけた店が優勝`, '友だちはライバル。毎回¥30,000からスタート'];
  return `<div class="rules"><div class="rb"><b>勝負</b><span>${win[0]}</span><small>${win[1]}</small></div><div class="rb co"><b>協力</b><span>みんなで商店街を育てる</span><small>出資すると街が育って全員のお客が増える。出した店にはもっとお客が寄る</small></div></div>
    <div class="todo"><b>やること</b>準備中は右下のオレンジ「おすすめで準備OK」を押すだけ（値段も仕込みも自動）。営業中は「まとめ会計」が光ったら押す。慣れたら値段・メニュー・タイムセールで差をつける</div>`;
}
const TAB_HELP = {shop:'値段と仕込みを決める、いちばん大事なタブ。ここだけ見てれば遊べる', friends:'友だちの店をのぞく・ちょっかいを出す（客引き・うわさ）・差し入れで仲良くする', rival:'みんなでお金を出し合って施設を建てる。街が育つと全員のお客が増えて、次の試合にも残る。出したお金はもうけから引かれない', menu:'材料を2つ選んで新メニューを開発。おいしいメニューほど高く売れる', staff:'スタッフを雇うと会計が速くなって、行列で帰る人が減る。毎日お給料がかかる', bank:'決算のくわしい中身と借金。お金が足りないときはここで借りられる'};
function seenTab(k) { try { return (JSON.parse(localStorage.getItem('shotengai_seen') || '{}'))[k]; } catch (e) { return false; } }
function markTab(k) { try { const o = JSON.parse(localStorage.getItem('shotengai_seen') || '{}'); o[k] = 1; localStorage.setItem('shotengai_seen', JSON.stringify(o)); } catch (e) {} renderGame(); }
function tabHelpHTML(k) {
  if (k === 'shop') return '';
  const t = TAB_HELP[k]; if (!t) return '';
  const n = (TABS.find(x => x[0] === k) || [])[2] || '';
  if (!seenTab(k) || G.helpOpen === k) return `<div class="tabhelp"><span>${t}</span><button onclick="G.helpOpen=null;markTab('${k}')">OK</button></div>`;
  return `<div class="tabq" onclick="G.helpOpen='${k}';renderGame()">？このタブって</div>`;
}
// 仕込みのおすすめ数（決算の「あしたの作戦」と同じ考え方。1日目は人数から目安）
function recStock(s, st) {
  const n = st.shops.filter(x => !x.bankrupt).length, h = s.hist[s.hist.length - 1];
  const nextDay = st.ph === 'day' ? st.day : st.day + 1, fin = nextDay === DAYS, ev = st.ph === 'day' ? st.ev : st.nev;
  // 値段の効き：目安より高いと減り、安いと増える（きのうの値段との差で直す）
  const pe = (p, k) => Math.exp(-1.8 * (p / Math.max(1, menu(k).ref) - 1));
  const ap = k => menu(k).appeal + 0.5 * ((s.mlv || {})[k] || 0);
  const pf = clamp(pe(s.price, s.cur) / (h && h.price ? pe(h.price, h.cur || s.cur) : 1) * (h && h.cur ? Math.exp(0.3 * (ap(s.cur) - ap(h.cur))) : 1), 0.35, 3);
  const cust = Math.round((h ? (h.cust || 0) * 0.88 : 60 * (0.45 + 0.4 * n) / (n + 1) * 1.1) * pf * (fin ? 1.5 : 1) * ((ev && ev.lam) || 1) * (isTruce(nextDay) ? 1.35 : 1) / (h && h.day && isTruce(h.day) ? 1.35 : 1));
  const cap = Math.round(((fin ? 1.3 : 1) * (0.7 + 0.1 * (s.reno - 1) + s.staff.reduce((a, c) => a + 0.12 + 0.05 * c.spd, 0))) * 60 + 21);
  const rec = Math.round(Math.min(cust, cap + 10) * 1.05);
  return {cust, rec, need:Math.max(0, rec - s.stock)};
}
function buyRec() { const s = me(), st = G.st; if (!s || !st) return; let n = recStock(s, st).need; G.tutPrice = true; while (n >= 30) { toHost({t:'act', a:'buy', n:30}); n -= 30; } if (n > 0) toHost({t:'act', a:'buy', n, exact:true}); }
function quickReady() { buyRec(); setTimeout(() => toHost({t:'ready'}), 400); if (sheetMode === 'report') closeSheet(); }
function readyHTML(s, st) {
  if (st.ph !== 'report' || s.bankrupt || st.day >= DAYS) return '';
  const done = (st.ready || []).includes(s.id);
  return ''; // 準備OKは下のバーの1つだけにする（同じボタンを何個も出さない）
  return `<button class="pbtn go ${G.tutStep === 3 ? 'pulse' : ''}" style="margin:0 0 8px" ${done ? 'disabled' : ''} onclick="toHost({t:'ready'})">${done ? '○ 準備OK（みんなを待ってる）' : `準備OK（${st.day === 0 ? '1日目を開店' : 'あしたへ'}）`}<small>${done ? '' : `全員OKか、あと${st.tl}秒で開店`}</small></button>`;
}
function recHTML(s, st) {
  if (st.ph === 'end' || s.bankrupt) return '';
  const R = recStock(s, st), when = st.ph === 'day' || st.day === 0 ? '今日' : 'あした';
  return `<div class="recbox"><div>${when}来そうなお客：<b>約${R.cust}人</b>${R.need > 0 ? ` → おすすめ：<b>あと${R.need}個</b>しこむ` : ` → 仕込みは足りてる（いま${s.stock}個）`}</div>${R.need > 0 && st.ph === 'day' ? `<button class="pbtn" style="margin:4px 0 0" onclick="buyRec()">おすすめどおり しこむ<small>あまった分は半分ムダになる</small></button>` : R.need > 0 ? '<div class="note">あまった分は半分ムダになる</div>' : ''}</div>`;
}
// いまやるといいこと（状況から1つだけ）
// 負けている理由を1行で
function whyBehind(s, L, h) {
  if (!h || !L) return '';
  const ml = menu(L.cur), mm = menu(s.cur), r = s.unit / Math.max(1, s.price);
  let why = '';
  if (h.lostQueue >= 6) why = `行列で${h.lostQueue}人が帰った。まとめ会計をこまめに押す・スタッフを雇う`;
  else if (h.lostStock >= 5) why = `作りおきが足りなくて${h.lostStock}人を逃した。次は多めに用意`;
  else if (r > 0.45) why = '値段が安すぎて、売れてももうけが少ない。＋で値上げ';
  else if (h.wasteN >= 10) why = `${h.wasteN}個あまってムダになった。用意する数を減らす`;
  else if (ml.appeal > mm.appeal) why = `1位の${L.shop}は「${ml.name}」を${yen(L.price)}で売ってる。おいしいメニューは高く売れる → メニュー開発`;
  else { const lc = (L.d || {}).cust || 0, mc = (s.d || {}).cust || 0;
    if (lc > mc * 1.25) why = `今日のお客は1位の${L.shop}が${lc}人・あなたは${mc}人。値段が高いとお客が来ない（あなた${yen(s.price)}・1位${yen(L.price)}）`;
    else if (L.price > s.price * 1.15) why = `1位の${L.shop}は${yen(L.price)}で売ってる（あなた${yen(s.price)}）。お客が来てるなら値上げのチャンス`;
    else why = '差は小さい。まとめ会計をこまめに押して、売り逃しを減らそう'; }
  return tx('負けてる理由：' + why);
}
function nextHint(s, st) {
  if (st.ph === 'end' || s.bankrupt) return '';
  const h = s.hist[s.hist.length - 1], d = s.d || {}, r = s.unit / Math.max(1, s.price);
  let m = '';
  if (s.stock === 0) m = st.ph === 'day' ? '仕込みが0個！ 下の「10個たす」を押そう（ないと1個も売れない）' : '仕込みが0個。右下のオレンジのボタンで、おすすめの数をしこんで開店できる';
  else if (st.ph === 'day' && s.stock < 6) m = `仕込みが残り${s.stock}個。品切れになる前に「10個しこむ」`;
  else if (st.ph === 'day' && d.lostQueue >= 5 && s.staff.length < 2) m = '行列で帰ってる人がいる。スタッフタブで雇うと会計が速くなる';
  else if (r > 0.45) m = '値段が安すぎて、売れてももうけが少ない。＋で値上げしよう';
  else if (st.ph === 'report' && h && h.lostStock >= 5) m = `きのうは品切れで${h.lostStock}人逃した。多めに仕込もう`;
  else if (st.ph === 'report' && h && h.wasteN >= 8) m = `きのうは${h.wasteN}個ムダにした。仕込みすぎかも`;
  else if (s.cash > 30000 && st.day >= 2 && !(G.locked && G.locked('rival'))) m = 'お金に余裕あり。まちづくりタブで出資すると、街が育って全員のお客が増える';
  else m = st.ph === 'day' ? '営業中にやることは1つ：下の「まとめ会計」が光ったら押す。あとは見てるだけでOK' : (st.day === 0 ? '仕込みができたら、下の「準備OK」で1日目を開店' : '準備ができたら、下の「準備OK」であしたへ');
  return `<div class="nexthint"><b>いまやるといいこと</b>${m}</div>`;
}
// 2号店（共同経営）のパネル
// 事件のナレーション（友だちの「ヘッダー→と思った次の瞬間→皆さんも気をつけて」の型）
function narrate(head, day) {
  const T = [['さむがり様', 'さむがり様'], ['宝くじ', '拾った宝くじ'], ['福引', '福引'], ['逆バズ', '炎上'], ['大食い団', '大食い団'], ['競り', '競り'], ['運だめし', '運だめし'], ['品切れ', '品切れ'], ['行列', '行列'], ['うわさ', 'うわさ'], ['客引き', '客引き'], ['売上勝負', '売上勝負'], ['合戦', '合戦'], ['差し入れ', '差し入れ'], ['2号店', '2号店']].find(([k]) => (head || '').includes(k));
  const t = T ? T[1] : '商店街';
  let h = 0; for (const c of (head || '') + day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const tops = ['ギリギリchopの攻防！？w', '強風を全身で浴びて登場！？w', '商店街に激震！？w', '本当に実在した！？w', '衝撃の展開！？w', 'おいwやりすぎw', '世界の謎シリーズ！ そこに一体何がある！？', 'あの大物もびっくり！？w', 'と思った次の瞬間、、なんと'];
  const ends = [`皆さんも${t}には充分気をつけてくださいね。`, `どの商店街にも、ミスター${t}は居るようですね。`, '分かった人はぜひコメント欄で教えてほしい', '言ってることは間違ってないが、やってるとこを間違えたみたいだ', `${t}は良いが、${t}落としには気をつけたいものですね。`, 'ただし、ブッチギレすぎ注意です。', '今日もultra soulな一日でしたね。', 'ただし、強風の浴びすぎには注意です。'];
  return {top:tops[h % tops.length], end:ends[(h >>> 4) % ends.length]};
}
// さむがり様くじ（決算の画面）
function curseHTML(s, st) {
  const D = st.curseDraw; if (!D || st.ph !== 'report') return '';
  const t = D.res === 'shop' ? st.shops.find(x => x.id === D.id) : null, mine = t && t.id === s.id;
  const big = D.res === 'none' ? 'だれにもつかない' : D.res === 'vanish' ? 'さむがり様が成仏！' : `${esc(t ? t.shop : '')}${D.lv >= 3 ? '（大さむがり様）' : D.lv === 2 ? '（2晩目）' : ''}`;
  const anim = G.cdShown !== st.day; G.cdShown = st.day;
  return `<div class="win" style="margin:0 0 10px"><div class="ttl">さむがり様くじ<span>あしたの取りつき先</span></div><div class="bd">
    <div class="cdcard${anim ? ' flip' : ''}${mine ? ' mine' : ''}">${big}</div>
    ${mine ? `<div class="note" style="text-align:center"><b>あなたに取りついた…</b> あしたの売上の${12 * D.lv}%を夜に持っていかれる</div>` : ''}
    <div class="cdodds">${(D.odds || []).map(([nm, p]) => `<span>${esc(nm)} ${p}%</span>`).join('')}</div>
    <div class="note">毎晩1枚だけ引く。どの店も1枚ずつで、お金持ちも貧乏も同じ確率。同じ店に続くと育つ</div>
  </div></div>`;
}
// 夜の運だめし
function betHTML(s, st) {
  if (st.ph !== 'report' || s.bankrupt || st.day < 2) return '';
  const done = s.betDay === st.day + 1, max = Math.min(BET_MAX, Math.floor(Math.max(0, s.cash) / 1000) * 1000);
  const live = st.shops.filter(x => !x.bankrupt).sort((a, b) => score(b) - score(a)), p = live.findIndex(x => x.id === s.id) + 1, mult = p === live.length && live.length >= 3 ? 4 : p > live.length / 2 ? 3 : 2;
  const amts = [2000, 10000, 20000].filter(a => a <= max); if (!amts.includes(G.betAmt)) G.betAmt = amts[0];
  if (!amts.length) return '';
  return `<div class="win" style="margin:0 0 10px"><div class="ttl">夜の運だめし（丁か半か）<span>当たり${mult}倍</span></div><div class="bd">
    <div class="note">サイコロ2つの合計が偶数なら丁、奇数なら半。一晩1回・かけられるのはみんな同じで最大¥20,000。${mult >= 3 ? '<b>下の順位なので当たりの倍率が高い！</b>' : '1位・上のほうは2倍'}</div>
    ${done ? '<div class="note">今夜はもうやった。また明日</div>' : `<div class="grid2" style="grid-template-columns:repeat(${amts.length},1fr)">${amts.map(a => `<button class="pbtn ${G.betAmt === a ? 'go' : 'sub'}" style="margin:2px 0;padding:4px 0" onclick="G.betAmt=${a};renderGame()">${yen(a)}</button>`).join('')}</div>
    <div class="grid2"><button class="pbtn" style="margin:4px 0 0" onclick="toHost({t:'act',a:'bet',side:'cho',amt:G.betAmt})">丁にかける</button><button class="pbtn" style="margin:4px 0 0" onclick="toHost({t:'act',a:'bet',side:'han',amt:G.betAmt})">半にかける</button></div>`}
  </div></div>`;
}
// お店の強化（毎晩3枚から1つ）
function perkHTML(s, st) {
  const own = Object.entries(s.perks || {}).filter(([id]) => PERKS[id]);
  const cards = st.ph !== 'end' && s.cards && s.cards.length ? s.cards : null;
  if (!cards && !own.length) return '';
  return `<div class="win" style="margin:0 0 10px"><div class="ttl">お店の強化<span>${own.reduce((a, [, v]) => a + v, 0)}個</span></div><div class="bd">
    ${cards ? `<div class="note">今夜の3枚から1つ選べる（次の決算で入れかわる）${s.rk && s.rk.p === 1 ? '。1位は値段1.6倍' : s.rk && s.rk.p > s.rk.n / 2 ? '。下の順位は安い' : ''}</div><div class="perkrow">${cards.map(id => { const U = UPSET[id], P = PERKS[id] || U, lv = (s.perks || {})[id] || 0, c = perkPrice(s, id); return `<button class="perkc${U ? ' upset' : P.rare ? ' rare' : ''}" onclick="toHost({t:'act',a:'perk',id:'${id}'})" ${s.cash < c ? 'disabled' : ''}>${U ? '<i>下剋上</i>' : ''}<b>${esc(P.name)}${lv ? ` Lv${lv + 1}` : ''}</b><small>${esc(P.text)}</small><em>${c ? yen(c) : 'タダ'}</em></button>`; }).join('')}</div>` : '<div class="note">次の決算で、新しい強化が3枚出る</div>'}
    ${own.length ? `<div class="perkown">${own.map(([id, v]) => `<span class="${PERKS[id].rare ? 'rare' : ''}">${esc(PERKS[id].name)}${v > 1 ? ' Lv' + v : ''}</span>`).join('')}</div>` : ''}
  </div></div>`;
}
function jvHTML(s, st) { return jvHTML0(s, st) + jvOutHTML(s, st); }
// よその2号店の持ち分を買う
function jvOutHTML(s, st) {
  if (st.ph !== 'day' || s.bankrupt || (st.jvs || []).some(j => j.owners[s.id])) return '';
  const rows = [];
  for (const j of st.jvs || []) {
    const ids = Object.keys(j.owners); if (ids.length < 2) continue;
    const tot = ids.reduce((a, id) => a + j.owners[id], 0);
    for (const id of ids) { const o = st.shops.find(x => x.id === +id); if (!o) continue; const price = Math.max(1000, Math.round(j.owners[id] * 2 / 1000) * 1000);
      rows.push(`<button class="pbtn sub" style="margin:2px 0" onclick="if(confirm('${esc(o.name)}の持ち分（${Math.round(j.owners[id] / tot * 100)}%）を${yen(price)}で買いたいと持ちかける？'))toHost({t:'act',a:'jvoffer',id:${j.id},o:${o.id}})">${esc(o.name)}の持ち分を買う<small>「${esc(j.shop)}」${Math.round(j.owners[id] / tot * 100)}%・${yen(price)}</small></button>`); }
  }
  return rows.length ? `<div class="note" style="margin-top:8px">よその2号店に割りこむ（相手がOKしたら入れかわる）</div><div class="grid2">${rows.join('')}</div>` : '';
}
function jvHTML0(s, st) {
  const J = (st.jvs || []).find(j => j.owners[s.id]);
  if (J) {
    const ids = Object.keys(J.owners), tot = ids.reduce((a, id) => a + J.owners[id], 0), mine = Math.round(J.owners[s.id] / tot * 100);
    const others = ids.filter(id => +id !== s.id).map(id => (st.shops.find(x => x.id === +id) || {}).name).filter(Boolean);
    const buy = others.length ? Math.round(ids.filter(id => +id !== s.id).reduce((a, id) => a + J.owners[id], 0) * 1.5 / 1000) * 1000 : 0;
    const last = J.hist[J.hist.length - 1];
    return `<div class="win" style="margin:10px 0 0"><div class="ttl">${J.collab ? 'コラボ店' : '2号店'}「${esc(J.shop)}」</div><div class="bd">
      <div style="font-size:13px">${others.length ? `${others.map(esc).join('・')}と共同経営・あなたの持ち分<b>${mine}%</b>` : '<b>ひとりじめ中</b>（持ち分100%）'}</div>
      <div class="note">今日の売上${yen(J.rev)}（${J.sold}個）・在庫${J.stock}個・店のお金${yen(J.cash)}${last ? `<br>きのうの分け前：${yen(Math.round(last.pay * mine / 100))}` : ''}<br>仕込みは店長が自動。毎日のもうけを、出したお金の割合で分けて手元に入る</div>
      <div class="stepper" style="margin-top:6px"><button class="pbtn" onclick="toHost({t:'act',a:'jvprice',id:${J.id},d:-1})">−</button><div class="v">${yen(J.price)}<small>2号店の値段（相手もいじれる）</small></div><button class="pbtn" onclick="toHost({t:'act',a:'jvprice',id:${J.id},d:1})">＋</button></div>
      ${others.length ? `<button class="pbtn" style="margin-top:6px" onclick="toHost({t:'act',a:'jvadd',id:${J.id}})" ${(J.addDay || {})[s.id] === st.day ? 'disabled' : ''}>増資する（${yen(5000)}）<small>${(J.addDay || {})[s.id] === st.day ? 'きょうはもう増資した' : '持ち分が増えて分け前も増える・1日1回'}</small></button>` : ''}
      ${J.collab ? '<div class="note">ジャンルのちがう2人のコラボ店。めずらしさでお客が寄りやすい</div>' : ''}
      ${buy ? `<button class="pbtn sub" style="margin-top:6px" onclick="if(confirm('相手の持ち分を${yen(buy)}で買い取って、2号店をひとりじめする？'))toHost({t:'act',a:'jvbuy',id:${J.id}})">乗っ取る（相手の持ち分を買い取る）<small>${yen(buy)}・相手は出したお金の1.5倍もらえる</small></button>` : ''}
    </div></div>`;
  }
  if (!(expSeasons() >= 1)) return '';
  if (st.day < 3 || (st.jvs || []).length >= 2 || s.bankrupt || st.ph === 'end') return st.day < 3 && st.ph !== 'end' ? '<div class="note" style="margin-top:8px">3日目から、だれかと組んで「2号店」を出せる</div>' : '';
  const cand = st.shops.filter(x => x.id !== s.id && !x.bankrupt && !(st.jvs || []).some(j => j.owners[x.id]));
  if (!cand.length) return '';
  return `<button class="pbtn" style="margin-top:8px;background:#ffe9a8" onclick="G.jvPick=!G.jvPick;renderGame()">2号店を出す（だれかと共同経営）<small>お互い${yen(10000)}ずつ出して、空き店舗に店を出す。もうけは山分け</small></button>
    ${G.jvPick ? (st.ph !== 'day' ? '<div class="note">誘えるのは営業中だけ</div>' : `<div class="note">だれと組む？</div><div class="grid2">${cand.map(x => `<button class="pbtn sub" style="margin:2px 0" onclick="G.jvPick=false;toHost({t:'act',a:'jvask',to:${x.id}})">${esc(x.name)}<small>${esc(x.shop)}${x.bot ? '・CPU' : ''}</small></button>`).join('')}</div>`) : ''}`;
}
function peekHTML(x, s, st) {
  const m = menu(x.cur), G0 = GENRES.find(g => g.id === x.genre) || {};
  return `<div class="win" style="margin:0"><div class="ttl"><span class="ell"><span class="chip" style="background:${x.color}"></span>${esc(x.shop)} <span style="font-size:11px">${esc(x.name)}${x.bot ? '' : ''}</span></span><span>${[...st.shops].sort((a, b) => score(b) - score(a)).findIndex(y => y.id === x.id) + 1}位</span></div><div class="bd">
    <div class="stats"><div class="st">お店<b>${G0.icon || ''}${esc(G0.name || '')}</b></div><div class="st">看板<b>${m.ic}${esc(m.name)}</b></div><div class="st">値段<b>${yen(x.price)}</b></div></div>
    <div class="stats"><div class="st">人気<b>${Math.round(x.rep * 100)}点</b></div><div class="st">今日のお客<b>${x.d ? x.d.cust : 0}人</b></div><div class="st">飾り・いいね<b>${(x.decor || []).length}個・${x.likes || 0}</b></div></div>
    <div class="note">これは${esc(x.name)}さんのお店。いいねは1日1回</div>
    ${st.ph === 'day' && (x.queue || 0) > 0 ? `<button class="pbtn${(s.rushG || 0) >= 1 ? ' go' : ''}" style="margin:0 0 6px" onclick="toHost({t:'act',a:'rush',to:${x.id}})" ${(s.rushG || 0) >= 1 ? '' : 'disabled'}>レジを手伝う（まとめ会計3人）<small>${(s.rushG || 0) >= 1 ? '応援王に数える' : 'ゲージ' + Math.round((s.rushG || 0) * 100) + '%'}</small></button>` : ''}
    <div class="grid2"><button class="pbtn pink" onclick="toHost({t:'act',a:'like',to:${x.id}})" ${(x.likedToday || []).includes(String(s.id)) ? 'disabled' : ''}>${ico('heart')}いいね</button><button class="pbtn sub" onclick="G.peek=null;setView('shop')">もどる</button></div></div></div>`;
}
const ico = (n, h) => `<img class="fi" src="assets/i_${n}.png" alt=""${h ? ` style="height:${h}px"` : ''}>`;
const dots = (n, max = 5) => '●'.repeat(Math.min(n, 9)) + '○'.repeat(Math.max(0, max - n));
function panelHTML(tab, s, st) {
  const mi = menu(s.cur), unit = s.unit, d = s.d;
  if (s.bankrupt && tab !== 'rival') return `<div class="note">倒産してしまった…。「商店街」タブでライバルの経営を見て学ぼう。</div>`;
  switch (tab) {
    case 'shop': return perkHTML(s, st) + `${st.day === 0 ? '' : (() => { const g = s.grow || 0, nx = GROW[g + 1], cur = GROW[g]; return `<div class="growbox"><b>${cur[0]}</b>${nx ? `<span>次は「${nx[0]}」まで売上あと${yen(Math.max(0, growNeed(g + 1) - (s.revTotal || 0)))}</span><div class="prog"><i style="width:${Math.round(((s.revTotal || 0) - growNeed(g)) / (growNeed(g + 1) - growNeed(g)) * 100)}%"></i></div>` : '<span>最高ランク！</span>'}</div>`; })()}<div class="stats">
        <div class="st">仕込み<b>${s.stock}個</b></div>
        <div class="st">看板<b>${mi.ic}${esc(mi.name)}</b></div>
        <div class="st">今日のお客<b>${d.cust}人</b></div></div>
      <div class="note">売れた${d.sold}個・売上${yen(d.rev)}${d.lostStock ? `・<span class="neg">品切れで${d.lostStock}人</span>` : ''}${d.lostQueue ? `・<span class="neg">行列で${d.lostQueue}人帰った</span>` : ''}</div>
      ${d.lostQueue >= 5 && st.ph === 'day' ? (d.lostQueue >= 15 ? `<div class="qchip">${Math.round(d.lostQueue / Math.max(1, d.cust) * 100)}%のお客が帰ってる！ ${s.temp !== st.day ? `<button class="pbtn" style="margin:4px 0 0;padding:5px 0;font-size:12px" onclick="toHost({t:'act',a:'temp'})">今日だけバイトを呼ぶ（¥3,000・行列が速く進む）</button>` : '<b>バイト中</b>'} <span style="text-decoration:underline;cursor:pointer" onclick="curTab='staff';renderGame()">ずっと雇うならスタッフ ›</span>${(s.eq || 0) < EQ_MAX ? `・<span style="text-decoration:underline;cursor:pointer" onclick="toHost({t:'act',a:'eq'})">設備を強くする（${yen(eqCost(s))}）</span>` : ''}</div>` : `<div class="note" style="margin:2px 0;color:#c0392b">行列で帰ってる → ${s.temp !== st.day ? `<span style="text-decoration:underline;cursor:pointer" onclick="toHost({t:'act',a:'temp'})">今日だけバイト（¥3,000）</span>・` : ''}<span style="text-decoration:underline;cursor:pointer" onclick="curTab='staff';renderGame()">スタッフ</span></div>`) : ''}
      <div class="stepper qdup"><button class="pbtn ${G.tutStep === 1 ? 'pulse' : ''}" data-a="pdown">−</button>
        <div class="v">${yen(s.price)}<small>${(() => { const r = Math.round(unit / s.price * 100); return `1個売るともうけ+${yen(s.price - unit)}（原価率${r}%・${r > 35 ? '値段が安すぎ' : r < 25 ? '強気の値段' : 'ちょうどいい'}）`; })()}</small></div>
        <button class="pbtn ${G.tutStep === 1 ? 'pulse' : ''}" data-a="pup">＋</button></div>
      ${st.ph === 'report' && st.day < DAYS && !(NOV() && st.day < 3) ? (s.specialDay === st.day + 1 ? `<div class="note" style="color:#e8692a">あしたは「${esc(menu(s.cur).name)}」の限定版（1日だけおいしさ+1.5）</div>` : `<button class="pbtn sub" style="margin:6px 0 0" onclick="toHost({t:'act',a:'special'})">あしたの限定メニューにする<small>${yen(specialCost(st.day + 1))}・1日だけおいしさ+1.5（毎日使える）</small></button>`) : ''}${recHTML(s, st)}<div class="grid2 qdup" style="margin-top:6px">
        <button class="pbtn" data-a="buy10">10個しこむ<small>−${yen(unit * 10)}</small></button>
        <button class="pbtn" data-a="buy30">30個しこむ<small>−${yen(Math.round(unit * 27))}（1割引）</small></button></div>
      ${NOV() && (st.ph === 'report' ? st.day + 1 : st.day) < 4 ? '<div class="note" style="margin-top:8px">チラシ広告・店を広げる・飾りは4日目から出てくる</div>' : `<div class="grid2" style="margin-top:8px">
        <button class="pbtn sub" data-a="ad">チラシ広告<small>${yen(AD_COST)}・今日あと${3 - s.ad}回</small></button>
        <button class="pbtn sub" data-a="reno">店を広げる<small>${s.reno >= 5 ? 'これ以上は広げられない' : `${yen(s.reno === 1 ? 5000 : 10000 * s.reno)}→席が増えて速くさばける`}</small></button></div>
      ${(s.eq || 0) < EQ_MAX ? `<button class="pbtn sub" onclick="toHost({t:'act',a:'eq'})">設備を強くする Lv${s.eq || 0}→${(s.eq || 0) + 1}<small>${yen(eqCost(s))}・会計が速くなり、行列も長く待ってもらえる</small></button>` : ''}
      <button class="pbtn pink" data-a="decorsheet">お店を飾る<small>飾ったものは次の期にも残る（いま${(s.decor || []).length}個）</small></button>`}
      ${s.fxU ? `<div class="note" style="margin-top:6px;color:${s.fxU > 0 ? '#2f8a3a' : '#e05a4f'}">${s.fxU > 0 ? '客引きが効いてる！' : 'ほかの店に客引きされてる…'}</div>` : ''}${jvHTML(s, st)}`;
    case 'menu': return (s.dev
        ? `<div class="mcard on"><div class="e bowl" style="font-size:28px"></div><div class="r"><b>開発中…</b><div class="prog"><i style="width:${Math.round((1 - s.dev.t / DEV_SEC) * 100)}%"></i></div></div></div>`
        : GP(s.genre).sp ? (() => { const left = GP(s.genre).sp.filter(k => !s.menus.includes(k)).length; return left ? `<button class="pbtn go" style="margin-top:0" onclick="toHost({t:'act',a:'dev',x:'wheat',y:'egg'})">新メニューを開発<small>${GP(s.genre).name}の新メニュー・あと${left}品・−${yen(DEV_COST)}</small></button>` : (URA[s.genre] && !s.menus.includes(URA[s.genre]) ? `<div class="note">ふつうのメニューは全部そろった。<b>人気${Math.round(0.62 * 100)}点以上</b>で4日目をむかえると、常連さんが何かを教えてくれる…（いま${Math.round(s.rep * 100)}点）</div>` : '<div class="note">メニューは全部そろった。下の「磨く」でおいしくできる</div>'); })()
        : `<button class="pbtn go" data-a="dev" style="margin-top:0">新メニューを開発<small>材料を2つえらぶ・−${yen(DEV_COST)}</small></button>`) +
      `<div class="note" style="margin-top:8px">タップで看板メニューを切りかえ　図鑑 ${st.zukan.filter(k => !k.startsWith('start')).length}/${ZUKAN_TOTAL}</div>` +
      s.menus.map(menu).map(m => `<div class="mcard ${m.key === s.cur ? 'on' : ''}" data-k="${m.key}"><div class="e">${m.ic}</div><div class="r"><b>${esc(m.name)}</b>${m.key === s.cur ? '　<span style="color:#f08a3c">販売中</span>' : ''}${catOf(m.key) === trendNow(st) ? '<span class="mbadge tr">流行</span>' : ''}${(() => { const f = mktOf(st.ph === 'day' ? st.mkt : st.nmkt, m.key); return f < 0.95 ? '<span class="mbadge sh">安</span>' : f > 1.05 ? '<span class="mbadge hi">高</span>' : ''; })()}${shunNow(st) && m.key.split('+').includes(shunNow(st)) ? '<span class="mbadge sh">旬</span>' : ''}${/_ura$/.test(m.key) ? '<span class="mbadge ura">裏</span>' : ''}${m.key.split('+').length === 3 ? '<span class="mbadge ura">かくし</span>' : ''}<br>おいしさ ${'★'.repeat(Math.min(11, m.appeal))}${m.key === s.cur && tired(s) > 0 ? `<span class="neg">（${s.streak}日連続で飽きられ中）</span>` : m.key === s.cur && (s.streak || 0) >= 3 ? '<span class="note">（3日連続。そろそろ飽きられる）</span>' : ''}<br>原価${yen(m.cost)}・目安${yen(m.ref)}${((s.mlv || {})[m.key] || 0) ? `・<b>Lv${s.mlv[m.key]}</b>` : ''}</div>${((s.mlv || {})[m.key] || 0) < MLV_MAX ? `<button class="pbtn sub mpol" onclick="event.stopPropagation();toHost({t:'act',a:'polish',k:'${m.key}'})">磨く<small>おいしさ+1<br>${yen(polishCost(s, m.key))}</small></button>` : '<span class="note">極めた</span>'}</div>`).join('');
    case 'staff': {
      const card = (c, i, mine) => `<div class="mcard"><div class="e"><img src="assets/i_staff.png" style="height:34px;${mine ? '' : 'opacity:.6'}" alt=""></div><div class="r"><b>${esc(c.name)}</b> Lv${c.lv}<br>接客 ${dots(c.spd)}<br>料理 ${dots(c.cook)}<br>毎日 <span class="neg">−${yen(c.wage)}</span>（日給）</div>
        <button class="pbtn ${mine ? 'sub' : ''}" style="width:74px;margin:0;padding:9px 0;font-size:13px" data-a="${mine ? 'fire' : 'hire'}" data-i="${i}">${mine ? 'さよなら' : '雇う'}</button></div>`;
      return `<div class="note">接客が高い→たくさんさばける。料理が高い→おいしくなる。働くとレベルが上がる。</div>
        <div style="margin-top:8px">いまのスタッフ ${s.staff.length}/${staffCap(s)}${s.reno < 5 && s.staff.length >= staffCap(s) ? '<span class="note">（お店を広げると増やせる）</span>' : ''}</div>${s.staff.map((c, i) => card(c, i, true)).join('') || '<div class="note">店主ひとりで営業中</div>'}
        <div style="margin-top:12px">応募してきた人<span class="note">（毎日入れかわる）</span></div>${s.cands.map((c, i) => card(c, i, false)).join('') || '<div class="note">いまはいない</div>'}`;
    }
    case 'ad': return `<div class="grid2">
        <button class="pbtn" data-a="ad">チラシ広告<small>${yen(AD_COST)}・今日あと${3 - s.ad}回</small></button>
        <button class="pbtn" data-a="reno">店を広げる<small>${s.reno >= 5 ? 'これ以上は広げられない' : `${yen(s.reno === 1 ? 5000 : 10000 * s.reno)}→席が増えて速くさばける`}</small></button></div>
      <div class="note" style="margin-top:8px">広げるたびに席が増えて、お客をさばく速さが上がり、行列も長く待ってもらえる（テーブル席→カウンター席→テラス席→2階席）。いま：${EXPAND[s.reno] || 'ふつうの店'}</div>
      <div class="win" style="margin:12px 0 0"><div class="ttl">商店街まつり（みんなで協力）</div><div class="bd">
        <div class="prog"><i style="width:${Math.min(100, st.fest.pool / st.fest.target * 100)}%"></i></div>
        <div class="note" style="margin-top:4px">${yen(st.fest.pool)} / ${yen(st.fest.target)}　${st.fest.ready ? '集まった！ 次の日開催' : st.fest.active ? '開催中！ 客1.6倍' : '集まると次の日のお客が全員1.6倍'}<br>あなたの協賛：${yen(s.festPaid)}</div>
        <button class="pbtn" data-a="fest">${yen(FEST_UNIT)} 協賛する</button></div></div>`;
    case 'bank': return `<div class="note" style="margin:0 0 6px">お店の価値 <b>${yen(s.shopVal || 0)}</b>：設備・磨く・広げる・開発に使ったお金の一部。順位のもうけに入る</div><div class="stats"><div class="st">手元<b>${yen(s.cash)}</b></div><div class="st">借金<b>${yen(s.debt)}</b></div><div class="st">資産<b>${yen(assets(s))}</b></div></div>
      <div class="grid2" style="margin-top:8px"><button class="pbtn" data-a="loan">借りる<small>${yen(LOAN)}・利息5%/日</small></button><button class="pbtn sub" data-a="repay">返す<small>${s.debt ? yen(Math.min(LOAN, s.debt)) : '借金なし'}</small></button></div>
      ${(() => { const H = s.hist; if (!H.length) return ''; const rev = H.reduce((a, h) => a + h.rev, 0) || 1; const cogs = H.reduce((a, h) => a + h.cogs + h.waste, 0), wage = H.reduce((a, h) => a + h.wage, 0), rent = H.reduce((a, h) => a + h.rent, 0);
        const row = (n, v, g) => `<tr><td>${n}</td><td>${Math.round(v / rev * 100)}%</td><td>${g}</td></tr>`;
        return `<div style="margin-top:12px">本物のお店とくらべる（ここまでの合計）</div><table><tr><th></th><th>あなた</th><th>実際の飲食店の目安</th></tr>${row('原価率（材料＋廃棄）', cogs, '28〜35%')}${row('人件費率', wage, '25〜30%')}${row('家賃の割合', rent, '10%前後')}</table><div class="note">原価＋人件費（FL比率）は60%以下が目安。ゲームは少し甘め。</div>`; })()}
      <div style="margin-top:12px">決算（毎日の成績）</div>${bookTable(s)}`;
    case 'friends': {
      const others = st.shops.filter(x => x.id !== s.id);
      const left = 3 - (s.teaseUsed || 0);
      const rk = [...st.shops].sort((a, b) => score(b) - score(a));
      const rankOfId = id => rk.findIndex(x => x.id === id) + 1;
      const lastDay = st.day === DAYS || (st.ph === 'report' && st.day === DAYS - 1);
      // 全員を1画面に：1人＝名前の行＋ボタン1列（ちょっかい5つ＋のぞく）
      return `<div class="frtop"><span>ちょっかい・おたすけ <b>あと${left}回</b>（1日3回）</span><button class="frq" onclick="G.frHelp=!G.frHelp;renderGame()">${G.frHelp ? 'とじる' : '？せつめい'}</button></div>${lastDay ? '<div class="frlast">最終日は包囲網：1位の店へのちょっかいが半額</div>' : ''}` +
        (teamLine(st, s) ? `<div class="frteam">${teamLine(st, s)}</div>` : '') + (st.curse && st.curse.on === s.id ? `<div class="frteam" style="background:#dfe6f2">さむがり様が取りついてる！ 今夜、きょうの売上の${12 * st.curse.lv}%を持っていく。次はどこに行くかは夜のくじしだい（どの店も同じ確率）</div>` : '') + (G.frHelp ? `<div class="frhelp">${Object.values(TEASES).map(T => `<div><b>${T.name}</b> ${T.cost ? yen(T.cost) : '無料'}：${esc(T.text)}</div>`).join('')}<div><b>のぞく</b>：相手のお店の中を見る</div></div>` : '') +
        others.map(x => `<div class="frrow"><div class="frhd"><span class="chip" style="background:${x.color}"></span>${sideTag(st, s, x)}${st.curse && st.curse.on === x.id ? `<span class="sidetag" style="background:#5a6b8a">さむがり様${st.curse.lv >= 3 ? '（大）' : ''}</span>` : ''}<b class="ell">${esc(x.shop)}</b><span class="frinfo">${rankOfId(x.id)}位・${yen(x.price)}・今日${x.d.sold}個${x.stock === 0 ? '・<span class="neg">品切れ</span>' : ''}${x.queue >= 5 ? '・行列' + x.queue : ''}</span><button class="frlike" data-a="like" data-to="${x.id}" ${(x.likedToday || []).includes(String(s.id)) ? 'disabled' : ''}>いいね${x.likes || 0}</button></div>
          <div class="frbtns">${Object.entries(TEASES).map(([k, T]) => `<button class="${T.bad ? 'bad' : ''}" data-a="tease" data-k2="${k}" data-to="${x.id}" ${left <= 0 || x.bankrupt || (T.bad && sameSide(st, s, x)) ? 'disabled' : ''}>${T.name}<small>${T.cost ? yen(teaseCost(T, s, st.shops, x, st.day === DAYS)) : '無料'}</small></button>`).join('')}<button data-a="peek" data-to="${x.id}">のぞく<small>お店</small></button></div></div>`).join('');
    }
    case 'rival': {
      const rk = [...st.shops].sort((a, b) => score(b) - score(a));
      const sg = stageOf2(st.act), stg = sg.cur;
      const pct = sg.next ? Math.round((st.act - stg[0]) / (sg.next[0] - stg[0]) * 100) : 100;
      const P = PROJECTS[st.proj.i];
      const byList = P ? Object.entries(st.proj.by).map(([id, v]) => [st.shops.find(x => x.id === +id), v]).filter(x => x[0]).sort((a, b) => b[1] - a[1]) : [];
      const F = st.inv.f ? FACILITIES.find(x => x.id === st.inv.f) : null;
      const invBy = Object.entries(st.inv.by).map(([id, v]) => [st.shops.find(x => x.id === +id), v]).filter(x => x[0]);
      const facWin = st.empty ? `<div class="win" style="margin:0 0 10px"><div class="ttl">空き店舗にお店を呼ぶ<span>空き ${st.empty}軒</span></div><div class="bd">
          ${F ? `<div class="note">いま呼んでる：<b>${F.icon}${F.name}</b>　${F.text}</div><div class="prog"><i style="width:${Math.min(100, st.inv.pool / st.invCost * 100)}%"></i></div><div class="note">${yen(st.inv.pool)} / ${yen(st.invCost)}　${invBy.map(([x, v]) => `<span class="chip" style="background:${x.color}"></span>${esc(x.shop)} ${yen(v)}`).join('　')}</div><button class="pbtn go" data-a="invite" data-f="${F.id}">${yen(INVEST)} 出す</button>`
            : `<div class="note">シャッターの空き店舗に、新しいお店を呼べる。来たお店で商店街が変わる。</div>` + FACILITIES.filter(x => !Object.values(st.street.fac).includes(x.id)).map(x => `<div class="mcard" data-a="invite" data-f="${x.id}"><div class="e">${x.icon}</div><div class="r"><b>${x.name}</b>　${yen(x.cost)}〜<br>${x.text}</div></div>`).join('')}
        </div></div>` : '';
      const O = st.order;
      const orderWin = O ? `<div class="win" style="margin:0 0 10px;border-color:#e05a4f"><div class="ttl" style="background:#ffb08a">大口注文：${O.icon}${esc(O.name)}<span>${O.done ? '完了！' : '今日中'}</span></div><div class="bd">
          <div class="prog"><i style="width:${Math.min(100, O.got / O.need * 100)}%"></i></div>
          <div style="display:flex;gap:6px;margin:4px 0">${O.parts.map(p => `<div class="st" style="flex:1;${p.c === catOf(s.cur) ? 'border-color:#f08a3c;background:#fff1c4' : ''}">${p.c}系<b>${p.got}/${p.need}</b></div>`).join('')}</div>
          <div class="note">あなたの看板は<b>${catOf(s.cur)}系</b>。自分の系統の分を10個ずつ納品（1個${yen(O.pay)}）。全部そろうと参加した店に+¥4,000＆人気アップ、街も育つ。<b>誰がどの系統を出すか相談しよう</b><br>${Object.entries(O.by).map(([id, v]) => { const x = st.shops.find(y => y.id === +id); return x ? `<span class="chip" style="background:${x.color}"></span>${esc(x.shop)} ${v}個` : ''; }).join('　') || 'まだ誰も納品してない'}</div>
          ${O.done ? '' : `<button class="pbtn go" data-a="deliver">仕込みを10個納品する<small>自分の系統+${yen(O.pay * 10)}／助っ人+${yen(O.pay * 4)}・いまの仕込み ${me().stock}個</small></button><div style="display:flex;gap:6px;margin-top:6px">${O.parts.filter(p => p.got < p.need).map(p => `<button class="pbtn sub" style="margin:0;padding:5px 0;font-size:12px" data-a="sos" data-c="${p.c}">🆘 ${p.c}系たりない</button>`).join('')}</div>`}</div></div>` : '';
      const deco = st.deco || {}, nDeco = Object.keys(deco).length, sps = decoSpots(deco).map(x => x.id), cnt = decoCount(deco);
      const decoWin = `<div class="win" style="margin:0 0 10px"><div class="ttl">通りを飾る（みんなの商店街に残る）<span>${nDeco}/${DECO_SLOTS.length}</span></div><div class="bd">
        <div class="note" style="margin:0 0 4px">置いた飾りはマップに出て、次の試合にも残る。1つでみんなのお客+1%。組み合わせで名所（+3%）。払ったお金の半分はもうけに残る</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px">${DECO.map(D => `<button class="pbtn sub" style="margin:0;padding:4px 2px;font-size:12px" ${nDeco >= DECO_SLOTS.length || s.cash < D.cost ? 'disabled' : ''} onclick="toHost({t:'act',a:'deco',id:'${D.id}'})"><img src="assets/${D.id}.png" style="height:26px;display:block;margin:0 auto" alt="">${esc(D.name)}<small>${yen(D.cost)}</small></button>`).join('')}</div>
        <div class="note" style="margin:6px 0 0">名所 ${sps.length}/${DECO_SPOTS.length}：${DECO_SPOTS.map(sp => sps.includes(sp.id) ? `<b>${esc(sp.name)}</b>` : `？？？`).join('・')}${(() => { const nx = DECO_SPOTS.find(sp => !sps.includes(sp.id)); return nx ? `<br>ヒント：${esc(nx.hint)}` : ''; })()}</div></div></div>`;
      return orderWin + decoWin + `        ${P ? `<div class="win" style="margin:0 0 10px"><div class="ttl">いまのプロジェクト：${P.icon}${P.name}</div><div class="bd">
          <div class="note">${P.text}</div>
          <div class="prog"><i style="width:${Math.min(100, st.proj.pool / (st.proj.cost || P.cost) * 100)}%"></i></div>
          <div class="note">${yen(st.proj.pool)} / ${yen(st.proj.cost || P.cost)}</div>
          <div class="note">${byList.length ? '出してくれた人：' + byList.map(([x, v]) => `<span class="chip" style="background:${x.color}"></span>${esc(x.shop)} ${yen(v)}`).join('　') : 'まだ誰も出してない。最初の1人になろう'}</div>
          <button class="pbtn go" data-a="invest">${yen(INVEST)} 出資する<small>手元 ${yen(me().cash)}</small></button><div class="note" style="margin-top:4px"><b>出資のごほうび</b>：出したお金は順位のもうけから引かれない。さらに、出した回数だけ<b>あなたの店にお客が寄る</b>（1回ごとに約+6%・10回まで。いま${me().spon || 0}回）</div></div></div>` : `<div class="note">プロジェクトは全部完成した！</div>`}
        ${facWin}
<div class="win" style="margin:0 0 10px"><div class="ttl">${stg[2]} ${stg[1]}<span>第${st.street.season}期・活性度 ${st.act}</span></div><div class="bd">
          <div class="prog"><i style="width:${pct}%"></i></div>
          <div class="note">${sg.next ? `次は「${sg.next[2]} ${sg.next[1]}」（活性度${sg.next[0]}）` : '最高ランク！'}<br>売上・プロジェクト・呼んだお店で上がる。<b>商店街は保存されて、次に遊ぶときも続きから</b>。</div></div></div>
        <div class="note">建てたもの：${PROJECTS.map(x => st.built.includes(x.id) ? `${x.icon}${x.name}` : `<span style="opacity:.35">${x.icon}${x.name}</span>`).join('　')}${st.live ? '<br>今日はステージでライブ中！' : ''}</div>
        <div class="win" style="margin:10px 0 0"><div class="ttl">商店街まつり</div><div class="bd">
          <div class="prog"><i style="width:${Math.min(100, st.fest.pool / st.fest.target * 100)}%"></i></div>
          <div class="note">${yen(st.fest.pool)} / ${yen(st.fest.target)}　${st.fest.ready ? '集まった！ 次の日開催' : st.fest.active ? '開催中！ 客1.6倍' : '集まると次の日のお客が全員1.6倍'}</div>
          <button class="pbtn" data-a="fest">${yen(FEST_UNIT)} 協賛する</button></div></div>`;
    }
  }
  return '';
}
const face = x => `<img src="assets/${x.avatar || 's1'}.png" style="height:26px;vertical-align:middle;image-rendering:auto">`;
function bookTable(s) {
  if (!s.hist.length) return '<div class="note">1日目が終わると、ここに毎日の決算がたまる</div>';
  const rows = [['売上', 'rev'], ['売上原価', 'cogs', -1], ['廃棄ロス', 'waste', -1], ['粗利', 'gross', 0, 1], ['家賃', 'rent', -1], ['人件費', 'wage', -1], ['広告費', 'ad', -1], ['まつり協賛', 'fest', -1], ['商店街への出資', 'proj', -1], ['営業利益', 'op', 0, 1], ['支払利息', 'interest', -1], ['賞金', 'gp'], ['純利益', 'net', 0, 1]];
  const hs = s.hist.slice(-3);
  return `<table><tr><th></th>${hs.map(h => `<th>${h.day}日目</th>`).join('')}</tr>` +
    rows.map(([n, k, sg, sum]) => `<tr class="${sum ? 'sum' : ''}"><td>${n}</td>${hs.map(h => { const v = h[k] * (sg === -1 ? -1 : 1); return `<td class="${sum ? (v < 0 ? 'neg' : 'pos') : ''}">${v ? yen(v) : '-'}</td>`; }).join('')}</tr>`).join('') +
    `<tr><td>手元の現金</td>${hs.map(h => `<td>${yen(h.cash)}</td>`).join('')}</tr></table>
    <div class="note" style="margin-top:6px">※改装・開発の代金は「投資」なので利益には入らない（でも現金は減る）</div>`;
}
$('#orderbar').addEventListener('click', e => { const ch = e.target.closest('[data-a="cheer"]'); if (ch) { toHost({t:'act', a:'cheer', to:+ch.dataset.to}); G.cheered = G.st.day; return; } if (e.target.closest('[data-a="deliver"]')) { toHost({t:'act', a:'deliver'}); return; } G.orderOpen = !G.orderOpen; renderGame(); });
$('#roomWrap').appendChild($('#tut'));
$('#tut').addEventListener('click', e => { if (e.target.closest('[data-bid]')) { toHost({t:'act', a:'bid'}); return; } if (e.target.closest('[data-raid]')) { toHost({t:'act', a:'raid'}); return; } if (G.tutStep === 1 || G.tutStep === 2) { const b = document.querySelector('#panel .pulse'); if (b) b.scrollIntoView({behavior:'smooth', block:'center'}); } const ch = e.target.closest('[data-ch]'); if (ch && G.choice) { toHost({t:'act', a:'choice', k:G.choice.k, yes:ch.dataset.ch === '1'}); G.choice = null; renderGame(); return; } if (e.target.closest('[data-rev]') && G.revenge) { toHost({t:'act', a:'tease', k:'lure', to:G.revenge.to}); G.revenge = null; renderGame(); } });
$('#viewbar').addEventListener('click', e => { const b = e.target.closest('.vb'); if (!b || !b.dataset.v) return; if (b.dataset.v === 'photo') { snapShop(); return; } if (b.dataset.v === 'back') { G.peek = null; setView('shop'); return; }
  if (b.dataset.v === 'like') { toHost({t:'act', a:'like', to:G.peek}); return; } G.peek = null; setView(b.dataset.v); });
$('#room').addEventListener('click', e => {
  if (!G.st) return;
  const r = $('#room').getBoundingClientRect(); const x = (e.clientX - r.left) * LW / r.width, y = (e.clientY - r.top) * LH / r.height;
  if (G.view === 'shop' && !G.placing && G.st.ph === 'day') { let best = null, bd = 1e9; for (const a of agents) { const [ax, ay] = iso(a.x, a.y); const d = (ax - x) ** 2 + (ay - 12 - y) ** 2; if (d < bd) { bd = d; best = a; } } if (best && bd < 16 * 16) { showCust(best); return; } }
  if (G.placing && G.view === 'shop' && !G.peek) { let bi = -1, bd = 1e9; DECOR_SLOTS.forEach(([gx, gy], i) => { const [px, py] = iso(gx, gy); const d = (px - x) ** 2 + (py - 8 - y) ** 2; if (d < bd) { bd = d; bi = i; } }); if (bi >= 0 && bd < 30 * 30) { toHost({t:'act', a:'decormove', id:G.placing, slot:bi}); toast('ここに置いたぜー！'); G.placing = null; renderGame(); } return; }
  if (G.view !== 'map') return;
  const i = G.st.shops.findIndex(s => s.id === G.myShop); if (i < 0) return;
  const [lx, ly] = mp(MAP.lots[PLAYER_LOTS[i]]);
  if (Math.abs(x - lx) < 22 && y > ly - 50 && y < ly + 12) setView('shop');
});
$('#quick').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; if (b.dataset.q === 'endres') { openSheet('end'); return; } if (b.dataset.q === 'again') { toHost({t:'again'}); return; } if (b.dataset.q === 'home') { goHome(G.isHost ? '部屋を閉じてホームにもどる？' : ''); return; } if (b.dataset.q === 'rec') { buyRec(); return; } if (b.dataset.q === 'pref') { const s = me(); if (s && s.price !== refPrice(s.cur)) toHost({t:'act', a:'pref'}); return; } if (b.dataset.q === 'readynow') { if (NOV()) quickReady(); else toHost({t:'ready'}); return; } if (b.dataset.q === 'ready') { const s = me(); if (s && recStock(s, G.st).need > 0) quickReady(); else toHost({t:'ready'}); return; } const m = {pdown:{a:'price', d:-1}, pup:{a:'price', d:1}, buy10:{a:'buy', n:10}, buy30:{a:'buy', n:30}, rush:{a:'rush'}}[b.dataset.q]; if (m) { G.tutPrice = true; toHost(Object.assign({t:'act'}, m)); } });
$('#dayl').addEventListener('click', () => { const st = G.st; if (st) toast(`${DAYS}日勝負：いちばんもうけた店が優勝。${st.day ? `いま${st.day}日目、あと${DAYS - st.day}日` : 'もうすぐ1日目'}`); });
$('#hudRow2').addEventListener('click', e => { if (e.target.closest('#evline')) { const st = G.st, ev = st && (st.ph === 'day' ? st.ev : st.nev); if (ev) toast(`${ev.name}：${ev.text}${trendNow(st) ? `　流行は「${trendNow(st)}」：そのメニューにお客が寄る` : ''}${shunNow(st) ? `　旬は「${ING_N[shunNow(st)]}」：使うメニューは原価−25%・おいしさ+1` : ''}`); return; } toast('人気：高いほどお客が来る。おいしくて安いと上がって、品切れや行列で帰らせると下がる'); });
$('#tabs').addEventListener('click', e => { const t = e.target.closest('.tb'); if (!t) return; if (G.locked && G.locked(t.dataset.t)) { const u = unlockDays() || {}; return toast(`「${(TABS.find(x => x[0] === t.dataset.t) || [])[2] || ''}」は${u[t.dataset.t] || 2}日目から使える`); } if (G.tutStep && G.tutStep < 3 && t.dataset.t !== 'shop') return toast('まず右下のオレンジのボタンを押してね。開店したらほかのタブも使える'); curTab = t.dataset.t; renderGame(); });
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-k]'); if (!b) return;
  if (navigator.vibrate) navigator.vibrate(8);
  if (b.dataset.k) { toHost({t:'act', a:'menu', k:b.dataset.k}); return; }
  const a = b.dataset.a;
  const map = {buy10:{a:'buy', n:10}, buy30:{a:'buy', n:30}, pdown:{a:'price', d:-1}, pup:{a:'price', d:1}, ad:{a:'ad'}, reno:{a:'reno'}, fest:{a:'fest'}, deliver:{a:'deliver'}, invest:{a:'invest'}, invite:{a:'invite', f:b.dataset.f}, loan:{a:'loan'}, repay:{a:'repay'},
    hire:{a:'hire', i:+b.dataset.i}, fire:{a:'fire', i:+b.dataset.i}, tease:{a:'tease', k:b.dataset.k2, to:+b.dataset.to}, like:{a:'like', to:+b.dataset.to}, sos:{a:'sos', c:b.dataset.c}};
  if (a === 'peek') { G.peek = +b.dataset.to; $('#cook').classList.remove('on'); setView('shop'); scrollTo(0, 0); return; }
  if (a === 'dev') { openSheet('dev'); return; }
  if (a === 'decorsheet') { openSheet('decor'); return; }
  if ((a === 'buy10' || a === 'buy30') && !G.tutPrice) G.tutPrice = true;
  if (a === 'pdown' || a === 'pup') G.tutPrice = true;
  if (!map[a]) return;
  if (G.st.ph !== 'day' && G.st.ph !== 'report') return toast('いまは操作できん！仮眠中');
  toHost({t:'act', ...map[a]});
});

// ===== ポップアップ（決算・開発・授賞式） =====
let sheetMode = null, devPick = [], devWas = false;
function openSheet(mode) { G.foldOpen = false; if ($('#cele').classList.contains('on')) { $('#cele').classList.remove('on'); clearTimeout(celeT); celeQ.unshift([$('#celeBig').textContent, $('#celeIcon').innerHTML.startsWith('<img') ? $('#celeIcon').innerHTML : $('#celeIcon').textContent, $('#celeMsg').textContent, Date.now()]); } sheetMode = mode; devPick = []; $('#sheet').classList.add('on'); renderSheet(); $('#sheet').scrollTop = 0; }
function closeSheet() { if ((sheetMode === 'report') && G.st && G.st.ph === 'report') toHost({t:'seen'}); sheetMode = null; $('#sheet').classList.remove('on'); flushCele(); }
const W = (title, body, cls = '') => `<div class="win ${cls}"><div class="ttl">${title}</div><div class="bd">${body}</div></div>`;
function renderSheet() {
  const st = G.st, s = me(); if (!s || !sheetMode) return;
  const out = h => setHTML($('#sheetIn'), h);
  const closeBtn = `<div style="padding:0 10px"><button class="pbtn sub" onclick="closeSheet()">とじる</button></div>`;
  if (sheetMode === 'dev') {
    if (s.dev) { devWas = true; out(W('メニュー開発', `<div class="bowl"></div><div style="text-align:center">まぜまぜ中… あと${s.dev.t}秒</div><div class="prog"><i style="width:${Math.round((1 - s.dev.t / DEV_SEC) * 100)}%"></i></div><div class="note" style="text-align:center;margin-top:6px">何ができるかはお楽しみ</div>`) + closeBtn); return; }
    if (devWas) { devWas = false; closeSheet(); return; }
    out(W('メニュー開発', `<div class="note">料理のお店は、材料2つならどの組み合わせでも何かできる。3つえらぶと…？（むずかしい）${yen(DEV_COST)}・${DEV_SEC}秒。見つけたレシピは自分だけのもの。</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px">${ING.map(g => `<button class="pbtn ing ${devPick.includes(g[0]) ? 'on' : ''}" style="margin:0" onclick="devToggle('${g[0]}')">${g[2]}<small>${g[1]}</small></button>`).join('')}</div>
      <button class="pbtn go" ${devPick.length >= 2 ? '' : 'disabled'} onclick="devGo()">${devPick.length === 3 ? 'この3つで開発する（むずかしい）' : 'この2つで開発する'}</button>
      <div class="note" style="margin-top:8px">いまのメニュー：${s.menus.map(k => menu(k).ic + menu(k).name).join('、')}</div>`) + closeBtn);
    return;
  }
  if (sheetMode === 'photo') {
    const al = G.album || [];
    out(W('お店の写真', (G.photo ? `<img src="${G.photo}" style="width:100%;border-radius:10px;border:3px solid #f4a7b9"><div class="note" style="text-align:center">長押しで保存できる</div><button class="pbtn go" onclick="sharePhoto()">LINEなどに送る</button>` : '') + (al.length ? `<div class="note" style="margin-top:8px">営業中に撮った写真（お客あり）</div><div style="display:flex;gap:4px;flex-wrap:wrap">${al.map((u, i) => `<img src="${u}" onclick="G.photo=G.album[${i}];renderSheet()" style="width:31%;border-radius:6px;border:2px solid ${u === G.photo ? '#f08a3c' : '#d8c6a0'}">`).join('')}</div>` : '<div class="note" style="margin-top:8px">営業中に「写真」を押すと、お客ごとパシャッと撮れる</div>') + `<button class="pbtn sub" style="margin-top:6px" onclick="G.photo=capShop(true);renderSheet()">いまの店を撮る（お客なし）</button>`) + closeBtn); return;
  }
  if (sheetMode === 'decor') {
    out(W('お店を飾る', `<div class="note">買った飾りは店内に置かれて、<b>次の期にも残る</b>。かわいさが上がると、お客が少し増えて毎日人気も上がる。</div>` +
      `<div class="win" style="margin:8px 0"><div class="ttl">飾りのコンボ図鑑 ${(s.combos || []).length}/${COMBOS.length}</div><div class="bd note">${COMBOS.map(c => (s.combos || []).includes(c.id) ? `○ <b>${c.name}</b>：${c.text}` : '？？？（2つの飾りの組み合わせ）').join('<br>')}</div></div>` +
      DECOR.filter(D => !D.gold || (s.decor || []).includes(D.id)).map(D => { const has = (s.decor || []).includes(D.id); return `<div class="mcard ${has ? 'on' : ''}"><div class="e"><img src="${D.gold && ART.img[D.id] ? ART.img[D.id].src : `assets/${D.id}.png`}" style="width:40px;height:40px;object-fit:contain"></div><div class="r"><b>${D.name}</b><br><span style="color:#f08a3c">かわいさ+${D.cute}</span>　${D.text}</div>${has ? (D.id === 'd_rug' ? '<div style="font-size:12px;color:#f08a3c">飾ってる</div>' : `<button class="pbtn sub" style="width:78px;margin:0;padding:8px 0;font-size:12px" onclick="G.placing='${D.id}';closeSheet();G.peek=null;setView('shop');scrollTo(0,0);toast('店の中の○をタップして置く場所を決めて')">置く場所</button>`) : `<button class="pbtn" style="width:78px;margin:0;padding:8px 0;font-size:13px" onclick="toHost({t:'act',a:'decor',id:'${D.id}'})">${yen(D.cost)}</button>`}</div>`; }).join('')) +
      `<div style="padding:0 10px 20px"><button class="pbtn sub" onclick="closeSheet()">とじる</button></div>`);
    return;
  }
  if (sheetMode === 'report') {
    collectTerms();
    const h = s.hist[s.hist.length - 1];
    const ready = st.ready.includes(s.id);
    const rk = [...st.shops].sort((a, b) => score(b) - score(a));
    let html = '';
    if (st.day === 0) {
      html += W('このゲームのルール', rulesHTML());
    } else {
      const rows = rk.map((x, i) => {
        const pr = st.prevRank[x.id], mv = pr ? pr - (i + 1) : 0;
        const arrow = mv > 0 ? `<span class="pos">▲${mv}</span>` : mv < 0 ? `<span class="neg">▼${-mv}</span>` : '<span style="opacity:.4">―</span>';
        const mine = x.id === s.id;
        return `${!x.bot && !x.online && !x.bankrupt ? '<div class="note" style="margin:4px 6px -2px;color:#c0392b">↓ おるす中（おまかせ営業）</div>' : ''}<div class="sbrow${mine ? ' me' : ''}">
          <div style="font-size:20px;width:26px;text-align:center">${`<span class="rk rk${i}">${i + 1}</span>`}</div>${face(x)}
          <div style="flex:1;line-height:1.3;min-width:0"><div class="ell"><span class="chip" style="background:${x.color}"></span>${x.id !== s.id ? sideTag(st, s, x) : ''}<b>${esc(x.shop)}</b> <span style="font-size:11px;opacity:.7">${esc(x.name)}${x.bot && x.persona ? '・' + esc((PERSONAS.find(p => p[0] === x.persona) || [])[1] || '') : ''}</span></div><span class="sbsub">今日の売上 ${yen(x.d.rev)}</span></div>
          <div class="sbnum"><span class="${score(x) < 0 ? 'neg' : ''}">${yen(score(x))}</span><small>${arrow}</small></div></div>`;
      }).join('');
      const myI = rk.findIndex(x => x.id === s.id);
      const gap = myI > 0 ? `<div class="note sbgap">1つ上の${esc(rk[myI - 1].shop)}まで あと <b>${yen(score(rk[myI - 1]) - score(s))}</b></div>` : `<div class="note sbgap">いま1位！ 2位とは ${yen(score(s) - (rk[1] ? score(rk[1]) : 0))}差</div>`;
      html += (() => { const MR = modeResult(st); if (!MR) return ''; const lead = MR.win === 0 ? MR.la : MR.lb; return W(MR.kind === 'team' ? 'チーム戦の途中経過' : 'ボス戦の途中経過', `<div style="display:flex;justify-content:space-around;text-align:center;gap:6px"><div><b style="color:${TEAM_C[0]}">${esc(MR.la)}</b><br><span style="font-size:18px">${yen(MR.a)}</span></div><div style="align-self:center">vs</div><div><b style="color:${TEAM_C[1]}">${esc(MR.lb)}</b><br><span style="font-size:18px">${yen(MR.b)}</span></div></div><div class="note" style="text-align:center">いまリードしているのは <b>${esc(lead)}</b></div>${MR.kind === 'team' ? `<div style="display:flex;justify-content:space-around;gap:6px;font-size:12px;margin-top:4px">${[0, 1].map(t => `<div style="text-align:center">${st.shops.filter(x => (x.team || 0) === t).map(x => x.id === G.myShop ? `<b>${esc(x.shop)}（あなた）</b>` : esc(x.shop)).join('<br>')}</div>`).join('')}</div>` : ''}${teamLine(st, st.shops.find(x => x.id === G.myShop) || {}) ? `<div class="note" style="text-align:center">${teamLine(st, st.shops.find(x => x.id === G.myShop) || {})}</div>` : ''}`); })();
      { const myRk = rk.findIndex(x => x.id === s.id) + 1; html += `<div class="sbhead"><div class="sbday">${st.day}日目 おわり</div><div class="sbme"><span class="sbmei">あなたは</span><b class="rkbig rkb${myRk <= 3 ? myRk : 0}">${myRk}位</b></div>${h ? (() => { const out = Math.max(0, h.rev - h.net), mat = (h.cogs || 0) + (h.waste || 0), oth = Math.max(0, out - mat - (h.wage || 0) - (h.rent || 0)); return `<div class="sbtoday">入った <b>${yen(h.rev)}</b>　出た <b class="neg">${yen(out)}</b>　もうけ <b class="${h.net < 0 ? 'neg' : ''}">${yen(h.net)}</b></div><div class="sbout">出たお金：材料${yen(mat)}${h.wage ? `・スタッフ${yen(h.wage)}` : ''}・家賃${yen(h.rent || 0)}${oth ? `・ほか${yen(oth)}` : ''}</div>`; })() : ''}${myRk > 1 ? `<div class="sbwhy">${whyBehind(s, rk[0], h)}</div>` : ''}</div>`; }
      html += W(`順位（もうけの合計）`, rows + gap + (st.day <= 1 ? `<div class="note" style="text-align:center">1日目は仕込み代と家賃（¥2,000）で、みんなマイナスになりやすい。2日目から取り返す</div>` : st.day >= 3 ? `<div class="note" style="text-align:center">まちづくりへの出資は、もうけから引かない</div>` : ''), 'sb');
      const fold = expSeasons() < 1; html += '<!--FOLD-->';
      if (st.events && st.events.length) {
        const PRI = ['さむがり様', '宝くじ', '伝説ののれん', '大食い団', '競り', '運だめし', '合戦に勝った', '大成功', '間に合わなかった', '銅メダル', '逃げた', 'バレた', '売上勝負', '客引き', '助っ人', 'うわさ', '品切れ', '初発見', '合戦は負け', '応援', '行列', '売上No.1', '差し入れ', '限定の飾り'];
        const uniq = [...new Set(st.events)];
        const rankE = e => { const i = PRI.findIndex(k => e.includes(k)); return i < 0 ? 99 : i; };
        const sorted = uniq.slice().sort((a, b) => rankE(a) - rankE(b));
        const head = sorted[0], hi = st.events.indexOf(head);
        const rest = sorted.slice(1).filter(e => !(e.includes('差し入れ') && sorted.filter(x => x.includes('差し入れ')).indexOf(e) > 0)).slice(0, 4);
        const NR = narrate(head, st.day); html += W('今日のいちばんの事件', `<div class="nrtop">${esc(NR.top)}</div><div style="font-size:18px;line-height:1.5;text-align:center;padding:4px 0">${esc(head)}</div><div class="nrend">${esc(NR.end)}</div><div style="display:flex;gap:8px;justify-content:center;margin-top:6px">${['わかる', 'ウケる', 'ずるい'].map(r => `<span onclick="toHost({t:'react',i:${hi},r:'${r}'})" style="border:3px solid #a8703f;border-radius:18px;padding:4px 12px;background:#fff;font-size:14px">${r} <b>${(st.reacts || {})[hi + r] || ''}</b></span>`).join('')}</div>` + (rest.length ? `<div class="note" style="margin-top:8px">ほかにも：<br>${rest.map(esc).join('<br>')}</div>` : ''));
      }
      if (false) html += W('今日の事件（みんなで反応しよう）', st.events.map((e, i) => `<div style="font-size:14px;padding:5px 0;border-bottom:1px dashed #a8703f">${esc(e)}<div style="display:flex;gap:6px;margin-top:3px">${['', '', ''].map(r => `<span onclick="toHost({t:'react',i:${i},r:'${r}'})" style="border:2px solid #a8703f;border-radius:14px;padding:1px 8px;background:#fff;font-size:13px">${r} ${(st.reacts || {})[i + r] || ''}</span>`).join('')}</div></div>`).join(''));
      if (st.gp) html += W('グルメグランプリ', st.gp.map((r, i) => `<div style="margin-top:6px">${i + 1}位 ${esc(r.shop)}「${esc(r.menu)}」${r.score}点${r.prize ? `　+${yen(r.prize)}` : ''}</div>`).join(''));
      if ((st.duelRes || []).length) { const nm = id => st.shops.find(x => x.id === id) || {}; html = W('今日の売上勝負', st.duelRes.map(r => { const A = nm(r.a), B = nm(r.b), wA = r.w === r.a; return `<div class="duelcard"><div class="${wA ? 'win1' : ''}">${face(A)}<b>${esc(A.name || '')}</b><br><span style="font-size:10px">${esc(A.shop || '')}</span><br>${yen(r.ar)}</div><div class="vs">VS</div><div class="${!wA ? 'win1' : ''}">${face(B)}<b>${esc(B.name || '')}</b><br><span style="font-size:10px">${esc(B.shop || '')}</span><br>${yen(r.br)}</div></div><div style="text-align:center;margin:-2px 0 6px"><b>${esc((wA ? A : B).shop || '')}の勝ち！</b> ${yen(r.amt)}ゲット ${r.w === s.id ? 'ごちそうさま' : (r.a === s.id || r.b === s.id) ? 'くやしい' : ''}</div>`; }).join('')) + html; }
      { const inc = st.shops.filter(x => x.duel && x.duel.to === s.id && x.duel.day === st.day + 1);
        if (inc.length) html += W('勝負を挑まれた！', inc.map(x => `<div style="margin-bottom:6px">${face(x)} <b>${esc(x.name)}</b>（${esc(x.shop)}）から あしたの売上勝負・賭け金${yen(x.duel.stake)}<br><span class="note" style="margin:0">きのう：${esc(x.name)} ${yen((x.hist[x.hist.length - 1] || {rev:0}).rev)}／あなた ${yen((s.hist[s.hist.length - 1] || {rev:0}).rev)}</span></div>${x.duel.done ? `<div class="note">${x.duel.resp === 'double' ? '倍にして受けた' : '受けた'}</div>` : `<div style="display:flex;gap:6px"><button class="pbtn" style="flex:1;margin:0;padding:7px 0;font-size:12px" onclick="toHost({t:'act',a:'duelresp',from:${x.id},r:'ok'})">受ける</button><button class="pbtn" style="flex:1;margin:0;padding:7px 0;font-size:12px;background:#f4c548" onclick="toHost({t:'act',a:'duelresp',from:${x.id},r:'double'})">倍で受ける</button><button class="pbtn sub" style="flex:1;margin:0;padding:7px 0;font-size:12px" onclick="toHost({t:'act',a:'duelresp',from:${x.id},r:'run'})">逃げる<br><small>${yen(Math.round(x.duel.stake * 0.5 * ((s.runs || 0) + 1) / 100) * 100)}払う</small></button></div>`}`).join('')); }
      if (st.day < DAYS && !s.bankrupt && !isTruce(st.day + 1)) { const mine = s.duel; const others = st.shops.filter(x => x.id !== s.id && !x.bankrupt); const rk = [...st.shops].sort((a, b) => score(b) - score(a)); if (rk[0] && rk[0].id === s.id) { html += W('あしたの売上勝負', '<div class="note" style="margin:0">いま1位なので、指名はできない。挑まれるのを待とう</div>'); } else
        html += W('あしたの売上勝負', mine ? `<div>${esc((st.shops.find(x => x.id === mine.to) || {}).shop || '')}に申し込み済み（${yen(mine.stake || 5000)}${mine.up ? '・勝てば1.5倍' : ''}${mine.resp === 'double' ? '・倍で受けられた' : ''}）。あしたの売上で勝てばもらえる、負けたら払う</div>` : `<div class="note" style="margin-top:0">1人を指名。あしたの売上が多いほうが、相手のきのうの売上の1/4（格下なら1/8）をもらう。格上に勝てば1.5倍。相手は逃げることもできる</div><div style="display:flex;flex-wrap:wrap;gap:6px">${others.map(x => `<button class="pbtn sub" style="flex:1 1 45%;margin:0;padding:7px 0;font-size:12px" onclick="toHost({t:'act',a:'duel',to:${x.id}})">${esc(x.shop)}（${rk.indexOf(x) + 1}位）<br><small>きのう${yen((x.hist[x.hist.length - 1] || {rev:0}).rev)}・賭け${yen(rk.indexOf(x) < rk.indexOf(s) ? Math.round(Math.max(5000, (x.hist[x.hist.length - 1] || {rev:20000}).rev * 0.25) / 500) * 500 : Math.round(Math.max(1000, (x.hist[x.hist.length - 1] || {rev:20000}).rev * 0.125) / 500) * 500)}${rk.indexOf(x) < rk.indexOf(s) ? '・格上！勝てば1.5倍' : ''}</small></button>`).join('')}</div>`); }
      { const V = (G.voices || []).slice(); if (V.length) { const avg = V.reduce((a, v) => a + v.st, 0) / V.length; const best = V.slice().sort((a, b) => b.st - a.st)[0], worst = V.slice().sort((a, b) => a.st - b.st)[0]; const pick3 = [best].concat(worst !== best ? [worst] : []).concat(V.filter(v => v !== best && v !== worst).slice(-1));
        html += W('今日のお客の声', `<div>平均満足度 <span style="color:#e0a43c">${'★'.repeat(Math.round(avg))}${'☆'.repeat(5 - Math.round(avg))}</span>（${avg.toFixed(1)}・${V.length}人に聞いた）</div>` + pick3.map(v => `<div style="padding:4px 0;border-top:1px dashed #a8703f;margin-top:4px"><img class="fi" src="assets/f_${v.fk}.png" alt="">${esc(v.who)}（${esc(v.dish)}・${yen(v.paid)}）<br><span style="color:#e0a43c">${'★'.repeat(v.st)}</span> 「${esc(v.c)}」</div>`).join('')); } }
      if ((s.helpedBy || []).length) html += W('手伝ってくれた人', s.helpedBy.map(x => `<div>${esc(x.who)}がレジを手伝ってくれた：${x.n}人ぶん <b>+${yen(x.y)}</b></div>`).join('') + '<div class="note">あした、困ってたら返してあげよう</div>');
      if (h) html += W(h.best ? '売上の自己ベスト更新！' : 'あなたのお店', `${(() => { const H = s.hist.slice(-8), mx = Math.max(1, ...H.map(x => x.rev)); return `<div class="bars">${H.map(x => `<div><em>${x.rev >= 10000 ? Math.round(x.rev / 1000) + '千' : x.rev}</em><i style="height:${Math.max(3, Math.round(x.rev / mx * 40))}px;${x.best ? 'background:#f08a3c' : ''}"></i><small>${x.day}日</small></div>`).join('')}</div>`; })()}<div style="font-size:17px">売上 ${yen(h.rev)}　もうけ <span class="${h.net < 0 ? 'neg' : 'pos'}">${yen(h.net)}</span></div><div class="note">お客${h.cust}人・売れた${h.sold}個${h.lostStock ? `・<span class="neg">品切れで${h.lostStock}人逃した</span>` : ''}${h.lostQueue ? `・<span class="neg">行列で${h.lostQueue}人帰った</span>` : ''}${h.jv ? `<br>2号店の分け前 <b class="${h.jv < 0 ? 'neg' : 'pos'}">${h.jv > 0 ? '+' : ''}${yen(h.jv)}</b>` : ''}<br>くわしい決算は「お金」タブで見られる</div>${h.rev ? (() => { const r0 = Math.round(h.cogs / h.rev * 100), r = Math.round((h.cogs + h.waste) / h.rev * 100); return `<div style="margin-top:4px">原価率 <b>${r}%</b>（${r > 35 ? '高すぎ' : r < 25 ? '低め' : 'ちょうどいい'}・目安30%）${r > r0 ? `<br><span class="note">売れた分だけなら${r0}%。捨てた${h.wasteN}個で${r - r0}%上がった</span>` : ''}</div>`; })() : ''}`);
      if (s.tips.length) { const t = s.tips[0]; html += W('ひとこと', `<div style="font-size:14px">${esc(t.t.split('。')[0])}。</div><div class="note">（${esc(t.k)}）</div>`); }
      { const sg = stageOf2(st.act); html += W(`${sg.cur[2]} 商店街：${sg.cur[1]}`, `<div class="prog"><i style="width:${sg.next ? Math.round((st.act - sg.cur[0]) / (sg.next[0] - sg.cur[0]) * 100) : 100}%"></i></div><div class="note">${sg.next ? `次は「${sg.next[1]}」` : '最高ランク！'}・まちづくりタブでみんなで出資</div>`); }
      { const [a0, a1] = html.split('<!--FOLD-->'); html = fold && a1 ? a0 + (G.foldOpen ? a1 + `<div style="padding:0 10px"><button class="pbtn sub" onclick="G.foldOpen=false;PG['sheet:report']=0;renderSheet()">くわしくをたたむ</button></div>` : `<div style="padding:0 10px"><button class="pbtn sub" onclick="G.foldOpen=true;renderSheet()">くわしく見る（事件・お客の声・お店の記録）</button></div>`) : a0 + (a1 || ''); }
    }
    if (st.day === DAYS - 1) { const lead = [...st.shops].sort((a, b) => score(b) - score(a))[0]; if (lead) html += W('あしたは最終日・大勝負デー', `<div class="note">お客1.5倍・グランプリ賞金3倍。<br><b>包囲網</b>：1位の${esc(lead.shop)}へのちょっかいは半額。${lead.id === s.id ? '<b>あなたが狙われる番！</b>' : `逆転まであと <b>${yen(score(lead) - score(s))}</b>`}</div>`); }
    if (st.day >= 1 && expSeasons() >= 1) html += `<div style="padding:0 10px"><button class="pbtn sub" onclick="snapShop()">お店の写真・アルバム（${(G.album || []).length}枚）</button></div>`;
    if (st.day < DAYS && s.hist.length) { const h = s.hist[s.hist.length - 1], fin = st.day + 1 === DAYS, cust = Math.round((h.cust || 0) * (fin ? 1.5 : 1) * ((st.nev && st.nev.lam) || 1)), cap = Math.round(((fin ? 1.3 : 1) * (0.7 + 0.1 * (s.reno - 1) + s.staff.reduce((a, c) => a + 0.12 + 0.05 * c.spd, 0))) * 60 + (fin ? 15 : 7) * 3), lost = Math.max(0, cust - cap), mg = Math.max(0, s.price - s.unit);
      html += curseHTML(s, st);
      html += perkHTML(s, st);
      html += betHTML(s, st);
      html += W('あしたの作戦', `<div>予想のお客 <b>約${cust}人</b>${fin ? '（大勝負デーで1.5倍）' : ''}${st.nev && st.nev.lam && st.nev.lam !== 1 ? `（${esc(st.nev.name)}で${st.nev.lam > 1 ? '+' : ''}${Math.round((st.nev.lam - 1) * 100)}%）` : ''}${expSeasons() < 1 ? '' : `・いまの人手でさばけるのは約${cap}人`}</div>${lost > 0 ? `<div class="neg">このままだと約${lost}人が帰りそう（約−${yen(lost * mg)}）</div><div class="note" style="margin-top:2px">バイト1人なら約21人さばける（¥3,000）・スタッフを雇うと約18人（日給${yen(s.cands && s.cands[0] ? s.cands[0].wage : 2500)}）・まとめ会計は押すたび3人${fin ? '（あしたはゲージ2倍速）' : ''}</div>` : '<div class="pos">いまの人手でさばけそう</div>'}<div class="note">仕込みのおすすめ：約${Math.round(Math.min(cust, cap + 10) * 1.05)}個（いま${s.stock}個）</div>`); }
    if (st.day === 0 && G.isHost && st.shops.some(x => !x.bot && x.id !== s.id)) html += W('部屋を作った人へ', '<div class="note" style="margin:0">この試合は、あなたのスマホで動いている。<b>試合中はこの画面を開いたままにしてね</b>（ほかのアプリに切りかえたり画面を消したりすると、みんなの試合が止まる）。画面は自動で消えないようにしてある</div>');
    if (st.day === 0 && st.mode && st.mode !== 'ffa') { const mine = st.shops.find(x => x.id === G.myShop) || {}; html += W(`遊び方：${MODES[st.mode][0]}`, `<div>${esc(MODES[st.mode][1])}</div><div class="note">${st.mode === 'team' ? `あなたは <b style="color:${TEAM_C[mine.team || 0]}">${TEAM_N[mine.team || 0]}</b>。仲間には差し入れ・わけるで助け合おう` : mine.id === st.bossId ? 'あなたが<b>ボス</b>。お客を集める力が強いけど、商店街への出資と飾りはできない。1人で4店に勝て' : '商店街みんなで<b>ボス</b>（駅前の大型チェーン）に勝とう。客引きやうわさはボスに使おう'}</div>`); }
    if (st.day === 0 && !NOV() && (st.mods || []).length) html += W('今期のルール（この試合だけ）', modsAll(st).map(m => `<div style="margin:2px 0"><b>${esc(m.name)}</b>：<span class="note">${esc(m.text)}</span></div>`).join(''));
    { const M = st.nmkt; if (M && st.day < DAYS && !(NOV() && st.day < 2)) { const lo = ING.filter(g => M[g[0]] < 1).map(g => g[1]), hi = ING.filter(g => M[g[0]] > 1).map(g => g[1]); html += W(`${st.day === 0 ? '今日' : 'あした'}の材料の相場`, `<div class="note" style="margin:0">安い：<b style="color:#2f8a3a">${lo.join('・')}</b>（3割引き）　高い：<b style="color:#c0392b">${hi.join('・')}</b>（3割5分増し）${M._sp !== 1 ? `<br>特別メニューの材料：${M._sp < 1 ? '安い' : '高い'}` : ''}</div>`); } }
    if (st.nev) html += W(`${st.day === 0 ? '今日' : 'あした'}の予報：${esc(st.nev.name)}`, `<div class="note">${esc(st.nev.text)}</div>${st.ntrend ? `<div class="note">流行：<b>${esc(st.ntrend)}</b>（そのメニューにお客が寄る）${st.nshun ? `・旬：<b>${esc(ING_N[st.nshun])}</b>（使うメニューは安く、おいしく）` : ''}</div>` : ''}${isGP(st.day + 1) ? '<div class="note" style="color:#f08a3c">あしたはグルメグランプリ！</div>' : ''}`);
    html += `<div class="sheetfoot">${!ready && recStock(s, st).need > 0 ? `<button class="pbtn go" onclick="quickReady()">おすすめの数をそろえて準備OK<small>あと${recStock(s, st).need}個しこむ・値段はそのままでOK</small></button>` : `<button class="pbtn go" ${ready ? 'disabled' : ''} onclick="toHost({t:'ready'});closeSheet()">${ready ? '○ 準備OK（みんなを待ってる）' : '準備OK！（全員OKで開店）'}</button>`}<div class="grid2"><button class="pbtn sub" onclick="closeSheet()">とじてお店を見る</button>${!ready && recStock(s, st).need > 0 && s.stock && !NOV() ? `<button class="pbtn sub" onclick="toHost({t:'ready'});closeSheet()">このまま準備OK<small>仕込み${s.stock}個</small></button>` : ''}</div></div>`;
    out(html);
    return;
  }
  if (sheetMode === 'end') {
    const rk = [...st.shops].sort((a, b) => score(b) - score(a));
    const myI = rk.findIndex(x => x.id === s.id);
    const tm = st.team;
    const mineAw = (st.awards || []).filter(a => a[1] === s.shop).map(a => a[0]);
    const meRec = loadMe();
    let html = `<div class="logo"><div class="t">授賞式</div></div>`;
    html += (() => { const MR = modeResult(st); if (!MR) return ''; const lead = MR.win === 0 ? MR.la : MR.lb; return W(MR.kind === 'team' ? 'チーム戦の結果' : 'ボス戦の結果', `<div style="display:flex;justify-content:space-around;text-align:center;gap:6px"><div><b style="color:${TEAM_C[0]}">${esc(MR.la)}</b><br><span style="font-size:18px">${yen(MR.a)}</span></div><div style="align-self:center">vs</div><div><b style="color:${TEAM_C[1]}">${esc(MR.lb)}</b><br><span style="font-size:18px">${yen(MR.b)}</span></div></div><div class="note" style="text-align:center"><span style="font-size:18px"><b>${esc(lead)}</b> の勝ち！</span></div>`); })();
    html += W('あなたの結果', `<div style="text-align:center"><span class="rk rk${myI}" style="width:54px;height:54px;line-height:50px;font-size:26px">${myI + 1}</span></div><div style="text-align:center;font-size:24px">${myI + 1}位 / ${rk.length}店</div>
      <div style="text-align:center" class="note">${esc(s.shop)}・${DAYS}日間のもうけ ${yen(score(s))}${s.style ? '<br>' + esc(s.style[0]) : ''}</div>
      ${mineAw.length ? `<div style="text-align:center;font-size:16px;margin-top:4px">${mineAw.map(esc).join('　')} を受賞！</div>` : ''}
      <div class="note" style="text-align:center;margin-top:6px">レシピ${s.menus.length}品・飾り${(s.decor || []).length}個・コンボ${(s.combos || []).length}は<b>次の期に持ち越し</b>${meRec.seasons ? `<br>あなたの通算：${meRec.seasons}試合・優勝${meRec.wins || 0}回` : ''}</div>`);
    if (st.mvp) html += W('この試合のMVP事件', `<div style="font-size:17px;text-align:center;line-height:1.5">${esc(st.mvp.text)}</div><div class="note" style="text-align:center">${st.mvp.day}日目・リアクション${st.mvp.n}個</div>`);
    html += `<div style="padding:0 10px"><button class="pbtn go" onclick="shareResult()">結果を画像にしてLINEでシェア</button></div>`;
    if (tm) html += W('みんなの結果', `<div style="text-align:center;font-size:36px">${tm.stage[2]}</div><div style="text-align:center;font-size:18px">商店街は「${esc(tm.stage[1])}」に！</div><div class="note" style="text-align:center">長いゴール「${STAGE_GOAL()}」まで あと${Math.max(0, STAGES.length - 1 - STAGES.findIndex(x => x[1] === tm.stage[1]))}段階。街は次の試合も続く</div><div class="note" style="text-align:center">第${tm.season}期・建てたもの ${tm.built.map(id => PROJECTS.find(x => x.id === id).icon).join('') || 'なし'}　来たお店 ${(tm.fac || []).map(id => FACILITIES.find(x => x.id === id).icon).join('') || 'なし'}<br>街は保存された。次は第${tm.season + 1}期から続き！</div>`);
    html += W('最終順位', rk.map((x, i) => `<div style="display:flex;gap:8px;align-items:center;padding:5px 4px;${x.id === s.id ? 'background:#fff1c4;border-radius:8px' : ''}"><div style="font-size:20px;width:26px;text-align:center">${`<span class="rk rk${i}">${i + 1}</span>`}</div>${face(x)}<div style="flex:1;line-height:1.35;min-width:0"><div class="ell"><span class="chip" style="background:${x.color}"></span><b>${esc(x.shop)}</b></div><span class="note ell" style="display:block">${esc(x.name)}・${x.style ? esc(x.style[0]) : ''}・${menu(x.cur).ic}</span></div><div class="${score(x) < 0 ? 'neg' : ''}">${yen(score(x))}</div></div>`).join(''));
    if (Object.keys(st.loans || {}).length) html += W('助っ人の貸し（次の期に返そう）', Object.entries(st.loans).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div style="padding:3px 0;border-bottom:1px dashed #a8703f">${esc(k)} <b>${v}個</b>の貸し</div>`).join(''));
    html += W('各賞', (st.awards || []).map(([a, b, c]) => `<div style="padding:4px 0;border-bottom:1px dashed #a8703f"><div>${a}：<b>${esc(b)}</b></div><div class="note" style="margin:0">${esc(c)}</div>${a.includes('かわいい') ? (G.cuteImg ? `<img src="${G.cuteImg}" style="width:100%;border-radius:10px;border:3px solid #f4a7b9;margin-top:4px">` : '<div class="note">店内を撮影中…</div>') : ''}</div>`).join(''));
    if (!G.cuteImg && !G.cuteBusy) setTimeout(snapCute, 50);
    { const H = s.hist; const rev = H.reduce((a, h) => a + h.rev, 0);
      if (rev > 0) {
        const cogs = H.reduce((a, h) => a + h.cogs, 0), waste = H.reduce((a, h) => a + h.waste, 0), wage = H.reduce((a, h) => a + h.wage, 0), rent = H.reduce((a, h) => a + h.rent, 0);
        const row = (n, v, lo, hi, g) => { const p = Math.round(v / rev * 100); return `<tr><td>${n}</td><td>${p}%</td><td>${g}</td><td>${p > hi ? '<span class="neg">高すぎ</span>' : p < lo ? '低め' : '<span class="pos">OK</span>'}</td></tr>`; };
        { const prof = score(s), other = rev - cogs - waste - wage - rent - prof, sold = H.reduce((a, h) => a + h.sold, 0), lost = H.reduce((a, h) => a + h.lostQueue + h.lostStock, 0), lostY = Math.round(lost * (rev / Math.max(1, sold)) * 0.65);
          const leaks = [['原価', cogs], ['捨てた仕込み', waste], ['人件費', wage], ['家賃', rent], ['広告・広げた費用・開発など', Math.max(0, other)]].sort((x, y) => y[1] - x[1]);
          const ln = (n, v, c = '') => `<div style="display:flex;justify-content:space-between;${c}"><span>${n}</span><span>${v}</span></div>`;
          html += W('売上ともうけの差', ln('売上', yen(rev)) + ln('− 原価', yen(cogs)) + ln('− 捨てた仕込み', yen(waste)) + ln('− 人件費', yen(wage)) + ln('− 家賃', yen(rent)) + (other >= 0 ? ln('− 広告・広げた費用・開発など', yen(other)) : ln('＋ 勝負・注文ボーナスなど', yen(-other))) + ln('＝ 8日間のもうけ', yen(prof), 'font-weight:bold;border-top:2px solid #a8703f;margin-top:3px;padding-top:3px')
            + `<div class="note" style="margin-top:6px">いちばん大きい出費は「${leaks[0][0]}」。${lost > 0 ? `それとは別に、行列・品切れで<b>${lost}人</b>を逃した（1人あたりのもうけは約${yen(Math.round((rev - cogs) / Math.max(1, sold)))}）。` : ''}${lost / Math.max(1, sold + lost) > 0.15 ? '次は<b>スタッフ・店を広げる・仕込み多め</b>のどれか。' : waste / rev > 0.05 ? '次は<b>仕込みを少しへらす</b>。' : '次は<b>値段を少し上げて</b>1個のもうけを増やせるか試そう。'}</div>`); }
        const bad = (() => { const sold = H.reduce((a, h) => a + h.sold, 0), lost = H.reduce((a, h) => a + h.lostQueue + h.lostStock, 0), b = []; if (cogs / rev > 0.35) b.push('原価率'); if (lost / Math.max(1, sold + lost) > 0.1) b.push('売り逃し'); if (waste / rev > 0.05) b.push('廃棄'); if ((cogs + waste + wage) / rev > 0.6) b.push('FL比率'); return b; })();
        html += `<details class="win" style="padding:0"><summary class="ttl" style="cursor:pointer">経営の通信簿 ${bad.length ? `<span style="color:#c0392b">直したい：${bad.join('・')}</span>` : '全部目安どおり'}（タップで開く）</summary><div class="bd"><table><tr><th></th><th>あなた</th><th>目安</th><th></th></tr>${row('原価率（値段で決まる）', cogs, 25, 35, '25〜35%')}${(() => { const sold = H.reduce((a, h) => a + h.sold, 0), lost = H.reduce((a, h) => a + h.lostQueue + h.lostStock, 0), p = Math.round(lost / Math.max(1, sold + lost) * 100); return `<tr><td>売り逃し率（仕込み・人手で決まる）</td><td>${p}%</td><td>10%以下</td><td>${p > 10 ? '×' : '○'}</td></tr>`; })()}${row('廃棄率（仕込みで決まる）', waste, 0, 5, '5%以下')}${(() => { const sold = H.reduce((a, h) => a + h.sold, 0), lost = H.reduce((a, h) => a + h.lostQueue + h.lostStock, 0), lr = lost / Math.max(1, sold + lost), p = Math.round((cogs + waste + wage) / rev * 100); return `<tr><td>FL比率（原価＋人件費）</td><td>${p}%</td><td>60%以下</td><td>${p > 60 ? '×' : lr > 0.1 && wage / rev < 0.1 ? '注意：' : '○'}</td></tr>${lr > 0.1 && wage / rev < 0.1 ? '<tr><td colspan=4 class="neg" style="font-size:11px">注意： 費用が安いのは人をケチったから。そのぶん売り逃している（開業でいちばん多い失敗）</td></tr>' : ''}`; })()}<tr><td style="opacity:.7">人件費率・家賃（参考）</td><td style="opacity:.7">${Math.round(wage / rev * 100)}%・${Math.round(rent / rev * 100)}%</td><td style="opacity:.7">本物は30%・10%</td><td></td></tr></table><div class="note">採点するのは自分で決めたこと（値段・仕込み・人の数）だけ。ゲームの家賃と日給は本物より安い</div></div></details>`;
      } }
    const terms = collectTerms();
    if (false) html += W('この試合で出てきた経営のことば', `<div class="note">${terms.map(esc).join('・')}</div>`);
    html += `<div style="padding:0 10px 20px">
      ${G.isHost ? `<button class="pbtn go" onclick="toHost({t:'again'})">もう一回あそぶ（同じメンバーで）</button>` : '<div class="note" style="text-align:center;margin-top:12px">ホストが「もう一回」を押すと、みんな待合室にもどる</div>'}
      <div class="grid2" style="margin-top:8px"><button class="pbtn sub" onclick="closeSheet()">とじて街を見る</button><button class="pbtn sub" onclick="goHome(${G.isHost ? "'部屋を閉じてホームにもどる？'" : "''"})">ホームにもどる</button></div></div>`;
    out(html);
  }
}
async function shareResult() {
  const st = G.st; if (!st) return;
  if (G.view !== 'map') { setView('map'); await new Promise(r => setTimeout(r, 400)); }
  const W2 = 750, c = document.createElement('canvas'); c.width = W2; c.height = 1180; const g = c.getContext('2d');
  g.fillStyle = '#fff8e8'; g.fillRect(0, 0, W2, c.height);
  g.fillStyle = '#f08a3c'; g.fillRect(0, 0, W2, 90); g.fillStyle = '#fff'; g.font = '40px "DotGothic16",sans-serif'; g.textAlign = 'center';
  g.fillText(`商店街ラッシュ 第${st.team ? st.team.season : 1}期`, W2 / 2, 60);
  const src = $('#room'); const mh = W2 * src.height / src.width; g.drawImage(src, 0, 90, W2, mh);
  let y = 90 + mh + 50;
  g.fillStyle = '#4a2f1b'; g.font = '38px "DotGothic16",sans-serif';
  if (st.team) g.fillText(`${st.team.stage[2]} 「${st.team.stage[1]}」になった！`, W2 / 2, y);
  y += 30;
  const rk = [...st.shops].sort((a, b) => score(b) - score(a));
  g.textAlign = 'left'; g.font = '30px "DotGothic16",sans-serif';
  rk.forEach((x, i) => { y += 50; g.fillStyle = x.id === G.myShop ? '#f08a3c' : '#4a2f1b'; g.fillText(`${(i + 1) + '位'} ${x.name}の${x.shop}`, 40, y); g.textAlign = 'right'; g.fillText(yen(score(x)), W2 - 40, y); g.textAlign = 'left'; });
  g.textAlign = 'center'; g.font = '22px "DotGothic16",sans-serif'; g.fillStyle = '#a8703f'; g.fillText('mryadonosukuitai-web.github.io/shotengai-rush', W2 / 2, c.height - 24);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'shotengai_result.png', {type:'image/png'});
  try { if (navigator.canShare && navigator.canShare({files:[file]})) { await navigator.share({files:[file], text:'商店街ラッシュの結果！'}); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'shotengai_result.png'; a.click();
}
const seenTerms = new Set();
function collectTerms() { const s = me(); if (s) for (const t of s.tips) seenTerms.add(t.k); return [...seenTerms]; }
function devToggle(k) {
  const i = devPick.indexOf(k);
  if (i >= 0) devPick.splice(i, 1); else if (devPick.length < 3) devPick.push(k); else { devPick.shift(); devPick.push(k); }
  renderSheet();
}
function devGo() { if (devPick.length >= 2) { toHost({t:'act', a:'dev', x:devPick[0], y:devPick[1], z:devPick[2]}); devWas = true; renderSheet(); } }

// ===== お店の中（斜め見下ろしのドット絵） =====
const cv = $('#room'), ctx = cv.getContext('2d');
const buf = document.createElement('canvas'); let bx = buf.getContext('2d'), HB = 16, POP_AT = [2.3, 2.3];
let CW = 360, SC = 2, LW = 180, DPR = 1;
let LH = 160; const N = 7, WH = 52;
let TW = 22, TH = 11, OX = 94, OY = 66;
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1);
  CW = (cv.parentElement && cv.parentElement.clientWidth) || cv.clientWidth || Math.min(innerWidth, 480);
  SC = 2;
  LW = Math.ceil(CW / SC);
  if (typeof ART !== 'undefined' && ART.ready) LH = (G.view === 'map' && ART.img.map_base) ? mapLH() : Math.ceil(1200 * LW / 1254);
  buf.width = LW; buf.height = LH;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(LH * SC * DPR);
  { const full = LH * SC, ig = document.body.classList.contains('ingame'), big = ig && document.body.classList.contains('bigview'), wrap = cv.parentElement;
    if (big) {
      // 営業中：絵が主役。お店の中は少し寄せ、マップは自分の店のまわりに寄せる
      wrap.style.height = ''; const avail0 = wrap.clientHeight || Math.round(innerHeight * 0.55);
      const z = G.view === 'map' ? (G.mapAll ? 1 : Math.max(1.45, avail0 / full)) : Math.max(1.22, avail0 / full), W = CW * z, Hc = full * z;
      wrap.style.height = ''; const avail = wrap.clientHeight || Math.round(innerHeight * 0.55), vis = Math.min(Hc, avail);
      let fx = 0.5, fy = 0.55;
      if (G.view === 'map' && !G.mapAll && G.st) { const pi = G.st.shops.findIndex(x => x.id === G.myShop); const L = pi >= 0 && MAP.lots[PLAYER_LOTS[pi]]; if (L) { fx = L[0] / 1254; fy = (L[1] - MAP.crop[0]) / (MAP.crop[1] - MAP.crop[0]); } }
      const ml = Math.max(CW - W, Math.min(0, CW / 2 - fx * W)), mt = Hc < avail ? Math.round((avail - Hc) / 2) : Math.max(vis - Hc, Math.min(0, vis / 2 - fy * Hc));
      cv.style.width = Math.round(W) + 'px'; cv.style.height = Math.round(Hc) + 'px'; cv.style.marginLeft = Math.round(ml) + 'px'; cv.style.marginTop = Math.round(mt) + 'px';
    } else {
      const mx = ig ? Math.round(innerHeight * (G.view === 'map' ? (innerHeight < 760 ? 0.24 : 0.29) : (innerHeight < 760 ? 0.28 : 0.34))) : 1e9;
      const k = Math.min(1, mx / full);
      cv.style.width = Math.round(CW * k) + 'px'; cv.style.height = Math.round(full * k) + 'px'; cv.style.marginTop = '0px'; cv.style.marginLeft = ''; wrap.style.height = '';
    } }
  TW = Math.max(18, Math.floor(LW * 0.84 / N / 2) * 2); TH = TW / 2;
  OX = Math.round(LW / 2); OY = 66;
}
addEventListener('resize', resize);
const iso = (gx, gy) => [OX + (gx - gy) * TW / 2, OY + (gx + gy) * TH / 2];
function poly(pts, col, g = bx) { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }
function R(x, y, w, h, c) { bx.fillStyle = c; bx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function box(gx, gy, w, d, h, top, left, right, lift = 0) {
  const up = p => [p[0], p[1] - h - lift], dn = p => [p[0], p[1] - lift];
  const a = iso(gx, gy), b = iso(gx + w, gy), c = iso(gx + w, gy + d), e = iso(gx, gy + d);
  poly([dn(e), dn(c), up(c), up(e)], left);
  poly([dn(b), dn(c), up(c), up(b)], right);
  poly([up(a), up(b), up(c), up(e)], top);
}
const SKIN = ['#f8d9bd', '#efc19c', '#cf946b'];
const HAIR = ['#3b2414', '#5a3418', '#222026', '#9a5a2c', '#e0b04a', '#7b4a8a'];
const CLOTH = ['#6f8fe8', '#f08a8a', '#6cc070', '#f2c14e', '#c58ae0', '#8fa0b0', '#4cc2a8', '#f59f4a'];
// 10×16のちびキャラ（k=ふち h=髪 s=はだ e=目 b=ほっぺ c=服 a=エプロン l=足 w=くつ）
const BODY = [
  '..kkkkkk..',
  '.khhhhhhk.',
  'khhhhhhhhk',
  'khhssssshk',
  'kssessessk',
  'ksbsssbssk',
  '.kssssssk.',
  '..kkcckk..',
  '.kccaacck.',
  'kscaaaacsk',
  '.kccaacck.',
  '..kcccck..',
];
const LEGS = [['..kl..lk..', '..kl..lk..', '..kw..wk..'], ['..kl.lk...', '..kl.lk...', '..kw.wk...'], ['...kl..lk.', '...kl..lk.', '...kw..wk.']];
const LONG = {3:[0, 9], 4:[0, 9], 5:[0, 9], 6:[0, 9]};
function spr(rows, pal, x, y) {
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j];
    for (let i = 0; i < r.length; i++) { const c = r[i]; if (c === '.') continue; bx.fillStyle = pal[c]; bx.fillRect(x + i, y + j, 1, 1); }
  }
}
function person(gx, gy, o) {
  const [fx, fy] = iso(gx, gy);
  const x = Math.round(fx) - 5;
  const step = o.walk ? Math.floor(animTime * 8 + o.seed) % 4 : 0;
  const bob = o.walk && (step % 2) ? 1 : 0;
  const pal = {k:'#3a2516', h:o.hair, s:o.skin, e:'#2a1a10', b:'#f5a3a3', c:o.cloth, a:o.apron ? '#ffffff' : o.cloth, l:'#4a4a5e', w:'#3a2516'};
  bx.fillStyle = 'rgba(60,30,10,.25)'; bx.fillRect(x + 1, Math.round(fy) - 1, 8, 2);
  if (o.sit) {
    const y = Math.round(fy) - 14;
    spr(BODY, pal, x, y);
  } else {
    const y = Math.round(fy) - 16 - bob;
    spr(BODY, pal, x, y);
    spr(LEGS[o.walk ? (step % 2 ? 1 : 2) : 0], pal, x, y + 12);
    if (o.long) for (const j in LONG) for (const i of LONG[j]) { bx.fillStyle = o.hair; bx.fillRect(x + i, y + +j, 1, 1); }
    if (o.cap) { bx.fillStyle = o.cap; bx.fillRect(x + 1, y, 8, 2); bx.fillStyle = '#fff'; bx.fillRect(x + 3, y, 4, 1); }
  }
}
// お店の中の決まった場所
const DOOR_OUT_OLD = [-1.2, 5.3], DOOR_IN_OLD = [0.4, 5.3];
const doorOut = () => ART.ready ? ART_SPOTS.door[0] : DOOR_OUT_OLD, doorIn = () => ART.ready ? ART_SPOTS.door[1] : DOOR_IN_OLD;
const QSPOT = i => ART.ready ? ART_SPOTS.queue[Math.min(i, ART_SPOTS.queue.length - 1)] : i < 4 ? [3.6 - i * 0.8, 3.5] : [0.9 + ((i - 4) % 3) * 0.55, 3.9 + Math.floor((i - 4) / 3) * 0.55];
const TABLES = [[4.6, 4.6], [2.2, 5.3], [5.2, 2.9]];
function nTables(reno) { return reno >= 2 ? 3 : 2; }
function seatsFor(reno) { if (ART.ready) return artSeats(reno); const out = []; TABLES.slice(0, nTables(reno)).forEach(([tx, ty]) => { out.push([tx + 0.25, ty + 1.2], [tx + 1.2, ty + 0.25]); }); return out; }
const STAFF_SPOT = [[2.7, 1.6], [3.7, 1.6], [1.9, 1.5], [4.6, 1.5]];
let agents = [], pops = [], bubbles = [], animTime = 0, seatTaken = new Set();
const SAY_OK = ['おいしい！', 'うまっ', 'また来る♪', 'しあわせ〜', '最高！'];
// ジャンルごとのお客の声（ok＝座ったときのひとこと、c5/c3/c1＝満足度の高い・ふつう・低い）
const GVOICE = {
  bakery:{ok:['焼きたて〜', '香りにやられた', 'パンは正義'], c5:['トングが止まらない', '明日の朝ごはんも確保', 'この食パン、枕にしたい'], c3:['ふつうにパンだった'], c1:['パン1個にこの値段…']},
  cafe:{ok:['エモい…', 'いい香り〜', 'ここで作業しよ'], c5:['3時間いられる', '推しカフェに認定', 'ラテアートが天才'], c3:['Wi-Fiはあった'], c1:['ドリンク1杯で財布が…']},
  ramen:{ok:['ずるずる〜', '汁まで飲む', '替え玉！'], c5:['スープ全部飲んだ', '明日も来る。たぶん', 'カロリーは見ないことにした'], c3:['ふつうに一杯'], c1:['この値段ならチャーシュー増して']},
  korean:{ok:['からっ！', 'チーズのびる〜', 'マシッソ！'], c5:['韓国旅行いらなかった', '辛いのに手が止まらない', 'チーズが無限にのびる'], c3:['辛さはまあまあ'], c1:['旅行と同じくらいの値段…']},
  wagashi:{ok:['はんなり〜', 'お茶がしみる', '季節を食べてる'], c5:['あんこが上品すぎる', 'お茶が3杯すすんだ', '手みやげに決定'], c3:['甘さひかえめでした'], c1:['小さいのに高い…']},
  takoyaki:{ok:['あつっ！', 'はふはふ', '外カリ中とろ'], c5:['口の中が火事、でもうまい', '8個じゃ足りない', 'タコがでかい！'], c3:['ふつうのたこ焼き'], c1:['タコどこ…？']},
  izakaya:{ok:['かんぱーい！', 'もう一杯！', 'しみる〜'], c5:['終電、もういいや', '明日の自分ごめん', '焼き鳥で人生が回復した'], c3:['ほろよい程度'], c1:['お会計で酔いがさめた']},
  onsen:{ok:['いい湯だな〜', 'ふぅ〜…', '肩までつかった'], c5:['骨までほぐれた', '肌がつるつるになった', '湯上がりの牛乳が優勝'], c3:['ちょっとぬるかった'], c1:['家の風呂でよかったかも']},
  sauna:{ok:['ととのった〜', 'あっつ！', 'ロウリュきた', '水風呂さいこう'], c5:['宇宙が見えた', '完全にととのった', 'ここをホームにする'], c3:['半分ととのった'], c1:['ととのう前に財布が冷えた']},
  dagashi:{ok:['当たった！', 'なつかしい〜', 'ラムネしゅわっ'], c5:['100円で子どもに戻れた', 'くじ3回連続で当たり', '大人買いしてしまった'], c3:['ハズレ…でも楽しい'], c1:['駄菓子なのに高い…']},
  record:{ok:['掘り出し物！', 'ジャケ買い', '針を落とす音〜'], c5:['10年探してた1枚', 'ジャケットだけで部屋に飾れる', 'また掘りに来る'], c3:['B面のほうがよかった'], c1:['サブスクで聴ける…']},
  salon:{ok:['かわいくなった！', 'さっぱり〜', '別人みたい'], c5:['鏡の自分に惚れた', '明日みんなに自慢する', 'ヘッドスパで寝落ちした'], c3:['思ってたのと少しちがう'], c1:['この値段なら1000円カットで…']},
  taiyaki:{ok:['しっぽまであんこ！', 'あつあつ〜', '頭から食べる派'], c5:['しっぽの先まであんこが入ってた', '皮がパリッパリ', '3匹目に手が伸びた'], c3:['ふつうのたい焼き'], c1:['あんこが行方不明…']},
  curry:{ok:['スパイスきた〜', '汗が止まらん', 'ルーが沼'], c5:['毎日でもいける', '辛さの奥に甘みがある', 'ナンがでかすぎる'], c3:['家のカレーと互角'], c1:['ルーがシャバシャバ…']},
  furugi:{ok:['掘り出し物！', 'この色落ち最高', 'サイズぴったり'], c5:['世界に1着だけの服', '明日これ着ていく', '友だちに自慢できる'], c3:['ちょっと大きかった'], c1:['新品より高い…']},
  photo:{ok:['はい、チーズ！', '盛れた〜', '記念になった'], c5:['家宝にする', '人生でいちばん盛れた', '家族全員いい顔してる'], c3:['目つぶった気がする'], c1:['スマホでよかったかも…']},
};
// 客層×ジャンルの組み合わせだけの、ひとこと
const TYSP = {
  'おばあちゃん|sauna':'80年生きて初めてととのった', 'おばあちゃん|record':'若いころに聴いた曲だよ', 'おばあちゃん|salon':'まだまだいけるねえ', 'おばあちゃん|dagashi':'わたしの時代は5円だったよ', 'おばあちゃん|korean':'辛いけど若返った気がする',
  '会社員|sauna':'仕事のこと全部忘れた', '会社員|curry':'午後の会議も戦える', '会社員|izakaya':'部長の話でもう一杯', '会社員|ramen':'昼休み、ギリ間に合う', '会社員|cafe':'ここが本当のオフィス', '会社員|onsen':'有給とってよかった',
  '学生|izakaya':'（ソフトドリンクで）乾杯！', '学生|dagashi':'おこづかい全部使った', '学生|salon':'これで明日から人気者', '学生|takoyaki':'部活帰りはこれ', '学生|taiyaki':'部活帰りの2匹目', '学生|furugi':'おこづかいで1着ゲット',
  '家族連れ|izakaya':'子どもはジュースで乾杯', '家族連れ|photo':'七五三の写真これで決まり', '家族連れ|dagashi':'親のほうが夢中になった', '家族連れ|onsen':'子どもが泳ごうとしてた', '家族連れ|bakery':'子どもがメロンパン2個目',
  'カップル|onsen':'次は泊まりで来よう', 'カップル|photo':'ふたりの写真が増えた', 'カップル|furugi':'おそろいで買った', 'カップル|record':'ふたりの曲が見つかった', 'カップル|salon':'似合うって言われた', 'カップル|cafe':'写真100枚撮った', 'カップル|sauna':'別々に入って同時に出てきた',
  '観光客|onsen':'日本に来てよかった', '観光客|takoyaki':'本場より好きかも', '観光客|wagashi':'食べるのがもったいない', '観光客|record':'シティポップ見つけた', '観光客|photo':'国に帰って自慢する', '観光客|taiyaki':'魚なのに甘い！',
};
// ノリ全開の常連（語尾が「ぜー」「べー」、テンションで押し切る）
const HYPE = {
  ok:['おーいえー！！', 'ブッチギレ〜〜〜！！！', 'いけるぜー！', 'よし！参戦するぜー！', '俺もうすぐいける！', '俺次ラスト！', 'ぜひやろうぜ〜！', 'これさえあれば間違いない！！', 'きたきたきたー！', 'わり！！仮眠してた！', 'おつ〜！', 'おけい！', 'おまたせ！いけるぜー！', 'いるぜい！', 'ニワトリ連れてきていい？', 'オウム貝とめてきた！', '昼飲みするべー！', 'もう一周いくべー！'],
  c5:['これさえあれば間違いない！！', 'かなりかっけぇよ〜', '毎日来るべー！', '店ごと乗りまわそーぜー！', 'うますぎて逮捕されてるw', 'ここに住むぜー！', 'おーいえー！！また来るわwww', '友だち全員連れてくるべー！', 'ブッチギレ〜〜〜！！！最高！！'],
  c3:['まあいけるぜー', 'ふつうにアリだな！w', 'また今度やるべ！', '可もなく不可もなく、仮眠はできる', 'ふつうにうまいw', '70点ってとこだな！'],
  c1:['すまない！また今度来るべー！', '高すぎて財布が逮捕されてるw', 'わり！！財布が仮眠してた！', '値段にブッチギレ〜〜〜！！！', '頻尿にならん程度にしとくわw'],
  bakery:['パン屋で昼飲みするとこ決めるべー！', 'メロンパンでブッチギレ〜〜！！！', 'これさえ食っとけば間違いない！！', '焼きたて乗りまわそーぜー！'],
  cafe:['ラテアートかなりかっけぇよ〜', 'ここで作業するぜー！…やらんw', 'カフェで昼から飲むべー！', 'Wi-Fi強すぎてブッチギレ〜〜！！'],
  ramen:['スープ全部いったぜー！', 'ブッチギレ〜〜！！替え玉！！', '汁まで飲むべー！頻尿にならん程度にwww', '麺かっけぇよ〜'],
  korean:['からっ！！おーいえー！！', 'チーズのびすぎて逮捕されてるw', 'マシッソ〜！また来るべー！', '辛さでブッチギレ〜〜〜！！！'],
  wagashi:['あんこかなりかっけぇよ〜', '渋いぜー！', '茶をシバくべー！', 'これさえ食っとけば間違いない！！'],
  takoyaki:['あっつ！！口の中ブッチギレ〜〜！！', 'タコ乗りまわそーぜー！', '8個じゃ足らんぜー！', '俺は青のりかな！'],
  izakaya:['ちょい早めに集まって飲むべー！', '俺は串かな！', '終電？知らんぜー！w', 'かんぱーい！おーいえー！！', '飲むべー！頻尿にならん程度にwww'],
  onsen:['湯冷めしそうだ！w', '肩までつかったぜー！', 'いい湯すぎてブッチギレ〜〜！！', '温泉たまご乗りまわそーぜー！'],
  sauna:['ととのいすぎてブッチギレ〜〜〜！！！', '水風呂おーいえー！！', 'サウナ入るべー！？w', '湯冷めしそうだ！w', 'ロウリュ参戦するぜー！'],
  dagashi:['くじ当たったぜー！', 'ラムネで乾杯するべー！', '駄菓子買いすぎて逮捕されてるw', '大人買いブッチギレ〜〜！！'],
  record:['これさえ聴いてれば間違いない！！', 'かなりかっけぇよ〜', 'プレイリスト作るぜー！', 'また面白いのあったら掘るわwww'],
  salon:['かなりかっけぇよ〜！！', '髪型ブッチギレ〜〜！！', 'これでライブいけるぜー！', '別人すぎて逮捕されてるw'],
  taiyaki:['しっぽまであんこ詰まってるぜー！', 'たい焼き乗りまわそーぜー！', '頭から食うべー！', 'あんこでブッチギレ〜〜！！'],
  curry:['汗だくでブッチギレ〜〜！！', 'ナンでかすぎて逮捕されてるw', 'おかわり参戦するぜー！', 'スパイスかなりかっけぇよ〜'],
  furugi:['この服かなりかっけぇよ〜！！', '全身古着で行くべー！', '掘り出しすぎて財布が仮眠してるw', 'ヴィンテージでブッチギレ〜〜！！'],
  photo:['盛れすぎてブッチギレ〜〜！！', '全員で撮るべー！', 'キメ顔参戦するぜー！', 'この写真かなりかっけぇよ〜'],
};
function voiceFor(T, g, st, ratio) {
  // 客層ごとの口調6割＋ノリ全開4割。サウナや美容室では食べ物の言葉を出さない
  const hype = st >= 4 ? (HYPE[g] || HYPE.bakery).concat(HYPE.c5) : st >= 3 ? HYPE.c3 : HYPE.c1;
  const own = st >= 4 ? T.c5 : st >= 3 ? T.c3 : T.c1;
  let P = !T.hype && own && own.length && Math.random() < 0.6 ? own : hype;
  if (GWORDS[g]) { const ok = P.filter(t => !FOODY.test(t)); P = ok.length ? ok : hype.filter(t => !FOODY.test(t)); }
  return pick(P.length ? P : hype);
  const V = GVOICE[g] || GVOICE.bakery;
  if (st <= 2 && ratio > 1.05 && Math.random() < 0.5) return pick(T.c1); // 値段への不満は客層の言葉で
  const sp = TYSP[T.k + '|' + g]; if (sp && st >= 3 && Math.random() < 0.35) return sp;
  return pick(st >= 4 ? V.c5 : st >= 3 ? V.c3 : V.c1);
}
function sayPool() { return HYPE.ok.concat(HYPE[viewGenre()] || []); }
const SAY_PRICEY = ['高っ！財布が逮捕されてるw', '値段にブッチギレ〜〜！！', 'わり！財布が仮眠してた！'];
const NLOOK = 16;
// 客層ごとの見た目（観光客なら観光客っぽい人が来る）
const LOOKS = {'部活帰りの学生':['c7', 'c8', 'c15', 'c1'], '終電ブッチ会社員':['c4', 'c11', 'c2'], '運動会ガチ勢の家族':['c5', 'c12', 'c13'], 'オウム貝で来た観光客':['c9', 'c3'], '仮眠明けのおばあちゃん':['c6', 'c10'], 'ノリ全開':['c16', 'c2'], 'エンチャント済みカップル':['c14', 'c3', 'c1'], 'ゴージャスなセレブ':['c14', 'c3'], '関西ノリのおばちゃん':['c13', 'c10'], 'ギャル':['c14', 'c3', 'c1']};
function freeLook(ty) { const used = new Set(agents.map(a => a.img)); const pool = ty && LOOKS[ty.k] ? LOOKS[ty.k] : []; const fp = pool.filter(c => !used.has(c)); if (fp.length) return pick(fp); if (pool.length) return pick(pool); const free = []; for (let i = 1; i <= NLOOK; i++) if (!used.has('c' + i)) free.push('c' + i); return free.length ? pick(free) : 'c' + rnd(1, NLOOK); }
const CTYPES = [
  {k:'部活帰りの学生', hon:'くん', bud:0.85, like:['パン', 'スイーツ', 'お楽しみ'],
    c5:['これで明日も練習いけるっす！', '監督に内緒で来てよかった〜', '全国レベルっす！', '部室で自慢するっす', 'エネルギー満タン！', 'もう一周走れるっす！', '先輩にも教えたいっす'],
    c3:['まあまあっす', '部活のあとなら何でもアリっす', 'ふつうにアリっす', '腹八分目っす'],
    c1:['小遣いがピンチっす…', '部費より高いっす', '親に怒られるっす…', 'これは月末にきびしいっす']},
  {k:'終電ブッチ会社員', hon:'さん', bud:1.1, like:['食事'],
    c5:['今日の疲れが全部とんだ', '明日の会議、これで乗り切れる', '経費で落としたいレベル', '部下にも教えてやろう', 'オフィスの近くに欲しい', '定時で上がった甲斐があった', 'これは稟議いらずで通る'],
    c3:['まあ、こんなもんか', '議事録に残すほどじゃない', '可もなく不可もなく', '悪くない、検討します'],
    c1:['給料日前にこれは痛い', 'この値段は稟議が通らない', '財布が残業してる', '上司に相談します…']},
  {k:'運動会ガチ勢の家族', hon:'さん一家', bud:1.0, like:['スイーツ', '食事'],
    c5:['子どもがおかわりって言ってる！', '家族みんなにっこり', '次の運動会のごほうびはここ', 'パパが一番はしゃいでる', '家族写真とっていい？', 'リレーで1位とった気分！'],
    c3:['子どもは喜んでた', '家族でワイワイできた', 'まあ休日っぽい'],
    c1:['4人分だと家計がピンチ', '子どものおこづかいが消えた', 'ママの目が笑ってない…']},
  {k:'オウム貝で来た観光客', hon:'さん', bud:1.35, like:['食事', 'スイーツ', 'お楽しみ'],
    c5:['旅のいちばんの思い出になった！', 'SNSにのせるしかない', 'この街に住みたい', 'おみやげに全部ほしい', 'ガイドブックにのせるべき', '帰りの電車まで延長したい', '来てよかった、この街！'],
    c3:['観光地らしい感じ', '写真はよく撮れた', 'ふつうに旅気分'],
    c1:['観光地価格だね…', '旅費が足りなくなる', 'これはガイドブックと話がちがう']},
  {k:'仮眠明けのおばあちゃん', hon:'さん', bud:0.9, like:['スイーツ', 'パン'],
    c5:['あら〜、長生きはするもんだねえ', '孫にも食べさせたいよ', '若いころを思い出すねえ', 'お店の子、いい子だねえ', 'また来るよ、歩いてね', '冥土のみやげができたよ…まだ行かないけどね', 'ばあちゃん、ここ通うことにしたよ'],
    c3:['やさしい感じだねえ', 'ちょうどいいねえ', 'まあまあだねえ、うふふ'],
    c1:['年金にはきびしいねえ', '昔はもっと安かったよ', 'ばあちゃんの財布がびっくりしてるよ']},
  {k:'ノリ全開', hon:'くん', bud:1.05, like:['食事', 'お楽しみ'], hype:true, c5:[], c3:[], c1:[]},
  {k:'エンチャント済みカップル', hon:'さんたち', bud:1.15, like:['スイーツ', 'お楽しみ'],
    c5:['ふたりの記念日にしよ', 'また一緒に来ようね', '映える〜！', '半分こしたら最高', 'ここ、ふたりの店にしよ', '付き合って一番いい日かも'],
    c3:['まあまあだね', '雰囲気はいいね', 'ふたりなら何でも楽しい'],
    c1:['デート代がピンチ…', '次は割り勘ね', '彼の顔が引きつってる']},
  {k:'ゴージャスなセレブ', hon:'様', bud:1.6, like:['スイーツ', '食事', 'お楽しみ'],
    c5:['わたくしをうならせるなんて、やりますわね', 'このお店、買い取ってもよくってよ', '合格ですわ。むしろ満点ですわ', '執事にも体験させてあげたいわ', '感動で宝石がひとつ増えましたわ', 'ブラボー！店主を呼んでちょうだい', 'わたくしの別荘の近くにも出店なさい'],
    c3:['まあ、庶民の味としては合格ですわね', '悪くなくってよ', '及第点ですわ', 'わたくしの基準では、ふつうですわ'],
    c1:['このお値段、わたくしでも二度見しましたわ', 'お値段だけがゴージャスですわね', 'わたくしの格に届いていませんわ']},
  {k:'関西ノリのおばちゃん', hon:'さん', bud:0.95, like:['食事', 'スイーツ'],
    c5:['めっちゃええやん！知らんけど', 'これはほんまもんや', 'アメちゃんあげるわ', '明日も来たるで！', 'うちの近所にも出してや', '感動して自転車置いて帰りそうやわ'],
    c3:['まあまあやな', 'ふつうにいけるで', 'ええんちゃう？'],
    c1:['高っ！まけてや〜', 'この値段はあかんわ', 'おばちゃんの財布が泣いとるで']},
  {k:'ギャル', hon:'ちゃん', bud:1.0, like:['スイーツ', 'お楽しみ'],
    c5:['え、まじ神なんだけど', 'よすぎて語彙力どっか行った', 'ここ推しにするわ', '映えも中身も満点', 'テンションぶち上がり〜！', '友だち全員つれてくる'],
    c3:['ふつーにアリ', 'まあ悪くないじゃん', 'うん、エモいかも'],
    c1:['お財布ぴえん', '高すぎてむり〜', 'これはさすがにナシよりのナシ']},
];
const FOODY = /うま|おいし|味|食|腹|飯|喰|おかわり|クロワッサン|もぐもぐ/;
const CNAMES = ['たなか', 'すずき', 'さとう', 'やまだ', 'いとう', 'なかむら', 'こばやし', 'かとう', 'よしだ', 'まつもと', 'いのうえ', 'きむら', 'はやし', 'しみず', 'もり', 'あべ'];
function rateMeal(a, s) {
  const mi = menu(s.cur), T = a.ty; const ratio = s.price / (mi.ref * T.bud);
  let st = 3.4 + (mi.appeal - 4) * 0.3 - Math.max(0, ratio - 1) * 4 + Math.max(0, 1 - ratio) * 2 + (T.like.includes(catOf(s.cur)) ? 0.6 : 0) + ((s.decor || []).length >= 3 ? 0.3 : 0);
  st = Math.max(1, Math.min(5, Math.round(st)));
  const c = voiceFor(T, s.genre, st, ratio) + (st >= 4 ? '（大満足）' : st >= 3 ? '（満足）' : ratio > 1.05 ? '（高い…）' : '（いまいち）');
  a.order = s.cur; a.paid = s.price; a.stars = st; a.comment = c;
  G.voices = G.voices || []; G.voices.push({who:`${T.k}の${a.nm}${T.hon}`, dish:mi.name, fk:mi.fk, paid:s.price, st, c}); if (G.voices.length > 60) G.voices.shift();
  return c;
}
function showCust(a) {
  let el = $('#custcard'); if (!el) { el = document.createElement('div'); el.id = 'custcard'; $('#roomWrap').appendChild(el); }
  const T = a.ty, mi = a.order ? menu(a.order) : null;
  el.innerHTML = tx(`<b>${T.k}の${a.nm}${T.hon}</b>　予算${T.bud >= 1.2 ? 'たっぷり' : T.bud >= 1 ? 'ふつう' : 'ひかえめ'}${GWORDS[viewGenre()] ? '' : `・${T.like.join('と')}が好き`}<br>${mi ? `${mi.ic}${esc(mi.name)}を${yen(a.paid)}で注文・満足度 <span style="color:#e0a43c">${'★'.repeat(a.stars)}${'☆'.repeat(5 - a.stars)}</span><br>「${esc(a.comment)}」` : a.st === 'peek' || a.st === 'leave' ? '行列が長くて帰るところ…' : 'いま並んでる（まだ注文前）'}`);
  el.classList.add('on'); clearTimeout(G.custT); G.custT = setTimeout(() => el.classList.remove('on'), 4500);
}
function newAgent() {
  const a = mkAgent(); a.img = freeLook(a.ty); return a;
}
function mkAgent() {
  return {x:doorOut()[0], y:doorOut()[1] + (Math.random() - 0.5) * 0.4, st:'enter', path:[doorIn()], seed:Math.random() * 10,
    cloth:pick(CLOTH), skin:pick(SKIN), hair:pick(HAIR), long:Math.random() < 0.4, img:null, t:0, seat:null, ty:pick(CTYPES), nm:pick(CNAMES)};
}
function say(a, text, sec = 1.8) { if (bubbles.some(b => b.t > 0 && b.text === text)) text = pick(sayPool().filter(t => !bubbles.some(b => b.t > 0 && b.text === t))) || text; bubbles.push({a, text, t:sec}); }
function leave(a, text) { if (a.seat) { seatTaken.delete(a.seat.join()); a.seat = null; } a.st = 'leave'; a.path = [doorIn(), doorOut()]; if (text) say(a, text, 1.6); }
function animDiff(prev, st) {
  if (!prev || prev.ph !== 'day' || st.ph !== 'day') {
    if (st.ph !== 'day') for (const a of agents) if (a.st === 'queue' || a.st === 'enter') leave(a);
    return;
  }
  const s = st.shops.find(x => x.id === G.myShop), p = prev.shops.find(x => x.id === G.myShop); if (!s || !p) return;
  if (s.stock > p.stock) bakeT = 2.2;
  const nCust = Math.min(4, s.d.cust - p.d.cust), nSold = s.d.sold - p.d.sold, nStock = s.d.lostStock - p.d.lostStock, nLostQ = s.d.lostQueue - p.d.lostQueue;
  if (nCust > 0) SND.play('bell', 0, 0.5);
  for (let k = 0; k < Math.min(4, nSold); k++) SND.play('coin', k * 0.12, 0.05);
  if (nStock > 0) SND.play('soldout', 0, 1.5);
  for (let k = 0; k < nCust - Math.max(0, nLostQ); k++) if (agents.length < (ART.ready ? 9 : 16)) agents.push(newAgent());
  for (let k = 0; k < Math.min(2, nLostQ); k++) { const a = newAgent(); a.st = 'peek'; a.path = [doorIn()]; agents.push(a); }
  const queued = () => agents.filter(a => a.st === 'queue' || a.st === 'enter');
  for (let k = 0; k < nSold; k++) {
    const a = queued()[0];
    pops.push({gx:POP_AT[0], gy:POP_AT[1], t:-k * 0.45, dx:(k % 3 - 1) * 16, text:'+' + yen(s.price)});
    if (!a) continue;
    const seat = seatsFor(s.reno).find(q => !seatTaken.has(q.join()));
    const mi = menu(s.cur);
    const cm = rateMeal(a, s);
    if (seat && Math.random() < 0.75) { seatTaken.add(seat.join()); a.seat = seat; a.st = 'toseat'; a.path = [[seat[0], Math.max(seat[1], 3.9)], seat]; a.say = cm; }
    else leave(a, cm);
    if (Math.random() < 0.3 && staffAgents.length) say(pick(staffAgents), pick(['あざーす！！', 'おーいえー！', 'また来るべー！']), 1.2);
  }
  for (let k = 0; k < nStock; k++) { const a = queued()[0]; if (a) leave(a, tx(pick(['品切れ！？ブッチギレ〜〜！！', 'すまない！また今度来るべー！', '品切れ…仮眠して出直すわ']), viewGenre())); }
  const q = queued(); if (q.length > s.queue + 2) q.slice(s.queue + 2).forEach(a => leave(a));
}
let staffAgents = [];
function syncStaff(s) {
  const n = 1 + s.staff.length;
  const SP_ = ART.ready ? ART_SPOTS.staff : STAFF_SPOT;
  while (staffAgents.length < n) { const i = staffAgents.length; staffAgents.push({img:i === 0 ? (s.avatar || 's1') : ['s2', 's3', 's4'][(i - 1) % 3], x:SP_[i][0], y:SP_[i][1], seed:i * 3, cloth:i ? '#8d6e63' : s.color, skin:SKIN[i % 3], hair:HAIR[(i + 2) % 5], apron:true, cap:i ? s.color : null, owner:!i}); }
  staffAgents.length = n;
}
function moveAgents(dt) {
  const q = agents.filter(a => a.st === 'queue' || a.st === 'enter');
  q.forEach((a, i) => { if (a.st === 'queue' || (a.st === 'enter' && !a.path.length)) { a.st = 'queue'; a.path = [QSPOT(i)]; } });
  for (const a of agents) {
    a.walk = false;
    if (a.st === 'eat') { a.t -= dt; if (a.t <= 0) leave(a); continue; }
    const tg = a.path[0];
    if (!tg) {
      if (a.st === 'toseat') { a.st = 'eat'; a.t = 3 + Math.random() * 2; say(a, a.say || pick(sayPool()), 2); a.react = (a.stars || 3) >= 4 ? 'joy' : 'wave'; a.reactT = 1.3; }
      else if (a.st === 'peek') { leave(a, true ? pick(['行列ブッチギレ〜〜！！', 'すまない！また今度来るべー！', '並ぶのは今度やるべ！']) : '混んでる…'); }
      else if (a.st === 'leave') a.gone = true;
      continue;
    }
    const dx = tg[0] - a.x, dy = tg[1] - a.y, d = Math.hypot(dx, dy), sp = 2.4 * dt;
    if (d <= sp) { a.x = tg[0]; a.y = tg[1]; if (a.st !== 'queue') a.path.shift(); else a.path = []; }
    else { a.x += dx / d * sp; a.y += dy / d * sp; a.walk = true; }
  }
  agents = agents.filter(a => !a.gone);
}
function hash2(a, b) { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function line(p, q, col) { bx.strokeStyle = col; bx.lineWidth = 1; bx.beginPath(); bx.moveTo(Math.round(p[0]) + .5, Math.round(p[1]) + .5); bx.lineTo(Math.round(q[0]) + .5, Math.round(q[1]) + .5); bx.stroke(); }
function ell(x, y, rx, ry, col) { bx.fillStyle = col; bx.beginPath(); bx.ellipse(x, y, rx, ry, 0, 0, 7); bx.fill(); }
const upP = (p, h) => [p[0], p[1] - h];
let steam = [], bakeT = 0;
function drawFloor() {
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    for (let k = 0; k < 3; k++) {
      const v = hash2(gx * 7 + k, gy * 13);
      const c = v < 0.33 ? '#7c4a2a' : v < 0.66 ? '#875231' : '#704226';
      poly([iso(gx, gy + k / 3), iso(gx + 1, gy + k / 3), iso(gx + 1, gy + (k + 1) / 3), iso(gx, gy + (k + 1) / 3)], c);
      line(iso(gx, gy + k / 3), iso(gx + 1, gy + k / 3), 'rgba(70,35,15,.35)');
    }
    line(iso(gx + (gy % 2 ? 0.5 : 0), gy), iso(gx + (gy % 2 ? 0.5 : 0), gy + 1), 'rgba(70,35,15,.25)');
  }
}
function drawWalls(s, open) {
  const L0 = iso(0, 0), L1 = iso(0, N), R1 = iso(N, 0);
  // 白いタイル
  poly([L0, L1, upP(L1, WH), upP(L0, WH)], '#f3eee4');
  poly([L0, R1, upP(R1, WH), upP(L0, WH)], '#fbf7ef');
  for (let h = 18; h < WH; h += 5) { line(upP(L1, h), upP(L0, h), 'rgba(170,150,120,.28)'); line(upP(L0, h), upP(R1, h), 'rgba(170,150,120,.28)'); }
  for (let i = 1; i < N * 4; i++) {
    const a = iso(0, i / 4), b = iso(i / 4, 0);
    const off = (i % 2) ? 0 : 0;
    line([a[0], a[1] - 16 - off], [a[0], a[1] - WH], 'rgba(170,150,120,.2)');
    line([b[0], b[1] - 16 - off], [b[0], b[1] - WH], 'rgba(170,150,120,.2)');
  }
  // 腰板（木）
  poly([L0, L1, upP(L1, 16), upP(L0, 16)], '#8b5531');
  poly([L0, R1, upP(R1, 16), upP(L0, 16)], '#9b6139');
  for (let i = 0; i < N * 3; i++) { const a = iso(0, i / 3), b = iso(i / 3, 0); line([a[0], a[1] - 1], [a[0], a[1] - 15], 'rgba(60,30,10,.35)'); line([b[0], b[1] - 1], [b[0], b[1] - 15], 'rgba(60,30,10,.35)'); }
  poly([upP(L0, 16), upP(L1, 16), upP(L1, 18), upP(L0, 18)], '#6b4226'); poly([upP(L0, 16), upP(R1, 16), upP(R1, 18), upP(L0, 18)], '#7a4b2b');
  // 天井のふち
  poly([upP(L0, WH), upP(L1, WH), upP(L1, WH + 5), upP(L0, WH + 5)], '#6b4226'); poly([upP(L0, WH), upP(R1, WH), upP(R1, WH + 5), upP(L0, WH + 5)], '#7a4b2b');
  // 窓（右の壁）
  const w0 = iso(4.3, 0), w1 = iso(6.3, 0);
  poly([upP(w0, 21), upP(w1, 21), upP(w1, 45), upP(w0, 45)], '#7a4b2b');
  poly([upP(w0, 23), upP(w1, 23), upP(w1, 43), upP(w0, 43)], open ? '#a9dcf2' : '#3b3f6b');
  if (open) { poly([upP(w0, 30), upP(iso(5, 0), 34), upP(iso(5, 0), 31), upP(w0, 27)], 'rgba(255,255,255,.6)'); }
  const wm = iso(5.3, 0); line(upP(wm, 23), upP(wm, 43), '#7a4b2b');
  poly([upP(w0, 41), upP(iso(4.9, 0), 41), upP(iso(4.9, 0), 30), upP(w0, 34)], '#f4c548'); // カーテン
  poly([upP(iso(5.7, 0), 41), upP(w1, 41), upP(w1, 34), upP(iso(5.7, 0), 30)], '#f4c548');
  poly([upP(w0, 21), upP(w1, 21), upP(w1, 19), upP(w0, 19)], '#6b4226');
  // ポスター（右の壁）＝お店のポスターをドット絵で
  const p0 = iso(2.4, 0), p1 = iso(3.8, 0);
  poly([upP(p0, 31), upP(p1, 31), upP(p1, 50), upP(p0, 50)], '#6b4226');
  poly([upP(p0, 32), upP(p1, 32), upP(p1, 49), upP(p0, 49)], '#ffe27a');
  poly([upP(p0, 45), upP(p1, 45), upP(p1, 49), upP(p0, 49)], s.color);
  // 時計（左の壁）
  const ck = iso(0, 3.7); ell(ck[0], ck[1] - 38, 4, 4, '#6b4226'); ell(ck[0], ck[1] - 38, 3, 3, '#fffaf0');
  bx.fillStyle = '#3a2516'; bx.fillRect(Math.round(ck[0]), Math.round(ck[1] - 40), 1, 2); bx.fillRect(Math.round(ck[0]), Math.round(ck[1] - 38), 2, 1);
  // 黒板メニュー（左の壁）
  const m0 = iso(0, 1.4), m1 = iso(0, 3.0);
  poly([upP(m0, 22), upP(m1, 22), upP(m1, 44), upP(m0, 44)], '#8b5531');
  poly([upP(m0, 23), upP(m1, 23), upP(m1, 43), upP(m0, 43)], '#2f4a3a');
  for (let i = 0; i < 4; i++) line(upP(iso(0, 1.6), 39 - i * 4), upP(iso(0, 2.6), 39 - i * 4 + 0), 'rgba(255,255,255,.55)');
  // ドア（左の壁）
  const d0 = iso(0, 4.5), d1 = iso(0, 6.0);
  poly([d0, d1, upP(d1, 36), upP(d0, 36)], '#6b4226');
  poly([upP(d0, 1), upP(d1, 1), upP(d1, 34), upP(d0, 34)], '#a8703f');
  poly([upP(iso(0, 4.75), 14), upP(iso(0, 5.75), 14), upP(iso(0, 5.75), 31), upP(iso(0, 4.75), 31)], open ? '#cfeaf2' : '#4a3a5a');
  const kn = iso(0, 5.8); bx.fillStyle = '#f4c548'; bx.fillRect(Math.round(kn[0]), Math.round(kn[1] - 14), 2, 2);
  // 入口のしましまマット
  for (let k = 0; k < 6; k++) poly([iso(0.05, 4.6 + k * 0.23), iso(1.0, 4.6 + k * 0.23), iso(1.0, 4.83 + k * 0.23), iso(0.05, 4.83 + k * 0.23)], k % 2 ? '#fff6d8' : '#f4c548');
}
function drawLamp(gx, gy) {
  const [x, y] = iso(gx, gy);
  line([x, y - 66], [x, y - 52], '#3a2516');
  bx.fillStyle = '#f4c548'; bx.beginPath(); bx.moveTo(x - 5, y - 46); bx.lineTo(x + 5, y - 46); bx.lineTo(x + 3, y - 52); bx.lineTo(x - 3, y - 52); bx.closePath(); bx.fill();
  bx.fillStyle = '#fff6c0'; bx.fillRect(Math.round(x - 2), Math.round(y - 46), 4, 2);
  bx.fillStyle = 'rgba(255,230,150,.18)'; bx.beginPath(); bx.moveTo(x - 4, y - 45); bx.lineTo(x + 4, y - 45); bx.lineTo(x + 14, y - 20); bx.lineTo(x - 14, y - 20); bx.closePath(); bx.fill();
}
function drawOven() {
  box(0.2, 0.25, 1.35, 1.25, 34, '#c9d0ee', '#7c88c4', '#98a4d8');
  const f = iso(0.2, 1.5), g = iso(1.55, 1.5);
  // 扉の窓（焼いてる時は赤く光る）
  poly([upP(iso(0.4, 1.5), 8), upP(iso(1.35, 1.5), 8), upP(iso(1.35, 1.5), 22), upP(iso(0.4, 1.5), 22)], '#3a3550');
  poly([upP(iso(0.5, 1.5), 10), upP(iso(1.25, 1.5), 10), upP(iso(1.25, 1.5), 20), upP(iso(0.5, 1.5), 20)], bakeT > 0 ? (Math.floor(animTime * 6) % 2 ? '#ff9a3c' : '#ffb85c') : '#5a5470');
  line(upP(iso(0.45, 1.5), 26), upP(iso(1.3, 1.5), 26), '#5a6090');
  for (let i = 0; i < 3; i++) { const k = iso(0.55 + i * 0.3, 1.5); bx.fillStyle = '#2f3352'; bx.fillRect(Math.round(k[0]), Math.round(k[1] - 30), 2, 2); }
  // 上にのせたケーキ
  for (let i = 0; i < 3; i++) { const t = iso(0.45 + i * 0.35, 0.7); bx.fillStyle = '#f6d264'; bx.fillRect(Math.round(t[0] - 2), Math.round(t[1] - 38), 5, 3); bx.fillStyle = '#fff8dc'; bx.fillRect(Math.round(t[0] - 2), Math.round(t[1] - 38), 5, 1); }
  void f; void g;
}
function drawShelf() {
  box(2.0, 0.12, 3.0, 0.5, 30, '#d9a66d', '#9a6139', '#b47a48');
  for (let r = 0; r < 3; r++) {
    line(upP(iso(2.0, 0.62), 9 + r * 9), upP(iso(5.0, 0.62), 9 + r * 9), '#7a4b2b');
    for (let i = 0; i < 4; i++) {
      const p = iso(2.4 + i * 0.7, 0.62); const x = Math.round(p[0] - 4), y = Math.round(p[1] - 16 - r * 9);
      bx.fillStyle = '#5a3418'; bx.fillRect(x - 1, y - 1, 9, 8);
      if ((i + r) % 3 === 0) { bx.fillStyle = '#fff3d6'; bx.fillRect(x, y, 7, 6); bx.fillStyle = '#e8a33a'; bx.fillRect(x, y + 2, 7, 2); }
      else { bx.fillStyle = (i + r) % 3 === 1 ? '#d88a3a' : '#e9b65a'; bx.fillRect(x, y, 7, 6); bx.fillStyle = '#f7d895'; bx.fillRect(x + 1, y + 1, 4, 2); bx.fillStyle = '#a8602a'; bx.fillRect(x + 2, y + 4, 3, 1); }
    }
  }
}
function drawCounter(s) {
  box(1.3, 2.2, 3.8, 0.9, 13, '#f2dcb2', '#a8703f', '#c08551');
  for (let i = 0; i < 12; i++) { const p = iso(1.3 + i * 0.32, 3.1); line([p[0], p[1] - 1], [p[0], p[1] - 12], 'rgba(70,35,15,.35)'); }
  // ガラスのショーケース
  box(2.4, 2.28, 2.6, 0.75, 10, 'rgba(220,245,252,.55)', 'rgba(170,215,232,.75)', 'rgba(195,232,245,.75)', 13);
  const n = Math.min(4, Math.ceil(s.stock / 8));
  for (let i = 0; i < n; i++) {
    const p = iso(2.75 + i * 0.6, 2.6);
    const x = Math.round(p[0] - 4), y = Math.round(p[1] - 19);
    bx.fillStyle = '#5a3418'; bx.fillRect(x - 1, y - 2, 10, 8);
    bx.fillStyle = '#fffbe8'; bx.fillRect(x, y - 1, 8, 2);
    bx.fillStyle = '#f6d264'; bx.fillRect(x, y + 1, 8, 2);
    bx.fillStyle = '#b8742c'; bx.fillRect(x, y + 3, 8, 1);
    bx.fillStyle = '#f6d264'; bx.fillRect(x, y + 4, 8, 1);
    bx.fillStyle = '#e05a4f'; bx.fillRect(x + 3, y - 2, 2, 1);
  }
  for (let i = 0; i < 0; i++) {
    const p = iso(0, 0);
    const x = Math.round(p[0] - 2), y = Math.round(p[1] - 18);
    bx.fillStyle = '#ffffff'; bx.fillRect(x - 1, y + 3, 7, 1);
    bx.fillStyle = '#c98a2c'; bx.fillRect(x, y + 1, 5, 2);
    bx.fillStyle = '#f6d264'; bx.fillRect(x, y - 1, 5, 2);
    bx.fillStyle = '#fffbe8'; bx.fillRect(x, y - 2, 5, 1);
    if (i % 2) { bx.fillStyle = '#e05a4f'; bx.fillRect(x + 2, y - 3, 1, 1); }
  }
  const gl = iso(2.5, 3.03); line([gl[0] + 3, gl[1] - 22], [gl[0] + 9, gl[1] - 15], 'rgba(255,255,255,.8)');
  // レジ
  box(1.45, 2.35, 0.65, 0.55, 6, '#9aa2ab', '#666d76', '#7c838c', 13);
  const r = iso(1.75, 2.4); bx.fillStyle = '#7fe0a0'; bx.fillRect(Math.round(r[0] - 2), Math.round(r[1] - 24), 5, 3);
}
function drawTable(tx, ty, col) {
  const c = iso(tx + 0.4, ty + 0.4);
  // いす
  box(tx + 0.15, ty + 1.0, 0.38, 0.38, 5, col, '#a8703f', '#bf8550');
  box(tx + 1.0, ty + 0.15, 0.38, 0.38, 5, col, '#a8703f', '#bf8550');
  bx.fillStyle = '#6b4226'; bx.fillRect(Math.round(c[0] - 1), Math.round(c[1] - 7), 3, 7);
  ell(c[0], c[1] - 8, 10, 5.5, '#6b4226');
  ell(c[0], c[1] - 9, 9, 4.5, '#e9c08a');
  ell(c[0] - 2, c[1] - 10, 4, 1.5, '#f5d6a6');
  bx.fillStyle = '#ffffff'; bx.fillRect(Math.round(c[0] - 2), Math.round(c[1] - 11), 4, 2);
  bx.fillStyle = '#f4c548'; bx.fillRect(Math.round(c[0] + 3), Math.round(c[1] - 12), 2, 3);
}
function drawPlant(gx, gy, big) {
  const [x, y] = iso(gx, gy);
  bx.fillStyle = '#b8683c'; bx.fillRect(Math.round(x - 4), Math.round(y - 7), 8, 7); bx.fillStyle = '#d27e4a'; bx.fillRect(Math.round(x - 4), Math.round(y - 8), 8, 2);
  const g = big ? 1.5 : 1;
  ell(x, y - 14 * g, 7 * g, 6 * g, '#3f8a45'); ell(x - 3, y - 17 * g, 4 * g, 4 * g, '#5fae5a'); ell(x + 3, y - 12 * g, 4 * g, 3 * g, '#5fae5a'); ell(x - 1, y - 19 * g, 2 * g, 2 * g, '#86cf6e');
}
function drawRoom(dt) {
  if (ART.ready) { HB = 22; POP_AT = [1.6, 3.6]; return drawRoomArt(dt); }
  bx = buf.getContext('2d'); HB = 16; POP_AT = [2.3, 2.3];
  if (Math.abs((cv.clientWidth || CW) - CW) > 1) resize();
  const st = G.st, s = me(); if (!s) return;
  animTime += dt; if (bakeT > 0) bakeT -= dt;
  syncStaff(s); moveAgents(dt);
  const open = st.ph === 'day';
  bx.clearRect(0, 0, LW, LH);
  bx.fillStyle = '#d3dabd'; bx.fillRect(0, 0, LW, LH);
  const e0 = iso(0, N), e1 = iso(N, N), e2 = iso(N, 0);
  poly([e0, e1, [e1[0], e1[1] + 5], [e0[0], e0[1] + 5]], '#5a3a22'); poly([e1, e2, [e2[0], e2[1] + 5], [e1[0], e1[1] + 5]], '#4a2e1a');
  bx.fillStyle = 'rgba(60,40,20,.12)'; bx.beginPath(); bx.ellipse(OX, iso(N, N)[1] + 6, N * TW / 2, 5, 0, 0, 7); bx.fill();
  drawFloor();
  drawWalls(s, open);
  const things = [];
  things.push({d:1.4, f:drawOven});
  things.push({d:3.0, f:drawShelf});
  things.push({d:5.6, f:() => drawCounter(s)});
  TABLES.slice(0, nTables(s.reno)).forEach(([tx, ty]) => things.push({d:tx + ty + 0.8, f:() => drawTable(tx, ty, '#d9a441')}));
  things.push({d:6.9, f:() => drawPlant(6.45, 0.45, s.reno >= 2)});
  if (s.reno >= 2) things.push({d:6.9, f:() => drawPlant(0.45, 6.45, s.reno >= 4)});
  if (s.reno >= 4) things.push({d:7.6, f:() => drawPlant(6.5, 3.0, false)});
  for (const a of staffAgents) things.push({d:a.x + a.y, f:() => person(a.x, a.y, {...a, walk:false})});
  for (const a of agents) things.push({d:a.x + a.y + (a.st === 'eat' ? 0.3 : 0), f:() => person(a.x, a.y, {...a, sit:a.st === 'eat'})});
  things.sort((a, b) => a.d - b.d).forEach(t => t.f());
  drawLamp(4.4, 2.7); if (s.reno >= 2) drawLamp(4.9, 4.9); if (s.reno >= 3) drawLamp(2.5, 5.6);
  // 湯気
  if (open && Math.random() < (bakeT > 0 ? 0.6 : 0.2)) steam.push({x:iso(0.9, 0.9)[0] + (Math.random() - 0.5) * 8, y:iso(0.9, 0.9)[1] - 40, t:0});
  for (const p of steam) { p.t += dt; p.y -= dt * 10; p.x += Math.sin(p.t * 4 + p.y) * dt * 4; bx.fillStyle = `rgba(255,255,255,${Math.max(0, 0.75 - p.t * 0.5)})`; bx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
  steam = steam.filter(p => p.t < 1.5);
  if (!open) { bx.fillStyle = 'rgba(50,35,70,.25)'; bx.fillRect(0, 0, LW, LH); }
  // 拡大
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, 0, 0, LW, LH, 0, 0, LW * SC * DPR, LH * SC * DPR);
  ctx.setTransform(SC * DPR, 0, 0, SC * DPR, 0, 0);
  drawOverlays(dt, s, st, open, [iso(3.1, 0)[0], iso(3.1, 0)[1] - 34], iso(0, 5.25), iso(3.7, 2.5), iso(4.7, 3.2));
}
function drawOverlays(dt, s, st, open, pc, door, soldAt, priceAt) {
  const font = px => `${px}px "DotGothic16","Hiragino Sans",sans-serif`;
  ctx.textAlign = 'center';
  // 看板
  ctx.font = font(7); const tw = ctx.measureText(s.shop).width + 12;
  ctx.fillStyle = '#6b4226'; ctx.fillRect(LW / 2 - tw / 2 - 1, 2, tw + 2, 13); ctx.fillStyle = '#ffd96b'; ctx.fillRect(LW / 2 - tw / 2, 3, tw, 11);
  ctx.fillStyle = '#fff3b0'; ctx.fillRect(LW / 2 - tw / 2, 3, tw, 2);
  ctx.fillStyle = '#4a2f1b'; ctx.fillText(s.shop, LW / 2, 12);
  // ポスターの中身
  { const fi = ART.img['f_' + menu(s.cur).fk]; if (fi) drawImg('f_' + menu(s.cur).fk, pc[0], pc[1] - 13, 18); }
  if (G.snapClean) return;
  ctx.font = font(6);
  if (s.stock === 0 && open) { const [x, y] = soldAt; ctx.fillStyle = '#e05a4f'; { const w = ctx.measureText(tx('品切れ', s.genre)).width + 6; ctx.fillRect(x - w / 2, y - 34, w, 9); } ctx.fillStyle = '#fff'; ctx.fillText(tx('品切れ', s.genre), x, y - 27.5); }
  if (!open) { const [x, y] = door; ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x - 15, y - 44, 30, 9); ctx.fillStyle = '#ffd96b'; ctx.fillText('準備中', x, y - 37.5); }
  if (st.fest.active) { ctx.fillStyle = '#e05a4f'; ctx.font = font(6); ctx.fillText('まつり開催中 ', LW / 2, 24); }
  // ふきだし
  ctx.font = font(6);
  for (const b of bubbles) b.t -= dt;
  const placed = [];
  for (const b of bubbles.filter(b => b.t > 0).slice(-2)) {
    const a = b.a; const [x0, y] = iso(a.x, a.y);
    const w = ctx.measureText(b.text).width + 8;
    const x = clamp(x0, w / 2 + 2, LW - w / 2 - 2);
    let yy = y - (a.st === 'eat' ? HB * 0.8 : HB) - 16;
    for (const o of agents.concat(staffAgents)) { if (o === a) continue; const [hx, hy] = iso(o.x, o.y); const top = hy - (o.st === 'eat' ? HB * 0.8 : HB + 1); if (Math.abs(hx - x) < w / 2 + 5 && yy + 14 > top && yy < top + 8) yy = top - 15; }
    for (const q of placed) if (Math.abs(q[0] - x) < (w + q[2]) / 2 && Math.abs(q[1] - yy) < 12) yy = q[1] - 13;
    placed.push([x, yy, w]);
    ctx.globalAlpha = Math.min(1, b.t * 3);
    ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x - w / 2 - 2, yy - 2, w + 4, 12); ctx.fillStyle = '#fff'; ctx.fillRect(x - w / 2, yy, w, 8);
    ctx.fillStyle = '#4a2f1b'; ctx.beginPath(); ctx.moveTo(x0 - 3, yy + 10); ctx.lineTo(x0 + 3, yy + 10); ctx.lineTo(x0, yy + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a2f1b'; ctx.fillText(b.text, x, yy + 6.5);
    ctx.globalAlpha = 1;
  }
  bubbles = bubbles.filter(b => b.t > 0 && !b.a.gone);
  // +¥（コイン付き）
  ctx.font = font(7);
  for (const p of pops) {
    p.t += dt; if (p.t < 0) continue; const [x0, y] = iso(p.gx, p.gy); const x = x0 + (p.dx || 0);
    const yy = y - 30 - p.t * 16;
    ctx.globalAlpha = Math.max(0, 1 - p.t / 1.1);
    ctx.fillStyle = '#c98a1c'; ctx.beginPath(); ctx.arc(x - 12, yy - 2.5, 3.2, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(x - 12, yy - 2.5, 2.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2412'; for (const [ox, oy] of [[-.6, 0], [.6, 0], [0, -.6], [0, .6]]) ctx.fillText(p.text, x + 2 + ox, yy + oy);
    ctx.fillStyle = '#ffd84a'; ctx.fillText(p.text, x + 2, yy);
    ctx.globalAlpha = 1;
  }
  pops = pops.filter(p => p.t < 1.1);
  // 値札（いちばん手前）
  const tg = priceAt; ctx.font = font(6);
  const pt = tx('1個', s.genre) + yen(s.price); const pw = ctx.measureText(pt).width + 6;
  ctx.fillStyle = '#4a2f1b'; ctx.fillRect(tg[0] - pw / 2 - 1, tg[1] - 4, pw + 2, 9); ctx.fillStyle = '#fff'; ctx.fillRect(tg[0] - pw / 2, tg[1] - 3, pw, 7);
  ctx.fillStyle = '#4a2f1b'; ctx.fillText(pt, tg[0], tg[1] + 2.5);
}
// ===== ChatGPTで描いた素材を使う描画 =====
// 動きのコマがあるお客（歩く4コマ・食べる2コマ・喜ぶ・手をふる）
const FRAMES = new Set(Array.from({length:16}, (_, i) => 'c' + (i + 1))), FR_NAMES = ['w0', 'w1', 'w2', 'w3', 'eat0', 'eat1', 'joy', 'wave'];
const ART = {ready:false, img:{}};
function makeGold() {
  for (const g in GOLD) { const b = ART.img[GOLD[g].base]; if (!b) continue; const c = document.createElement('canvas'); c.width = b.naturalWidth; c.height = b.naturalHeight; const x = c.getContext('2d');
    x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), P = d.data;
    for (let i = 0; i < P.length; i += 4) { if (!P[i + 3]) continue; const L = (P[i] * 0.3 + P[i + 1] * 0.59 + P[i + 2] * 0.11) / 255; const t = Math.min(1, L * 1.25);
      P[i] = Math.round(t < 0.5 ? 110 + 290 * t : 255); P[i + 1] = Math.round(t < 0.5 ? 70 + 260 * t : 200 + 100 * (t - 0.5)); P[i + 2] = Math.round(t < 0.6 ? 10 + 60 * t : 46 + 330 * (t - 0.6)); }
    x.putImageData(d, 0, 0); x.globalCompositeOperation = 'source-atop'; const gr = x.createLinearGradient(0, 0, c.width, c.height); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,220,.45)'); gr.addColorStop(0.55, 'rgba(255,255,220,0)'); x.fillStyle = gr; x.fillRect(0, 0, c.width, c.height);
    const im = new Image(); im.src = c.toDataURL(); ART.img['gold_' + g] = im; }
}
(function loadArt() {
  const names = ['map_base.jpg', 'b_shut1.png', 'b_shut2.png', 'b_bakery.png', 'b_cafe.png', 'b_ramen.png', 'b_korean.png', 'b_wagashi.png', 'b_veg.png', 'b_book.png', 'b_bath.png', 'b_game.png', 'b_flower.png', 'b_sauna.png', 'b_takoyaki.png', 'b_izakaya.png', 'b_dagashi.png', 'b_record.png', 'b_salon.png', 'b_taiyaki.png', 'b_curry.png', 'b_furugi.png', 'b_photo.png', 'b_laundry.png', 'b_onsen.png',
    ...[...FRAMES].flatMap(c => FR_NAMES.map(f => c + '_' + f + '.png')),
    ...DECOR.filter(x => !x.gold).map(x => x.id + '.png'), ...Object.keys(RECIPES).map(k => 'f_' + k.replace(/\+/g, '_') + '.png'), 'f_fail.png', ...['shop', 'friends', 'town', 'menu', 'staff', 'bank'].map(k => 'i_' + k + '.png'), 'm_yagura.png', 'm_takoyaki.png', 'm_statue.png', 'm_arch.png', 'g_cafe_counter.png', 'g_cafe_shelf.png', 'g_cafe_poster.png', 'g_cafe_table.png', 'g_ramen_counter.png', 'g_ramen_shelf.png', 'g_ramen_sign.png', 'g_ramen_stool.png', 'g_korean_table.png', 'g_korean_jars.png', 'g_korean_neon.png', 'g_korean_stool.png', 'g_onsen_bath.png', 'g_onsen_bandai.png', 'g_onsen_milk.png', 'g_sauna_stove.png', 'g_sauna_bench.png', 'g_sauna_cold.png', 'g_tako_stall.png', 'g_iza_grill.png', 'g_iza_shelf.png', 'g_iza_lantern.png', 'g_dag_shelf.png', 'g_dag_gacha.png', 'g_rec_shelf.png', 'g_rec_player.png', 'g_rec_poster.png', 'g_salon_chair.png', 'g_salon_shampoo.png', 'g_salon_pole.png', 'g_tai_stall.png', 'g_tai_case.png', 'g_tai_deco.png', 'g_curry_stove.png', 'g_curry_shelf.png', 'g_curry_deco.png', 'g_furu_counter.png', 'g_furu_rack.png', 'g_furu_mirror.png', 'g_photo_camera.png', 'g_photo_light.png', 'g_photo_shelf.png', 'g_laundry_washer.png', 'g_towel_shelf.png', 'x_deck.png', 'x_stairs.png', 'x_parasol.png', 'x_garden.png', 'p_lantern.png', 'p_stage.png', 'p_parking.png', 'p_gate.png', 'p_tourist.png', 'p_fountain.png', 'room_bg.jpg', 'oven.png', 'showcase.png', 'shelf.png', 'register.png', 'table.png', 'stool.png', 'plant.png', 'lamp.png', 'cake.png',
    ...Array.from({length:16}, (_, i) => 'c' + (i + 1) + '.png'), 's1.png', 's2.png', 's3.png', 's4.png'];
  let left = names.length;
  for (const n of names) {
    const im = new Image();
    const done = ok => { if (!ok) delete ART.img[n.split('.')[0]]; if (--left === 0) { makeGold(); ART.ready = true; staffAgents = []; agents = []; resize(); } };
    im.onload = () => done(true);
    im.onerror = () => done(false);
    im.src = 'assets/' + n;
    ART.img[n.split('.')[0]] = im;
  }
})();
// 背景画像の床の角（元画像1254pxでの位置）：奥(627,536) 右(1187,822) 左(72,815) 手前(627,1128)
function artLayout() {
  const k = LW / 1254;
  TW = 160 * k; TH = 81.7 * k; OX = 627 * k; OY = 536 * k;
  return k;
}
// 部屋の中の配置（ChatGPTの家具の向きに合わせた）
const ART_SPOTS = {
  door: [[-1.0, 5.05], [0.5, 5.05]],
  queue: [[2.45, 2.7], [2.85, 3.6], [3.25, 4.5], [3.65, 5.4], [4.05, 6.3]],
  staff: [[1.05, 4.0], [0.5, 2.3], [0.5, 1.6], [1.45, 0.7]],
  tables: [[4.7, 1.7], [5.5, 3.9], [1.8, 5.9]],
};
const TERRACE_SEATS = [[8.83, 4.97], [9.64, 4.17]]; // テラスのパラソル席（部屋の外）
function artSeats(reno) { const out = []; ART_SPOTS.tables.slice(0, nTables(reno)).forEach(([tx, ty]) => out.push([tx - 0.1, ty + 0.85], [tx + 0.85, ty - 0.1])); if (reno >= 4) out.push(...TERRACE_SEATS); return out; }
function drawImg(name, x, y, w, flip) {
  const im = ART.img[name]; const h = w * im.naturalHeight / im.naturalWidth;
  if (flip) { ctx.save(); ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, y, w, h); ctx.restore(); }
  else ctx.drawImage(im, x - w / 2, y, w, h);
  return h;
}
// 足元(gx,gy)に、下端をそろえて置く
function placeImg(name, gx, gy, w, lift = 0, flip = false) {
  const im = ART.img[name]; const [x, y] = iso(gx, gy); const h = w * im.naturalHeight / im.naturalWidth;
  drawImg(name, x, y - h - lift, w, flip);
  return h;
}
// 強化カードで店の中に増える物（ドット絵で描く。Lvが上がると数や大きさが増える）
function perkThings(things, s, T) {
  const P = s.perks || {}, u = T / 22, R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const at = (gx, gy, f) => things.push({d:gx + gy, f:() => { const [x, y] = iso(gx, gy); f(x, y); }});
  const gold = (f) => { ctx.save(); ctx.filter = 'sepia(1) saturate(5) hue-rotate(-12deg) brightness(1.15)'; f(); ctx.restore(); };
  if (P.yobi) at(5.9, 6.4, (x, y) => { R(x - u * .4, y - u * 22, u * .8, u * 22, '#6b4226'); const c = ['#e05a4f', '#4a90d9', '#f0b23c', '#5bb36a', '#c46ad1'];
    for (let i = 0; i < Math.min(P.yobi, 3); i++) { const yy = y - u * (21 - i * 0.5) + i * 0; R(x + u * .4 + i * u * 0, yy + i * u * 6.5, u * 6, u * 6, c[i]); R(x + u * 1.2, yy + i * u * 6.5 + u * 1.5, u * 4, u * .8, '#fff8e6'); R(x + u * 1.2, yy + i * u * 6.5 + u * 3.2, u * 3, u * .8, '#fff8e6'); } });
  if (P.narabi) at(3.8, 2.8, (x, y) => { const w = u * (12 + P.narabi * 2); R(x - w / 2, y - u * 6, w, u * 3, '#a8703f'); R(x - w / 2, y - u * 7, w, u * 1.2, '#d9a066'); R(x - w / 2, y - u * 11, w, u * 1.2, '#a8703f'); R(x - w / 2 + u, y - u * 11, u, u * 5, '#6b4226'); R(x + w / 2 - u * 2, y - u * 11, u, u * 5, '#6b4226'); R(x - w / 2 + u, y - u * 3, u * 1.2, u * 3, '#6b4226'); R(x + w / 2 - u * 2.2, y - u * 3, u * 1.2, u * 3, '#6b4226'); });
  if (P.nebari && ART.img.d_board) things.push({d:3.1 + 0.45, f:() => placeImg('d_board', 3.1, 0.45, T * (0.45 + 0.04 * P.nebari))});
  if (P.shiire) at(2.45, 0.5, (x, y) => { for (let i = 0; i < Math.min(P.shiire, 4); i++) { const bx = x - u * 5 + (i % 2) * u * 5.5, by = y - u * 5 - Math.floor(i / 2) * u * 5; R(bx, by, u * 5, u * 5, '#b07a45'); R(bx, by, u * 5, u * .8, '#d9a066'); R(bx + u * 2.2, by, u * .6, u * 5, '#8a5a2e'); } });
  if (P.chip) things.push({d:9.9, f:() => { const [x, y] = iso(1.2, 3.4); const h = u * (4 + P.chip); R(x - u * 2, y - u * 16 - h, u * 4, h, 'rgba(200,235,255,.9)'); R(x - u * 2, y - u * 16 - h, u * 4, u, '#8a5a2e'); for (let i = 0; i < P.chip + 1; i++) R(x - u * 1.4 + (i % 2) * u * 1.4, y - u * 16 - u * (1.2 + i * .9), u * 1.3, u * .8, '#f0b23c'); }});
  if (P.renkin) at(3.95, 0.55, (x, y) => { const r = u * (4 + P.renkin * .6); ctx.fillStyle = '#3a3a48'; ctx.beginPath(); ctx.ellipse(x, y - r, r * 1.1, r, 0, 0, Math.PI * 2); ctx.fill(); R(x - r * 1.1, y - r * 1.9, r * 2.2, u, '#5a5a6a'); R(x - r, y - r * 1.9 - u, r * 2, u, '#7ee07a'); if (Math.random() < .3) R(x - r / 2 + Math.random() * r, y - r * 2.4 - Math.random() * u * 4, u, u, '#b8ffb0'); });
  if (P.kami && ART.img.d_cat) things.push({d:1.6 + 0.45, f:() => gold(() => placeImg('d_cat', 1.6, 0.45, T * (0.5 + 0.05 * P.kami)))});
  if (P.ougon && ART.img.register) things.push({d:1.5 + 4.1 + 0.01, f:() => gold(() => placeImg('register', 1.75, 4.45, T * 0.74))});
  if (P.hayate && !P.ougon && ART.img.register) things.push({d:1.5 + 4.1 + 0.01, f:() => { ctx.save(); ctx.filter = 'hue-rotate(160deg) saturate(1.4)'; placeImg('register', 1.75, 4.45, T * 0.72); ctx.restore(); }});
  if (P.noren) things.push({d:20, f:() => { const [x, y] = iso(0.02, 3.3); const c = P.noren >= 2 ? '#2a4d8f' : '#8a2a2a'; R(x - u * 10, y - u * 40, u * 20, u * .8, '#6b4226'); for (let i = 0; i < 4; i++) { R(x - u * 9.5 + i * u * 4.8, y - u * 39 + i * u * 2.4, u * 4.3, u * 12, c); R(x - u * 8.4 + i * u * 4.8, y - u * 35 + i * u * 2.4, u * 2, u * 2, '#fff8e6'); } }});
  if (P.kanban) things.push({d:21, f:() => { const [x, y] = iso(0, 2.5); const t = animTime * 3; for (let i = 0; i < 2 + P.kanban; i++) { const a = t + i * 2.1, sx = x + Math.cos(a) * u * 14, sy = y - 47 + Math.sin(a * 1.3) * u * 4; if (Math.sin(t * 2 + i) > 0.2) { R(sx - u * .5, sy - u * 2.5, u, u * 5, '#fff36b'); R(sx - u * 2.5, sy - u * .5, u * 5, u, '#fff36b'); } } }});
}
function drawRoomArt(dt) {
  if (Math.abs((cv.clientWidth || CW) - CW) > 1) resize();
  const st = G.st; const s = (G.peek && st.shops.find(x => x.id === G.peek)) || me(); if (!s) return;
  animTime += dt; if (bakeT > 0) bakeT -= dt;
  syncStaff(s); moveAgents(dt);
  const open = st.ph === 'day';
  const k = artLayout();
  ctx.setTransform(SC * DPR, 0, 0, SC * DPR, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#d3dabd'; ctx.fillRect(0, 0, LW, LH);
  ctx.drawImage(ART.img.room_bg, 0, 0, 1254 * k, 1254 * k);
  bx = ctx;
  // 広げた店：テラス（Lv4〜）と2階への階段（Lv5）は、部屋の外の手前に付ける
  const bgImg = (n, cx, by, w) => { const im = ART.img[n]; if (!im) return; const W = w * k, H = W * im.naturalHeight / im.naturalWidth; ctx.drawImage(im, cx * k - W / 2, by * k - H, W, H); };
  if (s.reno >= 4) bgImg('x_deck', 1035, 1195, 430);
  if (s.reno >= 5) bgImg('x_stairs', 215, 1195, 250);
  // 入口のマット
  for (let i = 0; i < 6; i++) poly([iso(0.1, 4.45 + i * 0.2), iso(1.0, 4.45 + i * 0.2), iso(1.0, 4.65 + i * 0.2), iso(0.1, 4.65 + i * 0.2)], i % 2 ? 'rgba(255,246,216,.95)' : 'rgba(244,197,72,.95)');
  // 左の壁のポスター
  const p0 = iso(0, 1.6), p1 = iso(0, 3.4);
  poly([upP(p0, 38), upP(p1, 38), upP(p1, 62), upP(p0, 62)], '#6b4226');
  poly([upP(p0, 39), upP(p1, 39), upP(p1, 61), upP(p0, 61)], '#ffe27a');
  poly([upP(p0, 39), upP(p1, 39), upP(p1, 44), upP(p0, 44)], s.color);
  const things = [];
  const T = TW; // 1マスの幅
  // ジャンルごとの内装（パン屋以外はオーブン・ケーキを置かない）
  const GK = s.genre || 'bakery';
  const GI = {
    cafe:{back:'d_books', counter:'g_cafe_counter', shelf:'g_cafe_shelf', deco:'g_cafe_poster', table:'g_cafe_table', tint:'rgba(110,170,110,.40)'},
    ramen:{back:'g_ramen_counter', counter:'g_ramen_shelf', shelf:'g_ramen_sign', deco:'d_planter', stool:'g_ramen_stool', tint:'rgba(200,70,40,.30)'},
    korean:{back:'g_korean_jars', counter:'g_korean_table', shelf:'g_korean_neon', deco:'d_planter', table:'g_korean_table', stool:'g_korean_stool', tint:'rgba(70,110,180,.50)'},
    wagashi:{back:'d_niche', shelf:'d_planter', deco:'d_cat', showcase:true, stool:'stool', tint:'rgba(180,140,70,.38)'},
    onsen:{back:'g_onsen_bath', counter:'g_onsen_bandai', shelf:'g_onsen_milk', deco:'g_towel_shelf', tint:'rgba(120,170,200,.38)'},
    sauna:{back:'g_sauna_bench', counter:'g_towel_shelf', shelf:'g_sauna_stove', deco:'g_sauna_cold', tint:'rgba(190,130,80,.42)'},
    takoyaki:{back:'g_iza_lantern', counter:'g_tako_stall', shelf:'d_board', deco:'d_planter', tint:'rgba(230,120,90,.30)'},
    izakaya:{back:'g_iza_shelf', counter:'g_iza_grill', shelf:'g_iza_lantern', deco:'d_planter', tint:'rgba(150,80,50,.42)'},
    dagashi:{back:'d_niche', counter:'g_dag_shelf', shelf:'g_dag_shelf', deco:'g_dag_gacha', tint:'rgba(240,200,120,.32)'},
    record:{back:'g_rec_shelf', counter:'g_rec_player', shelf:'g_rec_poster', deco:'d_juke', tint:'rgba(90,80,140,.42)'},
    salon:{back:'g_salon_shampoo', counter:'g_salon_chair', shelf:'g_towel_shelf', deco:'g_salon_pole', tint:'rgba(230,210,230,.35)'},
    taiyaki:{back:'g_tai_case', counter:'g_tai_stall', shelf:'g_tai_deco', deco:'d_planter', tint:'rgba(230,160,90,.30)'},
    curry:{back:'g_curry_shelf', counter:'g_curry_stove', shelf:'g_curry_deco', deco:'d_planter', tint:'rgba(200,120,50,.36)'},
    furugi:{back:'g_furu_mirror', counter:'g_furu_counter', shelf:'d_niche', deco:'d_planter', tint:'rgba(150,120,90,.34)'},
    photo:{back:'g_photo_light', counter:'g_photo_shelf', shelf:'g_photo_camera', deco:'d_planter', tint:'rgba(240,220,180,.30)'},
  }[GK] || {};
  if (GI.tint) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; const Hh = 470 * k;
    poly([iso(0, 0), iso(0, 7.6), upP(iso(0, 7.6), Hh), upP(iso(0, 0), Hh)], GI.tint);
    poly([iso(0, 0), iso(7.6, 0), upP(iso(7.6, 0), Hh), upP(iso(0, 0), Hh)], GI.tint); ctx.restore(); }
  // ジャンルごとの壁（サウナは板張り、居酒屋は格子、レコード屋は濃い色など）
  const SKIN = {sauna:['#a8693a', 0.9, 0.38, '#6b3f1f'], izakaya:['#4a2c1c', 0.55, 0.5, '#2a160c'], record:['#2c2a4a', 0.6, 0, ''], onsen:['#bfe3ef', 0.45, 0, ''], salon:['#fbeaf0', 0.5, 0, ''], dagashi:['#c99355', 0.5, 0.6, '#8a5a2b'], takoyaki:['#f6d7a8', 0.35, 0, ''], taiyaki:['#f6e1b5', 0.35, 0, ''], curry:['#e9b872', 0.4, 0, ''], furugi:['#8b6b4a', 0.45, 0.5, '#5c4430'], photo:['#f3efe6', 0.4, 0, '']}[GK];
  if (SKIN) { const [col, al, sp, lc] = SKIN, Hh = 470 * k;
    const wall = (a0, a1, side, h0 = 0) => { const P = t => side ? iso(t, 0) : iso(0, t); return [upP(P(a0), h0), upP(P(a1), h0), upP(P(a1), Hh), upP(P(a0), Hh)]; };
    const pieces = [wall(0, 4.15, 0), wall(5.95, 7.6, 0), wall(4.15, 5.95, 0, Hh * 0.8), wall(0, 7.6, 1)];
    ctx.save(); ctx.globalAlpha = al; for (const q of pieces) poly(q, col); ctx.restore();
    if (sp) { ctx.save(); ctx.strokeStyle = lc; ctx.globalAlpha = 0.55; ctx.lineWidth = 0.6;
      for (let t = sp; t < 7.6; t += sp) for (const side of [0, 1]) { if (!side && t > 4.15 && t < 5.95) continue; const P = side ? iso(t, 0) : iso(0, t); const a = upP(P, 0), b = upP(P, Hh); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.restore(); }
    poly([upP(p0, 38), upP(p1, 38), upP(p1, 62), upP(p0, 62)], '#6b4226'); poly([upP(p0, 39), upP(p1, 39), upP(p1, 61), upP(p0, 61)], '#ffe27a'); poly([upP(p0, 39), upP(p1, 39), upP(p1, 44), upP(p0, 44)], s.color); }
  // ランクの「証」：壁に増えていく（雑誌の切り抜き→サイン色紙→表彰状→金の看板）
  { const gr = s.grow || 0;
    const W2 = (side, t) => side ? iso(t, 0) : iso(0, t);
    const plate = (side, t0, t1, h0, h1, frame, fill) => { const a = W2(side, t0), b = W2(side, t1); poly([upP(a, h0), upP(b, h0), upP(b, h1), upP(a, h1)], frame); const a2 = W2(side, t0 + 0.06), b2 = W2(side, t1 - 0.06); poly([upP(a2, h0 + 1.2), upP(b2, h0 + 1.2), upP(b2, h1 - 1.2), upP(a2, h1 - 1.2)], fill); return [a2, b2]; };
    if (gr >= 1) { const [a, b] = plate(0, 0.35, 1.3, 40, 62, '#d9d2c0', '#fbf8ee'); for (let r = 0; r < 4; r++) { const y0 = 45 + r * 4; poly([upP(a, y0), upP(b, y0), upP(b, y0 + 1.2), upP(a, y0 + 1.2)], '#9a9080'); } poly([upP(a, 56), upP(iso(0, 0.8), 56), upP(iso(0, 0.8), 59), upP(a, 59)], '#e05a4f'); }
    if (gr >= 2) { plate(1, 0.35, 1.05, 40, 62, '#c9a23c', '#fffdf6'); const q = upP(iso(0.7, 0), 51); ctx.strokeStyle = '#2b2b5c'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(q[0] - 3.5, q[1] + 2); ctx.bezierCurveTo(q[0] - 1, q[1] - 5, q[0] + 1, q[1] + 5, q[0] + 3.5, q[1] - 2); ctx.stroke(); }
    if (gr >= 3) { plate(1, 1.25, 2.05, 40, 62, '#7a4a1e', '#fff6d8'); const m = upP(iso(1.65, 0), 51); ctx.fillStyle = '#e0b030'; ctx.beginPath(); ctx.arc(m[0], m[1] + 3, 2.4, 0, 7); ctx.fill(); ctx.fillStyle = '#c0392b'; ctx.fillRect(m[0] - 4, m[1] - 5, 8, 1.4); }
    if (gr >= 4) { plate(1, 2.2, 3.3, 38, 64, '#8a5a12', '#f4c548'); const m = upP(iso(2.75, 0), 50); ctx.save(); ctx.font = '6px "DotGothic16",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#6b3f12'; ctx.fillText('商店街', m[0], m[1] - 2); ctx.fillText('の顔', m[0], m[1] + 6); ctx.globalAlpha = 0.5 + 0.5 * Math.sin(animTime * 3); ctx.fillStyle = '#fff'; const sp = upP(iso(2.3 + (animTime * 0.6 % 0.9), 0), 60); ctx.fillRect(sp[0], sp[1], 1.5, 1.5); ctx.restore(); } }
  if (GK === 'bakery' || !GI.back) things.push({d:0.9 + 0.6, f:() => placeImg('oven', 1.5, 1.2, T * 1.2)});
  else things.push({d:0.9 + 0.6, f:() => placeImg(GI.back, GI.back === 'g_ramen_counter' ? 1.6 : 1.4, 1.1, T * (SZ[GI.back] || (GI.back === 'g_ramen_counter' ? 1.5 : 1.15)))});
  const img = k => ART.img[k] ? k : null;
  const SZ = {g_onsen_bath:1.6, g_onsen_bandai:1.3, g_onsen_milk:0.9, g_towel_shelf:0.9, g_sauna_bench:1.5, g_sauna_stove:0.9, g_sauna_cold:1.1, g_tako_stall:1.6, g_iza_grill:1.4, g_iza_shelf:1.3, g_iza_lantern:0.6, g_dag_shelf:1.2, g_dag_gacha:0.6, g_rec_shelf:1.3, g_rec_player:1.1, g_rec_poster:0.7, g_salon_chair:1.3, g_salon_shampoo:1.3, g_salon_pole:0.45, d_board:0.6, g_tai_stall:1.6, g_tai_case:1.3, g_tai_deco:0.9, g_curry_stove:1.5, g_curry_shelf:1.3, g_curry_deco:0.9, g_furu_counter:1.6, g_furu_mirror:1.2, g_furu_rack:1.3, g_photo_light:1.4, g_photo_shelf:1.5, g_photo_camera:0.9};
  things.push({d:6.0 + 0.4, f:() => placeImg(img(GI.shelf) || 'shelf', 6.55, 0.95, T * (SZ[GI.shelf] || {g_korean_neon:0.8, g_ramen_sign:0.8, d_planter:0.8}[GI.shelf] || 1.4))});
  if (img(GI.counter)) {
    things.push({d:1.4 + 2.6, f:() => placeImg(GI.counter, 1.9, 3.75, T * (SZ[GI.counter] || (GI.counter === 'g_ramen_shelf' ? 1.2 : GI.counter === 'g_korean_table' ? 1.4 : 1.75)), 0, GI.counter === 'g_cafe_counter')});
  } else things.push({d:1.4 + 2.6, f:() => {
    const h = placeImg('showcase', 1.9, 3.75, T * 1.75);
    const n = Math.min(3, Math.ceil(s.stock / 10));
    ctx.globalAlpha = 0.9;
    if (!GI.showcase) for (let i = 0; i < n; i++) placeImg('cake', 1.45, 2.1 + i * 0.5, T * 0.34, h * 0.33);
    ctx.globalAlpha = 1;
  }});
  if (img(GI.deco)) things.push({d:2.4 + 6.0, f:() => placeImg(GI.deco, 2.4, 6.1, T * (SZ[GI.deco] || (GI.deco === 'd_planter' ? 0.7 : 0.75)))});
  things.push({d:1.5 + 4.1, f:() => placeImg('register', 1.75, 4.45, T * 0.72)});
  const SEATK = {sauna:['g_sauna_bench', 'g_sauna_bench', 'g_sauna_bench'], onsen:['g_onsen_bath', 'g_onsen_bath', 'g_sauna_bench'], salon:['g_salon_chair', 'g_salon_chair', 'g_salon_chair'], record:['g_rec_shelf', 'g_rec_player', 'g_rec_shelf'], dagashi:['g_dag_shelf', 'g_dag_gacha', 'g_dag_shelf'], furugi:['g_furu_rack', 'g_furu_rack', 'g_furu_rack']}[GK];
  const SEATW = {g_sauna_bench:1.25, g_onsen_bath:1.45, g_salon_chair:1.05, g_rec_shelf:1.05, g_rec_player:0.9, g_dag_shelf:1.0, g_dag_gacha:0.55, g_furu_rack:1.05};
  ART_SPOTS.tables.slice(0, nTables(s.reno)).forEach(([tx, ty], ti) => {
    if (SEATK) { const n = SEATK[ti]; if (img(n)) things.push({d:tx + ty + 0.1, f:() => placeImg(n, tx + 0.4, ty + 0.4, T * SEATW[n])}); return; }
    const st1 = img(GI.stool) || 'stool';
    if (GI.table === 'g_cafe_table') { things.push({d:tx + ty + 0.5, f:() => placeImg('g_cafe_table', tx + 0.6, ty + 0.6, T * 1.3)}); return; }
    things.push({d:tx + ty - 0.05, f:() => { placeImg(st1, tx + 0.95, ty - 0.05, T * 0.42); }});
    if (GI.table === 'g_korean_table') things.push({d:tx + ty + 0.1, f:() => { placeImg('g_korean_table', tx + 0.4, ty + 0.4, T * 1.05); }});
    else things.push({d:tx + ty + 0.1, f:() => { const h = placeImg('table', tx + 0.35, ty + 0.35, T * 0.95); if (GK === 'bakery') placeImg('cake', tx + 0.25, ty + 0.25, T * 0.3, h * 0.72); }});
    things.push({d:tx + ty + 0.95, f:() => { placeImg(st1, tx - 0.05, ty + 0.95, T * 0.42); }});
  });
  things.push({d:0.6 + 6.6, f:() => placeImg('plant', 0.6, 6.65, T * 0.95)});
  { let si = 0;
    for (const id of (s.decor || [])) {
      if (!ART.img[id]) continue;
      if (id === 'd_rug') { const [x, y] = iso(4.9, 4.7); const im = ART.img.d_rug; const w = T * 2.2; ctx.drawImage(im, x - w / 2, y - w * im.naturalHeight / im.naturalWidth / 2, w, w * im.naturalHeight / im.naturalWidth); continue; }
      const pos = (s.decorPos || {})[id]; const sp = DECOR_SLOTS[pos !== undefined ? pos : si]; si++; if (!sp) continue;
      const big = id.startsWith('gold_') ? 0.8 : ['d_juke', 'd_tree', 'd_niche', 'd_books', 'd_lamp'].includes(id) ? 0.85 : 0.55;
      things.push({d:sp[0] + sp[1], f:() => placeImg(id, sp[0], sp[1], T * big)});
    } }
  things.push({d:6.6 + 2.6, f:() => placeImg('plant', 6.65, 2.65, T * 0.95)});
  if (s.reno >= 3 && !SEATK) [[2.75, 3.0], [2.95, 3.9]].forEach(([x, y]) => things.push({d:x + y, f:() => placeImg(GI.stool || 'stool', x, y, T * 0.4)}));
  if (s.reno >= 4) { things.push({d:12.4, f:() => bgImg('x_garden', 1150, 1010, 150)});
    const TF = {onsen:['g_onsen_bath', 260], sauna:['g_sauna_bench', 230], izakaya:['g_iza_grill', 200], salon:['plant', 130], record:['plant', 130], dagashi:['g_dag_gacha', 110], furugi:['g_furu_rack', 150], photo:['g_photo_light', 170], curry:['g_curry_deco', 150]}[GK];
    things.push({d:13.2, f:() => TF ? bgImg(TF[0], 1005, 1150, TF[1]) : bgImg('x_parasol', 1000, 1150, 200)}); }
  if (s.reno >= 5) things.push({d:20, f:() => { const x = 375 * k, y = 1160 * k; ctx.fillStyle = '#6b4226'; ctx.fillRect(x - 17, y - 8, 34, 15); ctx.fillStyle = '#ffd96b'; ctx.fillRect(x - 16, y - 7, 32, 13); ctx.fillStyle = '#4a2f1b'; ctx.font = '7px "DotGothic16",sans-serif'; ctx.textAlign = 'center'; ctx.fillText('2階席↑', x, y + 2.5); }});
  if (s.reno >= 4) things.push({d:3.6 + 0.4, f:() => placeImg('plant', 3.4, 0.55, T * 0.8)});
  const CHS = T / 96 * 0.6;
  for (const a of staffAgents) things.push({d:a.x + a.y, f:() => artPerson(a, CHS)});
  if (!G.snapClean) for (const a of agents) things.push({d:a.x + a.y + (a.st === 'eat' ? 0.3 : 0), f:() => artPerson(a, CHS)});
  perkThings(things, s, T);
  things.sort((a, b) => a.d - b.d).forEach(t => t.f());
  // 吊りランプ
  const lamps = SEATK ? [] : ART_SPOTS.tables.slice(0, nTables(s.reno)).map(([tx, ty]) => [tx + 0.35, ty + 0.35]);
  const lampImg = GK === 'izakaya' && ART.img.g_iza_lantern ? 'g_iza_lantern' : 'lamp';
  for (const [lx, ly] of lamps) { const [x, y] = iso(lx, ly); const ly2 = y - 40; ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x - 0.4, ly2 - 8, 0.8, 8); drawImg(lampImg, x, ly2, T * (lampImg === 'lamp' ? 0.4 : 0.3)); }
  // 湯気
  const ov = iso(0.85, 0.75);
  if (open && ['bakery', 'ramen', 'onsen', 'sauna', 'takoyaki', 'izakaya', 'taiyaki', 'curry'].includes(GK) && Math.random() < (bakeT > 0 ? 0.7 : 0.25)) steam.push({x:ov[0] + (Math.random() - 0.5) * 6, y:ov[1] - 40 * k / 0.15, t:0});
  for (const p of steam) { p.t += dt; p.y -= dt * 10; p.x += Math.sin(p.t * 4 + p.y) * dt * 4; ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 0.8 - p.t * 0.5)})`; ctx.fillRect(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2, 1.5, 1.5); }
  steam = steam.filter(p => p.t < 1.6);
  if (!open && !G.snapClean) { ctx.fillStyle = 'rgba(50,35,70,.25)'; ctx.fillRect(0, 0, LW, LH); }
  if (G.placing && !G.peek) { const used = Object.values(s.decorPos || {}); DECOR_SLOTS.forEach(([gx, gy], i) => { const [px, py] = iso(gx, gy); const on = (s.decorPos || {})[G.placing] === i; ctx.beginPath(); ctx.ellipse(px, py - 8, 9, 6, 0, 0, Math.PI * 2); ctx.fillStyle = on ? 'rgba(255,214,74,.85)' : used.includes(i) ? 'rgba(255,255,255,.45)' : 'rgba(255,140,170,.75)'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#6b4226'; ctx.stroke(); ctx.fillStyle = '#4a2f1b'; ctx.font = '7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(on ? '★' : used.includes(i) ? '⇄' : '＋', px, py - 5.5); }); }
  const pp = iso(0, 2.5);
  drawOverlays(dt, s, st, open, [pp[0], pp[1] - 47], iso(0, 5.05), iso(1.3, 1.9), iso(2.15, 3.2));
  if (open && !G.peek && !G.snapClean) {
    G.rushFx = (G.rushFx || []).filter(f => (f.t += dt) < 0.8); for (const f of G.rushFx) { ctx.globalAlpha = 1 - f.t / 0.8; ctx.font = '8px "DotGothic16",sans-serif'; ctx.fillStyle = '#e05a4f'; ctx.textAlign = 'center'; ctx.fillText('いそげ！', f.x, f.y - f.t * 20); ctx.globalAlpha = 1; }
  }
}
// 動きのコマがあるお客（ChatGPTで作ったドット絵の連続コマ）。歩く4コマ・食べる2コマ・喜ぶ・手をふる
const hasFr = n => FRAMES.has(n) && ART.img[n + '_w0'];
function frameOf(a) { // いまの動きに合うコマ
  const n = a.img || 'c1';
  if (a.st === 'eat') { if ((a.reactT || 0) > 0 && a.react) return n + '_' + a.react; return n + (Math.floor(animTime * 2.6 + (a.seed || 0)) % 2 ? '_eat1' : '_eat0'); }
  if (a.walk) return n + '_w' + (Math.floor(animTime * 7 + (a.seed || 0) * 3) % 4);
  return n + '_w1';
}
let artFace = new WeakMap();
function artPerson(a, scale) {
  if (hasFr(a.img || 'c1')) return artPersonFr(a, scale);
  const name = a.img || 'c1'; const im = ART.img[name];
  const [x, y] = iso(a.x, a.y);
  const lx = artFace.get(a); artFace.set(a, x);
  if (lx !== undefined && Math.abs(x - lx) > 0.01) a.flip = x > lx;
  const w = im.naturalWidth * scale, h = im.naturalHeight * scale;
  const bob = a.walk ? (Math.floor(animTime * 8 + (a.seed || 0)) % 2) * 0.8 : 0;
  ctx.fillStyle = 'rgba(60,30,10,.25)'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.32, w * 0.1, 0, 0, 7); ctx.fill();
  if (a.st === 'eat') {
    const top = y - h * 0.74 - 3; ctx.save(); ctx.beginPath(); ctx.rect(x - w, top - 2, w * 2, h * 0.74 + 2); ctx.clip();
    drawImg(name, x, top, w, a.flip); ctx.restore();
    if (a.order && a.seat && !['onsen', 'sauna', 'salon', 'record', 'furugi', 'photo', 'dagashi'].includes(viewGenre())) { const t0 = ART_SPOTS.tables.find(([tx, ty]) => Math.abs(tx - 0.1 - a.seat[0]) + Math.abs(ty + 0.85 - a.seat[1]) < 0.01 || Math.abs(tx + 0.85 - a.seat[0]) + Math.abs(ty - 0.1 - a.seat[1]) < 0.01);
      if (t0) { const [cx, cy] = iso((t0[0] + 0.35 + a.seat[0]) / 2, (t0[1] + 0.35 + a.seat[1]) / 2); const fk = 'f_' + menu(a.order).fk; if (ART.img[fk]) drawImg(fk, cx, cy - h * 0.55, w * 0.5); } }
  } else drawImg(name, x, y - h - bob, w, a.flip);
}

function artPersonFr(a, scale) {
  const [x, y] = iso(a.x, a.y);
  const lx = artFace.get(a); artFace.set(a, x);
  if (lx !== undefined && Math.abs(x - lx) > 0.01) a.flip = x > lx;
  if (a.reactT > 0) a.reactT -= 1 / 60;
  const fn = frameOf(a), im = ART.img[fn]; const w = im.naturalWidth * scale, h = im.naturalHeight * scale;
  const base = ART.img[(a.img || 'c1') + '_w1'], bw = base.naturalWidth * scale;
  ctx.fillStyle = 'rgba(60,30,10,.25)'; ctx.beginPath(); ctx.ellipse(x, y, bw * 0.32, bw * 0.1, 0, 0, 7); ctx.fill();
  if (a.st === 'eat') {
    const hop = a.react === 'joy' && a.reactT > 0 ? Math.abs(Math.sin(animTime * 10)) * 2.5 : 0;
    drawImg(fn, x, y - h - 2 - hop, w, a.flip);
    if (a.order && a.seat && !['onsen', 'sauna', 'salon', 'record', 'furugi', 'photo', 'dagashi'].includes(viewGenre())) { const t0 = ART_SPOTS.tables.find(([tx, ty]) => Math.abs(tx - 0.1 - a.seat[0]) + Math.abs(ty + 0.85 - a.seat[1]) < 0.01 || Math.abs(tx + 0.85 - a.seat[0]) + Math.abs(ty - 0.1 - a.seat[1]) < 0.01);
      if (t0) { const [cx, cy] = iso((t0[0] + 0.35 + a.seat[0]) / 2, (t0[1] + 0.35 + a.seat[1]) / 2); const fk = 'f_' + menu(a.order).fk; if (ART.img[fk]) drawImg(fk, cx, cy - bw * 0.9, bw * 0.5); } }
  } else drawImg(fn, x, y - h, w, a.flip);
}

// マップの描画
let mapWalkers = [], mapLast = null;
const mapSeen = new Map();
function mapK() { return LW / 1254; }
function mp(p) { const k = mapK(); return [p[0] * k, (p[1] - MAP.crop[0]) * k]; }
function mapLH() { return Math.ceil((MAP.crop[1] - MAP.crop[0]) * LW / 1254); }
function lotImg(i, st) {
  const J = (st.jvs || []).find(j => j.lot === i);
  if (J) { const g = GENRES.find(x => x.id === J.genre); return {img:g ? g.look : 'b_bakery', shop:{id:J.id, shop:'2号店 ' + J.shop, color:J.color, grow:J.grow, queue:J.queue}}; }
  const pi = PLAYER_LOTS.indexOf(i);
  if (pi >= 0 && st.shops[pi]) { const g = GENRES.find(x => x.id === st.shops[pi].genre); return {img:g ? g.look : SHOP_LOOKS[pi % SHOP_LOOKS.length], shop:st.shops[pi]}; }
  const f = st.street.fac[i];
  if (f) { const F = FACILITIES.find(x => x.id === f); return {img:F.img, fac:F}; }
  return {img:i % 2 ? 'b_shut2' : 'b_shut1'};
}
function lotDoor(i) { const [x, y] = MAP.lots[i]; return i < 5 ? [x + 55, y + 55] : [x - 55, y + 55]; }
function mapAnim(prev, st) {
  if (!prev || st.ph !== 'day') return;
  st.shops.forEach((s, pi) => {
    const p = prev.shops.find(x => x.id === s.id); if (!p) return;
    const n = Math.min(2, s.d.cust - p.d.cust);
    const cap = 4 + Math.floor((st.act || 0) / 8);
    for (let k = 0; k < n; k++) if (mapWalkers.filter(a => a.st === 'shop').length < cap) {
      const a = {x:MAP.entrance[0] + (Math.random() - 0.5) * 60, y:MAP.entrance[1], img:'c' + rnd(1, NLOOK), path:[pick(MAP.walk), lotDoor(PLAYER_LOTS[pi])], st:'shop', seed:Math.random() * 10};
      mapWalkers.push(a);
    }
  });
}
function mapCrowd(st) {
  const want = Math.min(26, 7 + Math.floor((st.act || 0) / 6));
  let wanderers = mapWalkers.filter(a => a.st === 'wander').length;
  while (wanderers < want) { const p = pick(MAP.walk); mapWalkers.push({x:p[0], y:p[1], img:'c' + rnd(1, NLOOK), path:[pick(MAP.walk)], st:'wander', seed:Math.random() * 10, tour:(st.street.built.includes('tourist') && Math.random() < 0.35)}); wanderers++; }
}
// ===== 光と時間（昼→夕方→夜）と、街の小さな動き =====
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function skyNow(st) {
  if (!st) return {dark:0, warm:0};
  if (st.ph === 'day') { const p = 1 - st.tl / Math.max(1, st.tmax); return {warm:smooth(0.42, 0.66, p) * (1 - smooth(0.82, 1, p) * 0.6), dark:smooth(0.62, 1, p) * 0.62}; }
  if (st.ph === 'report' && st.day === 0) return {warm:0.12, dark:0};
  return {warm:0.05, dark:0.62};
}
let FX = {steam:[], petal:[], spark:[], confetti:[]};
function skyOverlay(sk) {
  if (sk.warm > 0.01) { ctx.fillStyle = `rgba(255,140,70,${(sk.warm * 0.2).toFixed(3)})`; ctx.fillRect(0, 0, LW, LH); }
  if (sk.dark > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(${Math.round(255 - 205 * sk.dark)},${Math.round(255 - 195 * sk.dark)},${Math.round(255 - 120 * sk.dark)},1)`; ctx.fillRect(0, 0, LW, LH); ctx.restore(); }
}
function glow(x, y, r, a, col = '255,190,110') { if (a <= 0.01) return; const g2 = ctx.createRadialGradient(x, y, 0, x, y, r); g2.addColorStop(0, `rgba(${col},${a})`); g2.addColorStop(0.45, `rgba(${col},${a * 0.35})`); g2.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g2; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
// ドットの紙吹雪（ランクアップ・花火・大喜びのとき）
function burst(n = 40) { for (let i = 0; i < n; i++) FX.confetti.push({x:LW * (0.25 + Math.random() * 0.5), y:LH * 0.35, vx:(Math.random() - 0.5) * 90, vy:-40 - Math.random() * 70, t:0, c:pick(['#ffd96b', '#ff7a8a', '#8fd3ff', '#b8ff8a', '#ffffff', '#f4a7ff']), r:Math.random() * 6}); }
function drawFx(dt) {
  for (const p of FX.confetti) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 70 * dt; p.vx *= 0.99; p.r += dt * 8; ctx.globalAlpha = Math.max(0, 1 - p.t / 2.2); ctx.fillStyle = p.c; const w = 1 + Math.abs(Math.sin(p.r)) * 1.6; ctx.fillRect(Math.round(p.x), Math.round(p.y), w, 1.8); }
  ctx.globalAlpha = 1; FX.confetti = FX.confetti.filter(p => p.t < 2.2);
}
function drawMap(dt) {
  const st = G.st, s = me(); if (!s || !ART.ready || !ART.img.map_base) return;
  animTime += dt;
  const k = mapK();
  const open = st.ph === 'day';
  ctx.setTransform(SC * DPR, 0, 0, SC * DPR, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#d3dabd'; ctx.fillRect(0, 0, LW, LH);
  ctx.drawImage(ART.img.map_base, 0, MAP.crop[0], 1254, MAP.crop[1] - MAP.crop[0], 0, 0, 1254 * k, (MAP.crop[1] - MAP.crop[0]) * k);
  const items = [], labels = [], lotsDrawn = [];
  const B = st.street.built;
  // 広場のもの
  const put = (name, p, w, lift = 0) => { const im = ART.img[name]; if (!im) return; const [x, y] = mp(p); const W = w * k, H = W * im.naturalHeight / im.naturalWidth; items.push({y:p[1], f:() => ctx.drawImage(im, x - W / 2, y - H - lift * k, W, H)}); };
  if (B.includes('lantern')) for (const p of MAP.spot.lantern) put('p_lantern', p, 70);
  if (B.includes('stage')) put('p_stage', MAP.spot.stage, 230);
  if (B.includes('parking')) put('p_parking', MAP.spot.parking, 210);
  if (B.includes('arcade')) put('p_gate', MAP.spot.gate, 260);
  if (B.includes('tourist')) put('p_tourist', MAP.spot.tourist, 150);
  if ((st.act || 0) >= 60) put('p_fountain', MAP.spot.fountain, 150);
  // 大口注文を成功させた記念の建物（期をまたいで残る）
  const MEMO = [['m_yagura', [520, 700], 150], ['m_takoyaki', [740, 690], 120], ['m_statue', [470, 880], 110], ['m_arch', [790, 880], 150]];
  for (let i = 0; i < Math.min(MEMO.length, st.memos || 0); i++) put(MEMO[i][0], MEMO[i][1], MEMO[i][2]);
  for (const [i, id] of Object.entries(st.deco || {})) { const D = DECO.find(x => x.id === id), P = DECO_SLOTS[i]; if (D && P) put(id, P, D.w); }
  // 建物
  for (let i = 0; i < 10; i++) {
    const L = lotImg(i, st); const im = ART.img[L.img]; if (!im) continue;
    const [cx, cy] = MAP.lots[i];
    const W = 190 * k, H = W * im.naturalHeight / im.naturalWidth;
    const [x, y] = mp([cx, cy + 62]);
    lotsDrawn.push({x, y, W, H, L, i});
    // 行列：売れてる店の前に、お客が広場のほうへ並ぶ
    if (L.shop && open) { const n = Math.min(7, L.shop.queue || 0), fx = i < 5 ? -1 : 1; for (let j = 0; j < n; j++) items.push({y:cy + 70 + j * 4, f:() => { const cimg = ART.img['c' + (1 + (j * 3 + i) % 8)]; if (!cimg) return; const hh = 46 * k, ww = hh * cimg.naturalWidth / cimg.naturalHeight; const qx = x - fx * (W * 0.12 + j * 8.5), qy = y + 7 + j * 4.2; ctx.drawImage(cimg, qx - ww / 2, qy - hh, ww, hh); }}); }
    items.push({y:cy + 62, f:() => {
      if (i < 5) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(im, -W / 2, y - H, W, H); ctx.restore(); }
      else ctx.drawImage(im, x - W / 2, y - H, W, H);
      if (L.shop && st.day === DAYS && st.ph === 'day') { const lead = [...st.shops].sort((a, b) => score(b) - score(a))[0]; if (lead && lead.id === L.shop.id) { ctx.strokeStyle = 'rgba(224,90,79,' + (0.6 + 0.4 * Math.sin(animTime * 6)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 2, W * 0.5, W * 0.2, 0, 0, 7); ctx.stroke(); labels.push(() => { ctx.font = `6px "DotGothic16",sans-serif`; ctx.fillStyle = '#e05a4f'; ctx.fillText(`包囲網 ×${st.leaderHits || 0}`, x, y - H + 4); }); } }
      if (L.shop) { const gr = L.shop.grow || 0, fx = i < 5 ? -1 : 1;
        if (gr >= 1) { const px = x + fx * W * 0.34, py = y - H * 0.08; ctx.fillStyle = '#6b4226'; ctx.fillRect(px, py - H * 0.42, 1.2, H * 0.42); ctx.fillStyle = L.shop.color; ctx.fillRect(px + 1.2, py - H * 0.42, 5, H * 0.26); ctx.fillStyle = '#fff'; ctx.fillRect(px + 2.6, py - H * 0.38, 2, H * 0.17); }
        if (gr >= 2) { ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * Math.sin(animTime * 4 + i); ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.ellipse(x, y - H * 0.55, W * 0.32, H * 0.1, 0, 0, 7); ctx.fill(); ctx.restore(); }
        if (gr >= 3) { const px = x - fx * W * 0.18, py = y - H * 0.93; ctx.fillStyle = '#5a3a1a'; ctx.fillRect(px, py - 12, 1.2, 13); const wv = Math.sin(animTime * 5 + i) * 1.2; ctx.fillStyle = '#e05a4f'; ctx.beginPath(); ctx.moveTo(px + 1.2, py - 12); ctx.lineTo(px + 10, py - 9 + wv); ctx.lineTo(px + 1.2, py - 6); ctx.fill(); }
        if (gr >= 4) { ctx.save(); ctx.font = `9px "DotGothic16",sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#f4c548'; ctx.strokeStyle = '#6b3f12'; ctx.lineWidth = 1.5; const yy = y - H * 1.02 - Math.abs(Math.sin(animTime * 2)) * 2; ctx.strokeText('★', x, yy); ctx.fillText('★', x, yy); ctx.restore(); }
      }
      if (L.shop && L.shop.id === G.myShop) { ctx.strokeStyle = 'rgba(240,138,60,' + (0.5 + 0.5 * Math.sin(animTime * 4)) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, y - 2, W * 0.42, W * 0.16, 0, 0, 7); ctx.stroke(); }
      if (L.shop) labels.push(() => {
        const mine = L.shop.id === G.myShop;
        ctx.font = `5px "DotGothic16",sans-serif`; ctx.textAlign = 'center';
        const nm0 = L.shop.shop.length > 7 ? L.shop.shop.slice(0, 6) + '…' : L.shop.shop; const t = ((L.shop.grow ? '★' + L.shop.grow + ' ' : '') + nm0).trim(); const tw = ctx.measureText(t).width + 5;
        const ty = y + 2 + (i < 5 ? 0 : 7);
        ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x - tw / 2 - 0.7, ty - 5.7, tw + 1.4, 7.4);
        ctx.fillStyle = mine ? '#ffd96b' : '#fff8e8'; ctx.fillRect(x - tw / 2, ty - 5, tw, 6);
        ctx.fillStyle = L.shop.color; ctx.fillRect(x - tw / 2, ty - 5, 1.6, 6);
        ctx.fillStyle = '#4a2f1b'; ctx.fillText(t, x + 0.6, ty - 0.6);
        if (mine) { ctx.fillStyle = '#e05a4f'; ctx.font = `6px "DotGothic16",sans-serif`; ctx.fillText('▼あなた', x, ty - 7 - Math.abs(Math.sin(animTime * 3)) * 2); }
      });
    }});
  }
  // 人
  mapCrowd(st);
  for (const a of mapWalkers) {
    const tg = a.path[0];
    a.walk = false;
    if (tg) {
      const dx = tg[0] - a.x, dy = tg[1] - a.y, d = Math.hypot(dx, dy), sp = 70 * dt;
      if (d <= sp) { a.x = tg[0]; a.y = tg[1]; a.path.shift(); }
      else { a.flip = dx > 0; a.x += dx / d * sp; a.y += dy / d * sp; a.walk = true; }
    } else if (a.st === 'wander') { if (Math.random() < dt * 0.6) a.path.push(pick(MAP.walk)); }
    else a.gone = true;
    const im0 = ART.img[a.img]; if (!im0) continue;
    items.push({y:a.y, f:() => {
      const im = hasFr(a.img) ? ART.img[frameOf(a)] : im0;
      const [x, y] = mp([a.x, a.y]); const h = 64 * k * (im === im0 ? 1 : im.naturalHeight / ART.img[a.img + '_w1'].naturalHeight), w = h * im.naturalWidth / im.naturalHeight;
      const bob = a.walk && im === im0 ? (Math.floor(animTime * 8 + a.seed) % 2) * 0.6 : 0;
      ctx.fillStyle = 'rgba(60,30,10,.22)'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.3, w * 0.09, 0, 0, 7); ctx.fill();
      if (a.flip) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, y - h - bob, w, h); ctx.restore(); }
      else ctx.drawImage(im, x - w / 2, y - h - bob, w, h);
      if (a.tour) { ctx.font = '5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('', x + w * 0.4, y - h * 0.6); }
    }});
  }
  mapWalkers = mapWalkers.filter(a => !a.gone);
  items.sort((a, b) => a.y - b.y).forEach(t => t.f());
  // 湯気：ラーメン屋・サウナ・温泉・パン屋・居酒屋・たこ焼き屋・カフェの屋根から
  const STEAMY = {ramen:1, sauna:1.3, onsen:1.3, bakery:0.8, izakaya:0.8, takoyaki:0.9, cafe:0.6, taiyaki:0.8, curry:0.9};
  for (const d of lotsDrawn) { const gk = d.L.shop && (st.shops.find(x => x.id === d.L.shop.id) || {}).genre; const r = STEAMY[gk] || 0; if (r && Math.random() < dt * 2.2 * r) FX.steam.push({x:d.x + (d.i < 5 ? 1 : -1) * d.W * 0.18 + (Math.random() - 0.5) * 4, y:d.y - d.H * 0.9, t:0, s:0.6 + Math.random() * 0.6}); }
  for (const p of FX.steam) { p.t += dt; p.y -= 7 * dt; p.x += Math.sin(p.t * 2 + p.s * 5) * 3 * dt + 2 * dt; const a = 0.45 * (1 - p.t / 2.6); ctx.fillStyle = `rgba(255,255,255,${Math.max(0, a).toFixed(3)})`; const z = 1.2 + p.t * 1.6 * p.s; ctx.beginPath(); ctx.arc(p.x, p.y, z, 0, 7); ctx.fill(); }
  FX.steam = FX.steam.filter(p => p.t < 2.6);
  // 花びら（昼）と噴水のきらきら
  const sk = skyNow(st);
  if (sk.dark < 0.3 && FX.petal.length < 14 && Math.random() < dt * 3) FX.petal.push({x:-5, y:Math.random() * LH * 0.8, vx:10 + Math.random() * 12, vy:3 + Math.random() * 4, t:0, c:pick(['#ffd1dc', '#ffffff', '#ffe9a8'])});
  for (const p of FX.petal) { p.t += dt; p.x += p.vx * dt; p.y += (p.vy + Math.sin(p.t * 3) * 6) * dt; ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1.4, 1); }
  FX.petal = FX.petal.filter(p => p.x < LW + 5 && p.t < 20);
  if ((st.act || 0) >= 60) { const [fx0, fy0] = mp(MAP.spot.fountain); if (Math.random() < dt * 14) FX.spark.push({x:fx0 + (Math.random() - 0.5) * 14 * k / 0.15 * 0.15, y:fy0 - 14 - Math.random() * 10, t:0}); }
  for (const p of FX.spark) { p.t += dt; p.y += 8 * dt; ctx.globalAlpha = Math.max(0, 1 - p.t / 0.8); ctx.fillStyle = '#e8fbff'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  ctx.globalAlpha = 1; FX.spark = FX.spark.filter(p => p.t < 0.8);
  // 夕方〜夜：空の色を重ねて、窓・ちょうちん・ステージに灯り
  skyOverlay(sk);
  if (sk.dark > 0.05) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const a = sk.dark;
    for (const d of lotsDrawn) { if (!d.L.shop && !d.L.fac) continue; const fl = 0.92 + Math.sin(animTime * 3 + d.i) * 0.08; glow(d.x, d.y - d.H * 0.3, d.W * 0.42, 0.95 * a * fl); glow(d.x, d.y - d.H * 0.6, d.W * 0.3, 0.6 * a * fl); glow(d.x, d.y + 6, d.W * 0.6, 0.45 * a, '255,170,90'); }
    if (B.includes('lantern')) for (const p of MAP.spot.lantern) { const [lx, ly] = mp(p); glow(lx, ly - 55 * k, 22, 1.1 * a * (0.9 + Math.sin(animTime * 4 + lx) * 0.1), '255,150,90'); }
    if (B.includes('stage')) { const [sx, sy] = mp(MAP.spot.stage); glow(sx, sy - 40 * k, 46, 0.7 * a, '255,220,160'); }
    ctx.restore(); }
  drawFx(dt);
  labels.forEach(f => f());
  // 見出し
  const sg = stageOf2(st.act || 0);
  ctx.font = `7px "DotGothic16",sans-serif`; ctx.textAlign = 'center';
  const head = `${sg.cur[2]} ${sg.cur[1]}　第${st.street.season}期`;
  let x0 = 0, yb = LH; if (document.body.classList.contains('bigview')) { const cw = parseFloat(cv.style.width) || CW, chh = parseFloat(cv.style.height) || LH * SC; x0 = Math.max(0, -(parseFloat(cv.style.marginLeft) || 0) * LW / cw); yb = Math.min(LH, (-(parseFloat(cv.style.marginTop) || 0) + cv.parentElement.clientHeight) * LH / chh); }
  const zf = document.body.classList.contains('bigview') ? Math.max(1, (parseFloat(cv.style.width) || CW) / CW) : 1, fs = 7 * (zf > 1 ? 1.25 / zf : 1); ctx.font = `${fs}px "DotGothic16",sans-serif`;
  const hw = ctx.measureText(head).width + 12 * fs / 7, hb = 13 * fs / 7, hy = yb - hb - 3 * fs / 7;
  void hw; void hy; ctx.textAlign = 'center';
  if (st.live && open) { ctx.font = `6px "DotGothic16",sans-serif`; ctx.fillStyle = '#e05a4f'; const [x, y] = mp(MAP.spot.stage); ctx.fillText('♪ LIVE ♪', x, y - 38 * k / 0.15 * 0.15 - 20); }
  // 花火（大口注文の成功）
  if (G.fw > 0) { G.fw -= dt; G.fwP = G.fwP || [];
    if (Math.random() < 0.12) { const cx = LW * (0.2 + Math.random() * 0.6), cy = LH * (0.08 + Math.random() * 0.25), col = pick(['#ffd96b', '#ff7a8a', '#8fd3ff', '#b8ff8a', '#fff']); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, v = 18 + Math.random() * 14; G.fwP.push({x:cx, y:cy, vx:Math.cos(a) * v, vy:Math.sin(a) * v, t:0, col}); } }
  }
  if (G.fwP && G.fwP.length) { for (const p of G.fwP) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 22 * dt; ctx.globalAlpha = Math.max(0, 1 - p.t / 1.3); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 1.6, 1.6); } ctx.globalAlpha = 1; G.fwP = G.fwP.filter(p => p.t < 1.3); }
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { agents = agents.filter(x => x.st === 'eat').slice(0, 4); bubbles = []; pops = []; seatTaken = new Set(agents.map(x => x.seat && x.seat.join()).filter(Boolean)); } });
let lastT = 0;
// 店の中：外が暗くなると、店の中は灯りで暖かく見える
function roomAmbience(dt) {
  if (!ART.ready) return; const sk = skyNow(G.st);
  ctx.setTransform(SC * DPR, 0, 0, SC * DPR, 0, 0);
  if (sk.warm > 0.01) { ctx.fillStyle = `rgba(255,150,80,${(sk.warm * 0.12).toFixed(3)})`; ctx.fillRect(0, 0, LW, LH); }
  if (sk.dark > 0.05) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; const d = sk.dark * 0.45; ctx.fillStyle = `rgb(${Math.round(255 - 150 * d)},${Math.round(255 - 160 * d)},${Math.round(255 - 90 * d)})`; ctx.fillRect(0, 0, LW, LH); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(LW * 0.5, LH * 0.45, LW * 0.6, 0.16 * sk.dark, '255,190,120'); ctx.restore(); }
  drawFx(dt);
}
function frame(ts) {
  const dt = Math.min(0.05, (ts - (lastT || ts)) / 1000); lastT = ts;
  try { if (G.st && G.st.ph !== 'lobby' && $('#game').classList.contains('on')) { if (G.view === 'map' && ART.ready && ART.img.map_base) drawMap(dt); else { drawRoom(dt); roomAmbience(dt); } } } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}

// ===== ロビー =====
(function init() {
  const saved = JSON.parse(localStorage.getItem('shotengai') || '{}');
  G.key = saved.key || (Math.random().toString(36).slice(2) + Date.now().toString(36));
  G.color = COLORS.includes(saved.color) ? saved.color : pick(COLORS);
  $('#iName').value = ''; $('#iShop').value = '';
  const box = $('#colors');
  COLORS.forEach(c => {
    const s = document.createElement('div'); s.className = 'sw' + (c === G.color ? ' on' : ''); s.style.background = c;
    s.onclick = () => { G.color = c; [...box.children].forEach(e => e.classList.remove('on')); s.classList.add('on'); };
    box.appendChild(s);
  });
  { const m = loadMe(); if (m.seasons) $('#meRec').innerHTML = `あなたの記録：${m.seasons}期あそんで優勝${m.wins || 0}回・レシピ${(m.menus || []).length + 1}品・お店Lv${m.reno || 1}${(m.titles || []).length ? '<br>称号：' + m.titles.map(esc).join(' ') : ''}`; }
  G.genre = GENRES.some(g => g.id === saved.genre) ? saved.genre : 'bakery';
  const gb = $('#genres');
  GENRES.forEach(g => { const d = document.createElement('div'); d.className = 'gn' + (g.id === G.genre ? ' on' : ''); d.innerHTML = `<img src="assets/${g.look}.png"><span>${g.name}</span>`; d.onclick = () => { G.genre = g.id; const sh = $('#iShop'); if (!sh.value.trim() || sh.value === G.autoShopV) { sh.value = ''; G.autoShopV = ''; } sh.placeholder = autoShop(g.id, $('#iName').value.trim() || 'たろう'); [...gb.children].forEach(e => e.classList.remove('on')); d.classList.add('on'); }; gb.appendChild(d); });
  { const gn = document.createElement('div'); gn.className = 'gnote'; gb.after(gn); const paint = () => { const g = GP(G.genre); gn.innerHTML = `<b>${g.name}の得意なこと</b>：${g.text || ''}`; }; paint(); gb.addEventListener('click', () => setTimeout(paint, 0)); }
  G.avatar = AVATARS.includes(saved.avatar) ? saved.avatar : pick(AVATARS);
  const ab = $('#avatars');
  AVATARS.forEach(a => { const d = document.createElement('img'); d.src = 'assets/' + a + '.png'; d.className = 'av' + (a === G.avatar ? ' on' : ''); d.onclick = () => { G.avatar = a; [...ab.children].forEach(e => e.classList.remove('on')); d.classList.add('on'); }; ab.appendChild(d); });
  const room = new URLSearchParams(location.search).get('room');
  if (room) { const code = room.toUpperCase().slice(0, 4); $('#iCode').value = code; lmsg('');
    const inv = document.createElement('div'); inv.className = 'win invite'; inv.innerHTML = `<div class="ttl">友だちの部屋に招待されてる</div><div class="bd"><div style="text-align:center;font-size:13px">部屋コード <b style="letter-spacing:.2em">${esc(code)}</b></div><label>あなたのなまえ</label><input id="iName2" maxlength="8" placeholder="たろう"><button class="pbtn go" id="bJoin2">この部屋に入る</button><div class="note" style="text-align:center">お店のジャンルや見た目はおまかせでOK。待合室で変えられる</div></div>`;
    $('#sLobby .hero').before(inv); $('#iName2').value = $('#iName').value; inv.querySelector('.bd').appendChild($('#lmsg'));
    $('#iName2').addEventListener('input', () => { $('#iName').value = $('#iName2').value; });
    $('#bJoin2').onclick = () => { $('#iName').value = $('#iName2').value; $('#bJoin').click(); };
    const mine = $('#bHost').closest('.win'); if (mine) mine.querySelector('.ttl').textContent = 'あなたのお店（おまかせでもOK）'; }
  // とちゅうで画面が戻ってしまった参加者は、自動で試合にもどす
  { let gs = null; try { gs = JSON.parse(localStorage.getItem('shotengai_guest')); } catch (e) {}
    const code = room ? room.toUpperCase().slice(0, 4) : '';
    if (gs && Date.now() - gs.at < 90 * 60000 && (!code || code === gs.code) && !loadGame()) { $('#iCode').value = gs.code; $('#iName').value = gs.name || saved.name || ''; lmsg('試合にもどってる…'); setTimeout(() => { if (!G.started) $('#bJoin').click(); }, 300); } }
  const ready = () => {
    G.name = $('#iName').value.trim().slice(0, 8);
    G.autoName = !$('#iShop').value.trim() || $('#iShop').value === G.autoShopV; G.shop = (G.autoName ? '' : $('#iShop').value.trim().slice(0, 10)) || (G.name ? autoShop(G.genre, G.name) : '');
    if (!G.name) { lmsg('なまえを入れてね'); return false; }
    if (typeof Peer === 'undefined') { lmsg('通信の部品が読み込めなかった。電波を確認して再読み込みしてね'); return false; }
    localStorage.setItem('shotengai', JSON.stringify({key:G.key, name:G.name, shop:G.shop, color:G.color, avatar:G.avatar, genre:G.genre}));
    return true;
  };
  $('#bHost').onclick = () => { if (ready()) { $('#bHost').disabled = true; try { localStorage.removeItem(GAME_KEY); } catch (e) {} startHost(); } };
  { const sv = loadGame(); if (sv) { const box = document.createElement('div'); box.className = 'win'; box.id = 'resumeBox';
      box.innerHTML = `<div class="ttl">試合のとちゅうがある</div><div class="bd"><div style="font-size:14px">部屋 <b>${esc(sv.code)}</b>・${sv.day ? sv.day + '日目' : '開店準備'}（${Math.max(1, Math.round((Date.now() - sv.at) / 60000))}分前）</div><div class="note">あなたがホストの試合。「続きから」を押すと同じ部屋が復活して、友だちも自動でもどってくる</div><button class="pbtn go" id="bResume">続きから</button><button class="pbtn sub" id="bDrop" style="margin-top:6px">この試合はやめる</button></div>`;
      $('.hero').after(box);
      $('#bResume').onclick = () => { $('#bResume').disabled = true; const me = sv.host.shops.find(x => x.conn === 'host') || {}; G.name = me.name || G.name; G.shop = me.shop || G.shop; G.code = sv.code; lmsg('試合をさがしてる…');
        probeSuccessor(sv.code, sv.ep || 0, (c, peer) => { G.epoch = sv.ep || 0; demoteToClient(c, peer); }, (c, peer) => { try { if (peer && peer !== G.peer) peer.destroy(); } catch (e) {} G.peer = null; G.started = true; startHost(sv.code, sv, 0, sv.ep || 0); }); };
      $('#bDrop').onclick = () => { if (confirm('とちゅうの試合を消す？')) { localStorage.removeItem(GAME_KEY); box.remove(); } };
      if (room === sv.code) lmsg('とちゅうの試合がある。上の「続きから」を押してね'); } }
  $('#bLeave').onclick = () => goHome(G.isHost ? '部屋を閉じてホームにもどる？（入っている友だちも外れる）' : '部屋から出てホームにもどる？');
  $('#bJoin').onclick = () => {
    const code = $('#iCode').value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { lmsg('コードは4文字のアルファベット'); return; }
    if (ready()) { $('#bJoin').disabled = true; startJoin(code); }
  };
  $('#bBot').onclick = () => toHost({t:'addbot'});
  $('#bStart').onclick = () => toHost({t:'start'});
  $('#bShare').onclick = async () => {
    const url = location.origin + location.pathname + '?room=' + G.code;
    const text = `商店街ラッシュで経営バトルしよう！ 部屋コード ${G.code}`;
    if (navigator.share) { try { await navigator.share({title:'商店街ラッシュ', text, url}); return; } catch (e) {} }
    try { await navigator.clipboard.writeText(text + '\n' + url); toast('招待リンクをコピーしたぜー！LINEに貼るべー！'); } catch (e) { toast(url); }
  };
  addEventListener('beforeunload', e => { if (G.st && G.st.ph !== 'lobby' && G.st.ph !== 'end') { e.preventDefault(); e.returnValue = ''; return; } if (!G.isHost && G.hostConn && G.hostConn.open) G.hostConn.send(J({t:'leave'})); });
  addEventListener('popstate', () => { if (G.started) { history.pushState({g:1}, '', location.href); toast('試合中は戻れないよ'); } });
  resize();
  requestAnimationFrame(frame);
})();

// ===== 1画面に収める：あふれたら ◀ ▶ でめくる（スクロールなし） =====
const PG = {};
function paginate(box, key0, opt = {}) {
  if (!box || !box.offsetParent) return; const key = typeof key0 === 'function' ? key0() : key0;
  box.querySelectorAll(':scope > .pgnav').forEach(e => e.remove());
  const kids = [...box.children];
  kids.forEach(k => { if (k.dataset.pgh) { k.style.display = ''; delete k.dataset.pgh; } });
  let pin = null;
  if (opt.pinLast) { const L = kids[kids.length - 1]; if (L && !L.classList.contains('win') && L.querySelector('button')) pin = L; }
  if (box.scrollHeight <= box.clientHeight + 2) { PG[key] = 0; return; }
  const navH = 40, bTop = box.getBoundingClientRect().top + box.clientTop, cs = getComputedStyle(box);
  const H = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - navH - (pin ? pin.offsetHeight + 6 : 0);
  const items = kids.filter(k => k !== pin && k.offsetHeight > 0);
  const pages = []; let cur = [], start = null;
  for (const k of items) { const r = k.getBoundingClientRect(); const t = r.top - bTop, b = r.bottom - bTop;
    if (start === null) start = t;
    if (b - start > H && cur.length) { const carry = []; while (cur.length > 1 && /^(LABEL|H\d)$/.test(cur[cur.length - 1].tagName)) carry.unshift(cur.pop()); pages.push(cur); cur = carry; start = carry.length ? carry[0].getBoundingClientRect().top - bTop : t; }
    cur.push(k); }
  if (cur.length) pages.push(cur);
  box.classList.toggle('pgscroll', items.some(k => k.offsetHeight > H));
  if (box.classList.contains('pgscroll')) { PG[key] = 0; return; }
  if (pages.length <= 1) return;
  let p = Math.min(PG[key] || 0, pages.length - 1); PG[key] = p;
  pages.forEach((pg, i) => { if (i !== p) pg.forEach(k => { k.style.display = 'none'; k.dataset.pgh = 1; }); });
  const nav = document.createElement('div'); nav.className = 'pgnav';
  nav.innerHTML = `<button ${p === 0 ? 'disabled' : ''} data-d="-1">◀ まえ</button><span>${p + 1} / ${pages.length}</span><button ${p === pages.length - 1 ? 'disabled' : ''} data-d="1">つぎ ▶</button>`;
  nav.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; PG[key] = p + +b.dataset.d; paginate(box, key0, opt); SND.play('tap'); };
  if (pin) box.insertBefore(nav, pin); else box.appendChild(nav);
  // ページ送りはいつも下の同じ位置に置く（ページごとに上下に動かさない）
  if (cs.display !== 'grid') { const last = box.lastElementChild, gap = box.getBoundingClientRect().bottom - box.clientTop - parseFloat(cs.paddingBottom) - last.getBoundingClientRect().bottom - parseFloat(getComputedStyle(last).marginBottom || 0); if (gap > 4) nav.style.marginTop = (8 + Math.floor(gap) - 2) + 'px'; }
}
// 中身が変わったら、ページを作り直す
function watchPages(box, key, opt) {
  if (!box || box._pgw) return; box._pgw = true; let t = 0;
  const run = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { mo.disconnect(); paginate(box, key, opt); mo.observe(box, {childList:true, subtree:true}); }); };
  // 中身（参加者の行・CPUの強さの行など）が増えた時もページを組み直す。カードの中が伸びて下にはみ出すのを防ぐ
  const mo = new MutationObserver(run); mo.observe(box, {childList:true, subtree:true});
  addEventListener('resize', run); box._pgrun = run;
}
// ===== 画面の組みかえ（ホーム＋小窓／待合室のページ／タブ・決算・街のページ） =====
function makePop(id, title, doneLabel) {
  const p = document.createElement('div'); p.className = 'pop'; p.id = id;
  p.innerHTML = `<div class="pw"><div class="pt">${title}</div><div class="pb"></div><div class="pf"><button class="pbtn go">${doneLabel || 'とじる'}</button></div></div>`;
  p.addEventListener('click', e => { if (e.target === p || e.target.closest('.pf .pbtn')) { p.classList.remove('on'); if (p.onclose) p.onclose(); } });
  document.body.appendChild(p); return p;
}
function openPop(p) { p.classList.add('on'); const b = p.querySelector('.pb'); PG[p.id] = 0; requestAnimationFrame(() => paginate(b, p.id)); }
function layoutScreens() {
  // --- ホーム（タイトル） ---
  const L = $('#sLobby'); if (L && !L._laid) { L._laid = true;
    const setupCard = $('#bHost').closest('.win'), joinCard = $('#bJoin').closest('.win'), howCard = [...L.querySelectorAll('.win')].find(w => /あそびかた/.test(w.querySelector('.ttl').textContent)), townCard = $('#lTown') && $('#lTown').closest('.win');
    const tag = L.querySelector(':scope > .note'); if (tag) tag.style.display = 'none';
    const home = document.createElement('div'); home.className = 'home';
    const nameIn = $('#iName'), nameLb = nameIn.previousElementSibling;
    home.appendChild(Object.assign(document.createElement('label'), {textContent:'あなたのなまえ'})); home.appendChild(nameIn); if (nameLb && nameLb.tagName === 'LABEL') nameLb.remove(); home.appendChild(lvSelEl());
    { const ic = L.querySelector('.invite #bJoin2'); if (ic) ic.before(lvSelEl()); }
    $('#bHost').textContent = '部屋をつくる（友だちを呼ぶ）'; home.appendChild($('#bHost'));
    const jr = $('#bJoin').closest('.grid2'); home.appendChild(jr); if (!$('#lmsg').closest('.invite')) home.appendChild($('#lmsg'));
    const hb = document.createElement('div'); hb.className = 'homebtns';
    hb.innerHTML = `<button id="hSet">お店の設定<small id="hSetG"></small></button><button id="hHow">あそびかた<small>1分で読める</small></button>`;
    home.appendChild(hb);
    const inv = L.querySelector('.invite'), rs = $('#resumeBox');
    (inv || rs) ? L.classList.add('inv') : 0;
    L.appendChild(home);
    // 小窓：お店の設定（ジャンル・お店の名前・見た目・色）
    const pS = makePop('popSetup', 'お店の設定（おまかせでもOK）', '決定'); const sb = pS.querySelector('.pb');
    [...setupCard.querySelector('.bd').children].forEach(c => { if (c !== $('#bHost')) sb.appendChild(c); });
    setupCard.remove();
    const paintG = () => { const g = GP(G.genre); $('#hSetG').textContent = (g.name || '') + '・' + ($('#iShop').value || 'お店の名前'); };
    paintG(); pS.onclose = paintG; $('#hSet').onclick = () => openPop(pS);
    // 小窓：あそびかた
    const pH = makePop('popHow', 'あそびかた'); if (howCard) { pH.querySelector('.pb').appendChild(howCard.querySelector('.bd')); howCard.remove(); }
    $('#hHow').onclick = () => openPop(pH);
    if (joinCard) joinCard.remove();
    if (townCard) { townCard.style.display = 'none'; }
    
    if (inv) home.querySelector('#bHost').classList.remove('go');
    const box = document.createElement('div'); box.className = 'pgbox'; L.querySelector('.logo').after(box);
    [...L.children].filter(c => c !== box && !c.classList.contains('logo') && !c.classList.contains('sndbtn') && !c.classList.contains('leavebtn')).forEach(c => box.appendChild(c));
    watchPages(box, 'lobby');
  }
  // --- 待合室：中身をページに。スタートは下に固定 ---
  const Wt = $('#sWait'); if (Wt && !Wt._laid) { Wt._laid = true;
    const box = document.createElement('div'); box.className = 'pgbox'; Wt.querySelector('.logo').after(box);
    const wins = [...Wt.querySelectorAll(':scope > .win')]; const by = id => wins.find(w => w.querySelector('#' + id));
    [by('wCode'), by('wDays'), by('wList'), by('wRules'), by('wStreet')].filter(Boolean).forEach(w => box.appendChild(w));
    watchPages(box, 'wait');
  }
  // --- 試合中のタブ・決算・街づくりの一覧 ---
  // 試合中のタブはページ送りにしない（時間勝負なので、めくる手間をなくす）。入りきらない分はタブの中だけ指で動かす
  { const P = $('#panel'), upd = () => P.classList.toggle('more', P.scrollHeight - P.scrollTop - P.clientHeight > 6);
    P.addEventListener('scroll', upd, {passive:true}); new MutationObserver(() => requestAnimationFrame(upd)).observe(P, {childList:true}); addEventListener('resize', upd); }
  // 決算の紙もページ送りにしない（準備の時間が減っていくので）。中だけ動かし、いちばん下のボタンはいつも見える位置に
  if ($('#tItems')) watchPages($('#tItems'), () => 'town:' + (typeof TV !== 'undefined' && TV ? TV.cat : ''));
}
setTimeout(layoutScreens, 0);

$('#saleBtn').addEventListener('click', () => { const s = me(); if (s && !(s.saleT > 0) && s.saleDay !== G.st.day) { toHost({t:'act', a:'sale'}); SND.play('bell'); } });
$('#drawerBtn').addEventListener('click', () => { G.drawer = !G.drawer; renderGame(); setTimeout(resize, 0); });
$('#mapAllBtn').addEventListener('click', e => { e.stopPropagation(); G.mapAll = !G.mapAll; renderGame(); resize(); });
