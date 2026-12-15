/* =====================================================================================
   [MODULE 6B] ObesityChart (v3.6 結算畫面玩家肥胖值波動曲線圖)
   - 高解析度 Retina Canvas 繪製、支援深淺雙主題、響應式寬度（電腦／手機皆清晰）
   - 支援功能：
     * 10% 達標勝利線與綠色達標區間標示
     * 每位玩家專屬色平滑折線、節點圓點、終點數值氣泡
     * 滑鼠懸停／手機點擊任一回合欄位 -> 顯示垂直對齊線與各玩家數值浮動對照表
     * 點擊下方玩家圖例可高亮或隱藏單一曲線，方便復盤比較「健康流 vs 針劑流」波動！
   ===================================================================================== */
const ObesityChart = (() => {
  let state = {
    labels: [],
    players: [],
    hiddenIds: new Set(),
    hoverIdx: -1,
    pointsMeta: []
  };
  let bound = false;

  function render(labels, players) {
    state.labels = (labels && labels.length >= 2) ? [...labels] : ['開局', '終局'];
    state.players = (players || []).map(pl => ({
      ...pl,
      obesityHistory: (Array.isArray(pl.obesityHistory) && pl.obesityHistory.length >= 2)
        ? pl.obesityHistory.map(v => Math.max(0, Math.min(100, Math.round(v))))
        : [SharedGameConfig.INITIAL_OBESITY, Math.round(pl.obesity)]
    }));
    state.hiddenIds = new Set();
    state.hoverIdx = -1;

    renderLegend();
    // Defer 1 frame so modal layout width is settled before measuring canvas
    requestAnimationFrame(() => {
      draw();
      bindEvents();
    });
  }

  function renderLegend() {
    const wrap = document.getElementById('go-chart-legend');
    if (!wrap) return;
    wrap.innerHTML = state.players.map(pl => {
      const hidden = state.hiddenIds.has(pl.id);
      const startV = pl.obesityHistory[0];
      const endV = pl.obesityHistory[pl.obesityHistory.length - 1];
      const diff = endV - startV;
      const diffTxt = `${diff <= 0 ? '' : '+'}${diff}%`;
      return `
        <button onclick="ObesityChart.togglePlayer(${pl.id})"
          class="btn-game px-2.5 py-1 rounded-full border-2 text-[11px] font-black flex items-center gap-1.5 transition-all ${hidden ? 'opacity-35 grayscale' : ''}"
          style="border-color:${pl.colorHex}; background:var(--bg-card); color:var(--text-main);">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${pl.colorHex}"></span>
          <span>${pl.name}</span>
          <span class="text-[10px] font-bold opacity-75">(${diffTxt})</span>
        </button>`;
    }).join('');
  }

  function togglePlayer(id) {
    if (state.hiddenIds.has(id)) state.hiddenIds.delete(id);
    else if (state.hiddenIds.size < state.players.length - 1) state.hiddenIds.add(id);
    if (typeof SoundFX !== 'undefined') SoundFX.click();
    renderLegend();
    draw();
  }

  function bindEvents() {
    const canvas = document.getElementById('go-obesity-chart');
    if (!canvas || bound) return;
    bound = true;

    const handlePointer = (clientX) => {
      if (!state.labels.length) return;
      const rect = canvas.getBoundingClientRect();
      const padL = 42, padR = 26;
      const plotW = Math.max(10, rect.width - padL - padR);
      const relX = Math.max(0, Math.min(plotW, clientX - rect.left - padL));
      const count = state.labels.length;
      const idx = count > 1 ? Math.round((relX / plotW) * (count - 1)) : 0;
      if (idx !== state.hoverIdx) {
        state.hoverIdx = idx;
        draw();
        updateTooltip(idx);
      }
    };

    canvas.addEventListener('pointermove', (e) => handlePointer(e.clientX));
    canvas.addEventListener('pointerdown', (e) => handlePointer(e.clientX));
    canvas.addEventListener('pointerleave', () => {
      state.hoverIdx = -1;
      draw();
      const tip = document.getElementById('go-chart-readout');
      if (tip) tip.textContent = '💡 滑鼠移到曲線或點擊任一回合，可查看該回合各玩家肥胖值對照（點擊下方圖例可開關單條曲線）';
    });

    window.addEventListener('resize', () => {
      if (!document.getElementById('gameover-modal')?.classList.contains('hidden')) {
        draw();
      }
    });
  }

  function updateTooltip(idx) {
    const tip = document.getElementById('go-chart-readout');
    if (!tip) return;
    const label = state.labels[idx] || `R${idx}`;
    const visible = state.players.filter(p => !state.hiddenIds.has(p.id));
    const items = visible.map(p => {
      const val = p.obesityHistory[Math.min(idx, p.obesityHistory.length - 1)];
      const prev = idx > 0 ? p.obesityHistory[Math.min(idx - 1, p.obesityHistory.length - 1)] : val;
      const d = val - prev;
      const dStr = idx === 0 ? '' : (d === 0 ? ' (±0)' : ` (${d > 0 ? '+' : ''}${d}%)`);
      return `<span class="inline-flex items-center gap-1 mr-2.5"><span class="w-2 h-2 rounded-full inline-block" style="background:${p.colorHex}"></span><b>${p.name}</b> ${val}%<span class="opacity-75">${dStr}</span></span>`;
    }).join('');
    tip.innerHTML = `<span class="px-1.5 py-0.5 rounded bg-emerald-500 text-white font-black mr-2">${label}</span>${items}`;
  }

  function draw() {
    const canvas = document.getElementById('go-obesity-chart');
    if (!canvas) return;
    const parent = canvas.parentElement;
    const cssW = Math.max(260, (parent ? parent.clientWidth : 520));
    const cssH = window.innerWidth < 640 ? 195 : 225;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark = document.documentElement.classList.contains('dark');
    const gridCol = isDark ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.18)';
    const textCol = isDark ? '#cbd5e1' : '#334155';
    const bgCol   = isDark ? 'rgba(15,23,42,0.55)' : 'rgba(248,250,252,0.9)';

    const padL = 42, padR = 30, padT = 18, padB = 30;
    const plotW = cssW - padL - padR;
    const plotH = cssH - padT - padB;
    const count = Math.max(2, state.labels.length);

    const xOf = (i) => padL + (i / (count - 1)) * plotW;
    const yOf = (val) => padT + ((100 - val) / 100) * plotH;

    // Background
    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, cssW, cssH);

    // 0% ~ 10% Winning Zone Tint
    const yWin = yOf(SharedGameConfig.WIN_OBESITY);
    ctx.fillStyle = isDark ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.14)';
    ctx.fillRect(padL, yWin, plotW, yOf(0) - yWin);

    // Horizontal Y grid lines (0, 20, 40, 60, 80, 100)
    ctx.font = '700 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    [0, 20, 40, 60, 80, 100].forEach(val => {
      const y = yOf(val);
      ctx.strokeStyle = gridCol;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + plotW, y); ctx.stroke();
      ctx.fillStyle = textCol;
      ctx.fillText(`${val}%`, padL - 6, y);
    });

    // 10% Win Goal Dashed Line
    ctx.save();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(padL, yWin); ctx.lineTo(padL + plotW, yWin); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#059669';
    ctx.font = '900 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🏆 10% 達標線', padL + 6, yWin - 8);

    // X-axis Round Labels
    ctx.fillStyle = textCol;
    ctx.font = '800 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const labelStep = count > 10 ? 2 : 1;
    state.labels.forEach((lb, i) => {
      if (i % labelStep === 0 || i === count - 1) {
        ctx.fillText(lb, xOf(i), padT + plotH + 8);
      }
    });

    // Hover Vertical Guide Line
    if (state.hoverIdx >= 0 && state.hoverIdx < count) {
      const hx = xOf(state.hoverIdx);
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(250,204,21,0.65)' : 'rgba(14,165,233,0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, padT + plotH); ctx.stroke();
      ctx.restore();
    }

    // Draw Each Visible Player's Curve
    const visiblePlayers = state.players.filter(p => !state.hiddenIds.has(p.id));
    visiblePlayers.forEach((pl) => {
      const hist = pl.obesityHistory;
      if (!hist.length) return;

      // Soft translucent shadow under curve
      ctx.save();
      ctx.strokeStyle = pl.colorHex;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      hist.forEach((val, idx) => {
        const px = xOf(Math.min(idx, count - 1));
        const py = yOf(val);
        if (idx === 0) ctx.moveTo(px, py);
        else {
          const prevX = xOf(Math.min(idx - 1, count - 1));
          const prevY = yOf(hist[idx - 1]);
          const midX = (prevX + px) / 2;
          ctx.bezierCurveTo(midX, prevY, midX, py, px, py);
        }
      });
      ctx.stroke();
      ctx.restore();

      // Data Point Dots
      hist.forEach((val, idx) => {
        const px = xOf(Math.min(idx, count - 1));
        const py = yOf(val);
        const isHover = idx === state.hoverIdx;
        ctx.beginPath();
        ctx.arc(px, py, isHover ? 5.5 : 3.4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = isHover ? 3 : 2.2;
        ctx.strokeStyle = pl.colorHex;
        ctx.stroke();
      });

      // End Value Pill
      const lastVal = hist[hist.length - 1];
      const lx = xOf(Math.min(hist.length - 1, count - 1));
      const ly = yOf(lastVal);
      ctx.fillStyle = pl.colorHex;
      ctx.font = '900 10px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${lastVal}%`, Math.min(cssW - 26, lx + 6), ly);
    });
  }

  return { render, togglePlayer, draw };
})();
