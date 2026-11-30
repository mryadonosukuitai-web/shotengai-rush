'use strict';
// 商店街ラッシュ v1 — スマホ5人・リアルタイム経営バトル＆協力
// 部屋をつくった人のスマホがホスト（計算役）。PeerJS（WebRTC）でつなぐ
const VERSION = 'v1';
const PEER_PREFIX = 'shotengai-rush-v1-';
const DAYS = 8, DAY_SEC = 60, PREP_SEC = 60, REPORT_SEC = 35;
const START_CASH = 30000, RENT = 2000, MAX_SHOPS = 5, MAX_DEBT = 100000, LOAN = 20000;
const AD_COST = 3000, DEV_COST = 5000, DEV_SEC = 8, FEST_UNIT = 2000;
const GP_DAYS = [4, 8];
const RANKS = [['D', 0], ['C', 60000], ['B', 160000], ['A', 320000], ['S', 550000]];
const COLORS = ['#ff6b6b', '#ffa94d', '#4dabf7', '#69db7c', '#da77f2', '#38d9a9', '#f783ac', '#ffd43b'];
const ING = [['wheat', '小麦', '🌾'], ['egg', '卵', '🥚'], ['milk', '牛乳', '🥛'], ['meat', '肉', '🍖'], ['veg', '野菜', '🥬'], ['fruit', '果物', '🍓'], ['rice', '米', '🍚'], ['cheese', 'チーズ', '🧀']];
const ING_I = Object.fromEntries(ING.map((g, i) => [g[0], i]));
// [名前, 絵文字, 魅力, 原価]
const RECIPES = {
  'start': ['おにぎり', '🍙', 3, 100],
  'wheat+egg': ['パンケーキ', '🥞', 5, 180],
  'wheat+milk': ['食パン', '🍞', 3, 120],
  'wheat+meat': ['ハンバーガー', '🍔', 7, 280],
  'wheat+fruit': ['フルーツタルト', '🥧', 8, 300],
  'wheat+cheese': ['ピザ', '🍕', 7, 260],
  'egg+milk': ['プリン', '🍮', 6, 150],
  'egg+meat': ['ハムエッグ', '🍳', 4, 200],
  'egg+rice': ['オムライス', '🍛', 7, 220],
  'milk+fruit': ['スムージー', '🥤', 5, 160],
  'milk+cheese': ['チーズケーキ', '🍰', 8, 270],
  'meat+veg': ['野菜炒め', '🥘', 4, 200],
  'meat+rice': ['牛丼', '🍲', 6, 230],
  'meat+cheese': ['チーズタッカルビ', '🔥', 9, 330],
  'veg+rice': ['ビビンバ', '🥢', 6, 210],
  'veg+cheese': ['シーザーサラダ', '🥗', 5, 190],
  'fruit+rice': ['いちご大福', '🍡', 8, 240],
};
const FAIL = ['ふしぎな料理', '🌀', 1, 150];
const ZUKAN_TOTAL = Object.keys(RECIPES).length;
const EVENTS = [
  {id:'none', name:'☁️ ふつうの日', text:'特に何もない日。'},
  {id:'sunny', name:'☀️ 晴れの週末', text:'人出が多く、客が30%増える。仕込みは足りてる？', lam:1.3},
  {id:'rain', name:'☔ 雨', text:'客が30%減る。仕込みすぎると捨てる分が増える。', lam:0.7},
  {id:'cost', name:'📈 材料が値上がり', text:'今日の仕込み代が1.3倍。値上げする？利益を削る？', cost:1.3},
  {id:'gourmet', name:'📰 グルメ雑誌の特集', text:'今日のお客は「おいしさ」を2倍重視する。', qw:2},
  {id:'payday', name:'💴 給料日', text:'お客の財布がゆるい。値段をあまり気にしない。', sens:0.6},
  {id:'saving', name:'🛒 節約ムード', text:'物価高で、お客が値段にきびしい。', sens:1.5},
  {id:'tv', name:'📺 テレビ取材', text:'どこか1店がテレビに出る！その店の評判が上がる。', tv:1},
  {id:'chain', name:'🏬 駅前にチェーン店', text:'客が20%減って、値段にもきびしくなる。', lam:0.8, sens:1.2},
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
  return {key:k, name:r[0], emoji:r[1], appeal:r[2], cost:r[3], ref:Math.round(r[3] * 2.4 / 50) * 50};
}
function rankOf(rev) { let r = 0; for (let i = 0; i < RANKS.length; i++) if (rev >= RANKS[i][1]) r = i; return r; }
function assets(s) { return s.cash - s.debt + s.stockVal; }

// ===== ホスト（計算役） =====
class Host {
  constructor() { this.shops = []; this.nextId = 1; this.toLobby(); }
  toLobby() {
    this.phase = 'lobby'; this.day = 0; this.t = 0; this.ev = EVENTS[0]; this.nev = null;
    this.fest = {pool:0, target:0, ready:false, active:false};
    this.totalRev = 0; this.rank = 0; this.zukan = new Set(['start']); this.news = [];
    this.ready = new Set(); this.gp = null; this.acc = 0; this.sendT = 0;
    for (const s of this.shops) this.initShop(s);
  }
  initShop(s) {
    Object.assign(s, {cash:START_CASH, debt:0, price:250, rep:0.5, stock:0, stockVal:0, staff:[], reno:1, ad:0, queue:0, servP:0,
      menus:['start'], cur:'start', dev:null, hist:[], tips:[], festPaid:0, adTotal:0, revTotal:0, found:0, bankrupt:false, cands:genCands(), d:emptyDay()});
  }
  newShop(o) {
    const s = {id:this.nextId++, key:o.key, conn:o.conn, name:o.name, shop:o.shop, color:o.color, bot:!!o.bot, online:true};
    this.initShop(s); this.shops.push(s); return s;
  }
  byConn(id) { return this.shops.find(s => s.conn === id); }
  say(text) { this.news.push(text); if (this.news.length > 6) this.news.shift(); bcast({t:'news', text}); }
  toast(s, text) { if (s && !s.bot) send(s.conn, {t:'toast', text}); }

  handle(from, m) {
    if (!m || typeof m !== 'object') return;
    const s = this.byConn(from);
    switch (m.t) {
      case 'join': {
        const key = String(m.key || '');
        const old = key && this.shops.find(x => x.key === key && !x.bot);
        if (old) { old.conn = from; old.online = true; welcome(from, old.id); this.say(`${old.name} がもどってきた`); return; }
        if (this.phase !== 'lobby') { send(from, {t:'deny', text:'試合中だよ。終わるまで待ってね'}); return; }
        if (this.shops.length >= MAX_SHOPS) { send(from, {t:'deny', text:'満員（5店）だよ'}); return; }
        const color = COLORS.includes(m.color) && !this.shops.some(x => x.color === m.color) ? m.color : COLORS.find(c => !this.shops.some(x => x.color === c));
        const ns = this.newShop({key, conn:from, name:String(m.name || 'ななし').slice(0, 8), shop:String(m.shop || 'ななし商店').slice(0, 10), color});
        welcome(from, ns.id);
        this.say(`🏪 ${ns.shop}（${ns.name}）が商店街に来た`);
        return;
      }
      case 'leave': if (s) { s.online = false; } return;
      case 'addbot': {
        if (from !== G.myConn || this.phase !== 'lobby' || this.shops.length >= MAX_SHOPS) return;
        const names = [['CPU', 'ことり食堂'], ['CPU', 'まんぷく亭'], ['CPU', 'カフェ・モモ'], ['CPU', 'ほっこり屋']];
        const [nm, sh] = names.find(n => !this.shops.some(x => x.shop === n[1])) || ['CPU', 'CPUのお店'];
        const color = COLORS.find(c => !this.shops.some(x => x.color === c));
        this.newShop({key:'', conn:null, name:nm, shop:sh, color, bot:true});
        this.say(`🤖 ${sh} が商店街に来た`);
        return;
      }
      case 'kick': {
        if (from !== G.myConn || this.phase !== 'lobby') return;
        const i = this.shops.findIndex(x => x.id === m.id && x.bot); if (i >= 0) this.shops.splice(i, 1);
        return;
      }
      case 'start': if (from === G.myConn && this.phase === 'lobby' && this.shops.length >= 1) this.startGame(); return;
      case 'again': if (from === G.myConn && this.phase === 'end') this.toLobby(); return;
      case 'ready': if (s) { this.ready.add(s.id); this.checkReady(); } return;
      case 'act': if (s && !s.bankrupt && (this.phase === 'day' || this.phase === 'report')) this.act(s, m); return;
    }
  }
  checkReady() {
    if (this.phase !== 'report') return;
    const humans = this.shops.filter(s => !s.bot && s.online && !s.bankrupt);
    if (humans.length && humans.every(s => this.ready.has(s.id))) this.t = Math.min(this.t, 3);
  }
  curEv() { return this.phase === 'report' ? (this.nev || EVENTS[0]) : this.ev; }
  unitCost(s) { return Math.round(menu(s.cur).cost * (this.curEv().cost || 1)); }

