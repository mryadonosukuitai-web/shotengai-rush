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
    case 'toast': onToast(m.text); break;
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
let toastT = null, celeT = null;
function toast(t) { const e = $('#toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = 0, 2600); }
function addNews(t) {
  const e = $('#msgbar'); e.textContent = t;
  e.animate([{background:'#ffe08a'}, {background:'#fff8e8'}], {duration:900});
  if (t.includes('商店街ランク')) celebrate('RANK UP!', '🏘', t.replace(/^🎊\s*/, ''));
  else if (t.includes('グランプリ優勝')) celebrate('GRAND PRIX!', '🏆', t.replace(/^🏆\s*/, ''));
  else if (t.includes('テレビに出た') && me() && t.includes(me().shop)) celebrate('ON TV!', '📺', t.replace(/^📺\s*/, ''));
}
function onToast(t) {
  if (t.startsWith('🎉')) celebrate('NEW MENU!', '🍳', t.replace(/^🎉\s*/, ''));
  else if (t.startsWith('⬆️')) celebrate('LEVEL UP!', '⭐', t.replace(/^⬆️\s*/, ''));
  else toast(t);
}
function celebrate(big, icon, msg) {
  const c = $('#cele');
  $('#celeBig').textContent = big; $('#celeIcon').textContent = icon; $('#celeMsg').textContent = msg;
  c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
  clearTimeout(celeT); celeT = setTimeout(() => c.classList.remove('on'), 2800);
  if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
}

function renderWait() {
  const st = G.st;
  $('#wCode').textContent = G.code;
  setHTML($('#wCount'), `${st.shops.length}/${MAX_SHOPS}`);
  setHTML($('#wList'), st.shops.map(s => `<div><span><span class="chip" style="background:${s.color}"></span>${esc(s.shop)} <span style="opacity:.6;font-size:12px">${esc(s.name)}</span></span>${s.bot && G.isHost ? `<span onclick="toHost({t:'kick',id:${s.id}})">✕</span>` : (s.online ? '' : '<span style="opacity:.5">切断</span>')}</div>`).join(''));
  $('#hostCtl').style.display = G.isHost ? 'block' : 'none';
  $('#wWait').style.display = G.isHost ? 'none' : 'block';
  $('#bBot').disabled = st.shops.length >= MAX_SHOPS;
}

const TABS = [['shop', '🏪', 'お店'], ['menu', '🍳', 'メニュー'], ['staff', '🧑‍🍳', 'スタッフ'], ['ad', '📣', '宣伝'], ['bank', '💰', 'お金'], ['rival', '🏘', '商店街']];
let curTab = 'shop';
function renderGame() {
  const st = G.st, s = me(); if (!s) return;
  setHTML($('#dayl'), st.ph === 'end' ? 'おしまい' : st.day === 0 ? '開店前' : `DAY ${st.day}/${DAYS}`);
  $('#timebar i').style.width = (st.tmax ? st.tl / st.tmax * 100 : 0) + '%';
  setHTML($('#tleft'), `${st.ph === 'day' ? '営業' : '準備'}${st.tl}秒`);
  setHTML($('#cash'), `<span class="coin"></span>${Math.round(s.cash).toLocaleString()}`);
  $('#repbar i').style.width = Math.round(s.rep * 100) + '%';
  setHTML($('#rankl'), `商店街ランク <b>${RANKS[st.rank][0]}</b>`);
  const ev = st.ph === 'day' ? st.ev : st.nev;
  setHTML($('#evline'), ev ? `${st.ph === 'day' ? '今日' : 'あした'}：${esc(ev.name)}　<span style="opacity:.75">${esc(ev.text)}</span>` : '');
  if (!$('#msgbar').textContent && st.news.length) $('#msgbar').textContent = st.news[st.news.length - 1];
  setHTML($('#tabs'), TABS.map(([k, i, n]) => `<div class="tb ${k === curTab ? 'on' : ''}" data-t="${k}"><b>${i}</b>${n}</div>`).join(''));
  setHTML($('#panel'), panelHTML(curTab, s, st));
}
const dots = (n, max = 5) => '●'.repeat(Math.min(n, 9)) + '○'.repeat(Math.max(0, max - n));
function panelHTML(tab, s, st) {
  const mi = menu(s.cur), unit = s.unit, d = s.d;
  if (s.bankrupt && tab !== 'rival') return `<div class="note">💸 倒産してしまった…。「商店街」タブでライバルの経営を見て学ぼう。</div>`;
  switch (tab) {
    case 'shop': return `<div class="stats">
        <div class="st">📦 仕込み<b>${s.stock}個</b></div>
        <div class="st">🍽 看板<b>${mi.emoji}${esc(mi.name)}</b></div>
        <div class="st">🙋 今日のお客<b>${d.cust}人</b></div></div>
      <div class="note">売れた${d.sold}個・売上${yen(d.rev)}${d.lostStock ? `・<span class="neg">品切れで${d.lostStock}人</span>` : ''}${d.lostQueue ? `・<span class="neg">行列で${d.lostQueue}人帰った</span>` : ''}</div>
      <div class="stepper"><button class="pbtn" data-a="pdown">−</button>
        <div class="v">${yen(s.price)}<small>目安${yen(mi.ref)}・1個のもうけ <span class="${s.price - unit < 0 ? 'neg' : ''}">${yen(s.price - unit)}</span></small></div>
        <button class="pbtn" data-a="pup">＋</button></div>
      <div class="grid2" style="margin-top:10px">
        <button class="pbtn" data-a="buy10">📦 10個しこむ<small>${yen(unit * 10)}</small></button>
        <button class="pbtn" data-a="buy30">📦 30個しこむ<small>${yen(Math.round(unit * 27))}（1割引）</small></button></div>
      <div class="note" style="margin-top:8px">売れ残りは閉店後に半分すてる。原価${yen(unit)}／個</div>`;
    case 'menu': return (s.dev
        ? `<div class="mcard on"><div class="e bowl" style="font-size:28px">🥣</div><div class="r"><b>開発中…</b><div class="prog"><i style="width:${Math.round((1 - s.dev.t / DEV_SEC) * 100)}%"></i></div></div></div>`
        : `<button class="pbtn go" data-a="dev" style="margin-top:0">🧪 新メニューを開発<small>材料を2つえらぶ・${yen(DEV_COST)}</small></button>`) +
      `<div class="note" style="margin-top:8px">タップで看板メニューを切りかえ　📖図鑑 ${st.zukan.length}/${ZUKAN_TOTAL}</div>` +
      s.menus.map(menu).map(m => `<div class="mcard ${m.key === s.cur ? 'on' : ''}" data-k="${m.key}"><div class="e">${m.emoji}</div><div class="r"><b>${esc(m.name)}</b>${m.key === s.cur ? '　<span style="color:#f08a3c">販売中</span>' : ''}<br>おいしさ ${'★'.repeat(Math.min(9, m.appeal))}<br>原価${yen(m.cost)}・目安${yen(m.ref)}</div></div>`).join('');
    case 'staff': {
      const card = (c, i, mine) => `<div class="mcard"><div class="e">${mine ? '🧑‍🍳' : '🙋'}</div><div class="r"><b>${esc(c.name)}</b> Lv${c.lv}<br>接客 ${dots(c.spd)}<br>料理 ${dots(c.cook)}<br>日給 ${yen(c.wage)}</div>
        <button class="pbtn ${mine ? 'sub' : ''}" style="width:74px;margin:0;padding:9px 0;font-size:13px" data-a="${mine ? 'fire' : 'hire'}" data-i="${i}">${mine ? 'さよなら' : '雇う'}</button></div>`;
      return `<div class="note">接客が高い→たくさんさばける。料理が高い→おいしくなる。働くとレベルが上がる。</div>
        <div style="margin-top:8px">いまのスタッフ ${s.staff.length}/3</div>${s.staff.map((c, i) => card(c, i, true)).join('') || '<div class="note">店主ひとりで営業中</div>'}
        <div style="margin-top:12px">応募してきた人<span class="note">（毎日入れかわる）</span></div>${s.cands.map((c, i) => card(c, i, false)).join('') || '<div class="note">いまはいない</div>'}`;
    }
    case 'ad': return `<div class="grid2">
        <button class="pbtn" data-a="ad">📣 チラシ広告<small>${yen(AD_COST)}・今日${s.ad}/3</small></button>
        <button class="pbtn" data-a="reno">🔨 改装する<small>${s.reno >= 5 ? '最高Lv' : `${yen(10000 * s.reno)}→Lv${s.reno + 1}`}</small></button></div>
      <div class="note" style="margin-top:8px">改装するとテーブルや飾りが増えて、お客が増える。行列も長く待ってもらえる。（いまLv${s.reno}）</div>
      <div class="win" style="margin:12px 0 0"><div class="ttl">🏮 商店街まつり（みんなで協力）</div><div class="bd">
        <div class="prog"><i style="width:${Math.min(100, st.fest.pool / st.fest.target * 100)}%"></i></div>
        <div class="note" style="margin-top:4px">${yen(st.fest.pool)} / ${yen(st.fest.target)}　${st.fest.ready ? '集まった！ 次の日開催' : st.fest.active ? '開催中！ 客1.6倍' : '集まると次の日のお客が全員1.6倍'}<br>あなたの協賛：${yen(s.festPaid)}</div>
        <button class="pbtn" data-a="fest">🏮 ${yen(FEST_UNIT)} 協賛する</button></div></div>`;
    case 'bank': return `<div class="stats"><div class="st">手元<b>${yen(s.cash)}</b></div><div class="st">借金<b>${yen(s.debt)}</b></div><div class="st">資産<b>${yen(assets(s))}</b></div></div>
      <div class="grid2" style="margin-top:8px"><button class="pbtn" data-a="loan">🏦 借りる<small>${yen(LOAN)}・利息5%/日</small></button><button class="pbtn sub" data-a="repay">🏦 返す<small>${s.debt ? yen(Math.min(LOAN, s.debt)) : '借金なし'}</small></button></div>
      <div style="margin-top:12px">📒 決算（毎日の成績）</div>${bookTable(s)}`;
    case 'rival': {
      const rk = [...st.shops].sort((a, b) => assets(b) - assets(a));
      return `<div class="note">レシピはライバルには秘密。看板の絵からさぐろう。</div>` + rk.map((x, i) => `<div class="mcard ${x.id === s.id ? 'on' : ''}"><div class="e" style="font-size:16px">${i + 1}位<br><span style="font-size:24px">${menu(x.cur).emoji}</span></div><div class="r"><span class="chip" style="background:${x.color}"></span><b>${esc(x.shop)}</b>${x.bankrupt ? ' 💸' : ''}${x.bot ? ' 🤖' : ''}<br>値段${yen(x.price)}・人気${Math.round(x.rep * 100)}・今日${x.d.sold}個<br>資産 ${yen(assets(x))}</div></div>`).join('') +
        `<div class="note" style="margin-top:8px">🏘 商店街ランク ${RANKS[st.rank][0]}（みんなの売上 ${yen(st.totalRev)}）　次のランクでお客がふえる</div>`;
    }
  }
  return '';
}
function bookTable(s) {
  if (!s.hist.length) return '<div class="note">1日目が終わると、ここに毎日の決算がたまる</div>';
  const rows = [['売上', 'rev'], ['売上原価', 'cogs', -1], ['廃棄ロス', 'waste', -1], ['粗利', 'gross', 0, 1], ['家賃', 'rent', -1], ['人件費', 'wage', -1], ['広告費', 'ad', -1], ['まつり協賛', 'fest', -1], ['営業利益', 'op', 0, 1], ['支払利息', 'interest', -1], ['賞金', 'gp'], ['純利益', 'net', 0, 1]];
  const hs = s.hist.slice(-3);
  return `<table><tr><th></th>${hs.map(h => `<th>${h.day}日目</th>`).join('')}</tr>` +
    rows.map(([n, k, sg, sum]) => `<tr class="${sum ? 'sum' : ''}"><td>${n}</td>${hs.map(h => { const v = h[k] * (sg === -1 ? -1 : 1); return `<td class="${sum ? (v < 0 ? 'neg' : 'pos') : ''}">${v ? yen(v) : '-'}</td>`; }).join('')}</tr>`).join('') +
    `<tr><td>手元の現金</td>${hs.map(h => `<td>${yen(h.cash)}</td>`).join('')}</tr></table>
    <div class="note" style="margin-top:6px">※改装・開発の代金は「投資」なので利益には入らない（でも現金は減る）</div>`;
}
$('#tabs').addEventListener('click', e => { const t = e.target.closest('.tb'); if (!t) return; curTab = t.dataset.t; renderGame(); });
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-k]'); if (!b) return;
  if (navigator.vibrate) navigator.vibrate(8);
  if (b.dataset.k) { toHost({t:'act', a:'menu', k:b.dataset.k}); return; }
  const a = b.dataset.a;
  const map = {buy10:{a:'buy', n:10}, buy30:{a:'buy', n:30}, pdown:{a:'price', d:-1}, pup:{a:'price', d:1}, ad:{a:'ad'}, reno:{a:'reno'}, fest:{a:'fest'}, loan:{a:'loan'}, repay:{a:'repay'},
    hire:{a:'hire', i:+b.dataset.i}, fire:{a:'fire', i:+b.dataset.i}};
  if (a === 'dev') { openSheet('dev'); return; }
  if (!map[a]) return;
  if (G.st.ph !== 'day' && G.st.ph !== 'report') return toast('いまは操作できない');
  toHost({t:'act', ...map[a]});
});

