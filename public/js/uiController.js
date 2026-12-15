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
      foodShield: (cfg.talent === 'zen'),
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
  const baseCount = SharedGameConfig.INITIAL_CARDS || 2;
  GameState.players.forEach(p => {
    const targetCount = Math.min(getMaxCards(p), baseCount + (p.talent === 'tycoon' ? 1 : 0));
    const pool = [...ITEM_CARDS].sort(() => Math.random() - 0.5);
    while (p.cards.length < targetCount && pool.length > 0) {
      p.cards.push({ ...pool.pop() });
    }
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
  addBattleLog(`🚀 單機模式開始！每人開局發放 2 張道具卡（大亨 3 張）・${GameState.maxRounds} 回合・80% ➜ ≤10%${GameState.economyEnabled ? '・🪙 金幣開啟' : ''}！`, 'info');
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
    addBattleLog(`🌐 線上局開始！每人開局發放 2 張道具卡（大亨 3 張）・${GameState.players.length} 人・${GameState.maxRounds} 回合${GameState.economyEnabled ? '・🪙 金幣開啟' : ''}！`, 'info');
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

/* ==================== v5.1 UNIFIED BUFF / DEBUFF ENGINE & LONG-PRESS INSPECTOR ==================== */
function getPlayerStatusEffects(p, isActiveTurn = false) {
  if (!p) return [];
  const list = [];
  const tal = TALENTS.find(t => t.id === p.talent) || TALENTS[0];
  const passiveTable = SharedGameConfig.PASSIVE_HEALTH_LOSS || [0, 1, 3, 4, 5, 7];
  const passiveLoss = passiveTable[Math.min(5, Math.max(0, p.health || 0))] || 0;

  // 1. Innate Talent Trait
  list.push({
    key: 'talent',
    polarity: 'trait',
    tone: 'info',
    icon: tal.icon,
    badge: `${tal.icon} ${tal.name}`,
    title: `角色天賦：${tal.name}`,
    category: '★ 常駐角色天賦（整局生效）',
    chips: [{ text: tal.short, tone: 'info' }, { text: '常駐被動', tone: 'good' }],
    body: tal.desc,
    tip: '角色天賦會伴隨你整場對局，搭配對應路線的格子與道具能發揮最大效益！'
  });

  // 2. Health Metabolism Buff (Lv1 ~ Lv5 + Lv4 Combo Shield + Lv5 Overflow Burn!)
  if (p.health >= 1) {
    const ovfLoss = Math.abs(SharedGameConfig.HEALTH_OVERFLOW_LOSS || -4);
    const lvNotes = [
      'Lv0：尚無基礎代謝加成。',
      'Lv1：每回合初自動 -1% 肥胖值。',
      'Lv2：每回合初自動 -3% 肥胖值。',
      'Lv3：每回合初自動 -4% 肥胖值、壓制停藥自然反彈、過起點額外 -5%，並解鎖一次「⚡ 步數 ×2」！',
      'Lv4：每回合初自動 -5% 肥胖值、美食格免擲骰必過，並啟動「🛡️ 連擊護體」（變胖時連擊僅降 1 層不歸零）！',
      `Lv5（易瘦超載）：每回合初自動 -7%、主動健康減重 ×1.3 倍，且後續每獲得 +1❤️ 溢出立即轉化為「💪 肌力超載 -${ovfLoss}% 肥胖」！`
    ];
    list.push({
      key: 'health_meta',
      polarity: 'buff',
      tone: 'good',
      icon: '❤️',
      badge: p.health >= 5 ? `▲ 代謝-${passiveLoss}%・×1.3・溢出-${ovfLoss}%` : (p.health === 4 ? `▲ 代謝-${passiveLoss}%・連擊護體` : `▲ 代謝-${passiveLoss}%/回`),
      title: `健康度 Lv${p.health}/5 基礎代謝與疊層增益`,
      category: '▲ 增益效果（體質複利）',
      chips: [
        { text: `每回自動 -${passiveLoss}% 肥胖`, tone: 'good' },
        ...(p.health >= 3 ? [{ text: '壓制停藥反彈 & 過起點-5%', tone: 'info' }] : []),
        ...(p.health >= 4 ? [{ text: '🛡️ 連擊護體(變胖僅降1層)', tone: 'info' }] : []),
        ...(p.health >= 5 ? [{ text: `主動×1.3 & 溢出+1❤️轉-${ovfLoss}%`, tone: 'warn' }] : [])
      ],
      body: `【目前階段】${lvNotes[p.health]}\n\n【完整健康複利與疊層紅利】\n• Lv1：每回自動 -1%\n• Lv2：每回自動 -3%\n• Lv3：每回自動 -4% ＋ 壓制停藥自然反彈 ＋ 過起點 -5% ＋ 步數×2\n• Lv4：每回自動 -5% ＋ 美食免骰必過 ＋ 🛡️ 連擊護體（變胖僅降1層）\n• Lv5：每回自動 -7% ＋ 主動健康減重 ×1.3 ＋ 💪 溢出+1❤️轉-${ovfLoss}%肥胖！`,
      tip: '健康度滿 Lv5 後再踩運動、健康餐或免費衛教都不會浪費，會直接轉成 -4% 肌力超載燃脂！'
    });
  }

  // 3. Double Step Active This Turn
  if (isActiveTurn && GameState.doubleStepActive) {
    list.push({
      key: 'double_step',
      polarity: 'buff',
      tone: 'warn',
      icon: '⚡',
      badge: '▲ ⚡本回步數×2',
      title: '健康衝刺：本回合步數 ×2',
      category: '▲ 增益效果（主動爆發）',
      chips: [{ text: '本回擲骰總步數翻倍', tone: 'warn' }, { text: '每局限用 1 次', tone: 'info' }],
      body: '已啟動健康 Lv3 專屬技能！本回合擲出骰子後，實際移動格數會直接乘以 2 倍（例：雙骰 7 點直接衝刺 14 格），可一次跨過起點領補給或遠距搶奪黃金寶箱。',
      tip: '若想保留到之後再用，擲骰前可再次點擊「⚡×2中」取消。'
    });
  }

  // 4. 4-Stack Fat-Burn Combo (with Lv4+ Combo Shield!)
  const combo2 = Math.abs(SharedGameConfig.COMBO_BONUS_2 || -3);
  const combo3 = Math.abs(SharedGameConfig.COMBO_BONUS_3 || -5);
  const combo4 = p.talent === 'coach' ? Math.abs(SharedGameConfig.COACH_COMBO_4 || -7) : Math.abs(SharedGameConfig.COMBO_BONUS_4 || -6);
  const hasShield = p.health >= 4;
  if (p.combo >= 2) {
    const curBonus = p.combo >= 4 ? combo4 : (p.combo === 3 ? combo3 : combo2);
    list.push({
      key: 'combo',
      polarity: 'buff',
      tone: 'warn',
      icon: '🔥',
      badge: `▲ 🔥連擊x${p.combo} (-${curBonus}%)${hasShield ? '🛡️' : ''}`,
      title: `燃脂連擊 x${p.combo}${hasShield ? '（Lv4 護體生效中）' : ''}`,
      category: '▲ 增益效果（4 階連續減重疊層）',
      chips: [
        { text: `目前額外 -${curBonus}%`, tone: 'warn' },
        { text: `滿 4 層 -${combo4}%`, tone: 'good' },
        { text: hasShield ? '🛡️ 健康≥4：變胖僅降 1 層' : '健康<4：變胖即歸零', tone: hasShield ? 'info' : 'bad' }
      ],
      body: `你已連續完成 ${p.combo} 次主動健康／生活減重！\n• 2 連擊：額外 -${combo2}%\n• 3 連擊：額外 -${combo3}%\n• 4 連擊（封頂）：額外 -${combo4}%${p.talent === 'coach' ? '（含健身教練天賦加成）' : ''}\n• 護體規則：健康度 ≥ 4 時觸發「🛡️ 連擊護體」，被請珍奶或變胖僅降 1 層不歸零；健康度 < 4 則會中斷歸零！`,
      tip: '衝上健康 Lv4 就能解鎖連擊護體，再疊到 4 連擊每回合主動減重都會超級炸裂！'
    });
  } else if (p.combo === 1) {
    list.push({
      key: 'combo',
      polarity: 'buff',
      tone: 'info',
      icon: '🔥',
      badge: `🔥 連擊預備(1)`,
      title: '燃脂連擊預備中（1 層）',
      category: '▲ 增益蓄力中',
      chips: [{ text: `再減重1次 ➜ 額外-${combo2}%`, tone: 'warn' }, { text: `4層封頂 -${combo4}%`, tone: 'good' }],
      body: `目前已累積 1 次主動減重！下一次再完成主動健康減重，立即啟動「🔥 燃脂連擊 x2 (-${combo2}%)」，最高可疊至 4 層 (-${combo4}%)！`,
      tip: '把握下一格運動或健康餐，把燃脂連擊點燃起來！'
    });
  }

  // 5. Active GLP-1 Drug DOT + Appetite Suppression
  if (p.dotTurns > 0) {
    list.push({
      key: 'drug_dot',
      polarity: 'buff',
      tone: 'purple',
      icon: '💉',
      badge: `▲ 💉${p.dotName}(${p.dotTurns}回:-${p.dotAmount}%・抑食)`,
      title: `${p.dotName} 持續藥效＋抑食中`,
      category: '▲ 藥物持續增益（含醫囑限制）',
      chips: [
        { text: `每回自動 -${p.dotAmount}%`, tone: 'purple' },
        { text: `剩餘 ${p.dotTurns} 回合`, tone: 'info' },
        { text: '💊 美食克制門檻 -2', tone: 'good' }
      ],
      body: `體內「${p.dotName}」持續作用中：\n• 每回合開始自動減少 ${p.dotAmount}% 肥胖值（若處於虛弱狀態仍保留 75% 藥效）。\n• 💊 飽足抑食效果：藥效期間踩到美食格，克制門檻自動 -2，輕鬆抵擋高熱量誘惑！\n• 醫囑限制：藥效結束前無法在診所重複施打針劑。\n• 停藥提醒：藥效歸零時若健康度 < 3，將進入 2 回合停藥反彈期。`,
      tip: '趁藥效還在趕緊累積健康度至 ≥ 3，停藥就完全不怕反彈！同時小心對手的「💉 偷換生理食鹽水」！'
    });
  }

  // 6. Regift Shield
  if (p.regiftShield) {
    list.push({
      key: 'regift',
      polarity: 'buff',
      tone: 'purple',
      icon: '🙅',
      badge: '▲ 🙅婉拒護罩',
      title: '禮貌婉拒轉送護罩',
      category: '▲ 防禦反制增益',
      chips: [{ text: '反彈下次美食／惡作劇陷害', tone: 'purple' }, { text: '一次性生效', tone: 'info' }],
      body: '角色周圍展開紫色禮貌飲控護罩！下次遭到對手使用「全糖珍奶、宵夜放毒、提拉米蘇、熬夜追劇、網紅偏方、偷換炸雞便當、偷換生理食鹽水」時，將自動微笑把效果原封不動反送回發動者身上！',
      tip: '領先第 1 名或連擊很高時最棒的防身神盾，讓想害你的人自食惡果！'
    });
  }

  // 7. Side-Effect Shield
  if (p.sideEffectShield) {
    list.push({
      key: 'se_shield',
      polarity: 'buff',
      tone: 'info',
      icon: '🩺',
      badge: '▲ 🩺副作用盾',
      title: '定期回診：副作用免疫護盾',
      category: '▲ 醫療防禦增益',
      chips: [{ text: '下次打針 0% 副作用', tone: 'info' }, { text: '一次性生效', tone: 'good' }],
      body: '下次於醫療診所施打任一等級瘦瘦針（包含最強的⚡猛健樂）時，直接跳過副作用風險轉盤，100% 無傷安全享受完整藥效！',
      tip: '手上有這張護盾時，衝去診所直接打「⚡ 猛健樂（總計 -34%）」收益最高！'
    });
  }

  // 8. Food Shield
  if (p.foodShield) {
    list.push({
      key: 'food_shield',
      polarity: 'buff',
      tone: 'good',
      icon: '🛡️',
      badge: '▲ 🛡️美食免檢(-3%)',
      title: '防彈意志／抑食美食護盾',
      category: '▲ 飲食防禦增益',
      chips: [{ text: '下回美食免擲骰必過', tone: 'good' }, { text: '反過來 -3% 肥胖', tone: 'good' }],
      body: '下次踩到任何「美食誘惑格」（珍奶街、夜市、燒肉、深夜拉麵）時，免擲骰直接克制誘惑，並反過來額外減少 3% 肥胖值！',
      tip: '安心大步往前衝，就算停在吃到飽燒肉店反而還能變瘦！'
    });
  }

  // 9. Step Modifier (Buff or Debuff)
  if (p.stepMod > 0) {
    list.push({
      key: 'step_up',
      polarity: 'buff',
      tone: 'info',
      icon: '⚡',
      badge: `▲ 👟步數+${p.stepMod}`,
      title: `步數加速（+${p.stepMod} 格）`,
      category: '▲ 移動增益效果',
      chips: [{ text: `下回擲骰步數 +${p.stepMod}`, tone: 'good' }, { text: '移動後自動歸零', tone: 'info' }],
      body: `下次擲骰移動時，將在骰子點數總和上額外多走 ${p.stepMod} 格，幫助你更快繞過起點或搶奪遠處的黃金寶箱！`,
      tip: '可搭配健康 Lv3 的「⚡ 步數 ×2」進行超遠距離衝刺。'
    });
  } else if (p.stepMod < 0) {
    list.push({
      key: 'step_down',
      polarity: 'debuff',
      tone: 'warn',
      icon: '🐢',
      badge: `▼ 👟步數${p.stepMod}`,
      title: `肌肉痠痛／犯睏減速（${p.stepMod} 格）`,
      category: '▼ 移動減益效果',
      chips: [{ text: `下回擲骰步數 ${p.stepMod}`, tone: 'bad' }, { text: '最少仍走 1 格', tone: 'info' }],
      body: `因劇烈運動鐵腿、輕微脹氣或被塞甜點／推坑追劇，下次擲骰總步數將減少 ${Math.abs(p.stepMod)} 格（保底至少移動 1 格，且單回合減速最多累計至 -3）。`,
      tip: '踩到運動格「伸展拉筋」、健康餐「均衡調理」或使用「📋 營養師調整菜單」可立即解除減速！'
    });
  }

  // 10. Weakness Debuff (Active Now or Next Turn)
  if (p.weakActiveThisTurn) {
    list.push({
      key: 'weak_now',
      polarity: 'debuff',
      tone: 'bad',
      icon: '🤮',
      badge: '▼ 🤮虛弱(禁卡/限1步)',
      title: '噁心虛弱（本回合生效中！）',
      category: '▼ 嚴重減益效果',
      chips: [
        { text: '🚫 本回禁止出道具卡', tone: 'bad' },
        { text: '🐢 步數鎖定 1 格', tone: 'bad' },
        { text: '💉 持續藥效降為 75%', tone: 'warn' }
      ],
      body: '因針劑噁心副作用或吃到假藥／網紅偏方導致腸胃劇烈不適：\n1. 本回合無法使用任何道具卡，且無法啟用「⚡ 步數 ×2」。\n2. 擲骰後僅能緩慢前進 1 格。\n3. 若有針劑持續藥效，本回合藥效縮減為 75%。\n（本回合走完即自動恢復正常！）',
      tip: '走完這一格就能恢復！若剛好踩進「沙拉吧腸胃調理」或「全身游泳」還能順便清掉其他異常。'
    });
  } else if (p.weakTurns > 0) {
    list.push({
      key: 'weak_next',
      polarity: 'debuff',
      tone: 'bad',
      icon: '🤮',
      badge: `▼ 🤮下回虛弱(${p.weakTurns}回)`,
      title: `噁心虛弱預告（剩 ${p.weakTurns} 回合）`,
      category: '▼ 減益效果（下回觸發）',
      chips: [{ text: '下回禁卡＋限走 1 格', tone: 'bad' }, { text: '藥效縮為 75%', tone: 'warn' }],
      body: `你的下 ${p.weakTurns} 個回合開始時將進入「噁心虛弱」狀態：禁止出牌、移動步數固定為 1 格、持續藥效縮減為 75%。`,
      tip: '如果在發作前拿到「🩺 定期回診檢查」或「📋 營養師調整菜單」，可提前把虛弱清除掉！'
    });
  }

  // 11. Blurred Vision Debuff
  if (p.blurredTurns > 0) {
    list.push({
      key: 'blurred',
      polarity: 'debuff',
      tone: 'warn',
      icon: '😵',
      badge: `▼ 😵模糊(${p.blurredTurns}回・50%倒走)`,
      title: `視力模糊警訊（剩 ${p.blurredTurns} 回合）`,
      category: '▼ 醫療警訊減益',
      chips: [{ text: '50% 機率往後倒退走', tone: 'bad' }, { text: `剩餘 ${p.blurredTurns} 回合`, tone: 'warn' }],
      body: `因強效針劑副作用導致頭暈目眩：接下來 ${p.blurredTurns} 回合擲骰移動時，有 50% 機率走錯方向「往後倒退」，且倒退經過起點不會領取薪水與道具卡！`,
      tip: '使用「🩺 定期回診檢查」、踩進「🏊 國民運動中心游泳」或「🥬 沙拉吧腸胃調理」可立刻解除！'
    });
  }

  // 12. Stop-Drug Rebound (Active vs Pending)
  if (p.reboundTurns > 0) {
    const rebGain = p.reboundGain || SharedGameConfig.REBOUND_NATURAL_GAIN;
    if (p.dotTurns > 0) {
      list.push({
        key: 'rebound_pending',
        polarity: 'debuff',
        tone: 'warn',
        icon: '⏳',
        badge: `⏳ 停藥將反彈(${p.reboundTurns}回)`,
        title: `停藥反彈預警（剩 ${p.reboundTurns} 回合）`,
        category: '▼ 潛在減益（藥效結束後啟動）',
        chips: [{ text: '藥效結束時若健康<3觸發', tone: 'warn' }, { text: `每回 +${rebGain}% & 美食+4%`, tone: 'bad' }],
        body: `因在 0 健康狀態下觸發針劑副作用，已累積「代謝疲勞」：目前因體內仍有藥效尚未發作，一旦藥效結束且你的健康度仍 < 3，將立刻進入 ${p.reboundTurns} 回合反彈期（每回自然 +${rebGain}%、美食門檻 +1、破功額外 +4%）。`,
        tip: '趁現在藥效還沒結束，快把健康度拉到 Lv3 以上或使用「📋 營養師調整菜單」就能直接化解！'
      });
    } else {
      const suppressed = p.health >= (SharedGameConfig.REBOUND_SUPPRESS_HEALTH || 3);
      list.push({
        key: 'rebound_active',
        polarity: 'debuff',
        tone: 'bad',
        icon: '⚠️',
        badge: suppressed ? `⚠️ 反彈(${p.reboundTurns}回・健康壓制中)` : `▼ ⚠️反彈期(${p.reboundTurns}回・+${rebGain}%)`,
        title: `停藥食慾反彈期（剩 ${p.reboundTurns} 回合）`,
        category: '▼ 停藥反彈減益',
        chips: [
          { text: suppressed ? '✅ 健康≥3壓制自然復胖' : `每回自然復胖 +${rebGain}%`, tone: suppressed ? 'good' : 'bad' },
          { text: '美食門檻 +1 & 破功額外 +4%', tone: 'bad' }
        ],
        body: `瘦瘦針停藥後食慾強勢反撲（剩餘 ${p.reboundTurns} 回合）：\n• 每回合開始若健康度 < 3，將自動復胖 +${rebGain}%（健康度 ≥ 3 可壓制自然復胖）。\n• 踩到任何美食誘惑格時，克制門檻額外 +1，且破功或爆吃會再額外多胖 +4%！`,
        tip: '踩「🥗 健康餐盒均衡調理」、「🏃 運動伸展修復」或使用「🩺 回診／📋 調整菜單」可立即徹底清除反彈期！'
      });
    }
  }

  return list;
}

function buildStatusPillsHTML(p, isActiveTurn = false, includeTrait = false) {
  const effects = getPlayerStatusEffects(p, isActiveTurn).filter(ef => includeTrait || ef.polarity !== 'trait');
  return effects.map(ef => {
    const polCls = ef.polarity === 'buff' ? 'is-buff' : (ef.polarity === 'debuff' ? 'is-debuff' : 'is-trait');
    const chipCls = ef.polarity === 'trait' ? '' : `chip-${ef.tone || 'info'}`;
    return `<span class="status-pill ${chipCls} ${polCls}" data-pid="${p.id}" data-ekey="${ef.key}" title="長按或點擊查看「${ef.title}」詳細說明">${ef.badge}</span>`;
  }).join('');
}

function inspectPlayerEffect(playerId, effectKey) {
  const p = GameState.players[Number(playerId)];
  if (!p) return;
  const isAct = p.id === GameState.activeIdx;
  const ef = getPlayerStatusEffects(p, isAct).find(x => x.key === effectKey);
  if (!ef) return;
  openInspector({
    icon: ef.icon,
    type: `【${p.name}】${ef.category}`,
    title: ef.title,
    chips: ef.chips,
    body: ef.body,
    tip: `💡 戰術提示：${ef.tip}`
  });
}

function inspectPlayerFullProfile(playerId) {
  const p = GameState.players[Number(playerId)];
  if (!p) return;
  const isAct = p.id === GameState.activeIdx;
  const mod = CHARACTER_MODELS.find(m => m.id === p.model) || CHARACTER_MODELS[0];
  const tal = TALENTS.find(t => t.id === p.talent) || TALENTS[0];
  const effects = getPlayerStatusEffects(p, isAct);
  const buffs = effects.filter(e => e.polarity === 'buff');
  const debuffs = effects.filter(e => e.polarity === 'debuff');

  const lines = [
    `🎭 造型與天賦：${mod.icon} ${mod.name} ｜ ${tal.icon} ${tal.name}（${tal.short}）`,
    `📊 核心數值：肥胖 ${Math.round(p.obesity)}%（距達標 ≤10% 還差 ${Math.max(0, Math.round(p.obesity) - 10)}%）｜ 健康度 ❤️${p.health}/5${GameState.economyEnabled ? ` ｜ 金幣 🪙${p.coins}` : ''}`,
    `📍 目前位置：#${p.tile} ${BOARD_TILES[p.tile]?.name || ''} ｜ 手牌 ${p.cards.length}/${getMaxCards(p)} 張`,
    '',
    `▲ 目前增益效果（${buffs.length} 項）：`,
    ...(buffs.length ? buffs.map(b => `  • ${b.title}：${b.chips.map(c => c.text).join('、')}`) : ['  • 目前尚無額外增益效果']),
    '',
    `▼ 目前減益效果（${debuffs.length} 項）：`,
    ...(debuffs.length ? debuffs.map(d => `  • ${d.title}：${d.chips.map(c => c.text).join('、')}`) : ['  • 目前身體健康，無任何負面減益！'])
  ];

  openInspector({
    icon: mod.icon,
    type: `完整角色狀態報告・${p.name}`,
    title: `${p.name}（${Math.round(p.obesity)}% 肥胖）`,
    chips: [
      { text: `▲ 增益 ${buffs.length}`, tone: 'good' },
      { text: `▼ 減益 ${debuffs.length}`, tone: debuffs.length ? 'bad' : 'info' },
      { text: `❤️ 健康 ${p.health}/5`, tone: 'good' },
      { text: `💉 打針 ${p.injectionsUsed} 次`, tone: 'purple' }
    ],
    body: lines.join('\n'),
    tip: '💡 長按狀態欄或排行榜中任一個「▲ 增益 / ▼ 減益」小標籤，可直接檢視該效果的完整數值與解法！'
  });
}

function inspectDockCoreStat(kind) {
  const activeP = GameState.players[GameState.activeIdx];
  if (!activeP) return;
  const isOnline = NetworkAdapter.isOnline();
  const mySeat = NetworkAdapter.getMySeatId();
  const p = (isOnline && mySeat !== null && GameState.players[mySeat]) ? GameState.players[mySeat] : activeP;
  if (!p) return;

  if (kind === 'profile') {
    inspectPlayerFullProfile(p.id);
  } else if (kind === 'health') {
    const passiveTable = SharedGameConfig.PASSIVE_HEALTH_LOSS || [0, 1, 3, 4, 5, 7];
    const curLoss = passiveTable[Math.min(5, Math.max(0, p.health || 0))] || 0;
    openInspector({
      icon: '❤️',
      type: `體質複利檢視・${p.name}`,
      title: `健康度 Lv${p.health} / 5`,
      chips: [
        { text: curLoss > 0 ? `每回自動 -${curLoss}%` : '尚無被動代謝', tone: curLoss > 0 ? 'good' : 'warn' },
        { text: p.health >= 3 ? (p.doubleStepUsed ? '⚡×2 已使用' : '⚡×2 可用!') : 'Lv3 解鎖步數×2', tone: 'info' }
      ],
      body: [
        `目前健康度：${'❤️'.repeat(p.health)}${'🤍'.repeat(5 - p.health)} (Lv${p.health}/5)`,
        '',
        '【健康度全階段複利與疊層表】',
        `${p.health === 1 ? '👉 ' : '　 '}Lv1：每回合初基礎代謝 -1%`,
        `${p.health === 2 ? '👉 ' : '　 '}Lv2：每回合初基礎代謝 -3%`,
        `${p.health === 3 ? '👉 ' : '　 '}Lv3：每回合初 -4% ＋ 壓制停藥反彈 ＋ 過起點 -5% ＋ 步數×2`,
        `${p.health === 4 ? '👉 ' : '　 '}Lv4：每回合初 -5% ＋ 美食免骰必過 ＋ 🛡️ 連擊護體(變胖僅降1層)`,
        `${p.health === 5 ? '👉 ' : '　 '}Lv5：每回合初 -7% ＋ 主動減重 ×1.3 ＋ 💪 溢出+1❤️轉-4%肥胖！`
      ].join('\n'),
      tip: '💡 健康度滿 Lv3 可壓制停藥自然反彈、Lv4 保護連擊不歸零、Lv5 溢出健康直接轉成 -4% 燃脂！'
    });
  } else if (kind === 'obesity') {
    const remain = Math.max(0, Math.round(p.obesity) - SharedGameConfig.WIN_OBESITY);
    openInspector({
      icon: '⚖️',
      type: `體重達標進度・${p.name}`,
      title: `目前肥胖值：${Math.round(p.obesity)}%`,
      chips: [
        { text: `距離勝利門檻 ≤10% 還差 ${remain}%`, tone: remain <= 15 ? 'good' : 'warn' },
        { text: `🔥 連擊 x${p.combo}`, tone: p.combo >= 2 ? 'warn' : 'info' }
      ],
      body: `• 起始肥胖值：80% ➜ 率先降至 ≤ 10% 立即獲勝！\n• 累計健康減重：-${p.healthLossTotal || 0}%\n• 累計藥物減重：-${p.drugLossTotal || 0}%\n• 施打針劑次數：${p.injectionsUsed || 0} 次（觸發副作用 ${p.sideEffectsHit || 0} 次）`,
      tip: '💡 3D 角色的胖瘦體型會隨肥胖值即時變化；肥胖值 ≤ 25% 時腳下還會亮起金色衝刺光環！'
    });
  } else if (kind === 'coins') {
    openInspector({
      icon: '🪙',
      type: `金幣經濟面板・${p.name}`,
      title: `目前持有：${p.coins} 🪙`,
      chips: [{ text: '過起點 +6 🪙', tone: 'good' }, { text: '日常格 +3 🪙', tone: 'info' }, { text: '寶箱 +5 🪙', tone: 'warn' }],
      body: '• 開局資金：10 🪙\n• 收入來源：經過／停留起點 +6 🪙、日常格 +3 🪙、黃金寶箱 +5 🪙、特定生活事件獎勵。\n• 支出項目：進階運動／健康餐 2 🪙、診所針劑 4～10 🪙（醫美 VIP 減免 2 🪙）。\n• 破產保護：每個地塊都保留 0 幣免費選項，絕不卡關！',
      tip: '💡 雙骰快節奏繞圈領起點薪水非常快，善用起點收入規劃進診所或投資健康餐！'
    });
  }
}

let statusPressBound = false;
function setupStatusInspectorHandlers() {
  if (statusPressBound) return;
  statusPressBound = true;

  let pressTimer = null, pressRAF = null, startX = 0, startY = 0, heldTriggered = false, activeEl = null;

  const cancelRing = () => {
    clearTimeout(pressTimer);
    cancelAnimationFrame(pressRAF);
    const ring = document.getElementById('hold-ring');
    if (ring) ring.style.display = 'none';
  };

  const triggerInspectFor = (el) => {
    if (!el) return;
    if (el.classList.contains('status-pill')) {
      inspectPlayerEffect(el.dataset.pid, el.dataset.ekey);
    } else if (el.dataset.inspectPlayer !== undefined) {
      inspectPlayerFullProfile(el.dataset.inspectPlayer);
    } else if (el.dataset.inspectSelf) {
      inspectDockCoreStat(el.dataset.inspectSelf);
    }
  };

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const el = e.target.closest('.status-pill, [data-inspect-self], [data-inspect-player]');
    if (!el) return;
    activeEl = el;
    heldTriggered = false;
    startX = e.clientX; startY = e.clientY;

    const ring = document.getElementById('hold-ring');
    const circle = document.getElementById('hold-ring-circle');
    const startTs = performance.now();
    if (ring && circle) {
      ring.style.left = e.clientX + 'px';
      ring.style.top  = e.clientY + 'px';
      const anim = () => {
        const pct = Math.min(1, (performance.now() - startTs) / 340);
        if (pct > 0.22) ring.style.display = 'block';
        circle.style.strokeDashoffset = 138 * (1 - pct);
        if (pct < 1) pressRAF = requestAnimationFrame(anim);
      };
      pressRAF = requestAnimationFrame(anim);
    }
    pressTimer = setTimeout(() => {
      cancelRing();
      heldTriggered = true;
      triggerInspectFor(activeEl);
    }, 350);
  });

  window.addEventListener('pointermove', (e) => {
    if (!activeEl) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 9) {
      cancelRing();
      activeEl = null;
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (!activeEl) return;
    const targetEl = activeEl;
    activeEl = null;
    cancelRing();
    // Allow quick tap on non-action status pills/profile badges as well so both long-press AND tap feel effortless!
    if (!heldTriggered && Math.hypot(e.clientX - startX, e.clientY - startY) <= 9) {
      triggerInspectFor(targetEl);
    }
  });
  window.addEventListener('pointercancel', () => { cancelRing(); activeEl = null; });

  document.addEventListener('contextmenu', (e) => {
    const el = e.target.closest('.status-pill, [data-inspect-self], [data-inspect-player]');
    if (el) {
      e.preventDefault();
      cancelRing();
      triggerInspectFor(el);
    }
  });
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

  const passiveTable = SharedGameConfig.PASSIVE_HEALTH_LOSS || [0, 1, 3, 4, 5, 7];
  const rankMedals = ['🥇', '🥈', '🥉'];
  const sorted = [...GameState.players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  document.getElementById('panel-rank').innerHTML = sorted.map((pl, rank) => {
    const isAct = pl.id === activeP.id;
    const isMe = isOnline && pl.id === mySeat;
    const pct = Math.max(0, Math.min(100, pl.obesity));
    const hearts = '❤️'.repeat(pl.health) + '<span class="opacity-25">🤍</span>'.repeat(5 - pl.health);
    const tal = TALENTS.find(t => t.id === pl.talent) || TALENTS[0];
    const mod = CHARACTER_MODELS.find(m => m.id === pl.model) || CHARACTER_MODELS[0];
    const pLoss = passiveTable[Math.min(5, Math.max(0, pl.health || 0))] || 0;
    const allEffects = getPlayerStatusEffects(pl, isAct);
    const bCnt = allEffects.filter(e => e.polarity === 'buff').length;
    const dCnt = allEffects.filter(e => e.polarity === 'debuff').length;
    const pills = buildStatusPillsHTML(pl, isAct, false);
    return `
      <div class="glass-card rounded-2xl p-2.5 ${isAct ? 'ring-2 ring-emerald-500' : ''}">
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-xs font-black ${rank === 0 ? 'text-amber-500' : 'text-mute'} shrink-0">${rankMedals[rank] || `#${rank + 1}`}</span>
            <span class="w-5 h-5 rounded-lg flex items-center justify-center text-xs text-white shrink-0 shadow-sm" style="background:${pl.colorHex}" title="${mod.name}">${mod.icon}</span>
            <span class="text-xs font-black text-main truncate">${pl.name}</span>
            ${isMe ? '<span class="px-1 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 text-[9px] font-black shrink-0">你</span>' : ''}
            ${isAct ? '<span class="px-1 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 text-[9px] font-black shrink-0">行動</span>' : ''}
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <span class="text-sm font-black ${pl.obesity <= 20 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}">${Math.round(pl.obesity)}%</span>
            <button data-inspect-player="${pl.id}" title="查看 ${pl.name} 完整增減益明細"
              class="stat-inspectable px-1.5 py-0.5 rounded-lg bg-sub border bd-main text-[10px] font-black text-sub">📋</button>
          </div>
        </div>
        <div class="relative h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden my-1.5">
          <div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background:${pl.colorHex}"></div>
          <div class="absolute top-0 bottom-0 w-0.5 bg-emerald-500" style="left:10%" title="10% 勝利門檻"></div>
        </div>
        <div class="flex items-center justify-between text-[10.5px] font-bold text-sub">
          <span class="flex items-center gap-1">${hearts}${pLoss > 0 ? `<span class="text-emerald-600 dark:text-emerald-400 font-black">(-${pLoss}%/回)</span>` : ''}</span>
          <span class="flex items-center gap-1">
            <span class="status-tag-up">▲${bCnt}</span><span class="status-tag-down">▼${dCnt}</span>
            <span>${GameState.economyEnabled ? `🪙${pl.coins}・` : ''}📍#${pl.tile}・🃏${pl.cards.length}${pl.connected === false ? '・⚠️離線' : ''}</span>
          </span>
        </div>
        <div class="flex flex-wrap gap-1 mt-1.5">
          <span class="status-pill is-trait" data-pid="${pl.id}" data-ekey="talent" title="長按查看天賦詳情">${tal.icon} ${tal.name}</span>
          ${pills}
        </div>
      </div>`;
  }).join('');

  // Bottom Dock: Enhanced Profile + Clear Buff/Debuff Counter + Long-Press Status Strip!
  const tal = TALENTS.find(t => t.id === dockP.talent) || TALENTS[0];
  const mod = CHARACTER_MODELS.find(m => m.id === dockP.model) || CHARACTER_MODELS[0];
  const av = document.getElementById('dock-avatar');
  av.style.background = dockP.colorHex;
  av.textContent = mod.icon;
  av.title = `${mod.name}・${tal.name}（長按或點擊查看完整狀態報告）`;
  document.getElementById('dock-name').textContent = (isOnline && dockP.id === mySeat) ? `${dockP.name}(你)` : dockP.name;
  document.getElementById('dock-obesity').textContent = `${Math.round(dockP.obesity)}%`;
  document.getElementById('dock-health').textContent = `❤️${dockP.health}/5`;

  const coinChip = document.getElementById('dock-coins');
  if (coinChip) {
    coinChip.classList.toggle('hidden', !GameState.economyEnabled);
    coinChip.textContent = `🪙${dockP.coins}`;
  }

  const dockIsAct = dockP.id === activeP.id;
  const dockEffects = getPlayerStatusEffects(dockP, dockIsAct);
  const buffCnt = dockEffects.filter(e => e.polarity === 'buff').length;
  const debuffCnt = dockEffects.filter(e => e.polarity === 'debuff').length;
  const buffEl = document.getElementById('dock-buff-cnt');
  const debuffEl = document.getElementById('dock-debuff-cnt');
  if (buffEl) buffEl.textContent = `▲${buffCnt}`;
  if (debuffEl) debuffEl.textContent = `▼${debuffCnt}`;

  const dockPillsHtml = buildStatusPillsHTML(dockP, dockIsAct, true);
  const dockStatusEl = document.getElementById('dock-status');
  if (dockStatusEl) {
    dockStatusEl.innerHTML = dockPillsHtml + `<span class="text-[10px] font-bold text-mute px-1.5 whitespace-nowrap">💡長按看詳情</span>`;
  }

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
      let ht = null, hraf = null, held = false;
      const clearH = () => {
        clearTimeout(ht); cancelAnimationFrame(hraf);
        const ring = document.getElementById('hold-ring');
        if (ring) ring.style.display = 'none';
      };
      btn.addEventListener('pointerdown', (ev) => {
        held = false;
        const ring = document.getElementById('hold-ring');
        const circle = document.getElementById('hold-ring-circle');
        const t0 = performance.now();
        if (ring && circle) {
          ring.style.left = ev.clientX + 'px'; ring.style.top = ev.clientY + 'px';
          const animC = () => {
            const pct = Math.min(1, (performance.now() - t0) / 360);
            if (pct > 0.22) ring.style.display = 'block';
            circle.style.strokeDashoffset = 138 * (1 - pct);
            if (pct < 1) hraf = requestAnimationFrame(animC);
          };
          hraf = requestAnimationFrame(animC);
        }
        ht = setTimeout(() => {
          clearH();
          held = true;
          openInspector({
            icon: c.icon, type: `道具卡詳情・${c.type}`, title: c.name,
            chips: [{ text: c.chip, tone: c.tone }],
            body: c.desc, tip: `💡 戰術建議：${c.tip}`,
            onUse: !disabled ? () => { closeInspector(); useItemCard(dockP, idx); } : null
          });
        }, 370);
      });
      btn.addEventListener('pointerleave', clearH);
      btn.addEventListener('pointercancel', clearH);
      btn.addEventListener('pointerup', () => { clearH(); if (!held && !disabled) useItemCard(dockP, idx); });
      btn.addEventListener('contextmenu', (ev) => {
        ev.preventDefault(); clearH();
        openInspector({
          icon: c.icon, type: `道具卡詳情・${c.type}`, title: c.name,
          chips: [{ text: c.chip, tone: c.tone }],
          body: c.desc, tip: `💡 戰術建議：${c.tip}`,
          onUse: !disabled ? () => { closeInspector(); useItemCard(dockP, idx); } : null
        });
      });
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
    : options.length >= 5
      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mt-3'
      : options.length === 4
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
          <p class="text-xs font-bold text-sub leading-relaxed">倒數 2 回合或有人衝破 <b>35% 肥胖</b>時立即空降 <b>2 座黃金寶箱</b>！精準踩停立刻 <b>-9% 肥胖</b>、+1 健康、抽 1 卡（金幣模式 +5 🪙）。</p>
        </div>
        <div class="glass-card rounded-2xl p-3">
          <div class="font-black text-rose-600 dark:text-rose-400 mb-1">🧋 生活陷害 & 💉 偷換生理食鹽水</div>
          <p class="text-xs font-bold text-sub leading-relaxed">除了珍奶、提拉米蘇與宵夜放毒，還可用「💉 偷換生理食鹽水」直接清空打針敵人的剩餘藥效；也能開「🙅 禮貌婉拒轉送」反制！</p>
        </div>
        <div class="glass-card rounded-2xl p-3">
          <div class="font-black text-orange-600 dark:text-orange-400 mb-1">🔥 燃脂連擊 & 💊 瘦瘦針抑食效果</div>
          <p class="text-xs font-bold text-sub leading-relaxed">健康減重 2/3/4 連擊可額外 <b>-3% / -5% / -6%</b>（教練最高 <b>-7%</b>），健康 Lv4 享連擊護體；針劑藥效期美食門檻 -2！</p>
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
          <li><b>❤️ Lv1～Lv5 疊層紅利：</b>每回自動 <b>-1%/-3%/-4%/-5%/-7%</b>；Lv3 壓制停藥反彈＋過起點-5%＋步數×2；Lv4 美食免骰＋<b>🛡️連擊護體</b>；Lv5 主動減重×1.3 且<b>溢出+1❤️直接轉-4%肥胖</b>！</li>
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
        <p>2️⃣ <b>開局 2 卡＋長按看增減益</b>：每人開局即發放 <b>2 張道具卡</b>（大亨 3 張）！長按任一「▲ 增益 / ▼ 減益」狀態標籤、頭像、健康度、手牌或 3D 地塊，都能立刻檢視具體數值與解法！</p>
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
