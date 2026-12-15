/* =====================================================================================
   [MODULE 6] UIController (v2.0 開局大廳、響應式 HUD、快捷表情、雙人手動 PK、事件彈窗與結算)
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

function renderEntryTalents() {
  const wrap = document.getElementById('online-entry-talents');
  if (!wrap) return;
  const cur = NetworkAdapter.getMyEntryTalent();
  wrap.innerHTML = TALENTS.map(t => {
    const act = t.id === cur;
    return `
      <button onclick="NetworkAdapter.setMyEntryTalent('${t.id}')" data-tid="${t.id}"
        class="entry-talent-btn btn-game p-2 rounded-xl border-2 text-left ${act ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/35' : 'glass-card border-transparent'}">
        <div class="text-xs font-black text-main">${t.icon} ${t.name}</div>
        <div class="text-[10px] font-bold text-sub mt-0.5">${t.short}</div>
      </button>`;
  }).join('');
}

function renderEntryModels() {
  const wrap = document.getElementById('online-entry-models');
  if (!wrap) return;
  const cur = NetworkAdapter.getMyEntryModel();
  wrap.innerHTML = CHARACTER_MODELS.map(m => {
    const act = m.id === cur;
    return `
      <button onclick="NetworkAdapter.setMyEntryModel('${m.id}')" data-mid="${m.id}" title="${m.desc}"
        class="entry-model-btn btn-game p-1.5 rounded-xl border-2 text-center ${act ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/35' : 'glass-card border-transparent'}">
        <div class="text-xl leading-none">${m.icon}</div>
        <div class="text-[10px] font-black text-main mt-1 truncate">${m.name}</div>
      </button>`;
  }).join('');
}

function setDiceCount(n) {
  GameState.diceCount = Number(n) === 1 ? 1 : 2;
  syncSettingsUI();
  updateBoardDiceVisibility();
  NetworkAdapter.updateOnlineSettings();
  SoundFX.click();
}

function toggleEconomyMode() {
  GameState.economyEnabled = !GameState.economyEnabled;
  syncSettingsUI();
  NetworkAdapter.updateOnlineSettings();
  SoundFX.click();
}

function setTurnTimer(sec) {
  GameState.turnTimerSec = Number(sec) || 0;
  syncSettingsUI();
  NetworkAdapter.updateOnlineSettings();
  SoundFX.click();
}

function syncSettingsUI() {
  document.querySelectorAll('.eco-toggle-btn').forEach(b => {
    b.textContent = GameState.economyEnabled ? '🪙 金幣經濟：開' : '🪙 金幣經濟：關';
    b.className = GameState.economyEnabled
      ? 'eco-toggle-btn btn-game px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-black shadow'
      : 'eco-toggle-btn btn-game px-3 py-1.5 rounded-xl glass-card text-sub text-xs font-black';
  });
  document.querySelectorAll('.dc-btn').forEach(b => {
    const act = Number(b.dataset.dc) === GameState.diceCount;
    b.className = act
      ? 'dc-btn btn-game px-2.5 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-black shadow'
      : 'dc-btn btn-game px-2.5 py-1.5 rounded-xl glass-card text-sub text-xs font-black';
  });
  document.querySelectorAll('.tmr-btn').forEach(b => {
    const act = Number(b.dataset.tmr) === GameState.turnTimerSec;
    b.className = act
      ? 'tmr-btn btn-game px-2.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-black'
      : 'tmr-btn btn-game px-2.5 py-1.5 rounded-xl glass-card text-sub text-xs font-black';
  });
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
  NetworkAdapter.updateOnlineSettings();
  SoundFX.click();
}
function adjustMaxRounds(delta) { setMaxRounds(GameState.maxRounds + delta); }

function updateLocalSlot(i, field, val) {
  const s = GameState.localSlots[i];
  if (!s) return;
  if (field === 'name') s.name = val;
  else if (field === 'talent') s.talent = val;
  else if (field === 'model') s.model = val;
  else if (field === 'role') {
    if (val === 'human') {
      s.isAI = false; s.aiStyle = null;
      if (s.name.includes('AI')) s.name = `玩家 ${i + 1}`;
    } else {
      const prof = AI_PROFILES.find(a => a.id === val) || AI_PROFILES[2];
      s.isAI = true; s.aiStyle = prof.id; s.talent = prof.defaultTalent;
      if (prof.defaultModel) s.model = prof.defaultModel;
      s.name = `${prof.label}#${i + 1}`;
    }
    renderSetupTeams();
  }
}

function renderSetupTeams() {
  const wrap = document.getElementById('setup-teams-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  for (let i = 0; i < GameState.teamCount; i++) {
    const p = TEAM_PRESETS[i];
    const slot = GameState.localSlots[i] || { name: `玩家 ${i + 1}`, talent: 'coach', model: 'human', isAI: false, aiStyle: null };
    const roleVal = slot.isAI ? (slot.aiStyle || 'hybrid') : 'human';
    const curModel = slot.model || 'human';
    wrap.innerHTML += `
      <div class="bg-sub border bd-main rounded-xl p-2 space-y-1.5">
        <div class="flex items-center gap-2">
          <span class="w-3.5 h-3.5 rounded-full shrink-0" style="background:${p.colorHex}"></span>
          <input id="team-name-${i}" type="text" value="${slot.name}" maxlength="12"
            oninput="updateLocalSlot(${i}, 'name', this.value)"
            class="bg-transparent text-xs font-black text-main flex-1 min-w-0 focus:outline-none" />
        </div>
        <div class="grid grid-cols-3 gap-1">
          <select onchange="updateLocalSlot(${i}, 'role', this.value)" class="glass-card rounded-lg px-1 py-1 text-[10px] font-black text-main focus:outline-none">
            <option value="human" ${roleVal === 'human' ? 'selected' : ''}>👤 真人</option>
            ${AI_PROFILES.map(a => `<option value="${a.id}" ${roleVal === a.id ? 'selected' : ''}>${a.icon}${a.label.replace(' AI','')}</option>`).join('')}
          </select>
          <select onchange="updateLocalSlot(${i}, 'model', this.value)" class="glass-card rounded-lg px-1 py-1 text-[10px] font-black text-main focus:outline-none" title="選擇 3D 角色建模">
            ${CHARACTER_MODELS.map(m => `<option value="${m.id}" ${curModel === m.id ? 'selected' : ''}>${m.icon}${m.name.slice(0,4)}</option>`).join('')}
          </select>
          <select onchange="updateLocalSlot(${i}, 'talent', this.value)" class="glass-card rounded-lg px-1 py-1 text-[10px] font-black text-main focus:outline-none" title="選擇開局天賦">
            ${TALENTS.map(t => `<option value="${t.id}" ${slot.talent === t.id ? 'selected' : ''}>${t.icon}${t.name}</option>`).join('')}
          </select>
        </div>
      </div>`;
  }
}

function renderEmoteButtons() {
  const wrap = document.getElementById('emote-grid');
  if (!wrap) return;
  wrap.innerHTML = EMOTES.map(e => `
    <button onclick="sendQuickEmote('${e.id}')" class="btn-game px-2.5 py-1.5 rounded-xl glass-card text-xs font-black text-main flex items-center gap-1 whitespace-nowrap">
      <span>${e.icon}</span><span>${e.text}</span>
    </button>`).join('');
}

function toggleEmoteDrawer() {
  document.getElementById('emote-popover')?.classList.toggle('hidden');
  SoundFX.click();
}

function sendQuickEmote(emoteId) {
  document.getElementById('emote-popover')?.classList.add('hidden');
  NetworkAdapter.sendEmote(emoteId);
}

function toggleMobileMenu() {
  document.getElementById('mobile-menu-popover')?.classList.toggle('hidden');
  SoundFX.click();
}

function closeMobileMenu() {
  document.getElementById('mobile-menu-popover')?.classList.add('hidden');
}

function renderTimerBadge(sec) {
  const el = document.getElementById('hud-timer');
  if (!el) return;
  if (!sec || sec <= 0) {
    el.classList.add('hidden');
    el.classList.remove('timer-urgent');
    return;
  }
  el.classList.remove('hidden');
  el.textContent = `⏱️${sec}s`;
  if (sec <= 5) {
    el.className = 'timer-urgent px-2 py-0.5 rounded-lg bg-rose-500 text-white text-[11px] font-black shrink-0';
  } else if (sec <= 10) {
    el.className = 'px-2 py-0.5 rounded-lg bg-amber-500 text-white text-[11px] font-black shrink-0';
  } else {
    el.className = 'px-2 py-0.5 rounded-lg bg-sky-500 text-white text-[11px] font-black shrink-0';
  }
}

function buildPlayersIntoScene(playerConfigs) {
  const npLayer = document.getElementById('nameplates-layer');
  npLayer.innerHTML = '';

  GameState.players.forEach(old => { if (old.rig?.root) scene.remove(old.rig.root); });
  GameState.players = [];

  playerConfigs.forEach((cfg, i) => {
    const preset = TEAM_PRESETS[i % TEAM_PRESETS.length];
    const rig = createCharacterRig(preset.color, i, cfg.talent || 'coach', cfg.model || 'human');
    const off = getPlayerOffsetOnTile(i);
    rig.root.position.set(tileCoords[0].x + off.x, 0.38, tileCoords[0].z + off.z);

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
      talent: cfg.talent || 'coach',
      model: cfg.model || 'human',
      isAI: Boolean(cfg.isAI),
      aiStyle: cfg.aiStyle || null,
      tile: 0,
      obesity: SharedGameConfig.INITIAL_OBESITY,
      visualObesity: SharedGameConfig.INITIAL_OBESITY,
      obesityHistory: [SharedGameConfig.INITIAL_OBESITY],
      health: (cfg.talent === 'coach' ? 1 : 0),
      coins: SharedGameConfig.ECONOMY.INITIAL_COINS,
      cards: [],
      combo: 0,
      dotTurns: 0,
      dotAmount: 0,
      dotName: '',
      reboundTurns: 0,
      reboundGain: SharedGameConfig.REBOUND_NATURAL_GAIN,
      weakTurns: 0,
      weakActiveThisTurn: false,
      blurredTurns: 0,
      stepMod: 0,
      sideEffectShield: false,
      foodShield: false,
      regiftShield: false,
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

function dealInitialCards() {
  GameState.players.forEach(p => {
    giveRandomCard(p, true);
    if (p.talent === 'tycoon') giveRandomCard(p, true);
  });
}

function startGameFromSetup() {
  GameState.sessionToken++;
  if (typeof abortAllActiveInteractions === 'function') abortAllActiveInteractions();
  SoundFX.init(); SoundFX.good();
  document.getElementById('setup-modal').classList.add('hidden');
  document.getElementById('gameover-modal').classList.add('hidden');
  document.getElementById('game-hud').classList.remove('hidden');
  document.querySelectorAll('.dev-drawer-btn').forEach(b => b.classList.remove('hidden'));

  const badge = document.getElementById('net-mode-badge');
  if (badge) {
    badge.textContent = '單機';
    badge.className = 'px-2 py-0.5 rounded-lg bg-slate-600 text-white text-[10px] font-black tracking-wider shrink-0';
  }

  const cfgs = [];
  for (let i = 0; i < GameState.teamCount; i++) {
    const slot = GameState.localSlots[i] || { name: `玩家 ${i + 1}`, talent: 'coach', model: 'human', isAI: false, aiStyle: null };
    const customName = (document.getElementById(`team-name-${i}`)?.value || slot.name).trim();
    cfgs.push({ name: customName, talent: slot.talent, model: slot.model || 'human', isAI: slot.isAI, aiStyle: slot.aiStyle });
  }
  updateBoardDiceVisibility();
  buildPlayersIntoScene(cfgs);
  dealInitialCards();

  GameState.round = 1;
  GameState.activeIdx = 0;
  GameState.globalEventQueue = [];
  GameState.chestTiles = [];
  GameState.finalSprintAnnounced = false;
  GameState.historyLabels = ['開局'];
  GameState.lastGameOverPayload = null;
  document.getElementById('btn-reopen-gameover')?.classList.add('hidden');
  GameState.battleLogs = [];
  const logPanel = document.getElementById('panel-log');
  if (logPanel) logPanel.innerHTML = '';

  initDevPanel();
  spawnGoldenChest(0, 1);
  addBattleLog(`🚀 單機模式開始！${GameState.maxRounds} 回合・初始 80% ➜ 目標 ≤ 10%${GameState.economyEnabled ? '・🪙 金幣經濟開啟' : ''}！`, 'info');
  updateHUD();
  runTurnPipeline();
}

function startOnlineGameScene(rosterPlayers, isHost, isReconnect = false) {
  GameState.sessionToken++;
  if (typeof abortAllActiveInteractions === 'function') abortAllActiveInteractions();
  SoundFX.init(); SoundFX.good();
  document.getElementById('setup-modal').classList.add('hidden');
  document.getElementById('gameover-modal').classList.add('hidden');
  document.getElementById('game-hud').classList.remove('hidden');
  document.querySelectorAll('.dev-drawer-btn').forEach(b => b.classList.add('hidden'));
  document.getElementById('dev-drawer')?.classList.add('hidden');

  const badge = document.getElementById('net-mode-badge');
  if (badge) {
    badge.textContent = `房號 ${NetworkAdapter.getRoomCode()}`;
    badge.className = 'px-2 py-0.5 rounded-lg bg-emerald-500 text-white text-[10px] font-black tracking-wider shrink-0';
  }

  updateBoardDiceVisibility();
  buildPlayersIntoScene(rosterPlayers);
  GameState.round = 1;
  GameState.activeIdx = 0;
  GameState.globalEventQueue = [];
  GameState.chestTiles = [];
  GameState.finalSprintAnnounced = false;
  GameState.historyLabels = ['開局'];
  GameState.lastGameOverPayload = null;
  document.getElementById('btn-reopen-gameover')?.classList.add('hidden');
  GameState.battleLogs = [];
  const logPanel = document.getElementById('panel-log');
  if (logPanel) logPanel.innerHTML = '';

  if (isHost && !isReconnect) {
    dealInitialCards();
    spawnGoldenChest(0, 1);
    addBattleLog(`🌐 線上局開始！共 ${GameState.players.length} 位玩家、${GameState.maxRounds} 回合${GameState.economyEnabled ? '・🪙 金幣經濟開啟' : ''}！`, 'info');
    updateHUD();
    runTurnPipeline();
  } else {
    GameState.phase = 'TURN_START';
    updateHUD();
  }
}

function returnToOnlineWaitingRoom() {
  GameState.sessionToken++;
  if (typeof abortAllActiveInteractions === 'function') abortAllActiveInteractions();
  GameState.phase = 'SETUP';
  document.getElementById('btn-reopen-gameover')?.classList.add('hidden');
  document.getElementById('gameover-modal').classList.add('hidden');
  document.getElementById('event-modal').classList.add('hidden');
  document.getElementById('dice-check-modal').classList.add('hidden');
  document.getElementById('roulette-modal').classList.add('hidden');
  document.getElementById('game-hud').classList.add('hidden');
  document.getElementById('setup-modal').classList.remove('hidden');
  switchLobbyTab('online');
  NetworkAdapter.renderWaitingRoom();
  SoundFX.good();
}

function resetToLocalLobby() {
  GameState.sessionToken++;
  if (typeof abortAllActiveInteractions === 'function') abortAllActiveInteractions();
  GameState.phase = 'SETUP';
  document.getElementById('btn-reopen-gameover')?.classList.add('hidden');
  document.getElementById('gameover-modal').classList.add('hidden');
  document.getElementById('game-hud').classList.add('hidden');
  document.getElementById('setup-modal').classList.remove('hidden');
  switchLobbyTab('local');
  renderSetupTeams();
  SoundFX.click();
}

function buildStatusPillsHTML(p) {
  const pills = [];
  if (p.combo >= 2) pills.push(`<span class="chip chip-warn">🔥 連擊x${p.combo}</span>`);
  if (p.regiftShield) pills.push(`<span class="chip chip-purple">🙅 婉拒護罩</span>`);
  if (p.dotTurns > 0) pills.push(`<span class="chip chip-purple">💉 ${p.dotName}(${p.dotTurns}回:-${p.dotAmount}%)</span>`);
  if (p.reboundTurns > 0) {
    pills.push(p.dotTurns > 0
      ? `<span class="chip chip-warn">⏳ 停藥將反彈(${p.reboundTurns}回)</span>`
      : `<span class="chip chip-bad">⚠️ 反彈期(${p.reboundTurns}回)</span>`);
  }
  if (p.weakActiveThisTurn) pills.push(`<span class="chip chip-bad">🤮 虛弱(禁卡/限1步)</span>`);
  else if (p.weakTurns > 0) pills.push(`<span class="chip chip-bad">🤮 下回虛弱(${p.weakTurns})</span>`);
  if (p.blurredTurns > 0) pills.push(`<span class="chip chip-warn">😵 模糊(${p.blurredTurns}回)</span>`);
  if (p.sideEffectShield) pills.push(`<span class="chip chip-info">🩺 副作用盾</span>`);
  if (p.foodShield) pills.push(`<span class="chip chip-good">🛡️ 美食盾</span>`);
  if (p.stepMod !== 0) pills.push(`<span class="chip chip-info">👟 ${p.stepMod > 0 ? '+' : ''}${p.stepMod}步</span>`);
  return pills.join('');
}

function updateHUD() {
  if (!GameState.players.length) return;
  const activeP = GameState.players[GameState.activeIdx];
  if (!activeP) return;

  const isOnline = NetworkAdapter.isOnline();
  const mySeat = NetworkAdapter.getMySeatId();
  const dockP = (isOnline && mySeat !== null && GameState.players[mySeat]) ? GameState.players[mySeat] : activeP;
  const isMyTurnNow = NetworkAdapter.canControl(activeP.id);
  const canInteract = GameState.phase === 'AWAITING_ACTION' && isMyTurnNow;

  document.getElementById('hud-round').textContent = GameState.round;
  document.getElementById('hud-max-round').textContent = GameState.maxRounds;
  document.getElementById('hud-turn-dots').innerHTML = GameState.players.map((pl, idx) => {
    const done = idx < GameState.activeIdx, cur = idx === GameState.activeIdx;
    return `<span class="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full inline-block transition-all ${cur ? 'scale-125 ring-2 ring-amber-400' : ''}"
      style="background:${cur || done ? pl.colorHex : '#94a3b8'}; opacity:${done ? 0.45 : 1};" title="${pl.name}"></span>`;
  }).join('');

  GameState.players.forEach(pl => {
    const meTag = (isOnline && pl.id === mySeat) ? '⭐' : '';
    const mirTag = pl.regiftShield ? '🙅' : '';
    pl.nameplateEl.innerHTML = `<span class="w-2 h-2 rounded-full" style="background:${pl.colorHex}"></span><span>${meTag}${pl.short}${mirTag}</span><span class="text-amber-300">${Math.round(pl.obesity)}%</span>`;
  });

  const sorted = [...GameState.players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  document.getElementById('panel-rank').innerHTML = sorted.map((pl, rank) => {
    const isAct = pl.id === activeP.id;
    const isMe = isOnline && pl.id === mySeat;
    const pct = Math.max(0, Math.min(100, pl.obesity));
    const hearts = '❤️'.repeat(pl.health) + '<span class="opacity-25">🤍</span>'.repeat(5 - pl.health);
    const tal = TALENTS.find(t => t.id === pl.talent) || TALENTS[0];
    const pills = buildStatusPillsHTML(pl);
    return `
      <div class="glass-card rounded-2xl p-2.5 ${isAct ? 'ring-2 ring-emerald-500' : ''}">
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-xs font-black ${rank === 0 ? 'text-amber-500' : 'text-mute'}">#${rank + 1}</span>
            <span class="w-3 h-3 rounded-full shrink-0" style="background:${pl.colorHex}"></span>
            <span class="text-xs font-black text-main truncate">${pl.name}</span>
            <span title="${tal.name}：${tal.short}" class="text-xs shrink-0">${tal.icon}</span>
            ${isMe ? '<span class="px-1 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 text-[9px] font-black shrink-0">你</span>' : ''}
            ${isAct ? '<span class="px-1 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 text-[9px] font-black shrink-0">行動</span>' : ''}
          </div>
          <span class="text-sm font-black shrink-0 ${pl.obesity <= 20 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}">${Math.round(pl.obesity)}%</span>
        </div>
        <div class="relative h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden my-1.5">
          <div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background:${pl.colorHex}"></div>
          <div class="absolute top-0 bottom-0 w-0.5 bg-emerald-500" style="left:10%" title="10% 勝利門檻"></div>
        </div>
        <div class="flex items-center justify-between text-[11px] font-bold text-sub">
          <span>${hearts}</span>
          <span>${GameState.economyEnabled ? `🪙${pl.coins}・` : ''}📍#${pl.tile}・🃏${pl.cards.length}${pl.connected === false ? '・⚠️離線' : ''}</span>
        </div>
        ${pills ? `<div class="flex flex-wrap gap-1 mt-1.5">${pills}</div>` : ''}
      </div>`;
  }).join('');

  // Bottom Dock (compact & non-overlapping on mobile portrait & landscape!)
  const tal = TALENTS.find(t => t.id === dockP.talent) || TALENTS[0];
  const mod = CHARACTER_MODELS.find(m => m.id === dockP.model) || CHARACTER_MODELS[0];
  const av = document.getElementById('dock-avatar');
  av.style.background = dockP.colorHex;
  av.textContent = mod.icon;
  av.title = `${mod.name}・${tal.name}：${tal.desc}`;
  document.getElementById('dock-name').textContent = (isOnline && dockP.id === mySeat) ? `${dockP.name}(你)` : dockP.name;
  document.getElementById('dock-obesity').textContent = `${Math.round(dockP.obesity)}%`;
  document.getElementById('dock-health').textContent = `❤️${dockP.health}/5`;

  const coinChip = document.getElementById('dock-coins');
  if (coinChip) {
    coinChip.classList.toggle('hidden', !GameState.economyEnabled);
    coinChip.textContent = `🪙${dockP.coins}`;
  }

  const stHtml = buildStatusPillsHTML(dockP);
  const idleHint = isOnline
    ? (isMyTurnNow ? '🟢 輪到你！先出卡或擲骰' : `⏳ 等待 ${activeP.short} 行動中`)
    : `${tal.icon}${tal.name}(${tal.short})・長按地塊/手牌看詳情`;
  document.getElementById('dock-status').innerHTML = stHtml || `<span class="truncate">${idleHint}</span>`;

  const cardsWrap = document.getElementById('dock-cards');
  cardsWrap.innerHTML = '';
  if (dockP.cards.length === 0) {
    cardsWrap.innerHTML = `<span class="text-[11px] font-bold text-mute px-2 whitespace-nowrap">目前無道具卡</span>`;
  } else {
    dockP.cards.forEach((c, idx) => {
      const btn = document.createElement('button');
      const disabled = !canInteract || GameState.cardUsedThisTurn || dockP.weakActiveThisTurn;
      btn.className = `btn-game shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl sm:rounded-2xl glass-card border-2 text-left ${disabled ? 'opacity-55' : 'hover:border-emerald-500'}`;
      btn.innerHTML = `<span class="text-xl sm:text-2xl leading-none">${c.icon}</span><div class="min-w-0"><div class="text-[11px] sm:text-xs font-black text-main leading-tight whitespace-nowrap">${c.name}</div><div class="text-[9px] sm:text-[10px] font-bold text-sub whitespace-nowrap">${c.chip}</div></div>`;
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
    dblBtn.textContent = GameState.doubleStepActive && isMyTurnNow ? '⚡×2中' : '⚡×2';
    dblBtn.className = `${canDouble ? '' : 'hidden '}btn-game px-2.5 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl ${GameState.doubleStepActive && isMyTurnNow ? 'bg-rose-500 ring-2 ring-amber-300' : 'bg-amber-500'} text-white text-xs font-black shadow shrink-0`;
  }

  const rollBtn = document.getElementById('btn-roll');
  if (rollBtn) {
    rollBtn.disabled = !canInteract;
    rollBtn.classList.toggle('btn-roll-ready', canInteract);
    if (!isMyTurnNow) {
      rollBtn.textContent = activeP.isAI ? `🤖 ${activeP.short}` : `⏳ ${activeP.short}`;
    } else if (!canInteract) {
      rollBtn.textContent = '⏳ 行動中';
    } else if (dockP.weakActiveThisTurn) {
      rollBtn.textContent = '🤮 慢走1格';
    } else {
      rollBtn.textContent = GameState.diceCount === 1 ? '🎲 擲骰子' : '🎲🎲 擲雙骰';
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
  const backdrop = document.getElementById('drawer-backdrop');
  const opening = el.classList.contains('hidden');
  el.classList.toggle('hidden', !opening);
  el.classList.toggle('flex', opening);
  if (backdrop) backdrop.classList.toggle('hidden', !opening);
  SoundFX.click();
}

function closeRightDrawer() {
  const el = document.getElementById('right-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  if (window.innerWidth < 1024) {
    el.classList.add('hidden');
    el.classList.remove('flex');
  }
  if (backdrop) backdrop.classList.add('hidden');
}

/* ==================== EVENT CHOICE MODAL (AI + TIMER + ONLINE SYNC) ==================== */
function renderEventModalDOM({ icon, badge, title, desc, options, canChoose, actorName, onChooseIndex }) {
  const modal = document.getElementById('event-modal');
  const cardEl = document.getElementById('ev-panel-card');
  const headerBar = document.getElementById('ev-header-bar');
  const bTxt = badge || '事件抉擇';
  let grad = 'from-emerald-500 to-teal-500', borderCol = '#10b981';
  if (bTxt.includes('運動')) { grad = 'from-sky-500 to-blue-600'; borderCol = '#0284c7'; }
  else if (bTxt.includes('美食')) { grad = 'from-rose-500 to-pink-500'; borderCol = '#f43f5e'; }
  else if (bTxt.includes('診所') || bTxt.includes('醫療')) { grad = 'from-purple-500 to-fuchsia-600'; borderCol = '#9333ea'; }
  else if (bTxt.includes('命運')) { grad = 'from-amber-500 to-orange-500'; borderCol = '#f59e0b'; }
  else if (bTxt.includes('黑咖啡')) { grad = 'from-cyan-500 to-sky-600'; borderCol = '#0ea5e9'; }
  if (headerBar) headerBar.className = `h-2.5 w-full rounded-t-2xl sm:rounded-t-3xl bg-gradient-to-r ${grad}`;
  if (cardEl) cardEl.style.borderColor = borderCol;

  document.getElementById('ev-icon').textContent = icon || '🎲';
  document.getElementById('ev-badge').textContent = bTxt;
  document.getElementById('ev-title').textContent = title || '請選擇行動';
  document.getElementById('ev-desc').textContent = desc || '';

  const watchHint = document.getElementById('ev-watch-hint');
  if (watchHint) {
    if (!canChoose && actorName) {
      watchHint.textContent = `👀 即時觀戰：等待【${actorName}】做出選擇…`;
      watchHint.classList.remove('hidden');
    } else {
      watchHint.classList.add('hidden');
    }
  }

  const grid = document.getElementById('ev-options');
  grid.innerHTML = '';
  grid.className = options.length === 2
    ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 mt-3'
    : options.length >= 4
      ? 'grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 mt-3'
      : 'grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mt-3';

  options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-card';
    btn.disabled = !canChoose || !!opt.disabled;
    const chipsHtml = (opt.effects || []).map(ef => `<span class="chip chip-${ef.tone || 'info'}">${ef.text}</span>`).join('');
    btn.innerHTML = `
      <div class="text-3xl sm:text-4xl mb-1.5">${opt.icon || '✨'}</div>
      <div class="text-xs sm:text-sm font-black text-main leading-snug mb-2">${opt.label}</div>
      <div class="w-full flex flex-col gap-1 mt-auto">${chipsHtml}</div>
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
    const tok = GameState.sessionToken;
    const actor = actorOverride || GameState.players[GameState.activeIdx];
    const canChooseLocally = actor ? NetworkAdapter.canControl(actor.id) : true;

    let settled = false;
    const unregAbort = registerAbortable(() => {
      if (!settled) {
        settled = true;
        document.getElementById('event-modal').classList.add('hidden');
        resolve(null);
      }
    });

    const choose = async (index) => {
      const opt = options[index];
      if (settled || !opt || opt.disabled) return;
      settled = true;
      unregAbort();
      stopTurnTimer();
      NetworkAdapter.clearPromptHandler();
      if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('modalChoiceClose');
      SoundFX.click();
      document.getElementById('event-modal').classList.add('hidden');
      if (isSessionAlive(tok) && typeof opt.action === 'function') await opt.action();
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
          icon: o.icon, label: o.label, disabled: !!o.disabled, effects: o.effects || []
        }))
      });
      if (!canChooseLocally && !actor.isAI) {
        NetworkAdapter.registerPromptHandler(actor.id, (actionType, data) => {
          if (actionType === 'chooseOption') choose(Number(data?.index));
        });
      }
    }

    if (actor && (actor.isAI || (NetworkAdapter.isHost() && actor.connected === false))) {
      setTimeout(() => {
        if (!settled && isSessionAlive(tok)) choose(AIEngine.pickEventOption(actor, options));
      }, 950);
    } else {
      startTurnTimer(() => {
        if (!settled) {
          const fallbackIdx = options.findIndex(o => !o.disabled);
          if (fallbackIdx >= 0) {
            addBattleLog(`⏰ 【${actor?.name || '玩家'}】抉擇逾時，自動選擇「${options[fallbackIdx].label}」`, 'warn');
            choose(fallbackIdx);
          }
        }
      });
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
      document.querySelectorAll('#ev-options button').forEach(b => { b.disabled = true; });
      NetworkAdapter.sendAction('chooseOption', { index: idx });
    }
  });
}

/* ==================== INTERACTIVE DICE CHECK MODAL (3D TUMBLING DIE + CONFETTI) ==================== */
let dcCubeEl = null;

function runInteractiveDiceCheck(player, { title, desc, threshold, successText, failText }) {
  return new Promise((resolve) => {
    const tok = GameState.sessionToken;
    const modal = document.getElementById('dice-check-modal');
    const resBox = document.getElementById('dc-result-box');
    const rollBtn = document.getElementById('dc-roll-btn');
    const canRollLocally = NetworkAdapter.canControl(player.id);

    document.getElementById('dc-title').textContent = title || '意志力檢定';
    document.getElementById('dc-desc').textContent = desc || '';
    document.getElementById('dc-suc').textContent = successText || '成功';
    document.getElementById('dc-fail').textContent = failText || '失敗';
    resBox.classList.add('hidden');
    dcCubeEl = FXOverlay.mount3DCssDie('dc-die-wrap', 78);

    rollBtn.disabled = !canRollLocally;
    rollBtn.classList.toggle('btn-roll-ready', canRollLocally);
    rollBtn.textContent = canRollLocally
      ? `🎲 【${player.short}】點擊擲骰判定！`
      : `⏳ 等待【${player.name}】擲骰判定…`;

    let rolled = false;
    const unregAbort = registerAbortable(() => {
      if (!rolled) {
        rolled = true;
        modal.classList.add('hidden');
        resolve(false);
      }
    });
    const doRoll = async () => {
      if (rolled) return;
      rolled = true;
      unregAbort();
      stopTurnTimer();
      NetworkAdapter.clearPromptHandler();
      rollBtn.disabled = true;
      rollBtn.classList.remove('btn-roll-ready');
      rollBtn.textContent = '🎲 骰子急速翻滾判定中…';

      const val = GameState.devLockedDice > 0 ? GameState.devLockedDice : (Math.floor(Math.random() * 6) + 1);
      const ok = val >= threshold;
      if (NetworkAdapter.isHost()) {
        NetworkAdapter.emitFX('diceCheckResult', { val, ok, threshold });
      }
      await Promise.all([
        animate3DDie(val, true),
        FXOverlay.spin3DCssDie(dcCubeEl, val, 1020)
      ]);

      resBox.className = `my-3 p-3 rounded-2xl font-black text-base ${ok ? 'chip-good' : 'chip-bad'}`;
      resBox.textContent = `🎲 擲出 ${val} 點（需 ≥ ${threshold}）→ ${ok ? '🎉 判定成功！' : '💥 判定失敗！'}`;
      resBox.classList.remove('hidden');
      if (ok) {
        SoundFX.good();
        FXOverlay.burstConfetti({ count: 48, originX: 0.5, originY: 0.45, spread: 0.9 }, true);
        FXOverlay.flashScreen('rgba(16, 185, 129, 0.28)', 350, true);
      } else {
        SoundFX.bad();
        triggerCameraShake(0.28, true);
        FXOverlay.flashScreen('rgba(244, 63, 94, 0.30)', 350, true);
      }

      await sleep(1150);
      modal.classList.add('hidden');
      resolve(ok);
    };

    rollBtn.onclick = canRollLocally ? doRoll : null;
    modal.classList.remove('hidden');

    if (NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('diceCheck', {
        actorId: player.id, actorName: player.name, actorShort: player.short,
        title, desc, threshold, successText, failText
      });
      if (!canRollLocally && !player.isAI) {
        NetworkAdapter.registerPromptHandler(player.id, (actionType) => {
          if (actionType === 'rollDiceCheck') doRoll();
        });
      }
    }

    if (player.isAI || (NetworkAdapter.isHost() && player.connected === false)) {
      setTimeout(() => { if (isSessionAlive(tok)) doRoll(); }, 850);
    } else if (GameState.turnTimerSec > 0) {
      startTurnTimer(() => { if (isSessionAlive(tok)) doRoll(); }, Math.min(15, GameState.turnTimerSec));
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
  dcCubeEl = FXOverlay.mount3DCssDie('dc-die-wrap', 78);

  rollBtn.disabled = !canRoll;
  rollBtn.classList.toggle('btn-roll-ready', canRoll);
  rollBtn.textContent = canRoll
    ? `🎲 【${actorShort}】點擊擲骰判定！`
    : `⏳ 等待【${actorName}】擲骰判定…`;

  rollBtn.onclick = canRoll ? () => {
    rollBtn.disabled = true;
    rollBtn.classList.remove('btn-roll-ready');
    rollBtn.textContent = '🎲 骰子急速翻滾判定中…';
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
  rollBtn.classList.remove('btn-roll-ready');
  rollBtn.textContent = '🎲 骰子急速翻滾判定中…';
  await Promise.all([
    animate3DDie(val, true),
    FXOverlay.spin3DCssDie(dcCubeEl, val, 1020)
  ]);
  resBox.className = `my-3 p-3 rounded-2xl font-black text-base ${ok ? 'chip-good' : 'chip-bad'}`;
  resBox.textContent = `🎲 擲出 ${val} 點（需 ≥ ${threshold}）→ ${ok ? '🎉 判定成功！' : '💥 判定失敗！'}`;
  resBox.classList.remove('hidden');
  if (ok) {
    SoundFX.good();
    FXOverlay.burstConfetti({ count: 48, originX: 0.5, originY: 0.45, spread: 0.9 }, true);
    FXOverlay.flashScreen('rgba(16, 185, 129, 0.28)', 350, true);
  } else {
    SoundFX.bad();
    triggerCameraShake(0.28, true);
    FXOverlay.flashScreen('rgba(244, 63, 94, 0.30)', 350, true);
  }
  await sleep(1150);
  modal.classList.add('hidden');
}

/* ==================== SIDE-EFFECT ROULETTE MODAL ==================== */
function spinRouletteWheel(title, segments, forcedChosenIndex = null, fromRemote = false) {
  return new Promise((resolve) => {
    let aborted = false;
    const unregAbort = registerAbortable(() => {
      aborted = true;
      document.getElementById('roulette-modal')?.classList.add('hidden');
      resolve({ type: 'safe', label: '中止', prob: 0 });
    });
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
    const dur = 2500;
    let lastTickIdx = -1;

    const frame = (now) => {
      if (aborted) return;
      const t = Math.min(1, (now - startTime) / dur);
      const ease = 1 - Math.pow(1 - t, 3.2);
      const curRot = targetRot * ease;
      drawWheel(curRot);

      const tickIdx = Math.floor(curRot / (Math.PI / 5));
      if (tickIdx !== lastTickIdx) {
        lastTickIdx = tickIdx;
        SoundFX.tick();
        const ptr = document.getElementById('rl-pointer');
        if (ptr) {
          ptr.classList.remove('pointer-kick');
          void ptr.offsetWidth;
          ptr.classList.add('pointer-kick');
        }
      }

      if (t < 1) requestAnimationFrame(frame);
      else {
        resEl.textContent = `🎯 判定結果：【${chosen.label}】(${chosen.prob}%)`;
        if (chosen.type === 'safe') {
          SoundFX.good();
          FXOverlay.burstConfetti({ count: 45, originX: 0.5, originY: 0.48, spread: 0.9 }, true);
        } else {
          SoundFX.bad();
          FXOverlay.flashScreen('rgba(244, 63, 94, 0.30)', 380, true);
        }
        setTimeout(() => { if (aborted) return; unregAbort(); modal.classList.add('hidden'); resolve(chosen); }, 1100);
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

/* ==================== 5-TAB RULES TUTORIAL MODAL (v2.0 UPDATED) ==================== */
function openTutorialModal() {
  closeMobileMenu();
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
        <p class="font-bold text-sub">所有玩家起始肥胖值 <b>80%</b>。率先降至 <b>≤ 10%</b> 直接奪冠！打滿總回合數則由最瘦者勝出（同分比健康度）。</p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div class="glass-card rounded-2xl p-3">
          <div class="font-black text-amber-600 dark:text-amber-400 mb-1">🎁 最後 2 回合・雙黃金寶箱逆轉期</div>
          <p class="text-xs font-bold text-sub leading-relaxed">倒數 2 回合自動空降 <b>2 座黃金寶箱</b>！精準踩停立刻 <b>-9% 肥胖</b>、+1 健康、抽 1 卡（金幣模式 +5 🪙）。</p>
        </div>
        <div class="glass-card rounded-2xl p-3">
          <div class="font-black text-rose-600 dark:text-rose-400 mb-1">🧋 生活陷害 & 💉 偷換生理食鹽水</div>
          <p class="text-xs font-bold text-sub leading-relaxed">除了珍奶、提拉米蘇與宵夜放毒，還可用「💉 偷換生理食鹽水」直接清空打針敵人的剩餘藥效；也能開「🙅 禮貌婉拒轉送」反制！</p>
        </div>
        <div class="glass-card rounded-2xl p-3">
          <div class="font-black text-orange-600 dark:text-orange-400 mb-1">🔥 燃脂連擊 & 💊 瘦瘦針抑食效果</div>
          <p class="text-xs font-bold text-sub leading-relaxed">健康減重 2 連擊 -3%、3 連擊封頂 -5%（健身教練最高 -6%）；施打瘦瘦針藥效期間，踩美食格克制門檻自動 -2！</p>
        </div>
        <div class="glass-card rounded-2xl p-3">
          <div class="font-black text-sky-600 dark:text-sky-400 mb-1">🪙 金幣經濟（可開關）& ⏱️ 倒數防掛機</div>
          <p class="text-xs font-bold text-sub leading-relaxed">開啟金幣模式後，開局 10 🪙、過起點 +6 🪙，打針需花費 4～10 🪙（每個地塊皆保留 0 元免費選項防卡關）。</p>
        </div>
      </div>`;
  } else if (idx === 1) {
    body.innerHTML = `
      <div class="glass-card rounded-2xl p-3.5 space-y-2">
        <div class="font-black text-sky-600 dark:text-sky-400">🎭 4 大角色天賦（開局任選）</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          ${TALENTS.map(t => `<div class="bg-sub rounded-xl p-2"><div class="font-black text-main">${t.icon} ${t.name}</div><div class="font-bold text-sub mt-0.5">${t.desc}</div></div>`).join('')}
        </div>
      </div>
      <div class="glass-card rounded-2xl p-3.5 space-y-1.5">
        <div class="font-black text-emerald-600 dark:text-emerald-400">💪 健康複利 vs 💉 三級瘦瘦針</div>
        <ul class="text-xs font-bold text-sub space-y-1 list-disc pl-5">
          <li><b>❤️ Lv1～Lv5：</b>每回合基礎代謝自動 <b>-1% / -3% / -4% / -5% / -7%</b>；Lv3 解鎖「⚡步數×2」；Lv5 主動健康減重 ×1.3 倍。</li>
          <li><b>💉 三級強化瘦瘦針：</b>溫和日打（<b>-11%＋下回美食盾</b>）、長效週打（<b>立即-5%＋3回各-8%＝-29%</b>）、猛健樂（<b>立即-16%＋2回各-9%＝-34%</b>），且藥效期美食門檻 -2！</li>
          <li><b>🏥 四大診所專屬特色：</b>#5 體脂檢測送卡、#11 冷凍減脂體雕艙（-10% 零腸胃副作用）、#17 雙效雞尾酒處方（-12% & +1❤️）、#23 醫師監護安全療程（0% 副作用）。</li>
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
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${ITEM_CARDS.map(c => `
          <div class="glass-card rounded-2xl p-2.5 flex items-start gap-2.5">
            <span class="text-2xl sm:text-3xl shrink-0">${c.icon}</span>
            <div class="min-w-0">
              <div class="flex items-center gap-1 flex-wrap">
                <span class="text-xs font-black text-main">${c.name}</span>
                <span class="chip chip-${c.tone}">${c.chip}</span>
              </div>
              <p class="text-[11px] font-bold text-sub mt-1 leading-snug">${c.desc}</p>
            </div>
          </div>`).join('')}
      </div>`;
  } else {
    body.innerHTML = `
      <div class="glass-card rounded-2xl p-4 space-y-2.5 text-xs font-bold text-sub leading-relaxed">
        <div class="text-base font-black text-emerald-600 dark:text-emerald-400">🚀 30 秒對戰上手攻略</div>
        <p>1️⃣ <b>選 3D 建模＋天賦＋開房</b>：在房間內就能自由切換 6 種可愛 3D 建模與 4 大天賦，預設「🎲🎲 雙骰快節奏」繞圈超流暢！</p>
        <p>2️⃣ <b>出牌＋擲骰＋發表情</b>：輪到你時先點擊道具卡（長按看詳情），再點「🎲 擲骰子」；隨時可點「💬」在頭頂飄出嗆聲氣泡！</p>
        <p>3️⃣ <b>3D 場上互動</b>：使用美食陷害／飛輪結盟／偷換便當卡時，直接在你的 3D 棋盤上點選發光對手；長按任一地塊隨時偷看規則！</p>
        <p>4️⃣ <b>原班人馬再來一局</b>：賽後結算直接點「🔄 原班再來一局」，免重新輸入房號立刻換天賦再戰！</p>
      </div>`;
  }
}

