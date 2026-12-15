/* =====================================================================================
   [MODULE 6] UIController (開局大廳、HUD、事件彈窗、轉盤、檢視器、規則教學與結算報告)
   - 純對戰統一畫面版：每位玩家（含房主）都在自己的 3D 畫面上即時遊玩！
   ===================================================================================== */
function switchLobbyTab(tab) {
  const isOnline = tab === 'online';
  document.getElementById('lobby-panel-online')?.classList.toggle('hidden', !isOnline);
  document.getElementById('lobby-panel-local')?.classList.toggle('hidden', isOnline);
  const btnO = document.getElementById('lobby-tab-online');
  const btnL = document.getElementById('lobby-tab-local');
  if (btnO) btnO.className = isOnline
    ? 'flex-1 py-2 rounded-xl bg-emerald-500 text-white text-xs md:text-sm font-black shadow'
    : 'flex-1 py-2 rounded-xl text-sub text-xs md:text-sm font-black';
  if (btnL) btnL.className = !isOnline
    ? 'flex-1 py-2 rounded-xl bg-emerald-500 text-white text-xs md:text-sm font-black shadow'
    : 'flex-1 py-2 rounded-xl text-sub text-xs md:text-sm font-black';
}

function setTeamCount(n) {
  GameState.teamCount = Math.max(2, Math.min(6, n));
  document.querySelectorAll('.tc-btn').forEach(b => {
    const active = Number(b.dataset.tc) === GameState.teamCount;
    b.className = active
      ? 'tc-btn btn-game px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-black'
      : 'tc-btn btn-game px-3 py-1.5 rounded-xl glass-card text-sub text-xs font-black';
  });
  renderSetupTeams();
  SoundFX.click();
}

function setMaxRounds(n) {
  GameState.maxRounds = Math.max(4, Math.min(20, n));
  const localDisp = document.getElementById('setup-rounds-display');
  if (localDisp) localDisp.textContent = GameState.maxRounds;
  const onlineDisp = document.getElementById('online-rounds-display');
  if (onlineDisp) onlineDisp.textContent = GameState.maxRounds;
  document.querySelectorAll('.rc-btn').forEach(b => {
    const active = Number(b.dataset.rc) === GameState.maxRounds;
    b.className = active
      ? 'rc-btn btn-game px-2.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-black'
      : 'rc-btn btn-game px-2.5 py-1.5 rounded-xl glass-card text-sub text-xs font-black';
  });
  NetworkAdapter.updateOnlineRounds(GameState.maxRounds);
  SoundFX.click();
}
function adjustMaxRounds(delta) { setMaxRounds(GameState.maxRounds + delta); }

function renderSetupTeams() {
  const wrap = document.getElementById('setup-teams-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  for (let i = 0; i < GameState.teamCount; i++) {
    const p = TEAM_PRESETS[i];
    wrap.innerHTML += `
      <div class="flex items-center gap-2 bg-sub border bd-main rounded-xl px-2.5 py-1.5">
        <span class="w-4 h-4 rounded-full shrink-0" style="background:${p.colorHex}"></span>
        <input id="team-name-${i}" type="text" value="玩家 ${i + 1}" maxlength="12" class="bg-transparent text-xs font-black text-main w-full focus:outline-none" />
      </div>`;
  }
}

function buildPlayersIntoScene(playerConfigs) {
  const npLayer = document.getElementById('nameplates-layer');
  npLayer.innerHTML = '';

  // Clean up any existing rigs if restarting
  GameState.players.forEach(old => { if (old.rig?.root) scene.remove(old.rig.root); });
  GameState.players = [];

  playerConfigs.forEach((cfg, i) => {
    const preset = TEAM_PRESETS[i % TEAM_PRESETS.length];
    const rig = createCharacterRig(preset.color, i);
    const off = getPlayerOffsetOnTile(i);
    rig.root.position.set(tileCoords[0].x + off.x, 0.18, tileCoords[0].z + off.z);

    const np = document.createElement('div');
    np.className = 'np-badge';
    np.onclick = (ev) => {
      if (GameState.phase === 'TARGETING' && GameState.validTargetIds.includes(i)) {
        const pl = GameState.players[i];
        const sameTile = GameState.players.filter(o => o.tile === pl.tile && GameState.validTargetIds.includes(o.id));
        if (sameTile.length > 1) showOverlapPicker(sameTile, ev.clientX, ev.clientY);
        else { SoundFX.click(); finishTargeting(pl); }
      }
    };
    npLayer.appendChild(np);

    const displayName = (cfg.name || `玩家 ${i + 1}`).trim();
    GameState.players.push({
      id: i,
      name: displayName,
      short: displayName.slice(0, 4),
      color: preset.color,
      colorHex: preset.colorHex,
      tile: 0,
      obesity: SharedGameConfig.INITIAL_OBESITY,
      visualObesity: SharedGameConfig.INITIAL_OBESITY,
      health: 0,
      cards: [],
      combo: 0,
      dotTurns: 0,
      dotAmount: 0,
      dotName: '',
      reboundTurns: 0,
      weakTurns: 0,
      weakActiveThisTurn: false,
      blurredTurns: 0,
      stepMod: 0,
      sideEffectShield: false,
      foodShield: false,
      doubleStepUsed: false,
      injectionsUsed: 0,
      sideEffectsHit: 0,
      healthLossTotal: 0,
      drugLossTotal: 0,
      connected: cfg.connected !== false,
      rig,
      nameplateEl: np
    });
  });
}