  act(s, m) {
    const d = s.d;
    switch (m.a) {
      case 'buy': {
        const n = m.n === 30 ? 30 : 10;
        const cost = Math.round(this.unitCost(s) * n * (n === 30 ? 0.9 : 1));
        if (s.cash < cost) return this.toast(s, 'お金が足りない（借りることもできる）');
        s.cash -= cost; s.stock += n; s.stockVal += cost; d.buy += cost;
        return;
      }
      case 'price': s.price = clamp(s.price + (m.d > 0 ? 50 : -50), 50, 3000); return;
      case 'ad': {
        if (s.ad >= 3) return this.toast(s, '広告は1日3回まで');
        if (s.cash < AD_COST) return this.toast(s, 'お金が足りない');
        s.cash -= AD_COST; s.ad++; d.ad += AD_COST; s.adTotal += AD_COST; return;
      }
      case 'hire': {
        const c = s.cands[m.i | 0]; if (!c) return;
        if (s.staff.length >= 3) return this.toast(s, 'スタッフは3人まで');
        s.staff.push(c); s.cands.splice(m.i | 0, 1);
        this.toast(s, `${c.name} がお店に入った！（日給${yen(c.wage)}）`); return;
      }
      case 'fire': {
        const i = m.i | 0; if (!s.staff[i]) return;
        const c = s.staff.splice(i, 1)[0]; this.toast(s, `${c.name} とお別れした`); return;
      }
      case 'reno': {
        if (s.reno >= 5) return this.toast(s, 'もう最高のお店');
        const cost = 10000 * s.reno;
        if (s.cash < cost) return this.toast(s, 'お金が足りない');
        s.cash -= cost; s.reno++; d.reno += cost;
        this.say(`🔨 ${s.shop} が改装した（お店Lv${s.reno}）`); return;
      }
      case 'dev': {
        if (s.dev) return this.toast(s, 'いま開発中');
        if (!ING_I.hasOwnProperty(m.x) || !ING_I.hasOwnProperty(m.y) || m.x === m.y) return this.toast(s, 'ちがう材料を2つ選んでね');
        if (s.cash < DEV_COST) return this.toast(s, 'お金が足りない');
        s.cash -= DEV_COST; d.dev += DEV_COST; s.dev = {k:rkey(m.x, m.y), t:DEV_SEC}; return;
      }
      case 'menu': if (s.menus.includes(m.k)) { s.cur = m.k; this.toast(s, `看板メニューを「${menu(m.k).name}」にした`); } return;
      case 'fest': {
        if (s.cash < FEST_UNIT) return this.toast(s, 'お金が足りない');
        if (this.fest.ready) return this.toast(s, 'もう資金は集まってる！');
        s.cash -= FEST_UNIT; s.festPaid += FEST_UNIT; d.fest += FEST_UNIT; this.fest.pool += FEST_UNIT;
        if (this.fest.pool >= this.fest.target) { this.fest.ready = true; this.say('🎉 商店街まつりの資金が集まった！ 次の営業日は客が1.6倍'); }
        return;
      }
      case 'loan': {
        if (s.debt + LOAN > MAX_DEBT) return this.toast(s, 'これ以上は借りられない');
        s.debt += LOAN; s.cash += LOAN; return;
      }
      case 'repay': {
        const a = Math.min(LOAN, s.debt, s.cash);
        if (a <= 0) return this.toast(s, s.debt ? 'お金が足りない' : '借金はない');
        s.debt -= a; s.cash -= a; return;
      }
    }
  }

  startGame() {
    for (const s of this.shops) this.initShop(s);
    this.day = 0; this.phase = 'report'; this.t = PREP_SEC; this.nev = EVENTS[0]; this.ready = new Set();
    this.fest = {pool:0, target:6000 * Math.max(2, this.shops.length), ready:false, active:false};
    this.say('🏪 開店準備！ まず仕込みを買って、値段を決めよう');
    for (const s of this.shops) if (s.bot) this.botPlan(s);
  }
  startDay() {
    this.day++; this.ev = this.nev || EVENTS[0]; this.nev = null;
    this.phase = 'day'; this.t = DAY_SEC; this.acc = 0;
    if (this.fest.ready) { this.fest.active = true; this.fest.ready = false; this.fest.pool = 0; this.say('🏮 商店街まつり開催中！ 客が1.6倍'); }
    for (const s of this.shops) { s.d = emptyDay(); s.tips = []; }
    if (this.ev.tv) {
      const live = this.shops.filter(s => !s.bankrupt);
      if (live.length) { const s = pick(live); s.rep = clamp(s.rep + 0.2, 0, 1); this.say(`📺 ${s.shop} がテレビに出た！ 評判アップ`); }
    }
    if (GP_DAYS.includes(this.day)) this.say('🏆 今日はグルメグランプリ！ 閉店後に審査がある');
    for (const s of this.shops) if (s.bot) this.botPlan(s);
  }