/* ==================== GAME OVER REPORT MODAL (WITH OBESITY TREND CHART & REMATCH) ==================== */
function hideGameOverModalToPeek() {
  document.getElementById('gameover-modal')?.classList.add('hidden');
  document.getElementById('btn-reopen-gameover')?.classList.remove('hidden');
  if (typeof SoundFX !== 'undefined') SoundFX.click();
}

function reopenGameOverModal() {
  if (GameState.lastGameOverPayload) {
    showGameOverModalFromData(GameState.lastGameOverPayload, true);
  } else {
    document.getElementById('gameover-modal')?.classList.remove('hidden');
  }
}

function showGameOverModal(winner, reason) {
  const payload = {
    winnerName: winner.name,
    winnerObesity: Math.round(winner.obesity),
    reason,
    historyLabels: Array.isArray(GameState.historyLabels) && GameState.historyLabels.length >= 2
      ? [...GameState.historyLabels]
      : ['開局', `R${GameState.round}`],
    players: GameState.players.map(pl => ({
      id: pl.id, name: pl.name, colorHex: pl.colorHex, talent: pl.talent,
      obesity: Math.round(pl.obesity), health: pl.health, coins: pl.coins,
      injectionsUsed: pl.injectionsUsed, sideEffectsHit: pl.sideEffectsHit,
      healthLossTotal: pl.healthLossTotal, drugLossTotal: pl.drugLossTotal,
      obesityHistory: Array.isArray(pl.obesityHistory) && pl.obesityHistory.length >= 2
        ? [...pl.obesityHistory]
        : [SharedGameConfig.INITIAL_OBESITY, Math.round(pl.obesity)]
    }))
  };
  if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('gameOver', payload);
  showGameOverModalFromData(payload, false);
}