function startGameFromSetup() {
  SoundFX.init(); SoundFX.good();
  document.getElementById('setup-modal').classList.add('hidden');
  document.getElementById('game-hud').classList.remove('hidden');
  document.getElementById('btn-dev-drawer')?.classList.remove('hidden');

  const badge = document.getElementById('net-mode-badge');
  if (badge) {
    badge.textContent = '單機對戰';
    badge.className = 'px-2 py-0.5 rounded-lg bg-slate-600 text-white text-[10px] font-black tracking-wider shrink-0';
  }

  const cfgs = [];
  for (let i = 0; i < GameState.teamCount; i++) {
    const customName = (document.getElementById(`team-name-${i}`)?.value || `玩家 ${i + 1}`).trim();
    cfgs.push({ name: customName });
  }
  buildPlayersIntoScene(cfgs);

  GameState.players.forEach(p => giveRandomCard(p, true));
  GameState.round = 1;
  GameState.activeIdx = 0;
  GameState.globalEventQueue = [];
  initDevPanel();
  spawnGoldenChest(0);
  addBattleLog(`🚀 單機對戰開始！總共 ${GameState.maxRounds} 回合，初始肥胖 80%（目標 ≤ 10%）！`, 'info');
  updateHUD();
  runTurnPipeline();
}

function startOnlineGameScene(rosterPlayers, isHost, isReconnect = false) {
  SoundFX.init(); SoundFX.good();
  document.getElementById('setup-modal').classList.add('hidden');
  document.getElementById('game-hud').classList.remove('hidden');

  // Hide debug drawer in fair online PvP mode
  document.getElementById('btn-dev-drawer')?.classList.add('hidden');
  document.getElementById('dev-drawer')?.classList.add('hidden');

  const badge = document.getElementById('net-mode-badge');
  if (badge) {
    badge.textContent = `線上・房號 ${NetworkAdapter.getRoomCode()}`;
    badge.className = 'px-2 py-0.5 rounded-lg bg-emerald-500 text-white text-[10px] font-black tracking-wider shrink-0';
  }

  buildPlayersIntoScene(rosterPlayers);
  GameState.round = 1;
  GameState.activeIdx = 0;
  GameState.globalEventQueue = [];

  if (isHost && !isReconnect) {
    GameState.players.forEach(p => giveRandomCard(p, true));
    spawnGoldenChest(0);
    addBattleLog(`🌐 線上對戰開始！共 ${GameState.players.length} 位玩家、${GameState.maxRounds} 回合，目標 ≤ 10% 肥胖！`, 'info');
    updateHUD();
    runTurnPipeline();
  } else {
    GameState.phase = 'TURN_START';
    updateHUD();
  }
}

function buildStatusPillsHTML(p) {
  const pills = [];
  if (p.combo >= 2) pills.push(`<span class="chip chip-warn">🔥 連擊x${p.combo}</span>`);
  if (p.dotTurns > 0) pills.push(`<span class="chip chip-purple">💉 ${p.dotName}(${p.dotTurns}回:-${p.dotAmount}%)</span>`);
  if (p.reboundTurns > 0) pills.push(`<span class="chip chip-bad">⚠️ 反彈期(${p.reboundTurns}回)</span>`);
  if (p.weakActiveThisTurn) pills.push(`<span class="chip chip-bad">🤮 虛弱中(禁卡/限1步)</span>`);
  else if (p.weakTurns > 0) pills.push(`<span class="chip chip-bad">🤮 下回虛弱(${p.weakTurns})</span>`);
  if (p.blurredTurns > 0) pills.push(`<span class="chip chip-warn">😵 視力模糊(${p.blurredTurns}回)</span>`);
  if (p.sideEffectShield) pills.push(`<span class="chip chip-info">🩺 副作用盾</span>`);
  if (p.foodShield) pills.push(`<span class="chip chip-good">🛡️ 美食盾</span>`);
  if (p.stepMod !== 0) pills.push(`<span class="chip chip-info">👟 步數${p.stepMod > 0 ? '+' : ''}${p.stepMod}</span>`);
  return pills.join('');
}

