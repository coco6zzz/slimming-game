/* =====================================================================================
   [MODULE 2] NetworkAdapter (純線上多人對戰 + 單機輪流 雙模同步層)
   - 無大螢幕/遙控器之分：所有玩家皆在同一個 3D 遊戲畫面即時對戰！
   - 支援三種角色：
     * LOCAL         : 單機輪流對戰（本機操作所有角色）
     * ONLINE_HOST   : 線上房主玩家（玩家 #1，同樣正常參戰並同步動畫與狀態給全房）
     * ONLINE_CLIENT : 線上參戰玩家（玩家 #2～#6，完整播放 3D 動畫並於自己回合直接操作）
   ===================================================================================== */
const NetworkAdapter = (() => {
  let mode = 'LOCAL'; // 'LOCAL' | 'ONLINE_HOST' | 'ONLINE_CLIENT'
  let socket = null;
  let roomCode = null;
  let mySeatId = null;
  let currentRoster = null;
  let serverAvailable = false;
  let activePromptHandler = null;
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
        banner.textContent = '💻 目前為離線單機開啟（部署 Node.js 伺服器後即可開啟線上多人對戰）';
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

  function createRoom() {
    if (!serverAvailable) {
      alert('目前未連上線上伺服器，請先啟動 npm start 或部署至 Render 後再建立線上房間！');
      return;
    }
    SoundFX.init();
    const name = (document.getElementById('online-nickname')?.value || '').trim() || '玩家 1';
    const sock = ensureSocket();
    sock.emit('room:create', { name, maxRounds: GameState.maxRounds }, (res) => {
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
    sock.emit('room:join', { code, name }, (res) => {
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
    if (socket && roomCode) {
      socket.emit('room:leave');
    }
    mode = 'LOCAL';
    roomCode = null;
    mySeatId = null;
    currentRoster = null;
    document.getElementById('online-entry-box')?.classList.remove('hidden');
    document.getElementById('online-waiting-box')?.classList.add('hidden');
    SoundFX.click();
  }

  function updateOnlineRounds(maxRounds) {
    if (mode === 'ONLINE_HOST' && socket && roomCode) {
      socket.emit('room:updateSettings', { code: roomCode, maxRounds });
    }
  }

  function startOnlineMatch() {
    if (mode !== 'ONLINE_HOST' || !socket || !roomCode) return;
    socket.emit('room:start', { code: roomCode }, (res) => {
      if (!res || !res.ok) {
        showLobbyError(res?.error || '無法開始對戰');
      }
    });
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
    const listEl = document.getElementById('wait-players-list');
    listEl.innerHTML = currentRoster.players.map(pl => {
      const isMe = pl.seatId === mySeatId;
      return `
        <div class="flex items-center justify-between gap-2 bg-sub border bd-main rounded-xl px-3 py-2 ${isMe ? 'ring-2 ring-emerald-500' : ''}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-3.5 h-3.5 rounded-full shrink-0" style="background:${pl.colorHex}"></span>
            <span class="text-xs font-black text-main truncate">${pl.name}</span>
            ${pl.isHost ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 text-[10px] font-black">👑房主</span>' : ''}
            ${isMe ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 text-[10px] font-black">⭐你</span>' : ''}
          </div>
          <span class="text-[11px] font-black ${pl.connected ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}">${pl.connected ? '● 已就緒' : '○ 斷線'}</span>
        </div>`;
    }).join('');

    const countEl = document.getElementById('wait-player-count');
    if (countEl) countEl.textContent = `${currentRoster.players.length} / 6 人`;

    const isHost = mode === 'ONLINE_HOST';
    document.getElementById('wait-host-controls')?.classList.toggle('hidden', !isHost);
    document.getElementById('wait-guest-notice')?.classList.toggle('hidden', isHost);

    const startBtn = document.getElementById('btn-start-online');
    if (startBtn) {
      startBtn.disabled = currentRoster.players.length < 2;
      startBtn.textContent = currentRoster.players.length < 2
        ? '⏳ 等待至少第 2 位玩家加入…'
        : `🚀 開始 ${currentRoster.players.length} 人線上對戰！`;
    }
  }

  function bindSocketEvents() {
    socket.on('room:roster', (roster) => {
      currentRoster = roster;
      if (GameState.phase === 'SETUP') {
        renderWaitingRoom();
      } else {
        // Update connection indicators if in match
        roster.players.forEach(rp => {
          const p = GameState.players[rp.seatId];
          if (p) p.connected = rp.connected;
        });
        updateHUD();
      }
    });

    socket.on('room:seatAssigned', ({ mySeatId: newSeat }) => {
      mySeatId = newSeat;
      if (GameState.phase === 'SETUP') renderWaitingRoom();
    });

    socket.on('room:started', ({ roster, maxRounds, isReconnect }) => {
      currentRoster = roster;
      GameState.maxRounds = maxRounds;
      startOnlineGameScene(roster.players, mode === 'ONLINE_HOST', isReconnect);
    });

    socket.on('room:closed', ({ reason }) => {
      alert(reason || '房間已關閉');
      location.reload();
    });

    // Host receives verified actions from remote players
    socket.on('player:action', (payload) => {
      if (mode !== 'ONLINE_HOST') return;
      handleHostReceiveAction(payload);
    });

    // Clients receive authoritative state snapshot
    socket.on('game:state', ({ snapshot }) => {
      if (mode !== 'ONLINE_CLIENT' || !snapshot) return;
      applySnapshotOnClient(snapshot);
    });

    // Clients receive live 3D FX & interactive modal events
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
      activeIdx: state.activeIdx,
      phase: state.phase,
      chestTile: state.chestTile,
      doubleStepActive: state.doubleStepActive,
      cardUsedThisTurn: state.cardUsedThisTurn,
      players: state.players.map(p => ({
        id: p.id,
        name: p.name,
        short: p.short,
        color: p.color,
        colorHex: p.colorHex,
        tile: p.tile,
        obesity: Math.round(p.obesity),
        health: p.health,
        combo: p.combo,
        dotTurns: p.dotTurns,
        dotAmount: p.dotAmount,
        dotName: p.dotName,
        reboundTurns: p.reboundTurns,
        weakTurns: p.weakTurns,
        weakActiveThisTurn: p.weakActiveThisTurn,
        blurredTurns: p.blurredTurns,
        stepMod: p.stepMod,
        sideEffectShield: p.sideEffectShield,
        foodShield: p.foodShield,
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
    if (!p) return;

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
    GameState.round = snap.round;
    GameState.maxRounds = snap.maxRounds;
    GameState.activeIdx = snap.activeIdx;
    GameState.phase = snap.phase;
    GameState.doubleStepActive = snap.doubleStepActive;
    GameState.cardUsedThisTurn = snap.cardUsedThisTurn;

    if (snap.chestTile !== GameState.chestTile && snap.chestTile >= 1 && tileCoords[snap.chestTile]) {
      GameState.chestTile = snap.chestTile;
      const cc = tileCoords[snap.chestTile];
      if (chestMesh) {
        chestMesh.position.set(cc.x, 0.38, cc.z);
        chestMesh.visible = true;
      }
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
          p.rig.root.position.set(tx, 0.18, tz);
        }
      }
    });

    updateHUD();
  }

  async function handleClientFX(fxType, payload) {
    if (fxType === 'die') {
      GameState.phase = 'ROLLING';
      await animate3DDie(payload.result, true);
    } else if (fxType === 'hop') {
      const p = GameState.players[payload.playerId];
      if (!p || !tileCoords[payload.toTile]) return;
      hoppingSet.add(p.id);
      const off = getPlayerOffsetOnTile(p.id);
      const toPos = new THREE.Vector3(tileCoords[payload.toTile].x + off.x, 0.18, tileCoords[payload.toTile].z + off.z);
      SoundFX.hop();
      await animateHop(p.rig.root, p.rig.root.position.clone(), toPos, payload.dur || 410, !!payload.spin);
      p.tile = payload.toTile;
      hoppingSet.delete(p.id);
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
    } else if (fxType === 'chest') {
      GameState.chestTile = payload.chestTile;
      const coord = tileCoords[payload.chestTile];
      if (coord && chestMesh) {
        chestMesh.position.set(coord.x, 0.38, coord.z);
        chestMesh.visible = true;
        spawn3DParticles(new THREE.Vector3(coord.x, 0.5, coord.z), 0xfde047, 22, 0.14);
        spawnShockwave(new THREE.Vector3(coord.x, 0.38, coord.z), 0xfbbf24);
      }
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

  /* ==================== HELPERS ==================== */
  function isOnline() { return mode !== 'LOCAL'; }
  function isHost()   { return mode === 'ONLINE_HOST'; }
  function isClient() { return mode === 'ONLINE_CLIENT'; }
  function canControl(playerId) {
    if (mode === 'LOCAL') return true;
    return mySeatId === playerId;
  }

  return {
    init,
    getMode: () => mode,
    getRoomCode: () => roomCode,
    getMySeatId: () => mySeatId,
    isOnline,
    isHost,
    isClient,
    canControl,
    createRoom,
    joinRoom,
    leaveRoom,
    updateOnlineRounds,
    startOnlineMatch,
    copyInviteLink,
    emitSnapshot,
    emitFX,
    sendAction,
    registerPromptHandler,
    clearPromptHandler
  };
})();