// ===== ポップアップ（決算・開発・授賞式） =====
let sheetMode = null, devPick = [], devWas = false;
function openSheet(mode) { sheetMode = mode; devPick = []; $('#sheet').classList.add('on'); renderSheet(); $('#sheet').scrollTop = 0; }
function closeSheet() { sheetMode = null; $('#sheet').classList.remove('on'); }
const W = (title, body) => `<div class="win"><div class="ttl">${title}</div><div class="bd">${body}</div></div>`;
function renderSheet() {
  const st = G.st, s = me(); if (!s || !sheetMode) return;
  const out = h => setHTML($('#sheetIn'), h);
  const closeBtn = `<div style="padding:0 10px"><button class="pbtn sub" onclick="closeSheet()">とじる</button></div>`;
  if (sheetMode === 'dev') {
    if (s.dev) { devWas = true; out(W('🧪 メニュー開発', `<div class="bowl">🥣</div><div style="text-align:center">まぜまぜ中… あと${s.dev.t}秒</div><div class="prog"><i style="width:${Math.round((1 - s.dev.t / DEV_SEC) * 100)}%"></i></div><div class="note" style="text-align:center;margin-top:6px">何ができるかはお楽しみ</div>`) + closeBtn); return; }
    if (devWas) { devWas = false; closeSheet(); return; }
    out(W('🧪 メニュー開発', `<div class="note">材料を2つえらぶと、新しいメニューが生まれる（かも）。${yen(DEV_COST)}・${DEV_SEC}秒。見つけたレシピは自分だけのもの。</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px">${ING.map(g => `<button class="pbtn ing ${devPick.includes(g[0]) ? 'on' : ''}" style="margin:0" onclick="devToggle('${g[0]}')">${g[2]}<small>${g[1]}</small></button>`).join('')}</div>
      <button class="pbtn go" ${devPick.length === 2 ? '' : 'disabled'} onclick="devGo()">この2つで開発する</button>
      <div class="note" style="margin-top:8px">いまのメニュー：${s.menus.map(k => menu(k).emoji + menu(k).name).join('、')}</div>`) + closeBtn);
    return;
  }
  if (sheetMode === 'report') {
    collectTerms();
    const h = s.hist[s.hist.length - 1];
    const ready = st.ready.includes(s.id);
    const rk = [...st.shops].sort((a, b) => assets(b) - assets(a));
    let html = '';
    if (st.day === 0) {
      html += W('🏪 開店準備', `<div class="note">あと<b>${st.tl}秒</b>で1日目がはじまる。<br><br>① <b>仕込み</b>を買う（ないと売れない）<br>② <b>値段</b>を決める（目安あり）<br>③ 余裕があれば<b>メニュー開発</b>や<b>スタッフ</b><br><br>8日後にいちばんお金を持ってた人の勝ち。4日目と8日目はグルメグランプリ。商店街みんなの売上がふえると、全員のお客がふえる。</div>`);
    } else {
      if (h) html += W(`📊 ${st.day}日目の決算`, `<div class="note">${esc(h.ev)}　次の日まで${st.tl}秒</div><table style="margin-top:6px">
        <tr><td>売上（${h.sold}個）</td><td>${yen(h.rev)}</td></tr>
        <tr><td>売上原価</td><td>${yen(-h.cogs)}</td></tr>
        <tr><td>廃棄ロス（${h.wasteN}個）</td><td>${yen(-h.waste)}</td></tr>
        <tr class="sum"><td>粗利</td><td class="${h.gross < 0 ? 'neg' : 'pos'}">${yen(h.gross)}</td></tr>
        <tr><td>家賃・人件費</td><td>${yen(-(h.rent + h.wage))}</td></tr>
        <tr><td>広告・まつり</td><td>${yen(-(h.ad + h.fest))}</td></tr>
        <tr class="sum"><td>営業利益</td><td class="${h.op < 0 ? 'neg' : 'pos'}">${yen(h.op)}</td></tr>
        ${h.interest ? `<tr><td>支払利息</td><td>${yen(-h.interest)}</td></tr>` : ''}${h.gp ? `<tr><td>🏆 賞金</td><td>${yen(h.gp)}</td></tr>` : ''}
        <tr class="sum"><td>純利益</td><td class="${h.net < 0 ? 'neg' : 'pos'}">${yen(h.net)}</td></tr></table>
        <div class="note" style="margin-top:6px">お客${h.cust}人のうち、品切れ${h.lostStock}人・行列で帰った${h.lostQueue}人</div>`);
      if (s.tips.length) html += W('📘 今日の学び', s.tips.map(t => `<div class="tip"><div class="k">${esc(t.k)}</div>${esc(t.t)}</div>`).join(''));
      if (st.gp) html += W('🏆 グルメグランプリ', st.gp.map((r, i) => `<div style="margin-top:6px">${['🥇', '🥈', '🥉'][i] || '　'} ${esc(r.shop)}「${esc(r.menu)}」${r.score}点${r.prize ? `　+${yen(r.prize)}` : ''}</div>`).join(''));
      html += W('📈 いまの順位', rk.map((x, i) => `<div style="margin-top:4px">${i + 1}. <span class="chip" style="background:${x.color}"></span>${esc(x.shop)}　${yen(assets(x))}${x.bankrupt ? ' 💸' : ''}</div>`).join(''));
    }
    if (st.nev) html += W(`🔮 あしたの予報：${esc(st.nev.name)}`, `<div class="note">${esc(st.nev.text)}</div>${GP_DAYS.includes(st.day + 1) ? '<div class="note" style="color:#f08a3c">🏆 あしたはグルメグランプリ！</div>' : ''}`);
    html += `<div style="padding:0 10px 20px"><button class="pbtn sub" onclick="closeSheet()">とじて準備する（仕込み・値段など）</button>
      <button class="pbtn go" ${ready ? 'disabled' : ''} onclick="toHost({t:'ready'})">${ready ? '✅ 準備OK（みんなを待ってる）' : '準備OK！'}</button></div>`;
    out(html);
    return;
  }
  if (sheetMode === 'end') {
    const rk = [...st.shops].sort((a, b) => assets(b) - assets(a));
    const terms = collectTerms();
    out(`<div class="logo"><div class="t">授賞式</div></div>` +
      (st.awards || []).map(([a, b, c]) => W(a, `<div style="font-size:20px">${esc(b)}</div><div class="note">${esc(c)}</div>`)).join('') +
      W('最終順位', rk.map((x, i) => `<div style="margin-top:8px">${i + 1}. <span class="chip" style="background:${x.color}"></span>${esc(x.shop)}（${esc(x.name)}）　${yen(assets(x))}<div class="note">${x.style ? esc(x.style[0]) + '：' + esc(x.style[1]) : ''}</div></div>`).join('')) +
      W('📘 この試合で出てきた経営のことば', `<div class="note">${terms.map(esc).join('・') || 'なし'}</div>`) +
      W('🏘 商店街', `<div class="note">ランク${RANKS[st.rank][0]}・みんなの売上合計 ${yen(st.totalRev)}・図鑑 ${st.zukan.length}/${ZUKAN_TOTAL}</div>`) +
      `<div style="padding:0 10px 20px">${G.isHost ? `<button class="pbtn go" onclick="toHost({t:'again'})">もう一回あそぶ</button>` : '<div class="note" style="text-align:center;margin-top:12px">ホストが「もう一回」を押すと待合室にもどる</div>'}
      <button class="pbtn sub" onclick="closeSheet()">とじる</button></div>`);
  }
}
const seenTerms = new Set();
function collectTerms() { const s = me(); if (s) for (const t of s.tips) seenTerms.add(t.k); return [...seenTerms]; }
function devToggle(k) {
  const i = devPick.indexOf(k);
  if (i >= 0) devPick.splice(i, 1); else if (devPick.length < 2) devPick.push(k); else { devPick.shift(); devPick.push(k); }
  renderSheet();
}
function devGo() { if (devPick.length === 2) { toHost({t:'act', a:'dev', x:devPick[0], y:devPick[1]}); devWas = true; renderSheet(); } }