function updateHUD() {
  if (!GameState.players.length) return;
  const activeP = GameState.players[GameState.activeIdx];
  if (!activeP) return;

  const isOnline = NetworkAdapter.isOnline();
  const mySeat = NetworkAdapter.getMySeatId();
  // In online mode, bottom dock ALWAYS shows YOUR OWN character & cards!
  const dockP = (isOnline && mySeat !== null && GameState.players[mySeat]) ? GameState.players[mySeat] : activeP;
  const isMyTurnNow = NetworkAdapter.canControl(activeP.id);
  const canInteract = GameState.phase === 'AWAITING_ACTION' && isMyTurnNow;

  document.getElementById('hud-round').textContent = GameState.round;
  document.getElementById('hud-max-round').textContent = GameState.maxRounds;
  document.getElementById('hud-turn-dots').innerHTML = GameState.players.map((pl, idx) => {
    const done = idx < GameState.activeIdx, cur = idx === GameState.activeIdx;
    return `<span class="w-2.5 h-2.5 rounded-full inline-block transition-all ${cur ? 'scale-125 ring-2 ring-amber-400' : ''}"
      style="background:${cur || done ? pl.colorHex : '#94a3b8'}; opacity:${done ? 0.45 : 1};" title="${pl.name}"></span>`;
  }).join('');

  GameState.players.forEach(pl => {
    const meTag = (isOnline && pl.id === mySeat) ? '⭐' : '';
    pl.nameplateEl.innerHTML = `<span class="w-2.5 h-2.5 rounded-full" style="background:${pl.colorHex}"></span><span>${meTag}${pl.short}</span><span class="text-amber-300">${Math.round(pl.obesity)}%</span>`;
  });

  const sorted = [...GameState.players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  document.getElementById('panel-rank').innerHTML = sorted.map((pl, rank) => {
    const isAct = pl.id === activeP.id;
    const isMe = isOnline && pl.id === mySeat;
    const pct = Math.max(0, Math.min(100, pl.obesity));
    const hearts = '❤️'.repeat(pl.health) + '<span class="opacity-25">🤍</span>'.repeat(5 - pl.health);
    const pills = buildStatusPillsHTML(pl);
    return `
      <div class="glass-card rounded-2xl p-2.5 ${isAct ? 'ring-2 ring-emerald-500' : ''}">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-xs font-black ${rank === 0 ? 'text-amber-500' : 'text-mute'}">#${rank + 1}</span>
            <span class="w-3 h-3 rounded-full shrink-0" style="background:${pl.colorHex}"></span>
            <span class="text-xs font-black text-main truncate">${pl.name}</span>
            ${isMe ? '<span class="px-1 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 text-[9px] font-black shrink-0">你</span>' : ''}
            ${isAct ? '<span class="px-1 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 text-[9px] font-black shrink-0">行動中</span>' : ''}
          </div>
          <span class="text-sm font-black ${pl.obesity <= 20 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}">${Math.round(pl.obesity)}%</span>
        </div>
        <div class="relative h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden my-1.5">
          <div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background:${pl.colorHex}"></div>
          <div class="absolute top-0 bottom-0 w-0.5 bg-emerald-500" style="left:10%" title="10% 勝利門檻"></div>
        </div>
        <div class="flex items-center justify-between text-[11px] font-bold text-sub">
          <span>${hearts}</span>
          <span>📍#${pl.tile}・🃏${pl.cards.length}${pl.connected === false ? '・⚠️離線' : ''}</span>
        </div>
        ${pills ? `<div class="flex flex-wrap gap-1 mt-1.5">${pills}</div>` : ''}
      </div>`;
  }).join('');

  const av = document.getElementById('dock-avatar');
  av.style.background = dockP.colorHex; av.textContent = dockP.id + 1;
  document.getElementById('dock-name').textContent = (isOnline && dockP.id === mySeat) ? `${dockP.name} (你)` : dockP.name;
  document.getElementById('dock-obesity').textContent = `肥胖 ${Math.round(dockP.obesity)}%`;
  document.getElementById('dock-health').textContent = `❤️ ${dockP.health}/5`;
  const stHtml = buildStatusPillsHTML(dockP);
  const idleHint = isOnline
    ? (isMyTurnNow ? '🟢 輪到你了！可先出 1 張道具卡再擲骰（長按看詳情）' : `⏳ 目前輪到【${activeP.name}】行動中・長按手牌或地塊可查看詳情`)
    : '長按地塊或道具可查看詳情・本回可先出 1 張道具卡再擲骰';
  document.getElementById('dock-status').innerHTML = stHtml || idleHint;

  const cardsWrap = document.getElementById('dock-cards');
  cardsWrap.innerHTML = '';
  if (dockP.cards.length === 0) {
    cardsWrap.innerHTML = `<span class="text-xs font-bold text-mute px-2">目前無道具卡</span>`;
  } else {
    dockP.cards.forEach((c, idx) => {
      const btn = document.createElement('button');
      const disabled = !canInteract || GameState.cardUsedThisTurn || dockP.weakActiveThisTurn;
      btn.className = `btn-game shrink-0 flex items-center gap-2 px-3 py-2 rounded-2xl glass-card border-2 text-left ${disabled ? 'opacity-55' : 'hover:border-emerald-500'}`;
      btn.innerHTML = `<span class="text-2xl">${c.icon}</span><div><div class="text-xs font-black text-main leading-tight">${c.name}</div><div class="text-[10px] font-bold text-sub">${c.chip}</div></div>`;
      let ht = null, held = false;
      btn.addEventListener('pointerdown', () => {
        held = false;
        ht = setTimeout(() => {
          held = true;
          openInspector({
            icon: c.icon, type: `道具卡詳情・${c.type}`, title: c.name,
            chips: [{ text: c.chip, tone: c.tone }],
            body: c.desc, tip: `💡 戰術建議：${c.tip}`,
            onUse: !disabled ? () => { closeInspector(); useItemCard(dockP, idx); } : null
          });
        }, 380);
      });
      const clearH = () => clearTimeout(ht);
      btn.addEventListener('pointerleave', clearH);
      btn.addEventListener('pointerup', () => { clearH(); if (!held && !disabled) useItemCard(dockP, idx); });
      cardsWrap.appendChild(btn);
    });
  }

  const dblBtn = document.getElementById('btn-double-step');
  const canDouble = dockP.health >= 3 && !dockP.doubleStepUsed && !dockP.weakActiveThisTurn;
  if (dblBtn) {
    dblBtn.classList.toggle('hidden', !canDouble);
    dblBtn.disabled = !canInteract;
    dblBtn.textContent = GameState.doubleStepActive && isMyTurnNow ? '⚡ 已啟用×2' : '⚡ 步數×2';
    dblBtn.className = `${canDouble ? '' : 'hidden '}btn-game px-3 py-2.5 rounded-2xl ${GameState.doubleStepActive && isMyTurnNow ? 'bg-rose-500 ring-2 ring-amber-300' : 'bg-amber-500'} text-white text-xs font-black shadow`;
  }

  const rollBtn = document.getElementById('btn-roll');
  if (rollBtn) {
    rollBtn.disabled = !canInteract;
    if (!isMyTurnNow) {
      rollBtn.textContent = `⏳ 等待 ${activeP.short}`;
    } else if (!canInteract) {
      rollBtn.textContent = '⏳ 行動中…';
    } else if (dockP.weakActiveThisTurn) {
      rollBtn.textContent = '🤮 虛弱慢走 (1格)';
    } else {
      rollBtn.textContent = isOnline ? '🎲 輪到你！擲骰子' : '🎲 擲骰子';
    }
  }

  if (NetworkAdapter.isHost()) {
    NetworkAdapter.emitSnapshot(GameState);
  }
}

function addBattleLog(html, tone = 'info', fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('log', { html, tone });
  }
  const ticker = document.getElementById('hud-ticker');
  const plain = html.replace(/<[^>]+>/g, '');
  if (ticker) ticker.textContent = plain;

  GameState.battleLogs.unshift({ html, plain, tone, round: GameState.round });
  if (GameState.battleLogs.length > 60) GameState.battleLogs.pop();

  const panel = document.getElementById('panel-log');
  if (!panel) return;
  const borderMap = {
    good: 'border-l-emerald-500',
    bad:  'border-l-rose-500',
    warn: 'border-l-amber-500',
    info: 'border-l-sky-500'
  };
  const item = document.createElement('div');
  item.className = `glass-card rounded-xl p-2 border-l-4 ${borderMap[tone] || 'border-l-slate-400'} font-bold text-sub leading-snug`;
  item.innerHTML = `<span class="text-[10px] font-black text-mute mr-1">[R${GameState.round}]</span>${html}`;
  panel.prepend(item);
  while (panel.children.length > 60) panel.removeChild(panel.lastChild);
}