  tick(dt) {
    if (this.phase === 'day') {
      this.simulate(dt);
      this.t -= dt;
      if (this.t <= 0) this.endDay();
    } else if (this.phase === 'report') {
      for (const s of this.shops) this.devTick(s, dt);
      this.t -= dt;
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
    if (!k) { this.toast(s, '🌀 …ふしぎな料理ができた。これは売れない。別の組み合わせを試そう'); return; }
    if (s.menus.includes(k)) { this.toast(s, `もう知ってるメニュー（${menu(k).name}）だった`); return; }
    s.menus.push(k); s.found++;
    const mi = menu(k);
    if (!this.zukan.has(k)) {
      this.zukan.add(k); s.rep = clamp(s.rep + 0.05, 0, 1);
      this.say(`✨ ${s.shop} が新メニュー「${mi.emoji}${mi.name}」を初発見！（図鑑 ${this.zukan.size}/${ZUKAN_TOTAL}）`);
    } else this.say(`🧪 ${s.shop} が「${mi.emoji}${mi.name}」を開発した`);
    this.toast(s, `🎉 新メニュー「${mi.emoji}${mi.name}」 魅力${mi.appeal}・原価${yen(mi.cost)}。「看板メニュー」から切り替えられる`);
  }
  appeal(s) {
    const cook = s.staff.reduce((a, c) => Math.max(a, c.cook), 0);
    return menu(s.cur).appeal + cook * 0.3 + (s.reno - 1) * 0.3;
  }
  simulate(dt) {
    const live = this.shops.filter(s => !s.bankrupt);
    const ev = this.ev;
    const lam = (0.45 + 0.4 * live.length) * (ev.lam || 1) * (this.fest.active ? 1.6 : 1) * (1 + 0.15 * this.rank);
    this.acc += lam * dt;
    while (this.acc >= 1) { this.acc -= 1; this.customer(live, ev); }
    for (const s of this.shops) {
      this.devTick(s, dt);
      if (s.bankrupt) continue;
      if (s.queue > 0) {
        s.servP += (0.45 + s.staff.reduce((a, c) => a + 0.12 + 0.05 * c.spd, 0)) * dt;
        while (s.servP >= 1 && s.queue > 0) { s.servP -= 1; s.queue--; this.sell(s); }
      } else s.servP = 0;
    }
    if (this.day && Math.random() < dt * 0.5) for (const s of this.shops) if (s.bot && s.stock < 4) this.botRestock(s);
  }
  customer(live, ev) {
    const sens = (0.6 + Math.random()) * (ev.sens || 1), qw = ev.qw || 1;
    let sum = Math.exp(0.3); const opts = [];
    for (const s of live) {
      const mi = menu(s.cur);
      const u = 0.28 * (this.appeal(s) - 3) * qw + 1.4 * s.rep + 0.45 * s.ad + 0.2 * (s.reno - 1)
        - 1.8 * sens * (s.price / mi.ref - 1) - 0.12 * s.queue;
      const e = Math.exp(clamp(u, -8, 8)); opts.push([s, e]); sum += e;
    }
    let r = Math.random() * sum;
    for (const [s, e] of opts) {
      if (r < e) {
        s.d.cust++;
        if (s.queue >= 4 + s.reno * 2) { s.d.lostQueue++; s.rep = clamp(s.rep - 0.008, 0, 1); }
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
    s.cash += s.price; s.d.rev += s.price; s.d.cogs += avg; s.d.sold++; s.revTotal += s.price;
    this.totalRev += s.price;
    const mi = menu(s.cur);
    const val = (this.appeal(s) * 0.08 + 0.2) - 0.35 * (s.price / mi.ref);
    s.rep = clamp(s.rep + val * 0.02, 0, 1);
    if (s.staff.length) {
      const c = pick(s.staff); c.exp++;
      if (c.exp >= c.lv * 12) {
        c.exp = 0; c.lv++;
        const up = Math.random() < 0.5 ? 'spd' : 'cook';
        c[up] = Math.min(9, c[up] + 1); c.wage += 200;
        this.toast(s, `⬆️ ${c.name} がLv${c.lv}に！ ${up === 'spd' ? '接客' : '料理'}アップ`);
      }
    }
    const nr = rankOf(this.totalRev);
    if (nr > this.rank) {
      this.rank = nr;
      this.say(`🎊 商店街ランクが${RANKS[nr][0]}になった！ お客がふえる（みんなの売上のおかげ）`);
    }
  }
  endDay() {
    const prevCash = new Map(this.shops.map(s => [s.id, s.hist.length ? s.hist[s.hist.length - 1].cash : START_CASH]));
    for (const s of this.shops) {
      if (s.bankrupt) continue;
      const d = s.d;
      d.lostQueue += s.queue; s.queue = 0; s.servP = 0;
      d.rent = RENT; d.wage = s.staff.reduce((a, c) => a + c.wage, 0); d.interest = Math.round(s.debt * 0.05);
      d.waste = Math.floor(s.stock * 0.5);
      d.wasteCost = s.stock ? s.stockVal / s.stock * d.waste : 0;
      s.stock -= d.waste; s.stockVal -= d.wasteCost;
      s.cash -= d.rent + d.wage + d.interest;
      if (s.cash < 0) {
        const need = Math.ceil(-s.cash / 1000) * 1000;
        if (s.debt + need > MAX_DEBT) { s.bankrupt = true; this.say(`💸 ${s.shop} が倒産してしまった…`); }
        else { s.debt += need; s.cash += need; d.emergency = need; }
      }
      s.ad = 0;
    }
    // グルメグランプリ
    this.gp = null;
    if (GP_DAYS.includes(this.day)) {
      const live = this.shops.filter(s => !s.bankrupt);
      const sc = live.map(s => ({id:s.id, shop:s.shop, menu:menu(s.cur).emoji + menu(s.cur).name,
        score:Math.round(this.appeal(s) * 10 + s.rep * 30 + Math.min(40, s.d.sold) * 0.5)})).sort((a, b) => b.score - a.score);
      const prize = [15000, 5000, 2000];
      sc.forEach((r, i) => { r.prize = prize[i] || 0; const s = this.shops.find(x => x.id === r.id); s.cash += r.prize; s.d.gp = r.prize; if (i === 0) s.rep = clamp(s.rep + 0.08, 0, 1); });
      this.gp = sc;
      if (sc[0]) this.say(`🏆 グルメグランプリ優勝は ${sc[0].shop}「${sc[0].menu}」！`);
    }
    for (const s of this.shops) {
      if (s.bankrupt && s.hist.length && s.hist[s.hist.length - 1].day === this.day) continue;
      const d = s.d;
      const gross = d.rev - d.cogs - d.wasteCost;
      const sga = d.rent + d.wage + d.ad + d.fest;
      const op = gross - sga;
      const net = op - d.interest + (d.gp || 0);
      s.hist.push({day:this.day, ev:this.ev.name, rev:Math.round(d.rev), cogs:Math.round(d.cogs), waste:Math.round(d.wasteCost), gross:Math.round(gross),
        rent:d.rent, wage:d.wage, ad:d.ad, fest:d.fest, op:Math.round(op), interest:d.interest, gp:d.gp || 0, net:Math.round(net),
        invest:d.reno + d.dev, cash:Math.round(s.cash), sold:d.sold, cust:d.cust, lostStock:d.lostStock, lostQueue:d.lostQueue, wasteN:d.waste, emergency:d.emergency || 0});
      s.tips = this.makeTips(s, prevCash.get(s.id));
      s.cands = genCands();
    }
    if (this.fest.active) this.fest.active = false;
    this.nev = this.day + 1 > DAYS ? null : pickEvent();
    this.phase = 'report'; this.t = REPORT_SEC; this.ready = new Set();
    for (const s of this.shops) if (s.bot) this.botPlan(s);
  }
  makeTips(s, prevCash) {
    const h = s.hist[s.hist.length - 1], d = s.d, mi = menu(s.cur);
    const unit = h.sold ? h.cogs / h.sold : mi.cost;
    const margin = s.price - unit;
    const others = this.shops.filter(x => x.id !== s.id && !x.bankrupt);
    const tips = [];
    if (margin <= 0) tips.push({k:'原価割れ', t:`1個${yen(s.price)}で売って、原価が約${yen(unit)}。売れば売るほど赤字になってる。`});
    if (h.lostStock >= 3) tips.push({k:'機会損失', t:`品切れで${h.lostStock}人に売れなかった（約${yen(h.lostStock * s.price)}の売上をのがした）。仕込みは「昨日売れた数＋少し」が目安。`});
    if (h.lostQueue >= 4) tips.push({k:'キャパシティ', t:`行列が長くて${h.lostQueue}人が帰った。スタッフを雇うと人件費は増えるけど、さばける数も増える。増える粗利 ＞ 日給 なら雇う価値あり。`});
    if (h.wasteN >= 5) tips.push({k:'廃棄ロス', t:`売れ残りの半分（${h.wasteN}個）を捨てた＝${yen(h.waste)}が消えた。仕込みすぎも損。`});
    if (h.op > 0 && h.cash < prevCash && !h.emergency) tips.push({k:'黒字なのにお金が減る', t:'今日は黒字なのに、手元の現金は減った。お金が「在庫」や「投資」に姿を変えたから。利益と現金はちがう（キャッシュフロー）。'});
    if (h.emergency) tips.push({k:'資金ショート', t:`家賃と給料が払えなくて、自動で${yen(h.emergency)}借りた。黒字でも現金がなくなると、お店はつぶれる。`});
    if (others.length) {
      const avgP = others.reduce((a, x) => a + x.price / menu(x.cur).ref, 0) / others.length;
      const mine = s.price / mi.ref;
      if (mine < avgP * 0.8 && h.op < 0) tips.push({k:'薄利多売', t:`ライバルより安くして客は来たけど、利益が残ってない。粗利率＝(売値−原価)÷売値。いまは${Math.round(margin / s.price * 100)}%。`});
      if (mine > avgP * 1.25 && h.sold < 8) tips.push({k:'価格と需要', t:'値段が高めで、お客がライバルに流れた。値上げすると1個のもうけは増えるけど、売れる数は減る。'});
    }
    if (h.fest === 0 && this.fest.active === true) tips.push({k:'ただ乗り', t:'まつりの資金を出してないのに、客が増えた恩恵は受けた。全員がそうすると、まつりは開かれない（公共財のジレンマ）。'});
    if (h.ad > 0 && margin > 0) tips.push({k:'広告の費用対効果', t:`広告に${yen(h.ad)}。この広告代を取りもどすには、粗利${yen(margin)}の商品をあと${Math.ceil(h.ad / margin)}個多く売る必要がある。`});
    if (s.debt > 0) tips.push({k:'借金と利息', t:`借金${yen(s.debt)}に毎日5%（${yen(Math.round(s.debt * 0.05))}）の利息。借りたお金で利息より多く稼げるならアリ。`});
    const fixed = RENT + s.staff.reduce((a, c) => a + c.wage, 0);
    if (margin > 0) tips.push({k:'損益分岐点', t:`家賃と給料で毎日${yen(fixed)}かかる。1個の粗利が${yen(margin)}だから、${Math.ceil(fixed / margin)}個売ってやっとトントン。今日は${h.sold}個。`});
    return tips.slice(0, 3);
  }
  endGame() {
    this.phase = 'end'; this.t = 0;
    const live = this.shops;
    const best = (f) => live.reduce((a, s) => (!a || f(s) > f(a)) ? s : a, null);
    const awards = [];
    const ranking = [...live].sort((a, b) => assets(b) - assets(a));
    if (ranking[0]) awards.push(['👑 総合優勝', ranking[0].shop, `資産 ${yen(assets(ranking[0]))}`]);
    const r1 = best(s => s.revTotal); if (r1) awards.push(['💰 売上王', r1.shop, yen(r1.revTotal)]);
    const r2 = best(s => s.rep); if (r2) awards.push(['⭐ 人気王', r2.shop, `評判 ${Math.round(r2.rep * 100)}点`]);
    const r3 = best(s => s.found); if (r3 && r3.found > 0) awards.push(['🧪 開発王', r3.shop, `新メニュー ${r3.found}品`]);
    const r4 = best(s => s.festPaid); if (r4 && r4.festPaid > 0) awards.push(['🏮 商店街の顔', r4.shop, `まつり協賛 ${yen(r4.festPaid)}`]);
    for (const s of live) s.style = styleOf(s, live);
    this.awards = awards;
    this.say('🎊 8日間おつかれさま！ 授賞式');
  }
  botPlan(s) {
    if (s.bankrupt) return;
    const h = s.hist[s.hist.length - 1];
    const want = h ? Math.ceil((h.sold + h.lostStock) * 1.05) : 18;
    let need = want - s.stock;
    while (need > 0 && s.cash > 8000) { this.act(s, {a:'buy', n:need >= 25 ? 30 : 10}); need -= need >= 25 ? 30 : 10; }
    if (h) {
      if (h.lostStock + h.lostQueue > 6) this.act(s, {a:'price', d:1});
      else if (h.sold < 10) this.act(s, {a:'price', d:-1});
      if (h.lostQueue > 8 && s.staff.length < 2 && s.cands.length) this.act(s, {a:'hire', i:0});
    } else {
      s.price = menu(s.cur).ref;
    }
    if (!s.dev && s.cash > 15000 && Math.random() < 0.6) {
      const a = pick(ING)[0]; let b = pick(ING)[0]; if (a === b) b = ING[(ING_I[a] + 1) % ING.length][0];
      this.act(s, {a:'dev', x:a, y:b});
    }
    const best = s.menus.map(menu).sort((x, y) => y.appeal - x.appeal)[0];
    if (best && best.key !== s.cur) { s.cur = best.key; s.price = Math.round(best.ref / 50) * 50; }
    if (Math.random() < 0.3 && s.cash > 10000) this.act(s, {a:'ad'});
    if (Math.random() < 0.3 && s.cash > 12000 && !this.fest.ready) this.act(s, {a:'fest'});
  }
  botRestock(s) { if (s.cash > 4000) this.act(s, {a:'buy', n:10}); }
  snapshot() {
    return {
      t:'s', ph:this.phase, day:this.day, tl:Math.max(0, Math.ceil(this.t)), tmax:this.phase === 'day' ? DAY_SEC : (this.day === 0 ? PREP_SEC : REPORT_SEC),
      ev:this.ev, nev:this.nev, fest:this.fest, rank:this.rank, totalRev:Math.round(this.totalRev), zukan:[...this.zukan],
      gp:this.gp, awards:this.awards || null, ready:[...this.ready], news:this.news,
      shops:this.shops.map(s => ({id:s.id, name:s.name, shop:s.shop, color:s.color, bot:s.bot, online:s.online,
        cash:Math.round(s.cash), debt:s.debt, price:s.price, rep:+s.rep.toFixed(3), stock:s.stock, stockVal:Math.round(s.stockVal),
        staff:s.staff, reno:s.reno, ad:s.ad, queue:s.queue, menus:s.menus, cur:s.cur, dev:s.dev ? {t:Math.ceil(s.dev.t)} : null,
        hist:s.hist, tips:s.tips, festPaid:s.festPaid, revTotal:s.revTotal, found:s.found, bankrupt:s.bankrupt, cands:s.cands,
        unit:this.unitCost(s), appeal:+this.appeal(s).toFixed(1), style:s.style || null,
        d:{cust:s.d.cust, sold:s.d.sold, lostStock:s.d.lostStock, lostQueue:s.d.lostQueue, rev:Math.round(s.d.rev)}})),
    };
  }
}
function emptyDay() { return {cust:0, sold:0, lostStock:0, lostQueue:0, rev:0, cogs:0, waste:0, wasteCost:0, ad:0, wage:0, rent:0, interest:0, fest:0, buy:0, reno:0, dev:0}; }
function pickEvent() { return Math.random() < 0.3 ? EVENTS[0] : pick(EVENTS.slice(1)); }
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
  if (s.bankrupt) return ['💸 チャレンジャー', '攻めすぎて倒産。でも失敗から一番学べるのはこのタイプ。'];
  if (s.festPaid >= 8000) return ['🏮 商店街のリーダー', 'みんなのために投資して、全体を大きくした。'];
  if (s.adTotal >= 15000) return ['📣 広告で攻めるタイプ', '知ってもらうことにお金を使った。回収できたかは決算を見よう。'];
  if (mine < avgP * 0.85) return ['🏷 薄利多売タイプ', '安さで客を集めた。粗利率に気をつけて。'];
  if (mine > avgP * 1.2) return ['💎 高級路線タイプ', '値段を上げて、1個のもうけを大きくした。'];
  if (waste + lost < 15) return ['📦 在庫の達人', '仕込みの読みがうまい。ムダが少ない。'];
  return ['🧭 堅実タイプ', 'バランスよく回した。'];
}

// ===== 通信 =====
const G = {isHost:false, host:null, peer:null, conns:new Map(), hostConn:null, myConn:null, myShop:null, code:'', st:null, started:false, key:'', name:'', shop:'', color:COLORS[0], rejoinT:null};
function send(id, msg) {
  if (!id) return;
  if (id === G.myConn) { onMsg(msg); return; }
  const c = G.conns.get(id); if (c && c.open) c.send(msg);
}
function bcast(msg) { for (const c of G.conns.values()) if (c.open) c.send(msg); onMsg(msg); }
function welcome(id, shopId) { send(id, {t:'welcome', shopId, code:G.code}); }
function toHost(msg) {
  if (G.isHost) G.host.handle(G.myConn, msg);
  else if (G.hostConn && G.hostConn.open) G.hostConn.send(msg);
  else toast('つながってない…再接続中');
}
function makeCode() { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += L[Math.floor(Math.random() * L.length)]; return s; }
function lmsg(t) { $('#lmsg').textContent = t; }

function startHost() {
  const code = makeCode();
  lmsg('部屋をつくってる…');
  const peer = new Peer(PEER_PREFIX + code, {debug:1});
  peer.on('open', () => {
    G.peer = peer; G.isHost = true; G.code = code; G.myConn = 'host'; G.host = new Host();
    peer.on('connection', conn => {
      conn.on('open', () => G.conns.set(conn.peer, conn));
      conn.on('data', d => { if (!G.conns.has(conn.peer)) G.conns.set(conn.peer, conn); G.host.handle(conn.peer, d); });
      conn.on('close', () => { G.conns.delete(conn.peer); const s = G.host.byConn(conn.peer); if (s) s.online = false; });
      conn.on('error', () => {});
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    G.host.handle('host', {t:'join', key:G.key, name:G.name, shop:G.shop, color:G.color});
    let last = performance.now();
    const step = () => { const now = performance.now(); G.host.tick(Math.min(0.5, (now - last) / 1000)); last = now; };
    try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], {type:'text/javascript'}))); w.onmessage = step; }
    catch (e) { setInterval(step, 100); }
    history.replaceState(null, '', '?room=' + code);
  });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') { peer.destroy(); startHost(); }
    else if (!G.started) { lmsg('つながらなかった：' + e.type); $('#bHost').disabled = false; }
  });
}
function startJoin(code) {
  lmsg('つないでる…');
  G.code = code;
  const peer = G.peer && !G.peer.destroyed ? G.peer : new Peer({debug:1});
  const go = () => {
    G.peer = peer; G.myConn = peer.id;
    const conn = peer.connect(PEER_PREFIX + code, {reliable:true, serialization:'json'});
    G.hostConn = conn;
    const to = setTimeout(() => { if (!G.started) { lmsg('部屋が見つからない。コードを確認してね'); $('#bJoin').disabled = false; } }, 12000);
    conn.on('open', () => { clearTimeout(to); conn.send({t:'join', key:G.key, name:G.name, shop:G.shop, color:G.color}); });
    conn.on('data', onMsg);
    conn.on('close', () => { if (G.started) { toast('ホストとの接続が切れた。もう一度つなぐね'); clearTimeout(G.rejoinT); G.rejoinT = setTimeout(() => startJoin(code), 2500); } });
  };
  if (peer.open) go(); else peer.on('open', go);
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
  peer.on('error', e => {
    if (G.started) { clearTimeout(G.rejoinT); G.rejoinT = setTimeout(() => startJoin(code), 3000); return; }
    lmsg(e.type === 'peer-unavailable' ? '部屋が見つからない。コードを確認してね' : 'つながらなかった：' + e.type);
    $('#bJoin').disabled = false;
  });
}