function showGameOverModalFromData(payload, isReopen = false) {
  if (!payload || !Array.isArray(payload.players) || !payload.players.length) return;
  GameState.phase = 'GAME_OVER';
  GameState.lastGameOverPayload = payload;

  // Force-close all active gameplay modals so NOTHING can cover or block the settlement report!
  ['event-modal', 'dice-check-modal', 'roulette-modal', 'inspector-modal', 'tutorial-modal', 'targeting-banner', 'overlap-picker', 'dice-stage-overlay'].forEach(id => {
    document.getElementById(id)?.classList.add('hidden');
  });
  document.getElementById('btn-reopen-gameover')?.classList.remove('hidden');

  if (!isReopen) {
    try { if (typeof SoundFX !== 'undefined') SoundFX.victory(); } catch (e) {}
    try { if (typeof FXOverlay !== 'undefined') FXOverlay.victoryFireworks(); } catch (e) {}
  }

  const { winnerName, winnerObesity, reason, players, historyLabels } = payload;
  const sorted = [...players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  const bestHealth = [...players].sort((a, b) => b.health - a.health || a.obesity - b.obesity)[0];
  const mostDrug = [...players].sort((a, b) => b.injectionsUsed - a.injectionsUsed || b.sideEffectsHit - a.sideEffectsHit)[0];

  document.getElementById('go-winner').textContent = `🎉 冠軍：${winnerName}`;
  document.getElementById('go-reason').textContent = reason;

  document.getElementById('go-awards').innerHTML = `
    <div class="glass-card rounded-2xl p-2.5 text-center">
      <div class="text-2xl">🏆</div>
      <div class="text-[11px] font-black text-amber-600 dark:text-amber-400">最速瘦身獎</div>
      <div class="text-xs sm:text-sm font-black text-main mt-0.5 truncate">${winnerName}</div>
      <div class="text-[11px] font-bold text-sub">最終肥胖 ${winnerObesity}%</div>
    </div>
    <div class="glass-card rounded-2xl p-2.5 text-center">
      <div class="text-2xl">❤️</div>
      <div class="text-[11px] font-black text-emerald-600 dark:text-emerald-400">最穩健代謝王</div>
      <div class="text-xs sm:text-sm font-black text-main mt-0.5 truncate">${bestHealth.name}</div>
      <div class="text-[11px] font-bold text-sub">健康度 ${bestHealth.health}/5</div>
    </div>
    <div class="glass-card rounded-2xl p-2.5 text-center">
      <div class="text-2xl">💉</div>
      <div class="text-[11px] font-black text-purple-600 dark:text-purple-400">神農嚐百草獎</div>
      <div class="text-xs sm:text-sm font-black text-main mt-0.5 truncate">${mostDrug.name}</div>
      <div class="text-[11px] font-bold text-sub">打針 ${mostDrug.injectionsUsed} 次・副作用 ${mostDrug.sideEffectsHit} 次</div>
    </div>`;

  document.getElementById('go-standings').innerHTML = sorted.map((pl, idx) => {
    const hLoss = pl.healthLossTotal || 0;
    const dLoss = pl.drugLossTotal || 0;
    const rawTotal = hLoss + dLoss;
    const hPct = rawTotal > 0 ? Math.round((hLoss / rawTotal) * 100) : 0;
    const dPct = rawTotal > 0 ? (100 - hPct) : 0;
    const contribTxt = rawTotal > 0
      ? `減重貢獻：💪 健康 ${hPct}% (-${hLoss}%) vs 💉 藥物 ${dPct}% (-${dLoss}%)`
      : `減重貢獻：本局尚無健康／藥物主要減重紀錄`;
    const tal = TALENTS.find(t => t.id === pl.talent) || TALENTS[0];
    return `
      <div class="glass-card rounded-2xl p-2.5">
        <div class="flex items-center justify-between gap-2 mb-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-sm font-black ${idx === 0 ? 'text-amber-500' : 'text-mute'}">#${idx + 1}</span>
            <span class="w-3 h-3 rounded-full shrink-0" style="background:${pl.colorHex}"></span>
            <span class="text-xs sm:text-sm font-black text-main truncate">${pl.name} ${tal.icon}</span>
          </div>
          <div class="flex items-center gap-1 text-xs font-black shrink-0">
            <span class="chip chip-bad">${pl.obesity}%</span>
            <span class="chip chip-good">❤️${pl.health}/5</span>
          </div>
        </div>
        <div class="text-[11px] font-bold text-sub mb-1">${contribTxt}</div>
        <div class="h-2 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700">
          <div style="width:${hPct}%; background:#10b981;"></div>
          <div style="width:${dPct}%; background:#a855f7;"></div>
        </div>
      </div>`;
  }).join('');

  const rematchBtn = document.getElementById('btn-go-rematch');
  const waitRematchHint = document.getElementById('go-wait-rematch');
  if (NetworkAdapter.isClient()) {
    rematchBtn?.classList.add('hidden');
    waitRematchHint?.classList.remove('hidden');
  } else {
    rematchBtn?.classList.remove('hidden');
    waitRematchHint?.classList.add('hidden');
  }

  document.getElementById('gameover-modal').classList.remove('hidden');

  // Render Interactive Player Obesity Fluctuation Line Chart!
  try {
    if (typeof ObesityChart !== 'undefined') {
      ObesityChart.render(historyLabels, players);
    }
  } catch (e) {
    console.error('ObesityChart render error:', e);
  }
}

/* ==================== IN-GAME EXIT / EARLY FINISH CONFIRMATION MODAL ==================== */
function openExitConfirmModal() {
  closeMobileMenu();
  const modal = document.getElementById('exit-confirm-modal');
  const descEl = document.getElementById('exit-confirm-desc');
  const finishBtn = document.getElementById('btn-exit-early-finish');
  const leaveBtn = document.getElementById('btn-exit-to-lobby');
  if (!modal) return;

  const isClient = NetworkAdapter.isClient();
  const isHost = NetworkAdapter.isHost();

  if (isClient) {
    descEl.textContent = '離開房間後將返回主大廳（其他隊友仍可繼續本局，你的角色會由系統自動代打）。';
    finishBtn?.classList.add('hidden');
    if (leaveBtn) leaveBtn.textContent = '🚪 確定離開房間並回大廳';
  } else {
    descEl.textContent = isHost
      ? '你是房主：可選擇「提早結算」讓全房立即觀看目前排名與肥胖曲線圖，或直接關閉房間回到大廳。'
      : '你可以「提早結算」立即觀看目前排名與肥胖波動曲線圖，或直接放棄本局回到主大廳。';
    finishBtn?.classList.toggle('hidden', GameState.phase === 'GAME_OVER');
    if (leaveBtn) leaveBtn.textContent = isHost ? '🚪 關閉房間並回主大廳' : '🚪 放棄本局並回主大廳';
  }
  modal.classList.remove('hidden');
  SoundFX.click();
}

function closeExitConfirmModal() {
  document.getElementById('exit-confirm-modal')?.classList.add('hidden');
  SoundFX.click();
}