function switchRightTab(tab) {
  const isRank = tab === 'rank';
  document.getElementById('panel-rank').classList.toggle('hidden', !isRank);
  document.getElementById('panel-log').classList.toggle('hidden', isRank);
  document.getElementById('tab-rank').className = isRank
    ? 'flex-1 py-1 rounded-lg bg-emerald-500 text-white text-xs font-black'
    : 'flex-1 py-1 rounded-lg text-sub text-xs font-black';
  document.getElementById('tab-log').className = !isRank
    ? 'flex-1 py-1 rounded-lg bg-emerald-500 text-white text-xs font-black'
    : 'flex-1 py-1 rounded-lg text-sub text-xs font-black';
  SoundFX.click();
}

function toggleRightDrawer() {
  const el = document.getElementById('right-drawer');
  el.classList.toggle('hidden');
  el.classList.toggle('flex');
  SoundFX.click();
}

/* ==================== EVENT CHOICE MODAL (SYNCED TO ALL PLAYERS) ==================== */
function renderEventModalDOM({ icon, badge, title, desc, options, canChoose, actorName, onChooseIndex }) {
  const modal = document.getElementById('event-modal');
  document.getElementById('ev-icon').textContent = icon || '🎲';
  document.getElementById('ev-badge').textContent = badge || '事件抉擇';
  document.getElementById('ev-title').textContent = title || '請選擇行動';
  document.getElementById('ev-desc').textContent = desc || '';

  const watchHint = document.getElementById('ev-watch-hint');
  if (watchHint) {
    if (!canChoose && actorName) {
      watchHint.textContent = `👀 正在即時觀戰：等待【${actorName}】做出選擇…`;
      watchHint.classList.remove('hidden');
    } else {
      watchHint.classList.add('hidden');
    }
  }

  const grid = document.getElementById('ev-options');
  grid.innerHTML = '';
  grid.className = options.length === 2
    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4'
    : options.length >= 4
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4';

  options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-card';
    btn.disabled = !canChoose || !!opt.disabled;
    const chipsHtml = (opt.effects || []).map(ef => `<span class="chip chip-${ef.tone || 'info'}">${ef.text}</span>`).join('');
    btn.innerHTML = `
      <div class="text-4xl md:text-5xl mb-2">${opt.icon || '✨'}</div>
      <div class="text-sm md:text-base font-black text-main leading-snug mb-2.5">${opt.label}</div>
      <div class="w-full flex flex-col gap-1.5 mt-auto">${chipsHtml}</div>
    `;
    if (canChoose && !opt.disabled) {
      btn.onclick = () => onChooseIndex(i);
    }
    grid.appendChild(btn);
  });

  modal.classList.remove('hidden');
}

function presentEventModal({ icon, badge, title, desc, options }, actorOverride = null) {
  return new Promise((resolve) => {
    const actor = actorOverride || GameState.players[GameState.activeIdx];
    const canChooseLocally = actor ? NetworkAdapter.canControl(actor.id) : true;

    let settled = false;
    const choose = async (index) => {
      const opt = options[index];
      if (settled || !opt || opt.disabled) return;
      settled = true;
      NetworkAdapter.clearPromptHandler();
      if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('modalChoiceClose');
      SoundFX.click();
      document.getElementById('event-modal').classList.add('hidden');
      if (typeof opt.action === 'function') await opt.action();
      resolve(opt);
    };

    renderEventModalDOM({
      icon, badge, title, desc, options,
      canChoose: canChooseLocally,
      actorName: actor?.name || '',
      onChooseIndex: (idx) => choose(idx)
    });

    if (NetworkAdapter.isHost() && actor) {
      NetworkAdapter.emitFX('modalChoice', {
        actorId: actor.id,
        actorName: actor.name,
        icon, badge, title, desc,
        options: options.map(o => ({
          icon: o.icon,
          label: o.label,
          disabled: !!o.disabled,
          effects: o.effects || []
        }))
      });
      if (!canChooseLocally) {
        NetworkAdapter.registerPromptHandler(actor.id, (actionType, data) => {
          if (actionType === 'chooseOption') choose(Number(data?.index));
        });
      }
    }
  });
}