// ===== 受け取る =====
function onMsg(m) {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'welcome': G.myShop = m.shopId; G.code = m.code || G.code; G.started = true; show('sWait'); break;
    case 'deny': lmsg(m.text); $('#bJoin').disabled = false; break;
    case 's': onState(m); break;
    case 'news': addNews(m.text); break;
    case 'toast': toast(m.text); break;
  }
}
let lastPh = null, lastDay = -1, sheetSeen = '';
function onState(st) {
  const prev = G.st; G.st = st;
  if (!G.started) return;
  if (st.ph === 'lobby') { show('sWait'); renderWait(); closeSheet(); }
  else {
    show('game');
    animDiff(prev, st);
    renderGame();
    const tag = st.ph + ':' + st.day;
    if ((st.ph === 'report' || st.ph === 'end') && sheetSeen !== tag) { sheetSeen = tag; openSheet(st.ph === 'end' ? 'end' : 'report'); }
    if (st.ph === 'day' && $('#sheet').classList.contains('on') && sheetMode === 'report') closeSheet();
    if (sheetMode === 'report' || sheetMode === 'end') renderSheet();
    else if (sheetMode) renderSheet();
  }
  lastPh = st.ph; lastDay = st.day;
}
function me() { return G.st && G.st.shops.find(s => s.id === G.myShop); }