// ===== お店の中（斜め見下ろしのドット絵） =====
const cv = $('#room'), ctx = cv.getContext('2d');
const buf = document.createElement('canvas'), bx = buf.getContext('2d');
let CW = 360, SC = 2, LW = 180, DPR = 1;
const LH = 158, TW = 26, TH = 13, N = 7, WH = 52;
let OX = 94, OY = 62;
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1);
  CW = cv.clientWidth || Math.min(innerWidth, 480);
  SC = CW >= 440 ? 3 : 2;
  LW = Math.ceil(CW / SC);
  buf.width = LW; buf.height = LH;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(LH * SC * DPR);
  cv.style.height = LH * SC + 'px';
  OX = Math.round(LW / 2); OY = 62;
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
const SKIN = ['#f6d3b3', '#e9b994', '#c98f66'];
const HAIR = ['#3b2414', '#6b3f1e', '#1f1f1f', '#a8673a', '#d9a441'];
const CLOTH = ['#5c7cfa', '#ff8787', '#51cf66', '#fcc419', '#cc5de8', '#868e96', '#20c997', '#ff922b'];
function person(gx, gy, o) {
  const [x, y] = iso(gx, gy); const bob = o.walk ? (Math.floor(animTime * 8 + o.seed) % 2) : 0;
  R(x - 3, y - 1, 6, 2, 'rgba(0,0,0,.22)');
  if (o.sit) { R(x - 3, y - 7, 6, 4, o.cloth); }
  else { R(x - 2, y - 3, 1.5, 3 - bob, '#3a3a4a'); R(x + 0.5, y - 3, 1.5, 2 + bob, '#3a3a4a'); R(x - 3, y - 9, 6, 6, o.cloth); }
  const hy = o.sit ? y - 12 : y - 14 + (o.walk ? bob * 0.5 : 0);
  if (o.apron) R(x - 2, (o.sit ? y - 7 : y - 8), 4, 5, '#fff');
  R(x - 3, hy, 6, 5, o.skin);
  R(x - 3, hy - 1, 6, 2, o.hair);
  if (o.cap) R(x - 3, hy - 2, 6, 2, o.cap);
  R(x - 2, hy + 2, 1, 1, '#2a1a10'); R(x + 1, hy + 2, 1, 1, '#2a1a10');
}
// お店の中の決まった場所
const DOOR_OUT = [-1.2, 5.3], DOOR_IN = [0.4, 5.3];
const QSPOT = i => i < 5 ? [3.4 - i * 0.62, 3.45] : [3.4 - (i - 5) * 0.62, 4.15];
const TABLES = [[4.7, 4.4], [2.0, 5.2], [4.9, 6.0], [2.3, 6.4], [5.9, 3.4]];
function seatsFor(reno) { const out = []; TABLES.slice(0, Math.min(5, reno)).forEach(([tx, ty]) => { out.push([tx + 0.25, ty + 1.2], [tx + 1.2, ty + 0.25]); }); return out; }
const STAFF_SPOT = [[2.6, 1.55], [3.6, 1.55], [4.5, 1.4], [1.3, 1.2]];
let agents = [], pops = [], bubbles = [], animTime = 0, seatTaken = new Set();
const SAY_OK = ['おいしい！', 'うまっ', 'また来る♪', 'しあわせ〜', '最高！'];
const SAY_PRICEY = ['ちょっと高い…', 'お財布が…'];
function newAgent() {
  return {x:DOOR_OUT[0], y:DOOR_OUT[1] + (Math.random() - 0.5) * 0.4, st:'enter', path:[DOOR_IN], seed:Math.random() * 10,
    cloth:pick(CLOTH), skin:pick(SKIN), hair:pick(HAIR), t:0, seat:null};
}
function say(a, text, sec = 1.8) { bubbles.push({a, text, t:sec}); }
function leave(a, text) { if (a.seat) { seatTaken.delete(a.seat.join()); a.seat = null; } a.st = 'leave'; a.path = [DOOR_IN, DOOR_OUT]; if (text) say(a, text, 1.6); }
function animDiff(prev, st) {
  if (!prev || prev.ph !== 'day' || st.ph !== 'day') {
    if (st.ph !== 'day') for (const a of agents) if (a.st === 'queue' || a.st === 'enter') leave(a);
    return;
  }
  const s = st.shops.find(x => x.id === G.myShop), p = prev.shops.find(x => x.id === G.myShop); if (!s || !p) return;
  const nCust = Math.min(4, s.d.cust - p.d.cust), nSold = s.d.sold - p.d.sold, nStock = s.d.lostStock - p.d.lostStock, nLostQ = s.d.lostQueue - p.d.lostQueue;
  for (let k = 0; k < nCust - Math.max(0, nLostQ); k++) if (agents.length < 16) agents.push(newAgent());
  for (let k = 0; k < Math.min(2, nLostQ); k++) { const a = newAgent(); a.st = 'peek'; a.path = [DOOR_IN]; agents.push(a); }
  const queued = () => agents.filter(a => a.st === 'queue' || a.st === 'enter');
  for (let k = 0; k < nSold; k++) {
    const a = queued()[0];
    pops.push({gx:1.6 + Math.random() * 1.2, gy:2.3, t:-k * 0.25, text:'+' + yen(s.price)});
    if (!a) continue;
    const seat = seatsFor(s.reno).find(q => !seatTaken.has(q.join()));
    const mi = menu(s.cur);
    const pricey = s.price > mi.ref * 1.3;
    if (seat && Math.random() < 0.75) { seatTaken.add(seat.join()); a.seat = seat; a.st = 'toseat'; a.path = [[seat[0], Math.max(seat[1], 3.9)], seat]; a.say = pricey ? pick(SAY_PRICEY) : pick(SAY_OK); }
    else leave(a, pricey ? pick(SAY_PRICEY) : pick(SAY_OK));
    if (Math.random() < 0.3 && staffAgents.length) say(pick(staffAgents), 'ありがとう！', 1.2);
  }
  for (let k = 0; k < nStock; k++) { const a = queued()[0]; if (a) leave(a, '売り切れ!?'); }
  const q = queued(); if (q.length > s.queue + 2) q.slice(s.queue + 2).forEach(a => leave(a));
}
let staffAgents = [];
function syncStaff(s) {
  const n = 1 + s.staff.length;
  while (staffAgents.length < n) { const i = staffAgents.length; staffAgents.push({x:STAFF_SPOT[i][0], y:STAFF_SPOT[i][1], seed:i * 3, cloth:i ? '#8d6e63' : s.color, skin:SKIN[i % 3], hair:HAIR[(i + 2) % 5], apron:true, cap:i ? s.color : null, owner:!i}); }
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
      if (a.st === 'toseat') { a.st = 'eat'; a.t = 3 + Math.random() * 2; say(a, a.say || pick(SAY_OK), 2); }
      else if (a.st === 'peek') { leave(a, '混んでる…'); }
      else if (a.st === 'leave') a.gone = true;
      continue;
    }
    const dx = tg[0] - a.x, dy = tg[1] - a.y, d = Math.hypot(dx, dy), sp = 2.4 * dt;
    if (d <= sp) { a.x = tg[0]; a.y = tg[1]; if (a.st !== 'queue') a.path.shift(); else a.path = []; }
    else { a.x += dx / d * sp; a.y += dy / d * sp; a.walk = true; }
  }
  agents = agents.filter(a => !a.gone);
}
function drawRoom(dt) {
  if (Math.abs((cv.clientWidth || CW) - CW) > 1) resize();
  const st = G.st, s = me(); if (!s) return;
  animTime += dt;
  syncStaff(s); moveAgents(dt);
  const open = st.ph === 'day';
  bx.clearRect(0, 0, LW, LH);
  bx.fillStyle = '#eaf1dc'; bx.fillRect(0, 0, LW, LH);
  // 床
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    const c = (gx + gy) % 2 ? '#b97a4b' : '#ad7045';
    poly([iso(gx, gy), iso(gx + 1, gy), iso(gx + 1, gy + 1), iso(gx, gy + 1)], c);
  }
  if (s.reno >= 3) poly([iso(1.6, 4.2), iso(5.6, 4.2), iso(5.6, 6.6), iso(1.6, 6.6)], '#f2c86a');
  if (s.reno >= 3) poly([iso(1.9, 4.45), iso(5.3, 4.45), iso(5.3, 6.35), iso(1.9, 6.35)], '#e9b44c');
  // 壁（左＝入口側、右＝窓側）
  const up = (p, h) => [p[0], p[1] - h];
  const L0 = iso(0, 0), L1 = iso(0, N), R1 = iso(N, 0);
  poly([L0, L1, up(L1, WH), up(L0, WH)], '#f7f2e8');
  poly([L0, R1, up(R1, WH), up(L0, WH)], '#fffaf0');
  bx.strokeStyle = 'rgba(160,140,110,.25)'; bx.lineWidth = 1;
  for (let h = 8; h < WH; h += 7) { bx.beginPath(); bx.moveTo(...up(L1, h)); bx.lineTo(...up(L0, h)); bx.lineTo(...up(R1, h)); bx.stroke(); }
  for (let i = 1; i < N * 2; i++) { const a = iso(0, i / 2), b = iso(i / 2, 0); bx.beginPath(); bx.moveTo(a[0], a[1] - 8); bx.lineTo(a[0], a[1] - WH); bx.moveTo(b[0], b[1] - 8); bx.lineTo(b[0], b[1] - WH); bx.stroke(); }
  poly([L0, L1, up(L1, 7), up(L0, 7)], '#8a5634'); poly([L0, R1, up(R1, 7), up(L0, 7)], '#9a6038');
  poly([up(L0, WH), up(L1, WH), up(L1, WH + 4), up(L0, WH + 4)], '#6b4226'); poly([up(L0, WH), up(R1, WH), up(R1, WH + 4), up(L0, WH + 4)], '#7a4b2b');
  // 窓（右壁）
  const w0 = iso(4.2, 0), w1 = iso(6.2, 0);
  poly([up(w0, 16), up(w1, 16), up(w1, 38), up(w0, 38)], '#7a4b2b');
  poly([up(w0, 18), up(w1, 18), up(w1, 36), up(w0, 36)], open ? '#a8dcf0' : '#3b3f6b');
  poly([up(w0, 18), up(w1, 18), up(w1, 20), up(w0, 20)], '#f4c548');
  // メニューのポスター（右壁）
  const p0 = iso(1.2, 0), p1 = iso(2.6, 0);
  poly([up(p0, 18), up(p1, 18), up(p1, 38), up(p0, 38)], '#fff3c4'); poly([up(p0, 18), up(p1, 18), up(p1, 20), up(p0, 20)], s.color);
  // ドア（左壁）
  const d0 = iso(0, 4.6), d1 = iso(0, 6.0);
  poly([d0, d1, up(d1, 30), up(d0, 30)], '#7a4b2b');
  poly([up(d0, 2), up(d1, 2), up(d1, 28), up(d0, 28)], open ? '#cfe8d0' : '#5a4636');
  // 植物とライト（改装で増える）
  const things = [];
  things.push({d:0.3 + 0.3, f:() => box(0.25, 0.3, 1.3, 1.2, 28, '#c5cbe6', '#7f8bc2', '#97a2d4')}); // オーブン
  things.push({d:2.2 + 0.4, f:() => { box(2.0, 0.15, 3.0, 0.55, 22, '#d6a46b', '#a8703f', '#bf8550'); for (let i = 0; i < 5; i++) { const [x, y] = iso(2.3 + i * 0.55, 0.25); R(x - 2, y - 16, 4, 3, ['#ffd25a', '#f4a3b5', '#9bd18b', '#ffffff', '#ffb35c'][i]); } }});
  const n = Math.min(10, s.stock);
  things.push({d:1.6 + 2.2 + 1.5, f:() => {
    box(1.4, 2.25, 3.6, 0.85, 11, '#f0d6a8', '#b07a48', '#c88f58');
    box(2.5, 2.3, 2.4, 0.75, 7, 'rgba(210,240,250,.75)', 'rgba(170,215,230,.8)', 'rgba(190,230,240,.8)', 11);
    for (let i = 0; i < n; i++) { const [x, y] = iso(2.75 + (i % 5) * 0.42, 2.55 + Math.floor(i / 5) * 0.3); R(x - 2, y - 15, 4, 3, '#ffd25a'); R(x - 2, y - 15, 4, 1, '#fff4c8'); }
    box(1.55, 2.4, 0.6, 0.55, 5, '#9aa0a8', '#6f747c', '#80868e', 11);
  }});
  TABLES.slice(0, Math.min(5, s.reno)).forEach(([tx, ty]) => {
    things.push({d:tx + ty + 0.7, f:() => { box(tx, ty, 0.8, 0.8, 7, '#e9c08a', '#a8703f', '#bf8550'); }});
    things.push({d:tx + ty + 1.1, f:() => { box(tx + 0.1, ty + 1.0, 0.35, 0.35, 4, s.color, '#0003', '#0002'); box(tx + 1.0, ty + 0.1, 0.35, 0.35, 4, s.color, '#0003', '#0002'); }});
  });
  if (s.reno >= 2) things.push({d:6.4 + 0.3, f:() => { box(6.3, 0.2, 0.5, 0.5, 6, '#c07a4a', '#8a5634', '#9a6038'); const [x, y] = iso(6.55, 0.45); bx.fillStyle = '#5fae5a'; bx.beginPath(); bx.arc(x, y - 12, 5, 0, 7); bx.fill(); bx.fillStyle = '#7ccf6a'; bx.beginPath(); bx.arc(x - 1, y - 14, 3, 0, 7); bx.fill(); }});
  if (s.reno >= 4) things.push({d:0.3 + 6.4, f:() => { box(0.2, 6.3, 0.5, 0.5, 6, '#c07a4a', '#8a5634', '#9a6038'); const [x, y] = iso(0.45, 6.55); bx.fillStyle = '#5fae5a'; bx.beginPath(); bx.arc(x, y - 12, 5, 0, 7); bx.fill(); }});
  for (const a of staffAgents) things.push({d:a.x + a.y, f:() => person(a.x, a.y, {...a, walk:false})});
  for (const a of agents) things.push({d:a.x + a.y, f:() => person(a.x, a.y, {...a, sit:a.st === 'eat'})});
  things.sort((a, b) => a.d - b.d).forEach(t => t.f());
  if (!open) { bx.fillStyle = 'rgba(40,30,60,.28)'; bx.fillRect(0, 0, LW, LH); }
  // 拡大して表示
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, 0, 0, LW, LH, 0, 0, LW * SC * DPR, LH * SC * DPR);
  // 文字（くっきり描く）
  ctx.setTransform(SC * DPR, 0, 0, SC * DPR, 0, 0);
  const font = px => `${px}px "DotGothic16","Hiragino Sans",sans-serif`;
  // 看板
  const name = s.shop;
  ctx.font = font(7); const tw = ctx.measureText(name).width + 10;
  ctx.fillStyle = '#6b4226'; ctx.fillRect(LW / 2 - tw / 2 - 1, 3, tw + 2, 12); ctx.fillStyle = '#ffd96b'; ctx.fillRect(LW / 2 - tw / 2, 4, tw, 10);
  ctx.fillStyle = '#4a2f1b'; ctx.textAlign = 'center'; ctx.fillText(name, LW / 2, 12);
  // ポスターの絵文字
  const pc = iso(1.9, 0); ctx.font = font(9); ctx.fillText(menu(s.cur).emoji, pc[0] + 1, pc[1] - 24);
  // 値札
  const tg = iso(3.2, 3.0); ctx.font = font(6);
  const pt = yen(s.price); const pw = ctx.measureText(pt).width + 6;
  ctx.fillStyle = '#4a2f1b'; ctx.fillRect(tg[0] - pw / 2 - 1, tg[1] - 3, pw + 2, 9); ctx.fillStyle = '#fff'; ctx.fillRect(tg[0] - pw / 2, tg[1] - 2, pw, 7);
  ctx.fillStyle = '#4a2f1b'; ctx.fillText(pt, tg[0], tg[1] + 3.5);
  if (s.stock === 0 && open) { const [x, y] = iso(3.6, 2.4); ctx.fillStyle = '#e05a4f'; ctx.fillRect(x - 15, y - 30, 30, 9); ctx.fillStyle = '#fff'; ctx.fillText('品切れ', x, y - 23.5); }
  if (!open) { const [x, y] = iso(0, 5.3); ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x - 15, y - 26, 30, 9); ctx.fillStyle = '#ffd96b'; ctx.fillText('準備中', x, y - 19.5); }
  if (st.fest.active) { ctx.fillStyle = '#e05a4f'; ctx.font = font(6); ctx.fillText('🏮 まつり開催中 🏮', LW / 2, 24); }
  // ふきだし
  ctx.font = font(6);
  for (const b of bubbles) {
    b.t -= dt; const a = b.a; const [x, y] = iso(a.x, a.y);
    const yy = y - (a.st === 'eat' ? 14 : 17) - 9;
    const w = ctx.measureText(b.text).width + 6;
    ctx.globalAlpha = Math.min(1, b.t * 3);
    ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x - w / 2 - 1, yy - 1, w + 2, 10); ctx.fillStyle = '#fff'; ctx.fillRect(x - w / 2, yy, w, 8);
    ctx.fillStyle = '#4a2f1b'; ctx.fillRect(x - 1, yy + 9, 2, 2);
    ctx.fillText(b.text, x, yy + 6.5);
    ctx.globalAlpha = 1;
  }
  bubbles = bubbles.filter(b => b.t > 0 && !b.a.gone);
  // +¥ ポップ
  ctx.font = font(7);
  for (const p of pops) {
    p.t += dt; if (p.t < 0) continue; const [x, y] = iso(p.gx, p.gy);
    ctx.globalAlpha = Math.max(0, 1 - p.t / 1.1);
    ctx.fillStyle = '#6b4226'; ctx.fillText(p.text, x + 0.5, y - 20 - p.t * 14 + 0.5);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(p.text, x, y - 20 - p.t * 14);
    ctx.globalAlpha = 1;
  }
  pops = pops.filter(p => p.t < 1.1);
}
let lastT = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - (lastT || ts)) / 1000); lastT = ts;
  if (G.st && G.st.ph !== 'lobby' && $('#game').classList.contains('on')) drawRoom(dt);
  requestAnimationFrame(frame);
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