function renderRemoteEventModal(payload) {
  const canChoose = NetworkAdapter.canControl(payload.actorId);
  let sent = false;
  renderEventModalDOM({
    ...payload,
    canChoose,
    onChooseIndex: (idx) => {
      if (sent) return;
      sent = true;
      SoundFX.click();
      // Disable all buttons immediately to prevent double-submit
      document.querySelectorAll('#ev-options button').forEach(b => { b.disabled = true; });
      NetworkAdapter.sendAction('chooseOption', { index: idx });
    }
  });
}

/* ==================== INTERACTIVE DICE CHECK MODAL (SYNCED) ==================== */
function runInteractiveDiceCheck(player, { title, desc, threshold, successText, failText }) {
  return new Promise((resolve) => {
    const modal = document.getElementById('dice-check-modal');
    const resBox = document.getElementById('dc-result-box');
    const rollBtn = document.getElementById('dc-roll-btn');
    const canRollLocally = NetworkAdapter.canControl(player.id);

    document.getElementById('dc-title').textContent = title || '意志力檢定';
    document.getElementById('dc-desc').textContent = desc || '';
    document.getElementById('dc-suc').textContent = successText || '成功';
    document.getElementById('dc-fail').textContent = failText || '失敗';
    resBox.classList.add('hidden');
    rollBtn.disabled = !canRollLocally;
    rollBtn.textContent = canRollLocally
      ? `🎲 【${player.short}】點擊擲骰判定！`
      : `⏳ 等待【${player.name}】擲骰判定…`;

    let rolled = false;
    const doRoll = async () => {
      if (rolled) return;
      rolled = true;
      NetworkAdapter.clearPromptHandler();
      rollBtn.disabled = true;
      rollBtn.textContent = '🎲 3D 骰子翻滾判定中…';

      const val = GameState.devLockedDice > 0 ? GameState.devLockedDice : (Math.floor(Math.random() * 6) + 1);
      const ok = val >= threshold;
      if (NetworkAdapter.isHost()) {
        NetworkAdapter.emitFX('diceCheckResult', { val, ok, threshold });
      }
      await animate3DDie(val, true);

      resBox.className = `my-3 p-3 rounded-2xl font-black text-base ${ok ? 'chip-good' : 'chip-bad'}`;
      resBox.textContent = `擲出 ${val} 點（需 ≥ ${threshold}）→ ${ok ? '✅ 判定成功！' : '❌ 判定失敗！'}`;
      resBox.classList.remove('hidden');
      if (ok) SoundFX.good(); else SoundFX.bad();

      await sleep(1150);
      modal.classList.add('hidden');
      resolve(ok);
    };

    rollBtn.onclick = canRollLocally ? doRoll : null;
    modal.classList.remove('hidden');

    if (NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('diceCheck', {
        actorId: player.id,
        actorName: player.name,
        actorShort: player.short,
        title, desc, threshold, successText, failText
      });
      if (!canRollLocally) {
        NetworkAdapter.registerPromptHandler(player.id, (actionType) => {
          if (actionType === 'rollDiceCheck') doRoll();
        });
      }
    }
  });
}

function renderRemoteDiceCheckModal({ actorId, actorName, actorShort, title, desc, successText, failText }) {
  const modal = document.getElementById('dice-check-modal');
  const resBox = document.getElementById('dc-result-box');
  const rollBtn = document.getElementById('dc-roll-btn');
  const canRoll = NetworkAdapter.canControl(actorId);

  document.getElementById('dc-title').textContent = title || '意志力檢定';
  document.getElementById('dc-desc').textContent = desc || '';
  document.getElementById('dc-suc').textContent = successText || '成功';
  document.getElementById('dc-fail').textContent = failText || '失敗';
  resBox.classList.add('hidden');
  rollBtn.disabled = !canRoll;
  rollBtn.textContent = canRoll
    ? `🎲 【${actorShort}】點擊擲骰判定！`
    : `⏳ 等待【${actorName}】擲骰判定…`;

  rollBtn.onclick = canRoll ? () => {
    rollBtn.disabled = true;
    rollBtn.textContent = '🎲 3D 骰子翻滾判定中…';
    SoundFX.click();
    NetworkAdapter.sendAction('rollDiceCheck');
  } : null;
  modal.classList.remove('hidden');
}

async function showRemoteDiceCheckResult({ val, ok, threshold }) {
  const modal = document.getElementById('dice-check-modal');
  const resBox = document.getElementById('dc-result-box');
  const rollBtn = document.getElementById('dc-roll-btn');
  rollBtn.disabled = true;
  rollBtn.textContent = '🎲 3D 骰子翻滾判定中…';
  await animate3DDie(val, true);
  resBox.className = `my-3 p-3 rounded-2xl font-black text-base ${ok ? 'chip-good' : 'chip-bad'}`;
  resBox.textContent = `擲出 ${val} 點（需 ≥ ${threshold}）→ ${ok ? '✅ 判定成功！' : '❌ 判定失敗！'}`;
  resBox.classList.remove('hidden');
  if (ok) SoundFX.good(); else SoundFX.bad();
  await sleep(1150);
  modal.classList.add('hidden');
}

