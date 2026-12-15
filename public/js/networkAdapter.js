/* =====================================================================================
   [MODULE 2] NetworkAdapter (v2.0 純線上多人對戰 + 單機輪流 雙模同步層)
   - 支援：線上開房/加入、AI 電腦補位、角色天賦同步、金幣經濟與倒數計時設定、
           快捷表情廣播、雙黃金寶箱同步、手動雙人 PK、原班人馬再來一局
   ===================================================================================== */
const NetworkAdapter = (() => {
  let mode = 'LOCAL'; // 'LOCAL' | 'ONLINE_HOST' | 'ONLINE_CLIENT'
  let socket = null;
  let roomCode = null;
  let mySeatId = null;
  let currentRoster = null;
  let serverAvailable = false;
  let activePromptHandler = null;
  let mySelectedTalent = 'coach';
  let mySelectedModel = 'human';
  const hoppingSet = new Set();

  function loadSocketScript() {
    return new Promise((resolve) => {
      if (typeof io !== 'undefined') { resolve(true); return; }
      if (!location.protocol.startsWith('http')) { resolve(false); return; }
      const s = document.createElement('script');
      s.src = '/socket.io/socket.io.js';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  async function init() {
    serverAvailable = await loadSocketScript();
    const banner = document.getElementById('online-server-status');
    const urlRoom = new URLSearchParams(location.search).get('room');
    if (urlRoom) {
      const inp = document.getElementById('join-room-code');
      if (inp) inp.value = urlRoom.toUpperCase();
    }

    if (serverAvailable) {
      if (banner) {
        banner.textContent = '🟢 已連線至線上對戰伺服器，可建立房間或輸入房號加入！';
        banner.className = 'text-xs font-black text-emerald-600 dark:text-emerald-400';
      }
      switchLobbyTab('online');
    } else {
      if (banner) {
        banner.textContent = '💻 目前為離線單機模式（部署 Node.js 伺服器後即可開啟線上多人對戰）';
        banner.className = 'text-xs font-black text-amber-600 dark:text-amber-400';
      }
      switchLobbyTab('local');
    }
  }

  function ensureSocket() {
    if (!socket) {
      socket = io();
      bindSocketEvents();
    }
    return socket;
  }

  function setMyEntryTalent(talentId) {
    mySelectedTalent = talentId;
    document.querySelectorAll('.entry-talent-btn').forEach(b => {
      const act = b.dataset.tid === talentId;
      b.className = act
        ? 'entry-talent-btn btn-game p-2 rounded-xl border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-900/35 text-left'
        : 'entry-talent-btn btn-game p-2 rounded-xl glass-card border-2 border-transparent text-left';
    });
    if (mode !== 'LOCAL' && socket && roomCode && GameState.phase === 'SETUP') {
      socket.emit('room:setTalent', { code: roomCode, talent: talentId });
    }
    SoundFX.click();
  }

  function setMyEntryModel(modelId) {
    mySelectedModel = modelId;
    document.querySelectorAll('.entry-model-btn').forEach(b => {
      const act = b.dataset.mid === modelId;
      b.className = act
        ? 'entry-model-btn btn-game p-1.5 rounded-xl border-2 border-sky-500 bg-sky-50 dark:bg-sky-900/35 text-center'
        : 'entry-model-btn btn-game p-1.5 rounded-xl glass-card border-2 border-transparent text-center';
    });
    if (mode !== 'LOCAL' && socket && roomCode && GameState.phase === 'SETUP') {
      socket.emit('room:setModel', { code: roomCode, model: modelId });
    }
    SoundFX.click();
  }

  function createRoom() {
    if (!serverAvailable) {
      alert('目前未連上線上伺服器，請先啟動 npm start 或部署至 Render 後再建立線上房間！');
      return;
    }
    SoundFX.init();
    const name = (document.getElementById('online-nickname')?.value || '').trim() || '玩家 1';
    const sock = ensureSocket();
    sock.emit('room:create', {
      name,
      talent: mySelectedTalent,
      model: mySelectedModel,
      maxRounds: GameState.maxRounds,
      diceCount: GameState.diceCount,
      economyEnabled: GameState.economyEnabled,
      turnTimerSec: GameState.turnTimerSec
    }, (res) => {
      if (!res || !res.ok) {
        showLobbyError(res?.error || '建立房間失敗');
        return;
      }
      mode = 'ONLINE_HOST';
      roomCode = res.code;
      mySeatId = res.mySeatId;
      currentRoster = res.roster;
      SoundFX.good();
      renderWaitingRoom();
    });
  }

  function joinRoom() {
    if (!serverAvailable) {
      alert('目前未連上線上伺服器！');
      return;
    }
    SoundFX.init();
    const code = (document.getElementById('join-room-code')?.value || '').trim().toUpperCase();
    const name = (document.getElementById('online-nickname')?.value || '').trim();
    if (!code) {
      showLobbyError('請先輸入 4 碼房號！');
      return;
    }
    const sock = ensureSocket();
    sock.emit('room:join', { code, name, talent: mySelectedTalent, model: mySelectedModel }, (res) => {
      if (!res || !res.ok) {
        showLobbyError(res?.error || '加入房間失敗');
        return;
      }
      mode = 'ONLINE_CLIENT';
      roomCode = res.code;
      mySeatId = res.mySeatId;
      currentRoster = res.roster;
      SoundFX.good();
      if (!res.started) renderWaitingRoom();
    });
  }

  function leaveRoom() {
    if (socket && roomCode) socket.emit('room:leave');
    mode = 'LOCAL';
    roomCode = null;
    mySeatId = null;
    currentRoster = null;
    document.getElementById('online-entry-box')?.classList.remove('hidden');
    document.getElementById('online-waiting-box')?.classList.add('hidden');
    SoundFX.click();
  }

  function updateOnlineSettings() {
    if (mode === 'ONLINE_HOST' && socket && roomCode) {
      socket.emit('room:updateSettings', {
        code: roomCode,
        maxRounds: GameState.maxRounds,
        diceCount: GameState.diceCount,
        economyEnabled: GameState.economyEnabled,
        turnTimerSec: GameState.turnTimerSec
      });
    }
  }

  function addAIBot(aiStyle) {
    if (mode !== 'ONLINE_HOST' || !socket || !roomCode) return;
    socket.emit('room:addAI', { code: roomCode, aiStyle }, (res) => {
      if (res && !res.ok) showLobbyError(res.error);
      else SoundFX.click();
    });
  }

  function removeAIBot(seatId) {
    if (mode !== 'ONLINE_HOST' || !socket || !roomCode) return;
    socket.emit('room:removeAI', { code: roomCode, seatId });
    SoundFX.click();
  }

  function startOnlineMatch() {
    if (mode !== 'ONLINE_HOST' || !socket || !roomCode) return;
    socket.emit('room:start', { code: roomCode }, (res) => {
      if (!res || !res.ok) showLobbyError(res?.error || '無法開始對戰');
    });
  }

  function requestRematch() {
    if (mode === 'ONLINE_HOST' && socket && roomCode) {
      socket.emit('room:rematch', { code: roomCode });
      SoundFX.click();
    } else if (mode === 'LOCAL') {
      resetToLocalLobby();
    }
  }

  function sendEmote(emoteId) {
    if (mode === 'LOCAL') {
      const p = GameState.players[GameState.activeIdx];
      if (p) showPlayerEmoteBubble(p.id, emoteId);
      return;
    }
    if (socket && roomCode) {
      socket.emit('player:emote', { code: roomCode, emoteId });
    }
  }

  function copyInviteLink() {
    if (!roomCode) return;
    const url = `${location.origin}/?room=${roomCode}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        const btn = document.getElementById('btn-copy-link');
        if (btn) {
          btn.textContent = '✅ 已複製邀請連結！';
          setTimeout(() => { btn.textContent = '📋 複製邀請連結'; }, 1800);
        }
      });
    } else {
      prompt('複製此邀請連結給朋友：', url);
    }
    SoundFX.click();
  }

  function showLobbyError(msg) {
    const el = document.getElementById('online-error');
    if (!el) return;
    el.textContent = '⚠️ ' + msg;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 3500);
  }

  function renderWaitingRoom() {
    if (!currentRoster) return;
    document.getElementById('online-entry-box')?.classList.add('hidden');
    document.getElementById('online-waiting-box')?.classList.remove('hidden');

    document.getElementById('wait-room-code').textContent = currentRoster.code;
    const inviteUrl = `${location.origin}/?room=${currentRoster.code}`;
    const qr = document.getElementById('wait-qr-img');
    if (qr) qr.src = `https://api.qrserver.com/v1/create-qr-code/?size=144x144&data=${encodeURIComponent(inviteUrl)}`;

    document.getElementById('wait-rounds-val').textContent = currentRoster.maxRounds;
    const diceCnt = currentRoster.diceCount === 1 ? 1 : 2;
    const diceText = diceCnt === 2 ? '🎲🎲 雙骰快節奏' : '🎲 單骰經典';
    const ecoText = currentRoster.economyEnabled ? '🪙 金幣：開' : '🪙 金幣：關';
    const tmrText = currentRoster.turnTimerSec > 0 ? `⏱️ ${currentRoster.turnTimerSec}s` : '⏱️ 無限';
    const summaryEl = document.getElementById('wait-rules-summary');
    if (summaryEl) summaryEl.textContent = `${currentRoster.maxRounds} 回合・${diceText}・${ecoText}・${tmrText}`;

    document.querySelectorAll('.wait-dice-btn').forEach(b => {
      const act = Number(b.dataset.dc) === diceCnt;
      b.className = act
        ? 'wait-dice-btn btn-game px-2 py-1 rounded-lg bg-sky-500 text-white text-[11px] font-black'
        : 'wait-dice-btn btn-game px-2 py-1 rounded-lg glass-card text-sub text-[11px] font-black';
    });

    // Sync host settings controls
    const ecoBtn = document.getElementById('wait-btn-eco');
    if (ecoBtn) {
      ecoBtn.textContent = currentRoster.economyEnabled ? '🪙 金幣：開' : '🪙 金幣：關';
      ecoBtn.className = currentRoster.economyEnabled
        ? 'btn-game px-2.5 py-1 rounded-xl bg-amber-500 text-white text-xs font-black'
        : 'btn-game px-2.5 py-1 rounded-xl glass-card text-sub text-xs font-black';
    }
    document.querySelectorAll('.wait-tmr-btn').forEach(b => {
      const act = Number(b.dataset.tmr) === currentRoster.turnTimerSec;
      b.className = act
        ? 'wait-tmr-btn btn-game px-2 py-1 rounded-lg bg-emerald-500 text-white text-[11px] font-black'
        : 'wait-tmr-btn btn-game px-2 py-1 rounded-lg glass-card text-sub text-[11px] font-black';
    });

    const isHost = mode === 'ONLINE_HOST';
    const listEl = document.getElementById('wait-players-list');
    listEl.innerHTML = currentRoster.players.map(pl => {
      const isMe = !pl.isAI && pl.seatId === mySeatId;
      const tal = TALENTS.find(t => t.id === pl.talent) || TALENTS[0];
      const mod = CHARACTER_MODELS.find(m => m.id === pl.model) || CHARACTER_MODELS[0];
      return `
        <div class="flex items-center justify-between gap-2 bg-sub border bd-main rounded-xl px-2.5 py-2 ${isMe ? 'ring-2 ring-emerald-500' : ''}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-xl flex items-center justify-center text-base text-white shrink-0 shadow-sm" style="background:${pl.colorHex}" title="${mod.name}">${mod.icon}</span>
            <div class="min-w-0">
              <div class="flex items-center gap-1 flex-wrap">
                <span class="text-xs font-black text-main truncate">${pl.name}</span>
                ${pl.isHost ? '<span class="px-1 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 text-[9px] font-black">👑房主</span>' : ''}
                ${isMe ? '<span class="px-1 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 text-[9px] font-black">⭐你</span>' : ''}
              </div>
              <div class="text-[10px] font-bold text-sub truncate">${mod.name}・${tal.icon}${tal.name}</div>
            </div>
          </div>
          <div class="shrink-0 flex items-center gap-1">
            ${(isHost && pl.isAI)
              ? `<button onclick="NetworkAdapter.removeAIBot(${pl.seatId})" class="btn-game px-2 py-1 rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300 text-[10px] font-black">移除</button>`
              : `<span class="text-[10px] font-black ${pl.connected ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}">${pl.isAI ? '🤖AI' : (pl.connected ? '●就緒' : '○斷線')}</span>`
            }
          </div>
        </div>`;
    }).join('');

    // Render my 3D model & talent selectors inside waiting room so everyone can switch freely!
    const myPlayer = currentRoster.players.find(p => !p.isAI && p.seatId === mySeatId);
    const myMod = myPlayer ? (myPlayer.model || 'human') : mySelectedModel;
    const modWrap = document.getElementById('wait-my-model-grid');
    if (modWrap) {
      modWrap.innerHTML = CHARACTER_MODELS.map(m => {
        const act = m.id === myMod;
        return `
          <button onclick="NetworkAdapter.setMyEntryModel('${m.id}')" class="btn-game p-1.5 rounded-xl border-2 text-center ${act ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/35' : 'glass-card border-transparent'}" title="${m.desc}">
            <div class="text-xl leading-none">${m.icon}</div>
            <div class="text-[10px] font-black text-main mt-1 truncate">${m.name}</div>
          </button>`;
      }).join('');
    }
    const myTal = myPlayer ? myPlayer.talent : mySelectedTalent;
    const talWrap = document.getElementById('wait-my-talent-grid');
    if (talWrap) {
      talWrap.innerHTML = TALENTS.map(t => {
        const act = t.id === myTal;
        return `
          <button onclick="NetworkAdapter.setMyEntryTalent('${t.id}')" class="btn-game p-2 rounded-xl border-2 text-left ${act ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/35' : 'glass-card border-transparent'}">
            <div class="text-xs font-black text-main">${t.icon} ${t.name}</div>
            <div class="text-[10px] font-bold text-sub mt-0.5">${t.short}</div>
          </button>`;
      }).join('');
    }

    const countEl = document.getElementById('wait-player-count');
    if (countEl) countEl.textContent = `${currentRoster.players.length} / 6 人`;

    document.getElementById('wait-host-controls')?.classList.toggle('hidden', !isHost);
    document.getElementById('wait-guest-notice')?.classList.toggle('hidden', isHost);

    const startBtn = document.getElementById('btn-start-online');
    if (startBtn) {
      startBtn.disabled = currentRoster.players.length < 2;
      startBtn.textContent = currentRoster.players.length < 2
        ? '⏳ 等待第 2 位玩家加入（或先點上方加入 AI 補位）'
        : `🚀 開始 ${currentRoster.players.length} 人線上對戰！`;
    }
  }

  function bindSocketEvents() {
    socket.on('room:roster', (roster) => {
      currentRoster = roster;
      if (GameState.phase === 'SETUP') {
        renderWaitingRoom();
      } else {
        roster.players.forEach(rp => {
          const p = GameState.players[rp.seatId];
          if (p) p.connected = rp.connected;
        });
        updateHUD();
        // Host auto-takeover if the active guest just disconnected during their turn!
        if (mode === 'ONLINE_HOST' && GameState.phase === 'AWAITING_ACTION') {
          const curP = GameState.players[GameState.activeIdx];
          if (curP && !curP.isAI && curP.connected === false) {
            stopTurnTimer();
            addBattleLog(`🤖 【${curP.name}】中途斷線，由 AI 接手本回合！`, 'warn');
            AIEngine.executeTurn(curP, true);
          }
        }
      }
    });

    socket.on('room:seatAssigned', ({ mySeatId: newSeat }) => {
      mySeatId = newSeat;
      if (GameState.phase === 'SETUP') renderWaitingRoom();
    });

    socket.on('room:started', ({ roster, maxRounds, diceCount, economyEnabled, turnTimerSec, isReconnect }) => {
      currentRoster = roster;
      GameState.maxRounds = maxRounds;
      GameState.diceCount = Number(diceCount) === 1 ? 1 : 2;
      GameState.economyEnabled = Boolean(economyEnabled);
      GameState.turnTimerSec = Number(turnTimerSec) || 0;
      startOnlineGameScene(roster.players, mode === 'ONLINE_HOST', isReconnect);
    });

    socket.on('room:rematch', ({ roster }) => {
      currentRoster = roster;
      returnToOnlineWaitingRoom();
    });

    socket.on('room:closed', ({ reason }) => {
      alert(reason || '房主已關閉房間');
      if (typeof exitMatchToLobby === 'function' && GameState.phase !== 'SETUP') {
        mode = 'LOCAL'; roomCode = null; mySeatId = null; currentRoster = null;
        exitMatchToLobby();
      } else {
        leaveRoom();
      }
    });

    socket.on('game:emote', ({ playerId, emoteId }) => {
      showPlayerEmoteBubble(playerId, emoteId);
    });

    socket.on('player:action', (payload) => {
      if (mode !== 'ONLINE_HOST') return;
      handleHostReceiveAction(payload);
    });

    socket.on('game:state', ({ snapshot }) => {
      if (mode !== 'ONLINE_CLIENT' || !snapshot) return;
      applySnapshotOnClient(snapshot);
    });

    socket.on('game:fx', ({ fxType, payload }) => {
      if (mode !== 'ONLINE_CLIENT') return;
      handleClientFX(fxType, payload);
    });
  }

  /* ==================== HOST -> CLIENTS SYNC ==================== */
  function buildSnapshot(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      diceCount: state.diceCount || 2,
      activeIdx: state.activeIdx,
      phase: state.phase,
      chestTiles: [...state.chestTiles],
      economyEnabled: state.economyEnabled,
      turnTimerSec: state.turnTimerSec,
      timerRemaining: state.timerRemaining,
      doubleStepActive: state.doubleStepActive,
      cardUsedThisTurn: state.cardUsedThisTurn,
      players: state.players.map(p => ({
        id: p.id,
        name: p.name,
        short: p.short,
        color: p.color,
        colorHex: p.colorHex,
        talent: p.talent,
        model: p.model || 'human',
        isAI: p.isAI,
        aiStyle: p.aiStyle,
        tile: p.tile,
        obesity: Math.round(p.obesity),
        health: p.health,
        coins: p.coins,
        combo: p.combo,
        dotTurns: p.dotTurns,
        dotAmount: p.dotAmount,
        dotName: p.dotName,
        reboundTurns: p.reboundTurns,
        reboundGain: p.reboundGain || SharedGameConfig.REBOUND_NATURAL_GAIN,
        weakTurns: p.weakTurns,
        weakActiveThisTurn: p.weakActiveThisTurn,
        blurredTurns: p.blurredTurns,
        stepMod: p.stepMod,
        sideEffectShield: p.sideEffectShield,
        foodShield: p.foodShield,
        regiftShield: p.regiftShield,
        doubleStepUsed: p.doubleStepUsed,
        injectionsUsed: p.injectionsUsed,
        sideEffectsHit: p.sideEffectsHit,
        healthLossTotal: p.healthLossTotal,
        drugLossTotal: p.drugLossTotal,
        connected: p.connected !== false,
        cards: p.cards.map(c => ({ ...c }))
      }))
    };
  }

  function emitSnapshot(state) {
    if (mode === 'ONLINE_HOST' && socket && roomCode) {
      socket.emit('host:syncState', { code: roomCode, snapshot: buildSnapshot(state) });
    }
  }

  function emitFX(fxType, payload = {}) {
    if (mode === 'ONLINE_HOST' && socket && roomCode) {
      socket.emit('host:fx', { code: roomCode, fxType, payload });
    }
  }

  /* ==================== CLIENT -> HOST ACTIONS ==================== */
  function sendAction(actionType, data = {}) {
    if (mode === 'ONLINE_CLIENT' && socket && roomCode) {
      socket.emit('player:action', { code: roomCode, actionType, data });
    }
  }

  function registerPromptHandler(actorId, onAction) {
    activePromptHandler = { actorId, onAction };
  }

  function clearPromptHandler() {
    activePromptHandler = null;
  }

  function handleHostReceiveAction({ playerId, actionType, data }) {
    if (activePromptHandler && activePromptHandler.actorId === playerId) {
      activePromptHandler.onAction(actionType, data);
      return;
    }

    if (GameState.phase !== 'AWAITING_ACTION') return;
    if (playerId !== GameState.activeIdx) return;

    const p = GameState.players[GameState.activeIdx];
    if (!p || p.isAI) return;

    if (actionType === 'roll') {
      handleRollClick(true);
    } else if (actionType === 'toggleDoubleStep') {
      if (p.health >= 3 && !p.doubleStepUsed && !p.weakActiveThisTurn) {
        toggleDoubleStep(true);
      }
    } else if (actionType === 'useCard') {
      const idx = Number(data?.index);
      if (!GameState.cardUsedThisTurn && !p.weakActiveThisTurn && p.cards[idx]) {
        useItemCard(p, idx, true);
      }
    }
  }

  /* ==================== CLIENT STATE & FX REPLAY ==================== */
  function applySnapshotOnClient(snap) {
    if (GameState.phase === 'GAME_OVER' && snap.phase !== 'SETUP') return;
    GameState.round = snap.round;
    GameState.maxRounds = snap.maxRounds;
    if (typeof snap.diceCount !== 'undefined') {
      GameState.diceCount = Number(snap.diceCount) === 1 ? 1 : 2;
      updateBoardDiceVisibility();
    }
    GameState.activeIdx = snap.activeIdx;
    GameState.phase = snap.phase;
    GameState.economyEnabled = Boolean(snap.economyEnabled);
    GameState.turnTimerSec = Number(snap.turnTimerSec) || 0;
    GameState.timerRemaining = Number(snap.timerRemaining) || 0;
    GameState.doubleStepActive = snap.doubleStepActive;
    GameState.cardUsedThisTurn = snap.cardUsedThisTurn;

    if (Array.isArray(snap.chestTiles)) {
      syncChestMeshes(snap.chestTiles);
    }

    snap.players.forEach((sp, i) => {
      const p = GameState.players[i];
      if (!p) return;
      Object.assign(p, sp);
      if (!hoppingSet.has(p.id) && tileCoords[p.tile]) {
        const off = getPlayerOffsetOnTile(p.id);
        const tx = tileCoords[p.tile].x + off.x;
        const tz = tileCoords[p.tile].z + off.z;
        if (Math.hypot(p.rig.root.position.x - tx, p.rig.root.position.z - tz) > 0.25) {
          p.rig.root.position.set(tx, 0.38, tz);
        }
      }
    });

    updateHUD();
    renderTimerBadge(GameState.timerRemaining);
  }

  async function handleClientFX(fxType, payload) {
    if (fxType === 'die') {
      GameState.phase = 'ROLLING';
      await animate3DDie(payload.rolls || payload.result, true);
    } else if (fxType === 'diceStage') {
      FXOverlay.playDiceStage(payload, true);
    } else if (fxType === 'confetti') {
      FXOverlay.burstConfetti(payload, true);
    } else if (fxType === 'screenFlash') {
      FXOverlay.flashScreen(payload.color, payload.durMs, true);
    } else if (fxType === 'tilePulse') {
      pulseTile(payload.tileId, payload.colorHex, true);
    } else if (fxType === 'hop') {
      const p = GameState.players[payload.playerId];
      if (!p || !tileCoords[payload.toTile]) return;
      hoppingSet.add(p.id);
      const off = getPlayerOffsetOnTile(p.id);
      const toPos = new THREE.Vector3(tileCoords[payload.toTile].x + off.x, 0.38, tileCoords[payload.toTile].z + off.z);
      SoundFX.hop();
      await animateHop(p.rig.root, p.rig.root.position.clone(), toPos, payload.dur || 410, !!payload.spin);
      p.tile = payload.toTile;
      hoppingSet.delete(p.id);
    } else if (fxType === 'timer') {
      GameState.timerRemaining = payload.sec;
      renderTimerBadge(payload.sec);
    } else if (fxType === 'shake') {
      triggerCameraShake(payload.intensity || 0.35);
    } else if (fxType === 'broadcast') {
      showBroadcastBanner(payload.icon, payload.title, payload.sub, payload.borderColor, payload.ms, true);
    } else if (fxType === 'float') {
      const p = GameState.players[payload.playerId];
      if (p) spawn3DFloatSprite(p, payload.text, payload.color, true);
    } else if (fxType === 'particles') {
      const p = GameState.players[payload.playerId];
      if (p) {
        spawn3DParticles(p.rig.root.position, payload.colorHex, payload.count || 20, payload.speed || 0.11);
        if (payload.shockwave) spawnShockwave(p.rig.root.position, payload.colorHex);
      }
      if (payload.sfx && typeof SoundFX[payload.sfx] === 'function') SoundFX[payload.sfx]();
    } else if (fxType === 'beam') {
      const p = GameState.players[payload.playerId];
      if (p) spawnEnergyBeam(p, payload.colorHex || 0xa855f7, true);
      SoundFX.inject();
    } else if (fxType === 'projectile') {
      const from = GameState.players[payload.fromId];
      const to = GameState.players[payload.toId];
      if (from && to) spawnProjectileVFX(from, to, payload.colorHex, true);
    } else if (fxType === 'chests') {
      syncChestMeshes(payload.chestTiles || [], payload.highlightTile);
    } else if (fxType === 'log') {
      addBattleLog(payload.html, payload.tone, true);
    } else if (fxType === 'sfx') {
      if (payload.name && typeof SoundFX[payload.name] === 'function') SoundFX[payload.name]();
    } else if (fxType === 'modalChoice') {
      renderRemoteEventModal(payload);
    } else if (fxType === 'modalChoiceClose') {
      document.getElementById('event-modal').classList.add('hidden');
    } else if (fxType === 'diceCheck') {
      renderRemoteDiceCheckModal(payload);
    } else if (fxType === 'diceCheckResult') {
      showRemoteDiceCheckResult(payload);
    } else if (fxType === 'roulette') {
      spinRouletteWheel(payload.title, payload.segments, payload.chosenIndex, true);
    } else if (fxType === 'targeting') {
      startRemoteTargeting(payload);
    } else if (fxType === 'targetingClose') {
      endRemoteTargeting();
    } else if (fxType === 'gameOver') {
      showGameOverModalFromData(payload);
    }
  }

  function isOnline() { return mode !== 'LOCAL'; }
  function isHost()   { return mode === 'ONLINE_HOST'; }
  function isClient() { return mode === 'ONLINE_CLIENT'; }
  function canControl(playerId) {
    const p = GameState.players[playerId];
    if (p && p.isAI) return false;
    if (mode === 'LOCAL') return true;
    return mySeatId === playerId;
  }

  return {
    init,
    getMode: () => mode,
    getRoomCode: () => roomCode,
    getMySeatId: () => mySeatId,
    getRoster: () => currentRoster,
    getMyEntryTalent: () => mySelectedTalent,
    setMyEntryTalent,
    getMyEntryModel: () => mySelectedModel,
    setMyEntryModel,
    isOnline,
    isHost,
    isClient,
    canControl,
    createRoom,
    joinRoom,
    leaveRoom,
    updateOnlineSettings,
    addAIBot,
    removeAIBot,
    startOnlineMatch,
    requestRematch,
    sendEmote,
    copyInviteLink,
    renderWaitingRoom,
    emitSnapshot,
    emitFX,
    sendAction,
    registerPromptHandler,
    clearPromptHandler
  };
})();