// ===== 画面 =====
function setHTML(el, html) { if (el._h !== html) { el.innerHTML = html; el._h = html; } }
function show(id) { for (const e of document.querySelectorAll('.screen')) e.classList.toggle('on', e.id === id); }
let toastT = null;
function toast(t) { const e = $('#toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = 0, 2600); }
function addNews(t) { const e = $('#news'); e.textContent = t; e.animate([{background:'rgba(255,210,90,.5)'}, {background:'rgba(255,210,90,.12)'}], {duration:900}); }

function renderWait() {
  const st = G.st;
  $('#wCode').textContent = G.code;
  setHTML($('#wList'), st.shops.map(s => `<div><span><span style="color:${s.color}">■</span> ${esc(s.shop)} <span style="opacity:.6">${esc(s.name)}</span></span>${s.bot && G.isHost ? `<span onclick="toHost({t:'kick',id:${s.id}})" style="opacity:.6">✕</span>` : (s.online ? '' : '<span style="opacity:.5">切断</span>')}</div>`).join(''));
  $('#hostCtl').style.display = G.isHost ? 'block' : 'none';
  $('#wWait').style.display = G.isHost ? 'none' : 'block';
  $('#bBot').disabled = st.shops.length >= MAX_SHOPS;
}

function renderGame() {
  const st = G.st, s = me(); if (!s) return;
  const phName = st.ph === 'day' ? `${st.day}日目／${DAYS}　営業中` : st.ph === 'end' ? '閉幕' : st.day === 0 ? '開店準備' : `${st.day}日目　閉店後`;
  setHTML($('#dayl'), `${phName}　<b>${st.tl}秒</b>`);
  setHTML($('#cash'), `${yen(s.cash)}${s.debt ? `<span style="font-size:11px;opacity:.7">（借${yen(s.debt)}）</span>` : ''}`);
  $('#timebar div').style.width = (st.tmax ? (st.tl / st.tmax) * 100 : 0) + '%';
  const ev = st.ph === 'day' ? st.ev : st.nev;
  setHTML($('#evpill'), ev ? `${st.ph === 'day' ? '今日' : '次の日'}：<b>${esc(ev.name)}</b>　${esc(ev.text)}` : '');
  if (st.news.length && !$('#news').textContent) $('#news').textContent = st.news[st.news.length - 1];
  const mi = menu(s.cur);
  const stars = '★'.repeat(Math.round(s.rep * 5)) + '☆'.repeat(5 - Math.round(s.rep * 5));
  setHTML($('#stats'), [
    ['📦 仕込み', `${s.stock}個`],
    ['🏷 値段', `${yen(s.price)}<span style="font-size:10px;opacity:.6"> 目安${yen(mi.ref)}</span>`],
    ['🍽 看板', `${mi.emoji}${mi.name}`],
    ['⭐ 評判', stars],
    ['🧑‍🍳 スタッフ', `${s.staff.length}人`],
    ['🏠 お店', `Lv${s.reno}`],
  ].map(([a, b]) => `<div class="stat">${a}<b>${b}</b></div>`).join(''));
  const d = s.d;
  setHTML($('#today'), s.bankrupt ? '💸 倒産…。みんなの経営を見て学ぼう' :
    `今日：客${d.cust}人・売れた${d.sold}個・売上${yen(d.rev)}${d.lostStock ? `・<span class="neg">品切れ${d.lostStock}</span>` : ''}${d.lostQueue ? `・<span class="neg">帰った${d.lostQueue}</span>` : ''}${s.queue ? `・行列${s.queue}人` : ''}<br>` +
    `🏮 まつり資金 ${yen(st.fest.pool)}/${yen(st.fest.target)}${st.fest.ready ? '（次の日開催！）' : st.fest.active ? '（開催中！）' : ''}　🏘 商店街ランク <b>${RANKS[st.rank][0]}</b>　📖 図鑑 ${st.zukan.length}/${ZUKAN_TOTAL}`);
  const unit = s.unit;
  const btn = (a, label, sub, cls = '') => `<button class="act ${cls}" data-a="${a}">${label}<small>${sub}</small></button>`;
  setHTML($('#acts'), [
    btn('buy10', '📦 仕込み +10', yen(unit * 10), 'y'),
    btn('buy30', '📦 仕込み +30', yen(Math.round(unit * 30 * 0.9)) + '（1割引）', 'y'),
    btn('pdown', '🏷 値下げ −50', `いま${yen(s.price)}`),
    btn('pup', '🏷 値上げ +50', `原価 ${yen(unit)}`),
    btn('ad', '📣 広告', `${yen(AD_COST)}（今日${s.ad}/3）`),
    btn('dev', s.dev ? `🧪 開発中… ${s.dev.t}秒` : '🧪 メニュー開発', `${yen(DEV_COST)}・材料2つ`),
    btn('menu', '🍽 看板メニュー', `${s.menus.length}品から選ぶ`),
    btn('staff', '🧑‍🍳 スタッフ', `雇う・育てる（${s.staff.length}/3）`),
    btn('reno', '🔨 改装', s.reno >= 5 ? '最高Lv' : `${yen(10000 * s.reno)}→Lv${s.reno + 1}`),
    btn('fest', '🏮 まつり協賛', `${yen(FEST_UNIT)}（みんなで集める）`),
    btn('loan', '🏦 借りる', `${yen(LOAN)}・利息5%/日`),
    btn('repay', '🏦 返す', s.debt ? `${yen(Math.min(LOAN, s.debt))}` : '借金なし'),
  ].join(''));
  // ライバル
  setHTML($('#tRival'), `<table><tr><th>お店</th><th>看板</th><th>値段</th><th>評判</th><th>今日</th><th>資産</th></tr>` +
    [...st.shops].sort((a, b) => assets(b) - assets(a)).map(x => `<tr style="${x.id === s.id ? 'background:rgba(255,210,90,.12)' : ''}"><td><span style="color:${x.color}">■</span>${esc(x.shop)}${x.bankrupt ? '💸' : ''}</td><td>${menu(x.cur).emoji}</td><td>${yen(x.price)}</td><td>${Math.round(x.rep * 100)}</td><td>${x.d.sold}個</td><td>${yen(assets(x))}</td></tr>`).join('') + '</table>' +
    `<div class="sub" style="margin-top:8px">レシピはライバルには秘密。看板の絵文字から推理しよう</div>`);
  setHTML($('#tBook'), bookTable(s));
}
function bookTable(s) {
  if (!s.hist.length) return '<div class="sub">1日目が終わると、ここに毎日の決算がたまる</div>';
  const rows = [['売上', 'rev'], ['売上原価', 'cogs', -1], ['廃棄ロス', 'waste', -1], ['粗利', 'gross', 0, 1], ['家賃', 'rent', -1], ['人件費', 'wage', -1], ['広告費', 'ad', -1], ['まつり協賛', 'fest', -1], ['営業利益', 'op', 0, 1], ['支払利息', 'interest', -1], ['グランプリ賞金', 'gp'], ['純利益', 'net', 0, 1]];
  const hs = s.hist.slice(-4);
  return `<table class="pl"><tr><th></th>${hs.map(h => `<th>${h.day}日目</th>`).join('')}</tr>` +
    rows.map(([n, k, sg, sum]) => `<tr class="${sum ? 'sum' : ''}"><td>${n}</td>${hs.map(h => { const v = h[k] * (sg === -1 ? -1 : 1); return `<td class="${sum ? (v < 0 ? 'neg' : 'pos') : ''}">${v ? yen(v) : '-'}</td>`; }).join('')}</tr>`).join('') +
    `<tr><td>手元の現金</td>${hs.map(h => `<td>${yen(h.cash)}</td>`).join('')}</tr></table>` +
    `<div class="sub" style="margin-top:6px">※改装・開発の代金は「投資」なので利益には入らない（現金は減る）</div>`;
}

// タブ
for (const t of document.querySelectorAll('.tab')) t.onclick = () => {
  for (const x of document.querySelectorAll('.tab')) x.classList.toggle('on', x === t);
  $('#tAct').style.display = t.dataset.tab === 'act' ? 'block' : 'none';
  $('#tRival').style.display = t.dataset.tab === 'rival' ? 'block' : 'none';
  $('#tBook').style.display = t.dataset.tab === 'book' ? 'block' : 'none';
};
$('#acts').addEventListener('click', e => {
  const b = e.target.closest('.act'); if (!b) return;
  const a = b.dataset.a;
  if (navigator.vibrate) navigator.vibrate(8);
  const map = {buy10:{a:'buy', n:10}, buy30:{a:'buy', n:30}, pdown:{a:'price', d:-1}, pup:{a:'price', d:1}, ad:{a:'ad'}, reno:{a:'reno'}, fest:{a:'fest'}, loan:{a:'loan'}, repay:{a:'repay'}};
  if (map[a]) {
    if (G.st.ph !== 'day' && G.st.ph !== 'report') return toast('いまは操作できない');
    toHost({t:'act', ...map[a]});
  } else if (a === 'dev') openSheet('dev');
  else if (a === 'menu') openSheet('menu');
  else if (a === 'staff') openSheet('staff');
});

// ===== シート（決算・開発・メニュー・スタッフ・授賞式） =====
let sheetMode = null, devPick = [];
function openSheet(mode) { sheetMode = mode; devPick = []; $('#sheet').classList.add('on'); renderSheet(); $('#sheet').scrollTop = 0; }
function closeSheet() { sheetMode = null; $('#sheet').classList.remove('on'); }
function renderSheet() {
  const st = G.st, s = me(); if (!s || !sheetMode) return;
  const el = {set innerHTML(v) { setHTML($('#sheetIn'), v); }};
  const close = `<button class="btn ghost" onclick="closeSheet()">閉じる</button>`;
  if (sheetMode === 'dev') {
    if (s.dev) { el.innerHTML = `<h1>🧪 開発中…</h1><div class="sub">あと${s.dev.t}秒。何ができるかはお楽しみ</div>${close}`; return; }
    el.innerHTML = `<h1>🧪 メニュー開発</h1><div class="sub">材料を2つ選ぶと、新しいメニューが生まれる（かも）。${yen(DEV_COST)}・${DEV_SEC}秒。<br>見つけたレシピは自分だけのもの。</div>
      <div class="acts" style="grid-template-columns:repeat(4,1fr)">${ING.map(g => `<button class="act ${devPick.includes(g[0]) ? 'y' : ''}" onclick="devToggle('${g[0]}')" style="font-size:22px">${g[2]}<small>${g[1]}</small></button>`).join('')}</div>
      <button class="btn" ${devPick.length === 2 ? '' : 'disabled'} onclick="devGo()">この2つで開発する</button>
      <div class="card"><div class="sub">あなたのメニュー：${s.menus.map(k => menu(k).emoji + menu(k).name).join('、')}</div></div>${close}`;
    return;
  }
  if (sheetMode === 'menu') {
    el.innerHTML = `<h1>🍽 看板メニュー</h1><div class="sub">売るメニューを1つ選ぶ。魅力が高いほど客が来るけど、原価も高い。値段の「目安」も変わるよ。</div>` +
      s.menus.map(menu).map(mi => `<div class="card" onclick="toHost({t:'act',a:'menu',k:'${mi.key}'});closeSheet()" style="${mi.key === s.cur ? 'border-color:#ffd25a' : ''}"><b style="font-size:18px">${mi.emoji} ${mi.name}</b>${mi.key === s.cur ? '　<span style="color:#ffd25a">販売中</span>' : ''}<div class="sub">魅力 ${'★'.repeat(Math.min(9, mi.appeal))}（${mi.appeal}）・原価 ${yen(mi.cost)}・値段の目安 ${yen(mi.ref)}</div></div>`).join('') + close;
    return;
  }
  if (sheetMode === 'staff') {
    const card = (c, i, mine) => `<div class="card"><b>${esc(c.name)}</b> Lv${c.lv}　<span class="sub">接客${'●'.repeat(c.spd)}　料理${'●'.repeat(c.cook)}　日給${yen(c.wage)}</span>
      <button class="btn ${mine ? 'ghost' : ''}" style="padding:8px;margin-top:8px" onclick="toHost({t:'act',a:'${mine ? 'fire' : 'hire'}',i:${i}})">${mine ? 'お別れする' : '雇う'}</button></div>`;
    el.innerHTML = `<h1>🧑‍🍳 スタッフ</h1><div class="sub">接客が高いと、たくさんさばける（行列が減る）。料理が高いと、メニューがおいしくなる。働くほどレベルが上がって育つ。給料は毎日の閉店後に払う。</div>
      <h3>いまのスタッフ（${s.staff.length}/3）</h3>${s.staff.length ? s.staff.map((c, i) => card(c, i, true)).join('') : '<div class="sub">まだいない（店主1人で回してる）</div>'}
      <h3>応募してきた人（毎日入れかわる）</h3>${s.cands.map((c, i) => card(c, i, false)).join('') || '<div class="sub">いまはいない</div>'}${close}`;
    return;
  }
  if (sheetMode === 'report') {
    collectTerms();
    const h = s.hist[s.hist.length - 1];
    const ready = st.ready.includes(s.id);
    const rk = [...st.shops].sort((a, b) => assets(b) - assets(a));
    let html = '';
    if (st.day === 0) {
      html += `<h1>🏪 開店準備</h1><div class="sub">あと${st.tl}秒で1日目がはじまる。<br>① <b>仕込み</b>を買う（売る分がないと売れない）<br>② <b>値段</b>を決める（目安あり）<br>③ 余裕があれば<b>メニュー開発</b>や<b>スタッフ</b><br><br>8日後に一番お金を持ってた人の勝ち。4日目と8日目はグルメグランプリ。商店街みんなの売上が増えると、全員のお客が増える。</div>`;
    } else {
      html += `<h1>📊 ${st.day}日目の決算</h1><div class="sub">${esc(h ? h.ev : '')}　次の日まで ${st.tl}秒</div>`;
      if (h) html += `<div class="card"><table class="pl">
        <tr><td>売上（${h.sold}個）</td><td>${yen(h.rev)}</td></tr>
        <tr><td>売上原価</td><td>${yen(-h.cogs)}</td></tr>
        <tr><td>廃棄ロス（${h.wasteN}個）</td><td>${yen(-h.waste)}</td></tr>
        <tr class="sum"><td>粗利</td><td class="${h.gross < 0 ? 'neg' : 'pos'}">${yen(h.gross)}</td></tr>
        <tr><td>家賃・人件費</td><td>${yen(-(h.rent + h.wage))}</td></tr>
        <tr><td>広告・まつり</td><td>${yen(-(h.ad + h.fest))}</td></tr>
        <tr class="sum"><td>営業利益</td><td class="${h.op < 0 ? 'neg' : 'pos'}">${yen(h.op)}</td></tr>
        ${h.interest ? `<tr><td>支払利息</td><td>${yen(-h.interest)}</td></tr>` : ''}${h.gp ? `<tr><td>🏆 賞金</td><td>${yen(h.gp)}</td></tr>` : ''}
        <tr class="sum"><td>純利益</td><td class="${h.net < 0 ? 'neg' : 'pos'}">${yen(h.net)}</td></tr></table>
        <div class="sub" style="margin-top:6px">客${h.cust}人のうち、品切れ${h.lostStock}人・行列で帰った${h.lostQueue}人</div></div>`;
      html += s.tips.map(t => `<div class="tip"><div class="k">📘 ${esc(t.k)}</div>${esc(t.t)}</div>`).join('');
      if (st.gp) html += `<div class="card"><b>🏆 グルメグランプリ結果</b>${st.gp.map((r, i) => `<div style="margin-top:6px">${['🥇', '🥈', '🥉'][i] || '　'} ${esc(r.shop)}「${esc(r.menu)}」${r.score}点${r.prize ? `　+${yen(r.prize)}` : ''}</div>`).join('')}</div>`;
      html += `<div class="card"><b>📈 いまの順位（資産）</b>${rk.map((x, i) => `<div style="margin-top:6px">${i + 1}. <span style="color:${x.color}">■</span>${esc(x.shop)}　${yen(assets(x))}${x.bankrupt ? ' 💸' : ''}</div>`).join('')}</div>`;
    }
    if (st.nev) html += `<div class="card"><b>🔮 次の日の予報：${esc(st.nev.name)}</b><div class="sub">${esc(st.nev.text)}</div>${GP_DAYS.includes(st.day + 1) ? '<div class="sub" style="color:#ffd25a">🏆 次の日はグルメグランプリ！</div>' : ''}</div>`;
    html += `<button class="btn ghost" onclick="closeSheet()">閉じて準備する（仕込み・値段など）</button>
      <button class="btn" ${ready ? 'disabled' : ''} onclick="toHost({t:'ready'})">${ready ? '✅ 準備OK（みんなを待ってる）' : '準備OK！'}</button>`;
    el.innerHTML = html;
    return;
  }
  if (sheetMode === 'end') {
    const rk = [...st.shops].sort((a, b) => assets(b) - assets(a));
    const terms = collectTerms();
    el.innerHTML = `<h1>🎊 授賞式</h1>
      ${(st.awards || []).map(([a, b, c]) => `<div class="card"><div class="sub">${a}</div><b style="font-size:20px">${esc(b)}</b><div class="sub">${esc(c)}</div></div>`).join('')}
      <div class="card"><b>最終順位</b>${rk.map((x, i) => `<div style="margin-top:8px">${i + 1}. <span style="color:${x.color}">■</span>${esc(x.shop)}（${esc(x.name)}）　${yen(assets(x))}<div class="sub">${x.style ? esc(x.style[0]) + '：' + esc(x.style[1]) : ''}</div></div>`).join('')}</div>
      <div class="card"><b>📘 この試合で出てきた経営のことば</b><div class="sub" style="margin-top:6px">${terms.map(esc).join('・') || 'なし'}</div></div>
      <div class="card"><b>🏘 商店街</b><div class="sub">ランク${RANKS[st.rank][0]}・みんなの売上合計 ${yen(st.totalRev)}・図鑑 ${st.zukan.length}/${ZUKAN_TOTAL}</div></div>
      ${G.isHost ? `<button class="btn" onclick="toHost({t:'again'})">もう一回あそぶ</button>` : '<div class="sub" style="text-align:center;margin-top:12px">ホストが「もう一回」を押すと待合室にもどる</div>'}
      <button class="btn ghost" onclick="closeSheet()">閉じる</button>`;
  }
}
const seenTerms = new Set();
function collectTerms() { const s = me(); if (s) for (const t of s.tips) seenTerms.add(t.k); return [...seenTerms]; }
function devToggle(k) {
  const i = devPick.indexOf(k);
  if (i >= 0) devPick.splice(i, 1); else if (devPick.length < 2) devPick.push(k); else { devPick.shift(); devPick.push(k); }
  renderSheet();
}
function devGo() { if (devPick.length === 2) { toHost({t:'act', a:'dev', x:devPick[0], y:devPick[1]}); closeSheet(); } }

// ===== 商店街の絵（ドット風） =====
const cv = $('#street'), ctx = cv.getContext('2d');
let CW = 0, CH = 190, DPR = 1;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); CW = cv.clientWidth || 360; cv.width = CW * DPR; cv.height = CH * DPR; }
addEventListener('resize', resize);
const walkers = [], pops = [];
const PEOPLE = ['#f4d0a8', '#e8b58a', '#c98c63'];
const CLOTH = ['#5c7cfa', '#ff8787', '#51cf66', '#fcc419', '#cc5de8', '#868e96', '#20c997'];
function shopX(i, n) { const w = CW / n; return w * i + w / 2; }
function animDiff(prev, st) {
  if (!prev || st.ph !== 'day' || prev.ph !== 'day') return;
  const n = st.shops.length;
  st.shops.forEach((s, i) => {
    const p = prev.shops.find(x => x.id === s.id); if (!p) return;
    const x = shopX(i, n);
    const newCust = Math.min(4, s.d.cust - p.d.cust);
    for (let k = 0; k < newCust; k++) {
      const fromL = Math.random() < 0.5;
      walkers.push({x:fromL ? -8 : CW + 8, y:168 + Math.random() * 12, tx:x, ty:118, ph:'go', c:pick(CLOTH), sk:pick(PEOPLE), sp:60 + Math.random() * 40, delay:k * 0.15});
    }
    const lost = Math.min(3, (s.d.lostQueue + s.d.lostStock) - (p.d.lostQueue + p.d.lostStock));
    for (let k = 0; k < lost; k++) walkers.push({x, y:122, tx:Math.random() < 0.5 ? -10 : CW + 10, ty:178, ph:'leave', c:pick(CLOTH), sk:pick(PEOPLE), sp:70, angry:true, delay:k * 0.2});
    const sold = Math.min(3, s.d.sold - p.d.sold);
    for (let k = 0; k < sold; k++) pops.push({x:x + (Math.random() - 0.5) * 20, y:60, t:0, text:'+' + yen(s.price), c:s.id === G.myShop ? '#ffe066' : '#ffffffaa', delay:k * 0.2});
  });
}
function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function drawPerson(x, y, cloth, skin, bob) {
  px(x - 3, y - 14 + bob, 6, 6, skin);
  px(x - 3, y - 15 + bob, 6, 2, '#3b2b20');
  px(x - 4, y - 8 + bob, 8, 7, cloth);
  px(x - 3, y - 1, 2, 3, '#333'); px(x + 1, y - 1, 2, 3, '#333');
}
let lastT = 0, animTime = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - (lastT || ts)) / 1000); lastT = ts; animTime += dt;
  if (G.st && G.st.ph !== 'lobby' && $('#game').classList.contains('on')) drawStreet(dt);
  requestAnimationFrame(frame);
}
function drawStreet(dt) {
  if (cv.clientWidth && Math.abs(cv.clientWidth - CW) > 1) resize();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const st = G.st, n = st.shops.length, night = st.ph !== 'day';
  // 空
  const g = ctx.createLinearGradient(0, 0, 0, 100);
  if (night) { g.addColorStop(0, '#1a1d3d'); g.addColorStop(1, '#3a2f5c'); } else { g.addColorStop(0, '#7ec8f0'); g.addColorStop(1, '#cfeefc'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, 100);
  if (night) for (let i = 0; i < 20; i++) px((i * 97) % CW, (i * 37) % 60, 2, 2, '#fff8');
  // 歩道と道
  px(0, 100, CW, 30, '#c9b89a'); for (let x = 0; x < CW; x += 16) px(x, 100, 1, 30, '#b5a382');
  px(0, 130, CW, 60, '#5a5f6e'); for (let x = (animTime * 0) % 40; x < CW; x += 40) px(x, 158, 20, 3, '#e9e9e9aa');
  // お店
  const w = CW / n;
  st.shops.forEach((s, i) => {
    const x0 = w * i + 3, bw = w - 6, top = 26, bh = 76;
    const mine = s.id === G.myShop;
    px(x0, top, bw, bh, s.bankrupt ? '#555' : '#f1e3c8');
    px(x0, top, bw, 6, '#8d6e53');
    // ひさし
    const stripes = Math.max(4, Math.floor(bw / 8));
    for (let k = 0; k < stripes; k++) px(x0 + k * bw / stripes, top + 24, bw / stripes + 1, 12, k % 2 ? '#fff' : s.color);
    px(x0, top + 36, bw, 2, '#0003');
    // 看板
    ctx.font = 'bold 10px "Hiragino Sans",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#3b2b20';
    ctx.fillText(s.shop.length > 6 && bw < 80 ? s.shop.slice(0, 5) + '…' : s.shop, x0 + bw / 2, top + 19);
    // 窓とドア
    px(x0 + 5, top + 44, bw * 0.35, 18, night ? '#ffe28a' : '#9fd3f0');
    px(x0 + bw - 5 - bw * 0.3, top + 44, bw * 0.3, bh - 44, '#6b4a2b');
    ctx.font = '16px sans-serif'; ctx.fillText(menu(s.cur).emoji, x0 + 5 + bw * 0.175, top + 59);
    // 値札
    ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#fff';
    const tx = x0 + 5 + bw * 0.175;
    px(tx - 19, top + 64, 38, 12, '#000a'); ctx.fillText(yen(s.price), tx, top + 73);
    if (s.stock === 0 && !s.bankrupt) { px(x0 + bw / 2 - 18, 4, 36, 13, '#e03131'); ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.fillText('品切れ', x0 + bw / 2, 14); }
    if (mine && !(s.stock === 0 && !s.bankrupt)) { ctx.fillStyle = '#ffe066'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('▼じぶん', x0 + bw / 2, 14); }
    if (mine) px(x0, top + bh - 2, bw, 3, '#ffe066');
    if (s.bankrupt) { ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('閉店', x0 + bw / 2, top + 66); }
    // 行列
    for (let q = 0; q < Math.min(8, s.queue); q++) {
      const qx = x0 + bw / 2 + ((q % 4) - 1.5) * 9, qy = 128 + Math.floor(q / 4) * 10;
      drawPerson(qx, qy, CLOTH[(q + s.id) % CLOTH.length], PEOPLE[q % 3], Math.sin(animTime * 4 + q) > 0.8 ? -1 : 0);
    }
  });
  // 歩く人
  for (const p of walkers) {
    if (p.delay > 0) { p.delay -= dt; continue; }
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
    if (p.ph === 'go' && Math.abs(dx) > 2) { p.x += Math.sign(dx) * Math.min(Math.abs(dx), p.sp * dt); }
    else if (d > 2) { p.x += dx / d * Math.min(d, p.sp * dt); p.y += dy / d * Math.min(d, p.sp * dt); }
    else p.done = true;
    drawPerson(p.x, p.y, p.c, p.sk, Math.sin(animTime * 14 + p.x) > 0 ? -1 : 0);
    if (p.angry) { ctx.font = '10px sans-serif'; ctx.fillText('💢', p.x + 6, p.y - 16); }
  }
  for (let i = walkers.length - 1; i >= 0; i--) if (walkers[i].done) walkers.splice(i, 1);
  if (walkers.length > 80) walkers.splice(0, walkers.length - 80);
  // ポップ
  ctx.textAlign = 'center';
  for (const p of pops) {
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.t += dt; const a = 1 - p.t / 1.2;
    ctx.globalAlpha = clamp(a, 0, 1); ctx.font = 'bold 12px sans-serif'; ctx.fillStyle = '#000a'; ctx.fillText(p.text, p.x + 1, p.y - p.t * 30 + 1);
    ctx.fillStyle = p.c; ctx.fillText(p.text, p.x, p.y - p.t * 30);
  }
  ctx.globalAlpha = 1;
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t > 1.2) pops.splice(i, 1);
  if (st.fest.active) { ctx.font = 'bold 12px sans-serif'; ctx.fillStyle = '#ff8787'; ctx.fillText('🏮 商店街まつり開催中 🏮', CW / 2, 96); }
}