/* ==================== SIDE-EFFECT ROULETTE MODAL (DETERMINISTIC SYNC) ==================== */
function spinRouletteWheel(title, segments, forcedChosenIndex = null, fromRemote = false) {
  return new Promise((resolve) => {
    const modal = document.getElementById('roulette-modal');
    const canvas = document.getElementById('roulette-canvas');
    const ctx = canvas.getContext('2d');
    const resEl = document.getElementById('rl-result');

    document.getElementById('rl-title').textContent = title || '針劑副作用檢定';
    resEl.textContent = '轉盤加速旋轉中…';
    modal.classList.remove('hidden');

    const total = segments.reduce((s, x) => s + x.prob, 0);
    let cursor = 0;
    const arcs = segments.map(seg => {
      const start = (cursor / total) * Math.PI * 2;
      cursor += seg.prob;
      const end = (cursor / total) * Math.PI * 2;
      return { ...seg, start, end };
    });

    let chosenIndex = forcedChosenIndex;
    if (chosenIndex === null || chosenIndex < 0 || chosenIndex >= arcs.length) {
      let r = Math.random() * total;
      chosenIndex = arcs.length - 1;
      for (let i = 0; i < arcs.length; i++) {
        if (r <= arcs[i].prob) { chosenIndex = i; break; }
        r -= arcs[i].prob;
      }
    }
    const chosen = arcs[chosenIndex];

    if (!fromRemote && NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('roulette', { title, segments, chosenIndex });
    }

    const midLocal = (chosen.start + chosen.end) / 2;
    const targetRot = Math.PI * 2 * 6 + (-Math.PI / 2 - midLocal);

    const drawWheel = (rot) => {
      const cx = 128, cy = 128, rad = 120;
      ctx.clearRect(0, 0, 256, 256);
      arcs.forEach(a => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, rad, a.start + rot, a.end + rot);
        ctx.closePath();
        ctx.fillStyle = a.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        const mid = (a.start + a.end) / 2 + rot;
        ctx.save();
        ctx.translate(cx + Math.cos(mid) * 72, cy + Math.sin(mid) * 72);
        ctx.rotate(mid + Math.PI / 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 13px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(a.label, 0, -2);
        ctx.font = '700 11px "Noto Sans TC", sans-serif';
        ctx.fillText(`${a.prob}%`, 0, 14);
        ctx.restore();
      });
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    };

    const startTime = performance.now();
    const dur = 2600;
    let lastTickIdx = -1;

    const frame = (now) => {
      const t = Math.min(1, (now - startTime) / dur);
      const ease = 1 - Math.pow(1 - t, 3.2);
      const curRot = targetRot * ease;
      drawWheel(curRot);

      const tickIdx = Math.floor(curRot / (Math.PI / 5));
      if (tickIdx !== lastTickIdx) {
        lastTickIdx = tickIdx;
        SoundFX.tick();
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        resEl.textContent = `🎯 判定結果：【${chosen.label}】(${chosen.prob}%)`;
        if (chosen.type === 'safe') SoundFX.good(); else SoundFX.bad();
        setTimeout(() => {
          modal.classList.add('hidden');
          resolve(chosen);
        }, 1150);
      }
    };
    requestAnimationFrame(frame);
  });
}

/* ==================== INSPECTOR MODAL ==================== */
function openInspector({ icon, type, title, chips = [], body = '', tip = '', onUse = null }) {
  document.getElementById('ins-icon').textContent = icon || '🃏';
  document.getElementById('ins-type').textContent = type || '詳情檢視';
  document.getElementById('ins-title').textContent = title || '名稱';
  document.getElementById('ins-chips').innerHTML = chips.map(c => `<span class="chip chip-${c.tone || 'info'}">${c.text}</span>`).join('');
  document.getElementById('ins-body').innerText = body;

  const tipEl = document.getElementById('ins-tip');
  if (tip) { tipEl.textContent = tip; tipEl.classList.remove('hidden'); }
  else tipEl.classList.add('hidden');

  const useBtn = document.getElementById('ins-use-btn');
  if (typeof onUse === 'function') {
    useBtn.classList.remove('hidden');
    useBtn.onclick = onUse;
  } else {
    useBtn.classList.add('hidden');
    useBtn.onclick = null;
  }

  document.getElementById('inspector-modal').classList.remove('hidden');
  SoundFX.click();
}
function closeInspector() {
  document.getElementById('inspector-modal').classList.add('hidden');
}

/* ==================== 5-TAB RULES TUTORIAL MODAL ==================== */
function openTutorialModal() {
  switchTutorialTab(0);
  document.getElementById('tutorial-modal').classList.remove('hidden');
  SoundFX.click();
}
function closeTutorialModal() {
  document.getElementById('tutorial-modal').classList.add('hidden');
  SoundFX.click();
}

