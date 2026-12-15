/* =====================================================================================
   [MODULE 4C] FXOverlay (v3.5 繽紛慶祝彩帶、畫面閃光、3D 立體擲骰演出舞台)
   - 獨立輕量 2D Canvas 彩帶特效引擎 + 3D CSS 翻滾立體骰子演出
   - 支援單機與線上全房同步觸發！
   ===================================================================================== */
const FXOverlay = (() => {
  let canvas = null, ctx = null, rafId = null;
  const confetti = [];
  const PARTY_COLORS = ['#f43f5e', '#fbbf24', '#10b981', '#0ea5e9', '#a855f7', '#fb923c', '#ec4899', '#22d3ee'];

  function init() {
    canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);
  }

  function burstConfetti({ count = 65, originX = 0.5, originY = 0.42, spread = 1.0, colors = PARTY_COLORS } = {}, fromRemote = false) {
    if (!fromRemote && typeof NetworkAdapter !== 'undefined' && NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('confetti', { count, originX, originY, spread });
    }
    if (!canvas) init();
    if (!canvas) return;

    const ox = canvas.width * originX;
    const oy = canvas.height * originY;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45 * spread;
      const spd = 4.5 + Math.random() * 11.5;
      confetti.push({
        x: ox + (Math.random() - 0.5) * 40,
        y: oy + (Math.random() - 0.5) * 20,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.2,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() < 0.25 ? 'circle' : 'rect',
        life: 1.0,
        decay: 0.0085 + Math.random() * 0.007
      });
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function victoryFireworks() {
    burstConfetti({ count: 70, originX: 0.22, originY: 0.55, spread: 0.9 }, true);
    burstConfetti({ count: 70, originX: 0.78, originY: 0.55, spread: 0.9 }, true);
    setTimeout(() => burstConfetti({ count: 95, originX: 0.5, originY: 0.35, spread: 1.2 }, true), 380);
    setTimeout(() => burstConfetti({ count: 60, originX: 0.3, originY: 0.4, spread: 1.0 }, true), 900);
    setTimeout(() => burstConfetti({ count: 60, originX: 0.7, originY: 0.4, spread: 1.0 }, true), 1250);
  }

  function tick() {
    if (!ctx || !canvas) { rafId = null; return; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.26; // gravity
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > canvas.height + 30) {
        confetti.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath(); ctx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }

    if (confetti.length > 0) rafId = requestAnimationFrame(tick);
    else rafId = null;
  }

  function flashScreen(color = 'rgba(16, 185, 129, 0.28)', durMs = 420, fromRemote = false) {
    if (!fromRemote && typeof NetworkAdapter !== 'undefined' && NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('screenFlash', { color, durMs });
    }
    const el = document.getElementById('screen-flash');
    if (!el) return;
    el.style.background = `radial-gradient(circle at center, transparent 30%, ${color} 100%)`;
    el.style.opacity = '1';
    setTimeout(() => { el.style.opacity = '0'; }, durMs);
  }

  /* ==================== 3D CSS TUMBLING DICE RENDERER ==================== */
  // Face orientations so the rolled value faces straight toward viewer (front)
  const FACE_ROT = {
    1: { x: 0,    y: 0    },
    2: { x: -90,  y: 0    },
    3: { x: 0,    y: -90  },
    4: { x: 0,    y: 90   },
    5: { x: 90,   y: 0    },
    6: { x: 180,  y: 0    }
  };

  function pipGrid(n) {
    const map = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8]
    }[n] || [4];
    const isRed = (n === 1 || n === 4);
    let cells = '';
    for (let i = 0; i < 9; i++) {
      cells += map.includes(i)
        ? `<span class="die-pip ${isRed ? 'red' : ''} ${n === 1 ? 'big' : ''}"></span>`
        : `<span></span>`;
    }
    return cells;
  }

  function mount3DCssDie(containerId, sizePx = 76) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return null;
    const half = sizePx / 2;
    wrap.innerHTML = `
      <div class="css-die-scene" style="width:${sizePx}px;height:${sizePx}px;--half:${half}px;">
        <div class="css-die-cube">
          <div class="css-die-face f1">${pipGrid(1)}</div>
          <div class="css-die-face f2">${pipGrid(2)}</div>
          <div class="css-die-face f3">${pipGrid(3)}</div>
          <div class="css-die-face f4">${pipGrid(4)}</div>
          <div class="css-die-face f5">${pipGrid(5)}</div>
          <div class="css-die-face f6">${pipGrid(6)}</div>
        </div>
      </div>`;
    return wrap.querySelector('.css-die-cube');
  }

  function spin3DCssDie(cubeEl, face, durMs = 950) {
    return new Promise((resolve) => {
      if (!cubeEl) { resolve(); return; }
      const target = FACE_ROT[face] || FACE_ROT[1];
      const rx = target.x + 720 + (Math.random() < 0.5 ? 360 : 0);
      const ry = target.y + 720 + (Math.random() < 0.5 ? 360 : 0);

      cubeEl.style.transition = 'none';
      cubeEl.style.transform = `rotateX(${Math.random() * 180}deg) rotateY(${Math.random() * 180}deg) scale(0.85)`;
      // Force reflow
      void cubeEl.offsetWidth;

      cubeEl.style.transition = `transform ${durMs}ms cubic-bezier(.16, 1.15, .3, 1)`;
      cubeEl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) scale(1.06)`;

      setTimeout(() => {
        cubeEl.style.transition = 'transform 180ms ease-out';
        cubeEl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) scale(1)`;
        resolve();
      }, durMs);
    });
  }

  /* ==================== FULL TURN DICE ROLL STAGE PRESENTATION (1 OR 2 DICE!) ==================== */
  async function playDiceStage({ playerName, playerColor = '#10b981', rolls = null, roll = 1, steps = 1, modifierText = '' }, fromRemote = false) {
    const rollArr = (Array.isArray(rolls) && rolls.length > 0) ? rolls : [roll];
    const total = rollArr.reduce((a, b) => a + b, 0);
    if (!fromRemote && typeof NetworkAdapter !== 'undefined' && NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('diceStage', { playerName, playerColor, rolls: rollArr, roll: total, steps, modifierText });
    }
    const overlay = document.getElementById('dice-stage-overlay');
    const card    = document.getElementById('dice-stage-card');
    const whoEl   = document.getElementById('dice-stage-who');
    const numEl   = document.getElementById('dice-stage-num');
    const modEl   = document.getElementById('dice-stage-mod');
    const wrap    = document.getElementById('dice-stage-cube-wrap');
    if (!overlay || !card || !wrap) return;

    const isDual = rollArr.length >= 2;
    card.style.borderColor = playerColor;
    whoEl.textContent = isDual ? `🎲🎲 【${playerName}】雙骰連擲中…` : `🎲 【${playerName}】擲骰中…`;
    numEl.textContent = '…';
    numEl.className = 'text-2xl sm:text-4xl font-black text-mute transition-all';
    if (modifierText) {
      modEl.textContent = modifierText;
      modEl.classList.remove('hidden');
    } else {
      modEl.classList.add('hidden');
    }

    let cubes = [];
    if (isDual) {
      const sz = window.innerWidth < 640 ? 64 : 76;
      const half = sz / 2;
      wrap.innerHTML = `
        <div class="flex items-center justify-center gap-3.5 sm:gap-5">
          <div class="css-die-scene" style="width:${sz}px;height:${sz}px;--half:${half}px;">
            <div class="css-die-cube">
              <div class="css-die-face f1">${pipGrid(1)}</div>
              <div class="css-die-face f2">${pipGrid(2)}</div>
              <div class="css-die-face f3">${pipGrid(3)}</div>
              <div class="css-die-face f4">${pipGrid(4)}</div>
              <div class="css-die-face f5">${pipGrid(5)}</div>
              <div class="css-die-face f6">${pipGrid(6)}</div>
            </div>
          </div>
          <span class="text-xl sm:text-2xl font-black text-amber-500">＋</span>
          <div class="css-die-scene" style="width:${sz}px;height:${sz}px;--half:${half}px;">
            <div class="css-die-cube">
              <div class="css-die-face f1">${pipGrid(1)}</div>
              <div class="css-die-face f2">${pipGrid(2)}</div>
              <div class="css-die-face f3">${pipGrid(3)}</div>
              <div class="css-die-face f4">${pipGrid(4)}</div>
              <div class="css-die-face f5">${pipGrid(5)}</div>
              <div class="css-die-face f6">${pipGrid(6)}</div>
            </div>
          </div>
        </div>`;
      cubes = [...wrap.querySelectorAll('.css-die-cube')];
    } else {
      const c1 = mount3DCssDie('dice-stage-cube-wrap', 84);
      if (c1) cubes = [c1];
    }

    overlay.classList.remove('hidden');
    overlay.classList.add('show');

    if (isDual && cubes.length === 2) {
      await Promise.all([
        spin3DCssDie(cubes[0], rollArr[0], 820),
        spin3DCssDie(cubes[1], rollArr[1], 900)
      ]);
    } else {
      await spin3DCssDie(cubes[0], rollArr[0], 860);
    }

    const isDoubles = isDual && rollArr[0] === rollArr[1];
    whoEl.textContent = isDoubles
      ? `🌟 【${playerName}】擲出雙星豹子！`
      : `✨ 【${playerName}】擲出了`;
    numEl.textContent = isDual ? `${rollArr[0]} + ${rollArr[1]} = ${total} 點！` : `${total} 點！`;
    numEl.style.color = playerColor;
    numEl.className = 'text-2xl sm:text-4xl font-black scale-105 transition-all';
    if (steps !== total && !modifierText) {
      modEl.textContent = `➜ 實際移動 ${steps} 格`;
      modEl.classList.remove('hidden');
    }
    if ((isDual && (total >= 10 || isDoubles)) || (!isDual && total === 6)) {
      burstConfetti({ count: 40, originX: 0.5, originY: 0.45, spread: 0.9 }, true);
    }

    await new Promise(r => setTimeout(r, 640));
    overlay.classList.remove('show');
    await new Promise(r => setTimeout(r, 200));
    overlay.classList.add('hidden');
  }

  function abortDiceStage() {
    const overlay = document.getElementById('dice-stage-overlay');
    if (overlay) {
      overlay.classList.remove('show');
      overlay.classList.add('hidden');
    }
  }

  return {
    init,
    abortDiceStage,
    burstConfetti,
    victoryFireworks,
    flashScreen,
    mount3DCssDie,
    spin3DCssDie,
    playDiceStage
  };
})();
