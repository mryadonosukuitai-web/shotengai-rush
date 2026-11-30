// 商店街ラッシュ：効果音とBGM（音のファイルなし。ブラウザの中で鳴らす）
// 切り替え：全部 → 効果音だけ → なし（端末に保存）
const SND = (() => {
  const KEY = 'shotengai_sound';
  let mode = 2; // 2=全部 1=効果音だけ 0=なし
  try { const v = localStorage.getItem(KEY); if (v !== null) mode = +v; } catch (e) {}
  let ac = null, master = null, sfxBus = null, bgmBus = null, noiseBuf = null;
  const LABEL = ['音：なし', '音：効果音', '音：あり'];

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
    ac = new C();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = mode >= 1 ? 0.55 : 0; sfxBus.connect(master);
    bgmBus = ac.createGain(); bgmBus.gain.value = mode >= 2 ? 0.32 : 0; bgmBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  // iPhoneは最初のタップまで音を出せないので、どこか触ったら起こす
  const wake = () => { if (init() && song) startLoop(); };
  ['pointerdown', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, wake, {passive:true}));

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function tone(bus, type, f, t, dur, vol, slideTo) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(bus, t, dur, vol, hp) {
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp || 6000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + 0.02);
  }
  const notes = (type, seq, step, vol, t0) => seq.forEach((m, i) => { if (m) tone(sfxBus, type, hz(m), t0 + i * step, step * 1.6, vol); });

  // ---------- 効果音 ----------
  const last = {};
  const FX = {
    coin(t) { tone(sfxBus, 'square', 1319, t, 0.06, 0.18); tone(sfxBus, 'square', 1976, t + 0.06, 0.22, 0.16); },
    bell(t) { tone(sfxBus, 'triangle', 1568, t, 0.5, 0.25); tone(sfxBus, 'triangle', 2093, t + 0.09, 0.5, 0.2); },
    tap(t) { tone(sfxBus, 'square', 1046, t, 0.035, 0.07); },
    open(t) { notes('square', [60, 64, 67, 72, 76, 79, 84], 0.06, 0.16, t); FX.bell(t + 0.45); },
    close(t) { notes('square', [79, 0, 76, 0, 72, 74, 72], 0.11, 0.15, t); tone(sfxBus, 'triangle', hz(48), t + 0.66, 0.6, 0.3); },
    fanfare(t) { notes('square', [67, 72, 76], 0.08, 0.15, t); tone(sfxBus, 'square', hz(79), t + 0.24, 0.5, 0.16); tone(sfxBus, 'triangle', hz(55), t + 0.24, 0.5, 0.25); },
    level(t) { notes('square', [72, 76, 79, 84, 88], 0.055, 0.14, t); },
    sparkle(t) { [96, 91, 100, 95, 103].forEach((m, i) => tone(sfxBus, 'triangle', hz(m), t + i * 0.07, 0.3, 0.12)); },
    oiei(t) { // 花火：ひゅ〜 → どーん → ファンファーレ
      tone(sfxBus, 'triangle', 300, t, 0.5, 0.18, 1400); noise(sfxBus, t + 0.5, 0.6, 0.5, 300);
      tone(sfxBus, 'sine', 90, t + 0.5, 0.5, 0.5, 40);
      notes('square', [72, 72, 72, 76, 0, 79, 0, 84], 0.09, 0.15, t + 0.8);
    },
    soldout(t) { tone(sfxBus, 'square', 247, t, 0.16, 0.14); tone(sfxBus, 'square', 175, t + 0.18, 0.35, 0.14); },
    cook(t) { for (let i = 0; i < 7; i++) tone(sfxBus, 'triangle', 500 + Math.random() * 700, t + i * 0.05 + Math.random() * 0.03, 0.06, 0.08); },
    choice(t) { tone(sfxBus, 'square', 988, t, 0.09, 0.14); tone(sfxBus, 'square', 1319, t + 0.1, 0.18, 0.14); },
    alarm(t) { for (let i = 0; i < 3; i++) { tone(sfxBus, 'square', 880, t + i * 0.22, 0.1, 0.13); tone(sfxBus, 'square', 660, t + i * 0.22 + 0.11, 0.1, 0.13); } },
    news(t) { tone(sfxBus, 'triangle', 1175, t, 0.12, 0.1); },
    end(t) { notes('square', [72, 0, 72, 72, 76, 0, 79, 0, 84, 0, 0, 0, 79, 84], 0.1, 0.15, t); tone(sfxBus, 'triangle', hz(48), t, 1.4, 0.25); },
  };
  function play(name, delay = 0, gap = 0.06) {
    if (mode < 1 || !init() || !FX[name]) return;
    const t = ac.currentTime + 0.01 + delay;
    if (last[name] && t - last[name] < gap) return; last[name] = t;
    FX[name](t);
  }

  // ---------- BGM（8分音符の並び。0は休み） ----------
  const SONGS = {
    // 営業中：F→G→Em→Am のノリノリ
    rush: {bpm:138, lead:'square', vol:0.11, bassType:'triangle',
      mel:[72,0,72,74,76,0,74,72, 74,0,71,0,67,69,71,74, 76,0,76,79,76,74,72,71, 72,0,69,0,72,74,76,0,
           77,0,76,74,72,0,69,72, 74,74,0,71,74,0,79,0, 76,79,76,74,72,74,76,79, 84,0,79,0,72,0,0,0],
      bass:[41,43,40,45,41,43,40,36], drums:true},
    // 準備・決算・待合室：のんびり
    town: {bpm:96, lead:'triangle', vol:0.16, bassType:'triangle',
      mel:[64,0,67,0,72,0,67,0, 69,0,72,0,76,0,72,0, 74,0,72,69,65,0,69,0, 71,0,67,0,74,0,0,0,
           64,67,72,0,71,0,67,0, 69,0,0,72,76,74,72,0, 65,0,69,72,74,0,72,0, 67,0,71,74,72,0,0,0],
      bass:[36,33,38,31,36,33,38,31], drums:false},
  };
  let song = 'town', step = 0, nextT = 0, timer = null, speed = 1;
  function startLoop() {
    if (timer || !ac || !song) return;
    nextT = ac.currentTime + 0.1;
    timer = setInterval(tick, 40);
  }
  function tick() {
    if (!song || !ac) return;
    const S = SONGS[song], dt = 60 / (S.bpm * speed) / 2;
    while (nextT < ac.currentTime + 0.2) {
      if (mode >= 2) {
        const m = S.mel[step % S.mel.length];
        if (m) tone(bgmBus, S.lead, hz(m), nextT, dt * 1.7, S.vol);
        const bar = Math.floor(step / 8) % S.bass.length, b = S.bass[bar];
        if (S.drums) {
          tone(bgmBus, S.bassType, hz(b + (step % 2 ? 12 : 0)), nextT, dt * 0.9, 0.3);
          if (step % 4 === 0) tone(bgmBus, 'sine', 140, nextT, 0.12, 0.45, 45);
          if (step % 4 === 2) noise(bgmBus, nextT, 0.1, 0.22, 1800);
          noise(bgmBus, nextT, 0.03, 0.07, 8000);
        } else if (step % 2 === 0) tone(bgmBus, S.bassType, hz(b + (step % 4 ? 7 : 0)), nextT, dt * 1.8, 0.28);
      }
      nextT += dt; step++;
    }
  }
  function bgm(name) {
    if (name === song) return;
    song = name; step = 0;
    if (!name) { clearInterval(timer); timer = null; return; }
    if (ac) { clearInterval(timer); timer = null; startLoop(); }
  }
  function hurry(on) { speed = on ? 1.18 : 1; }

  function setMode(m) {
    mode = m; try { localStorage.setItem(KEY, String(m)); } catch (e) {}
    if (init()) {
      sfxBus.gain.setTargetAtTime(mode >= 1 ? 0.55 : 0, ac.currentTime, 0.05);
      bgmBus.gain.setTargetAtTime(mode >= 2 ? 0.32 : 0, ac.currentTime, 0.05);
    }
    paintBtns();
  }
  function cycle() { setMode((mode + 2) % 3); if (mode >= 1) play('tap'); }
  function paintBtns() { document.querySelectorAll('.sndbtn').forEach(b => { b.textContent = LABEL[mode]; b.classList.toggle('off', mode === 0); }); }
  document.addEventListener('DOMContentLoaded', paintBtns);
  // ボタンを押したら小さく「ピッ」
  document.addEventListener('click', e => { if (e.target.closest('.sndbtn')) return; if (e.target.closest('button, .tb, .gn, .vb, [onclick], [data-q], [data-a], [data-ch]')) play('tap'); }, true);

  return {play, bgm, hurry, cycle, paintBtns, get mode() { return mode; }};
})();