function switchTutorialTab(idx) {
  document.querySelectorAll('.tt-btn').forEach(b => {
    const active = Number(b.dataset.tt) === idx;
    b.className = active
      ? 'tt-btn shrink-0 px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-black'
      : 'tt-btn shrink-0 px-3 py-1.5 rounded-xl glass-card text-sub text-xs font-black';
  });

  const body = document.getElementById('tutorial-body');
  if (idx === 0) {
    body.innerHTML = `
      <div class="glass-card rounded-2xl p-4 space-y-2">
        <div class="font-black text-emerald-600 dark:text-emerald-400 text-base">🎯 勝利目標：肥胖值 80% ➜ ≤ 10%</div>
        <p class="font-bold text-sub">所有玩家起始肥胖值皆為 <b>80%</b>。率先將肥胖值降至 <b>10% 以下</b> 的玩家直接奪冠！若打滿總回合數，則由肥胖值最低者勝出（同分比健康度）。</p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="glass-card rounded-2xl p-3.5">
          <div class="font-black text-main mb-1">🔄 嚴格回合制與全場事件</div>
          <p class="text-xs font-bold text-sub leading-relaxed">所有參賽玩家都行動完才算 1 回合。每逢第 2、4、6… 回合初，會從 10 種突發事件池隨機觸發全場事件！</p>
        </div>
        <div class="glass-card rounded-2xl p-3.5">
          <div class="font-black text-amber-600 dark:text-amber-400 mb-1">🎁 黃金寶箱 & ⚔️ 同格 PK</div>
          <p class="text-xs font-bold text-sub leading-relaxed">僅在「最終落點」停在寶箱格或對手同格時觸發（經過不觸發）。PK 勝方瘦身並搶卡；每 2 點健康度讓 PK 點數 +1！</p>
        </div>
        <div class="glass-card rounded-2xl p-3.5">
          <div class="font-black text-orange-600 dark:text-orange-400 mb-1">🔥 燃脂連擊（P0 平衡封頂）</div>
          <p class="text-xs font-bold text-sub leading-relaxed">連續達成主動減重會累積連擊：2 連擊額外 <b>-2%</b>、3 連擊起封頂額外 <b>-3%</b>。變胖或被請珍奶會中斷連擊。</p>
        </div>
        <div class="glass-card rounded-2xl p-3.5">
          <div class="font-black text-rose-600 dark:text-rose-400 mb-1">🤮 不坐牢虛弱機制</div>
          <p class="text-xs font-bold text-sub leading-relaxed">中噁心副作用不再強制跳過回合，而是改為「虛弱 1 回合」：本回禁卡、步數鎖定 1 格、持續藥效減半！</p>
        </div>
      </div>`;
  } else if (idx === 1) {
    body.innerHTML = `
      <div class="glass-card rounded-2xl p-4 space-y-2">
        <div class="font-black text-emerald-600 dark:text-emerald-400">💪 健康度複利階梯（上限 5 顆 ❤️）</div>
        <ul class="text-xs font-bold text-sub space-y-1.5 list-disc pl-5">
          <li><b>❤️ Lv 2：</b>每回合開始基礎代謝自動 <b>-2% 肥胖</b>；免疫停藥自然反彈。</li>
          <li><b>❤️ Lv 3：</b>每回合自動 <b>-3%</b>；解鎖一次「⚡ 步數 ×2」；經過起點額外 -3%；無反彈時美食格自動免疫免擲骰！</li>
          <li><b>❤️ Lv 4：</b>每回合自動 <b>-4%</b>；免疫宵夜吃播短影音事件。</li>
          <li><b>❤️ Lv 5（滿級）：</b>每回合自動 <b>-5%</b>，所有主動減重效果 <b>×1.25 倍</b>！</li>
        </ul>
      </div>
      <div class="glass-card rounded-2xl p-4 space-y-2">
        <div class="font-black text-purple-600 dark:text-purple-400">💉 醫療診所三級瘦瘦針（藥效中鎖定防過量）</div>
        <ul class="text-xs font-bold text-sub space-y-1.5 list-disc pl-5">
          <li><b>溫和日打型：</b>立即 -7%｜25% 輕微胃脹氣（下回步數 -1）。</li>
          <li><b>長效週打型 (GLP-1)：</b>未來 3 回合每回 -6%（共 -18%）｜35% 噁心虛弱（-1❤️）。</li>
          <li><b>強效雙重型 (猛健樂)：</b>立即 -10%＋2 回各 -7%（共 -24%）｜45% 噁心虛弱 / 15% 視力模糊（2 回合 50% 機率倒退）。</li>
          <li><b>⚠️ 停藥反彈期 & 代謝疲勞：</b>藥效結束若健康 &lt; 2，進入反彈期（每回自然 +2%、美食門檻 +1 且破功額外 +4%）；0 健康中副作用更會延長至 3 回合反彈！</li>
        </ul>
      </div>`;
  } else if (idx === 2) {
    body.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${BOARD_TILES.map(t => `
          <div class="glass-card rounded-xl p-2.5 flex items-start gap-2.5">
            <span class="text-2xl shrink-0">${t.icon}</span>
            <div class="min-w-0">
              <div class="text-xs font-black text-main">#${t.id} ${t.name}</div>
              <div class="text-[11px] font-bold text-sub leading-snug mt-0.5">${t.desc}</div>
            </div>
          </div>`).join('')}
      </div>`;
  } else if (idx === 3) {
    body.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${ITEM_CARDS.map(c => `
          <div class="glass-card rounded-2xl p-3 flex items-start gap-3">
            <span class="text-3xl shrink-0">${c.icon}</span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-xs font-black text-main">${c.name}</span>
                <span class="chip chip-${c.tone}">${c.chip}</span>
              </div>
              <p class="text-[11px] font-bold text-sub mt-1 leading-snug">${c.desc}</p>
            </div>
          </div>`).join('')}
      </div>`;
  } else {
    body.innerHTML = `
      <div class="glass-card rounded-2xl p-4 space-y-3 text-xs font-bold text-sub leading-relaxed">
        <div class="text-base font-black text-emerald-600 dark:text-emerald-400">🚀 30 秒對戰快速上手</div>
        <p>1️⃣ <b>線上開房對戰</b>：任一位玩家點「建立房間」取得 4 碼房號，朋友打開同一個網址輸入房號即可直接參戰（支援 2～6 人）。</p>
        <p>2️⃣ <b>輪到你的回合時</b>：先決定要不要打 1 張道具卡（長按卡片可看詳情，點擊使用），再點「🎲 擲骰子」前進！</p>
        <p>3️⃣ <b>3D 互動選角</b>：使用干擾或結盟卡時，直接在你的 3D 棋盤上點選對手角色或頭頂紅框名牌即可發動！</p>
        <p>4️⃣ <b>長按地塊（桌機右鍵）</b>：隨時偷看前方格子功能，並自由切換 🦅 上帝視角 / 🆓 自由視角 / 🎥 跟隨視角。</p>
      </div>`;
  }
}

