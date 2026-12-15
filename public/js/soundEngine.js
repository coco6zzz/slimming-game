/* =====================================================================================
   [MODULE 3] SoundEngine (v2.0 Web Audio API 音效與輕快 BGM 引擎)
   ===================================================================================== */
const SoundFX = (() => {
  let ctx = null, comp = null, bgmTimer = null, muted = false, bgmStep = 0;
  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur = 0.14, type = 'sine', vol = 0.18, delay = 0, slideTo = null) => {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain); gain.connect(comp);
    osc.start(now); osc.stop(now + dur + 0.02);
  };
  const melody = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33];
  const bass   = [261.63, 261.63, 329.63, 329.63, 349.23, 349.23, 392.00, 392.00];
  const startBGM = () => {
    if (bgmTimer) return;
    bgmTimer = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const idx = bgmStep % melody.length;
      tone(melody[idx], 0.22, 'triangle', 0.042);
      if (idx % 2 === 0) tone(bass[idx], 0.35, 'sine', 0.046);
      bgmStep++;
    }, 360);
  };
  return {
    init: () => { ensure(); startBGM(); },
    toggleMute: () => { muted = !muted; return muted; },
    isMuted: () => muted,
    click: () => tone(620, 0.07, 'triangle', 0.14, 0, 760),
    hop: () => tone(340, 0.12, 'sine', 0.16, 0, 580),
    roll: () => { for (let i = 0; i < 6; i++) tone(260 + Math.random() * 380, 0.06, 'square', 0.07, i * 0.075); },
    good: () => { tone(523.25, 0.12, 'triangle', 0.18, 0); tone(659.25, 0.12, 'triangle', 0.18, 0.09); tone(783.99, 0.22, 'triangle', 0.2, 0.18); },
    bad: () => { tone(310, 0.18, 'sawtooth', 0.14, 0, 220); tone(210, 0.28, 'sawtooth', 0.14, 0.16, 140); },
    coin: () => { tone(987.77, 0.09, 'sine', 0.16, 0); tone(1318.5, 0.22, 'sine', 0.18, 0.08); },
    inject: () => { tone(280, 0.35, 'sawtooth', 0.14, 0, 920); tone(560, 0.25, 'triangle', 0.12, 0.2, 1180); },
    regift: () => { tone(740, 0.11, 'sine', 0.18, 0, 1180); tone(1180, 0.18, 'triangle', 0.18, 0.08, 1568); },
    emote: () => { tone(660, 0.08, 'sine', 0.15, 0, 990); },
    tick: () => tone(880, 0.035, 'square', 0.09),
    urgentTick: () => tone(1046.5, 0.055, 'triangle', 0.12),
    broadcast: () => { tone(587.33, 0.1, 'triangle', 0.15, 0); tone(880, 0.18, 'triangle', 0.16, 0.08); },
    victory: () => { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.26, 'triangle', 0.2, i * 0.1)); }
  };
})();

function toggleSound() {
  const m = SoundFX.toggleMute();
  document.querySelectorAll('.sound-toggle-btn').forEach(el => {
    el.textContent = m ? '🔇' : '🔊';
  });
  if (!m) SoundFX.click();
}
function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  document.querySelectorAll('.theme-toggle-btn').forEach(el => {
    el.textContent = isDark ? '🌙' : '☀️';
  });
  updateSkyTheme(isDark);
  if (typeof ObesityChart !== 'undefined' && !document.getElementById('gameover-modal')?.classList.contains('hidden')) {
    ObesityChart.draw();
  }
  SoundFX.click();
}