// ===== ロビー =====
(function init() {
  const saved = JSON.parse(localStorage.getItem('shotengai') || '{}');
  G.key = saved.key || (Math.random().toString(36).slice(2) + Date.now().toString(36));
  G.color = COLORS.includes(saved.color) ? saved.color : pick(COLORS);
  $('#iName').value = saved.name || ''; $('#iShop').value = saved.shop || '';
  const box = $('#colors');
  COLORS.forEach(c => {
    const s = document.createElement('div'); s.className = 'sw' + (c === G.color ? ' on' : ''); s.style.background = c;
    s.onclick = () => { G.color = c; [...box.children].forEach(e => e.classList.remove('on')); s.classList.add('on'); };
    box.appendChild(s);
  });
  const room = new URLSearchParams(location.search).get('room');
  if (room) { $('#iCode').value = room.toUpperCase().slice(0, 4); lmsg('招待コードが入ってる。なまえとお店の名前を入れて「参加」'); }
  const ready = () => {
    G.name = $('#iName').value.trim().slice(0, 8);
    G.shop = $('#iShop').value.trim().slice(0, 10) || (G.name ? G.name + '商店' : '');
    if (!G.name) { lmsg('なまえを入れてね'); return false; }
    if (typeof Peer === 'undefined') { lmsg('通信の部品が読み込めなかった。電波を確認して再読み込みしてね'); return false; }
    localStorage.setItem('shotengai', JSON.stringify({key:G.key, name:G.name, shop:G.shop, color:G.color}));
    return true;
  };
  $('#bHost').onclick = () => { if (ready()) { $('#bHost').disabled = true; startHost(); } };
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
    try { await navigator.clipboard.writeText(text + '\n' + url); toast('招待リンクをコピーした'); } catch (e) { toast(url); }
  };
  addEventListener('beforeunload', () => { if (!G.isHost && G.hostConn && G.hostConn.open) G.hostConn.send({t:'leave'}); });
  resize();
  requestAnimationFrame(frame);
})();