/* ==================== GAME OVER REPORT MODAL (SYNCED) ==================== */
function showGameOverModal(winner, reason) {
  const payload = {
    winnerName: winner.name,
    winnerObesity: Math.round(winner.obesity),
    reason,
    players: GameState.players.map(pl => ({
      id: pl.id,
      name: pl.name,
      colorHex: pl.colorHex,
      obesity: Math.round(pl.obesity),
      health: pl.health,
      injectionsUsed: pl.injectionsUsed,
      sideEffectsHit: pl.sideEffectsHit,
      healthLossTotal: pl.healthLossTotal,
      drugLossTotal: pl.drugLossTotal
    }))
  };
  if (NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('gameOver', payload);
  }
  showGameOverModalFromData(payload);
}

function showGameOverModalFromData({ winnerName, winnerObesity, reason, players }) {
  SoundFX.victory();
  const sorted = [...players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  const bestHealth = [...players].sort((a, b) => b.health - a.health || a.obesity - b.obesity)[0];
  const mostDrug = [...players].sort((a, b) => b.injectionsUsed - a.injectionsUsed || b.sideEffectsHit - a.sideEffectsHit)[0];

  document.getElementById('go-winner').textContent = `🎉 冠軍：${winnerName}`;
  document.getElementById('go-reason').textContent = reason;

  document.getElementById('go-awards').innerHTML = `
    <div class="glass-card rounded-2xl p-3 text-center">
      <div class="text-2xl">🏆</div>
      <div class="text-[11px] font-black text-amber-600 dark:text-amber-400">最速瘦身獎</div>
      <div class="text-sm font-black text-main mt-0.5">${winnerName}</div>
      <div class="text-[11px] font-bold text-sub">最終肥胖 ${winnerObesity}%</div>
    </div>
    <div class="glass-card rounded-2xl p-3 text-center">
      <div class="text-2xl">❤️</div>
      <div class="text-[11px] font-black text-emerald-600 dark:text-emerald-400">最穩健代謝王</div>
      <div class="text-sm font-black text-main mt-0.5">${bestHealth.name}</div>
      <div class="text-[11px] font-bold text-sub">健康度 ${bestHealth.health}/5（復胖風險最低）</div>
    </div>
    <div class="glass-card rounded-2xl p-3 text-center">
      <div class="text-2xl">💉</div>
      <div class="text-[11px] font-black text-purple-600 dark:text-purple-400">神農嚐百草獎</div>
      <div class="text-sm font-black text-main mt-0.5">${mostDrug.name}</div>
      <div class="text-[11px] font-bold text-sub">打針 ${mostDrug.injectionsUsed} 次・副作用 ${mostDrug.sideEffectsHit} 次</div>
    </div>`;

  document.getElementById('go-standings').innerHTML = sorted.map((pl, idx) => {
    const totalLoss = Math.max(1, pl.healthLossTotal + pl.drugLossTotal);
    const hPct = Math.round((pl.healthLossTotal / totalLoss) * 100);
    const dPct = 100 - hPct;
    return `
      <div class="glass-card rounded-2xl p-3">
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-2">
            <span class="text-sm font-black ${idx === 0 ? 'text-amber-500' : 'text-mute'}">#${idx + 1}</span>
            <span class="w-3.5 h-3.5 rounded-full" style="background:${pl.colorHex}"></span>
            <span class="text-sm font-black text-main">${pl.name}</span>
          </div>
          <div class="flex items-center gap-2 text-xs font-black">
            <span class="chip chip-bad">肥胖 ${pl.obesity}%</span>
            <span class="chip chip-good">❤️ ${pl.health}/5</span>
          </div>
        </div>
        <div class="text-[11px] font-bold text-sub mb-1">減重貢獻比例：💪 健康 ${hPct}%（-${pl.healthLossTotal}%） vs 💉 藥物 ${dPct}%（-${pl.drugLossTotal}%）</div>
        <div class="h-2.5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700">
          <div style="width:${hPct}%; background:#10b981;"></div>
          <div style="width:${dPct}%; background:#a855f7;"></div>
        </div>
      </div>`;
  }).join('');

  document.getElementById('gameover-modal').classList.remove('hidden');
}
