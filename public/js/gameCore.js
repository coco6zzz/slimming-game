/* =====================================================================================
   [MODULE 5] GameCoreFSM (v2.0 核心回合狀態機)
   - 包含：P0 平衡運算、4 大角色天賦、可開關金幣經濟、13 張道具卡（含反彈鏡/換位/偷牌）、
           雙方手動按骰 PK、最後 2 回合雙黃金寶箱逆轉期、回合倒數計時器、AI 驅動
   ===================================================================================== */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const activeAbortCallbacks = new Set();

function isSessionAlive(token) {
  return token === GameState.sessionToken && GameState.phase !== 'GAME_OVER' && GameState.phase !== 'SETUP';
}

function registerAbortable(fn) {
  activeAbortCallbacks.add(fn);
  return () => activeAbortCallbacks.delete(fn);
}

function abortAllActiveInteractions() {
  stopTurnTimer();
  NetworkAdapter.clearPromptHandler();
  // Run & clear all pending modal/dice/roulette/targeting abort hooks
  const cbs = [...activeAbortCallbacks];
  activeAbortCallbacks.clear();
  cbs.forEach(fn => { try { fn(); } catch (e) {} });

  if (GameState.targetResolve) {
    const r = GameState.targetResolve;
    GameState.targetResolve = null;
    try { r(null); } catch (e) {}
  }
  GameState.validTargetIds = [];
  GameState.players.forEach(p => {
    if (p.rig?.targetHalo) p.rig.targetHalo.visible = false;
    p.nameplateEl?.classList.remove('targetable');
  });

  ['event-modal', 'dice-check-modal', 'roulette-modal', 'inspector-modal', 'tutorial-modal', 'targeting-banner', 'overlap-picker', 'exit-confirm-modal'].forEach(id => {
    document.getElementById(id)?.classList.add('hidden');
  });
  document.getElementById('broadcast-banner')?.classList.remove('show');
  if (typeof FXOverlay !== 'undefined' && FXOverlay.abortDiceStage) FXOverlay.abortDiceStage();
  if (NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('modalChoiceClose');
    NetworkAdapter.emitFX('targetingClose');
  }
}

async function forceFinishMatchEarly() {
  if (NetworkAdapter.isClient()) return;
  if (!GameState.players.length || GameState.phase === 'SETUP') return;

  GameState.sessionToken++;
  abortAllActiveInteractions();
  GameState.phase = 'GAME_OVER';
  recordObesitySnapshot(`R${GameState.round}提早結束`);

  const ranked = [...GameState.players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  const champ = ranked[0];
  addBattleLog(`🏁 <b>本局提早結束並結算！</b>由【${champ.name}】以 ${Math.round(champ.obesity)}% 肥胖值暫居冠軍！`, 'warn');
  showGameOverModal(champ, `第 ${GameState.round}/${GameState.maxRounds} 回合提早結算，目前肥胖值最低（${Math.round(champ.obesity)}%，健康度 ${champ.health}/5）！`);
}

function exitMatchToLobby() {
  GameState.sessionToken++;
  abortAllActiveInteractions();
  GameState.phase = 'SETUP';
  GameState.lastGameOverPayload = null;
  document.getElementById('gameover-modal')?.classList.add('hidden');
  document.getElementById('btn-reopen-gameover')?.classList.add('hidden');
  document.getElementById('game-hud')?.classList.add('hidden');
  document.getElementById('dev-drawer')?.classList.add('hidden');
  document.getElementById('emote-popover')?.classList.add('hidden');
  closeRightDrawer();
  closeMobileMenu();

  // Clear 3D players & nameplates cleanly
  GameState.players.forEach(old => { if (old.rig?.root) scene.remove(old.rig.root); });
  GameState.players = [];
  const npLayer = document.getElementById('nameplates-layer');
  if (npLayer) npLayer.innerHTML = '';
  syncChestMeshes([]);

  if (NetworkAdapter.isOnline()) {
    NetworkAdapter.leaveRoom();
    document.getElementById('setup-modal')?.classList.remove('hidden');
    switchLobbyTab('online');
  } else {
    document.getElementById('setup-modal')?.classList.remove('hidden');
    switchLobbyTab('local');
    renderSetupTeams();
  }
  SoundFX.click();
}

let turnTimerHandle = null;
let turnTimerCallback = null;

function startTurnTimer(onExpire, customSec = null) {
  stopTurnTimer();
  const sec = customSec !== null ? customSec : GameState.turnTimerSec;
  if (!sec || sec <= 0 || NetworkAdapter.isClient()) {
    renderTimerBadge(0);
    return;
  }
  GameState.timerRemaining = sec;
  turnTimerCallback = onExpire;
  renderTimerBadge(sec);
  if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('timer', { sec });

  turnTimerHandle = setInterval(() => {
    // Pause timer locally if Tutorial modal is open in single-device mode
    if (!NetworkAdapter.isOnline() && !document.getElementById('tutorial-modal')?.classList.contains('hidden')) {
      return;
    }
    GameState.timerRemaining--;
    renderTimerBadge(GameState.timerRemaining);
    if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('timer', { sec: GameState.timerRemaining });
    if (GameState.timerRemaining <= 5 && GameState.timerRemaining > 0) SoundFX.urgentTick();
    if (GameState.timerRemaining <= 0) {
      const cb = turnTimerCallback;
      stopTurnTimer();
      if (typeof cb === 'function') cb();
    }
  }, 1000);
}

function stopTurnTimer() {
  if (turnTimerHandle) {
    clearInterval(turnTimerHandle);
    turnTimerHandle = null;
  }
  turnTimerCallback = null;
  GameState.timerRemaining = 0;
  renderTimerBadge(0);
  if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('timer', { sec: 0 });
}

function getMaxCards(p) {
  return p && p.talent === 'tycoon' ? 4 : 3;
}

function modifyStepMod(p, delta) {
  if (!p) return;
  p.stepMod = Math.max(-3, Math.min(4, (p.stepMod || 0) + delta));
}

function addCoins(p, delta, reason = '', silent = false) {
  if (!GameState.economyEnabled || !p) return;
  const before = p.coins || 0;
  p.coins = Math.max(0, before + delta);
  const diff = p.coins - before;
  if (diff !== 0 && !silent) {
    spawn3DFloatSprite(p, `${diff > 0 ? '+' : ''}${diff} 🪙 (${reason})`, diff > 0 ? '#facc15' : '#fb7185');
    addBattleLog(`🪙 【${p.name}】${reason}：金幣 ${before} → <b>${p.coins}</b>`, diff > 0 ? 'good' : 'warn');
  }
  updateHUD();
}

function canAfford(p, cost) {
  if (!GameState.economyEnabled || !cost || cost <= 0) return true;
  return (p.coins || 0) >= cost;
}

async function showBroadcastBanner(icon, title, sub, borderColor = '#10b981', ms = 1750, fromRemote = false) {
  const b = document.getElementById('broadcast-banner');
  document.getElementById('broadcast-card').style.borderColor = borderColor;
  document.getElementById('bc-icon').textContent = icon;
  document.getElementById('bc-title').textContent = title;
  document.getElementById('bc-sub').textContent = sub;
  SoundFX.broadcast();
  if (!fromRemote && NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('broadcast', { icon, title, sub, borderColor, ms });
  }
  b.classList.add('show');
  await sleep(ms);
  b.classList.remove('show');
  await sleep(220);
}

function addHealth(p, delta, reason = '') {
  const before = p.health;
  const rawNext = before + delta;
  const overflow = delta > 0 ? Math.max(0, rawNext - 5) : 0;
  p.health = Math.max(0, Math.min(5, rawNext));

  if (p.health !== before) {
    spawn3DFloatSprite(p, `${delta > 0 ? '+' : ''}${p.health - before} ❤️ (${reason})`, delta > 0 ? '#34d399' : '#fb7185');
    addBattleLog(`❤️ 【${p.name}】${reason}：健康度 ${before} → <b>${p.health}</b>`, delta > 0 ? 'good' : 'warn');
  }

  // v5.2 Lv5 Health Overflow Stacking Bonus: Every excess +1❤️ converts directly into -4% obesity!
  if (overflow > 0) {
    const perLoss = Math.abs(SharedGameConfig.HEALTH_OVERFLOW_LOSS || -4);
    const totalLoss = overflow * perLoss;
    const obBefore = Math.round(p.obesity);
    p.obesity = Math.max(0, p.obesity - totalLoss);
    p.healthLossTotal = (p.healthLossTotal || 0) + totalLoss;
    const obAfter = Math.round(p.obesity);
    spawn3DParticles(p.rig.root.position, 0x10b981, 22);
    spawnShockwave(p.rig.root.position, 0x34d399);
    if (NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('particles', { playerId: p.id, colorHex: 0x10b981, count: 22, shockwave: true, sfx: 'good' });
    }
    spawn3DFloatSprite(p, `💪 滿級健康溢出 -${totalLoss}%!`, '#34d399');
    addBattleLog(`💪 【${p.name}】健康已滿 Lv5，溢出的 +${overflow}❤️ 轉化為「肌力超載」：肥胖 ${obBefore}% → <b>${obAfter}%</b> (-${totalLoss}%)！`, 'good');
    triggerCharacterCelebrate(p, 1.2);
    SoundFX.good();
  }
  updateHUD();
}

function giveRandomCard(p, silent = false) {
  const limit = getMaxCards(p);
  if (p.cards.length >= limit) {
    if (!silent) addBattleLog(`🃏 【${p.name}】手牌已滿 (${limit}/${limit})，無法再抽卡`, 'info');
    return null;
  }
  const tpl = ITEM_CARDS[Math.floor(Math.random() * ITEM_CARDS.length)];
  const card = { ...tpl };
  p.cards.push(card);
  if (!silent) {
    spawn3DFloatSprite(p, `🃏 獲得 ${card.icon}${card.name}`, '#38bdf8');
    addBattleLog(`🃏 【${p.name}】獲得道具卡「${card.icon} ${card.name}」`, 'info');
  }
  updateHUD();
  return card;
}

async function applyObesityChange(player, delta, reason = '', source = 'other', opts = false) {
  const { isPassive = false, noCombo = false } = typeof opts === 'boolean' ? { isPassive: opts } : (opts || {});
  let finalDelta = delta;
  let comboBonus = 0;

  // v5.2: 4-Stack Fat-Burn Combo (-3/-5/-6, Coach -7) + Lv4+ Combo Shield (drops by 1 instead of zero!)
  if (finalDelta < 0 && !isPassive && !noCombo && source !== 'drug') {
    player.combo = (player.combo || 0) + 1;
    const c4Bonus = player.talent === 'coach'
      ? (SharedGameConfig.COACH_COMBO_4 || -7)
      : (SharedGameConfig.COMBO_BONUS_4 || -6);
    if (player.combo >= 4) comboBonus = c4Bonus;
    else if (player.combo === 3) comboBonus = SharedGameConfig.COMBO_BONUS_3 || -5;
    else if (player.combo === 2) comboBonus = SharedGameConfig.COMBO_BONUS_2 || -3;
    if (player.health >= 5) finalDelta = Math.round(finalDelta * (SharedGameConfig.LV5_HEALTH_MULTIPLIER || 1.3));
    finalDelta += comboBonus;
  } else if (finalDelta > 0 && !isPassive) {
    if (player.combo >= 2 && player.health >= 4) {
      player.combo = Math.max(1, player.combo - 1);
      spawn3DFloatSprite(player, `🛡️ 連擊護體! 保留x${player.combo}`, '#38bdf8');
      addBattleLog(`🛡️ 【${player.name}】健康度 ≥ 4 觸發「連擊護體」！燃脂連擊未歸零，僅降 1 層保留 <b>x${player.combo}</b>！`, 'info');
    } else if (player.combo >= 2) {
      spawn3DFloatSprite(player, '💔 燃脂連擊中斷!', '#f97316');
      addBattleLog(`💔 【${player.name}】變胖導致 🔥 燃脂連擊 x${player.combo} 中斷！`, 'warn');
      player.combo = 0;
    } else if (player.health < 4) {
      player.combo = 0;
    }
  }

  const before = Math.round(player.obesity);
  player.obesity = Math.max(0, Math.min(100, player.obesity + finalDelta));
  const after = Math.round(player.obesity);

  if (finalDelta < 0) {
    if (source === 'health') player.healthLossTotal += Math.abs(finalDelta);
    if (source === 'drug') player.drugLossTotal += Math.abs(finalDelta);
    const pColor = comboBonus ? 0xf59e0b : 0x10b981;
    spawn3DParticles(player.rig.root.position, pColor, comboBonus ? 28 : 22);
    spawnShockwave(player.rig.root.position, pColor);
    if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('particles', { playerId: player.id, colorHex: pColor, count: comboBonus ? 28 : 22, shockwave: true, sfx: 'good' });
    const comboTxt = comboBonus ? ` 🔥連擊${comboBonus}%` : '';
    spawn3DFloatSprite(player, `${finalDelta}% 肥胖 (${reason}${comboTxt})`, comboBonus ? '#fbbf24' : '#34d399');
    addBattleLog(`📉 【${player.name}】${reason}${comboTxt}：肥胖 ${before}% → <b>${after}%</b> (${finalDelta}%)`, 'good');
    triggerCharacterCelebrate(player, 1.45);
    if (comboBonus || Math.abs(finalDelta) >= 8) {
      FXOverlay.burstConfetti({ count: comboBonus ? 48 : 34, originX: 0.5, originY: 0.48, spread: 0.9 });
      FXOverlay.flashScreen('rgba(16, 185, 129, 0.28)', 360);
    }
    SoundFX.good();
  } else if (finalDelta > 0) {
    spawn3DParticles(player.rig.root.position, 0xf43f5e, 18);
    spawnShockwave(player.rig.root.position, 0xf43f5e);
    if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('particles', { playerId: player.id, colorHex: 0xf43f5e, count: 18, shockwave: true, sfx: 'bad' });
    spawn3DFloatSprite(player, `+${finalDelta}% 肥胖 (${reason})`, '#fb7185');
    addBattleLog(`📈 【${player.name}】${reason}：肥胖 ${before}% → <b>${after}%</b> (+${finalDelta}%)`, 'bad');
    if (finalDelta >= 5) FXOverlay.flashScreen('rgba(244, 63, 94, 0.26)', 340);
    SoundFX.bad();
  }
  updateHUD();
  await sleep(620);
}

async function runTurnPipeline() {
  const tok = GameState.sessionToken;
  stopTurnTimer();
  GameState.phase = 'TURN_START';
  GameState.doubleStepActive = false;
  GameState.cardUsedThisTurn = false;
  updateHUD();

  // Dual Golden Chests Sprint Mode! Triggers on Final 2 Rounds OR whenever any player drops <= 35% obesity!
  const dualThr = SharedGameConfig.DUAL_CHEST_OBESITY_TRIGGER || 35;
  const someoneNearWin = GameState.players.some(pl => pl.obesity <= dualThr);
  if (!GameState.finalSprintAnnounced && GameState.maxRounds >= 4 && ((GameState.activeIdx === 0 && GameState.round >= GameState.maxRounds - 1) || someoneNearWin)) {
    GameState.finalSprintAnnounced = true;
    const reasonSub = someoneNearWin
      ? `已有玩家衝破 ${dualThr}% 大關！場上立刻空降 2 座黃金寶箱開啟逆轉衝刺！`
      : '最後 2 回合！場上同時空降 2 座黃金寶箱！把握最後翻盤機會！';
    await showBroadcastBanner('🔥', '雙黃金寶箱・逆轉衝刺期啟動！', reasonSub, '#f59e0b', 2100);
    if (!isSessionAlive(tok)) return;
    addBattleLog(`🔥 <b>【雙黃金寶箱逆轉期】</b>${reasonSub}`, 'warn');
    spawnGoldenChest(-1, 2);
  }

  // Every 2 rounds global random event
  if (GameState.activeIdx === 0 && GameState.round >= 2 && GameState.round % 2 === 0) {
    await triggerRandomGlobalEvent();
    if (!isSessionAlive(tok) || await checkWinCondition()) return;
  }

  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  p.weakActiveThisTurn = false;
  await showBroadcastBanner('👉', `輪到【${p.name}】行動！`, `第 ${GameState.round}/${GameState.maxRounds} 回合・目前肥胖 ${Math.round(p.obesity)}%`, p.colorHex, 1250);
  if (!isSessionAlive(tok)) return;

  if (p.weakTurns > 0) {
    p.weakTurns--;
    p.weakActiveThisTurn = true;
    await showBroadcastBanner('🤮', `【${p.name}】處於噁心虛弱狀態！`, '本回合無法出牌・移動步數固定為 1 格・持續藥效降為 75%', '#f43f5e', 1700);
    if (!isSessionAlive(tok)) return;
    addBattleLog(`🤮 【${p.name}】噁心虛弱生效：本回禁卡、步數鎖定 1 格、持續藥效降為 75%！`, 'bad');
  }

  const passiveTable = SharedGameConfig.PASSIVE_HEALTH_LOSS || [0, 1, 3, 4, 5, 7];
  const passiveLoss = passiveTable[Math.min(5, Math.max(0, p.health || 0))] || 0;
  if (passiveLoss > 0) {
    await applyObesityChange(p, -passiveLoss, `健康 Lv${p.health} 基礎代謝`, 'health', true);
    if (!isSessionAlive(tok) || await checkWinCondition()) return;
  }

  if (p.dotTurns > 0) {
    const actualDot = p.weakActiveThisTurn ? Math.max(1, Math.round(p.dotAmount * 0.75)) : p.dotAmount;
    spawnEnergyBeam(p, 0xa855f7);
    SoundFX.inject();
    await applyObesityChange(p, -actualDot, p.weakActiveThisTurn ? `${p.dotName} 藥效(虛弱75%)` : `${p.dotName} 持續藥效`, 'drug', true);
    if (!isSessionAlive(tok)) return;
    p.dotTurns--;
    const rebThr = SharedGameConfig.REBOUND_SUPPRESS_HEALTH || 3;
    if (p.dotTurns === 0 && p.health < rebThr) {
      p.reboundTurns = Math.max(p.reboundTurns, 2);
      p.reboundGain = Math.max(p.reboundGain || 2, SharedGameConfig.REBOUND_NATURAL_GAIN);
      spawn3DFloatSprite(p, `⚠️ 停藥反彈期 (${p.reboundTurns}回)`, '#f97316');
      addBattleLog(`⚠️ 【${p.name}】藥效結束且健康度 < ${rebThr}，進入 ${p.reboundTurns} 回合「停藥反彈期」（每回 +${p.reboundGain}%）！`, 'warn');
    }
    if (await checkWinCondition()) return;
  } else if (p.reboundTurns > 0) {
    const rebThr = SharedGameConfig.REBOUND_SUPPRESS_HEALTH || 3;
    if (p.health < rebThr) {
      const rebAmt = p.reboundGain || SharedGameConfig.REBOUND_NATURAL_GAIN;
      await applyObesityChange(p, rebAmt, '停藥食慾反彈', 'other', true);
      if (!isSessionAlive(tok)) return;
    } else {
      addBattleLog(`🛡️ 【${p.name}】健康度 ≥ ${rebThr}，成功壓制本回合停藥自然反彈！`, 'good');
    }
    p.reboundTurns--;
    if (p.reboundTurns === 0) p.reboundGain = SharedGameConfig.REBOUND_NATURAL_GAIN;
  }

  GameState.phase = 'AWAITING_ACTION';
  updateHUD();
  NetworkAdapter.emitSnapshot(GameState);

  if (p.isAI) {
    AIEngine.executeTurn(p);
  } else if (NetworkAdapter.isHost() && p.connected === false) {
    addBattleLog(`🤖 【${p.name}】目前斷線，由 AI 暫時代打本回合！`, 'warn');
    AIEngine.executeTurn(p, true);
  } else {
    startTurnTimer(() => {
      if (isSessionAlive(tok) && GameState.phase === 'AWAITING_ACTION' && GameState.activeIdx === p.id) {
        addBattleLog(`⏰ 【${p.name}】思考逾時，系統自動代擲骰子！`, 'warn');
        handleRollClick(true);
      }
    });
  }
}

async function triggerRandomGlobalEvent() {
  if (GameState.globalEventQueue.length === 0) {
    GameState.globalEventQueue = [...GLOBAL_EVENTS].sort(() => Math.random() - 0.5);
  }
  const ev = GameState.globalEventQueue.pop();
  await showBroadcastBanner(ev.icon, ev.title, ev.sub, ev.color, 2000);
  await ev.run();
  updateHUD();
}

function toggleDoubleStep(fromRemote = false) {
  if (NetworkAdapter.isClient()) {
    if (GameState.phase === 'AWAITING_ACTION' && NetworkAdapter.canControl(GameState.activeIdx)) {
      SoundFX.click();
      NetworkAdapter.sendAction('toggleDoubleStep');
    }
    return;
  }
  if (!fromRemote && !NetworkAdapter.canControl(GameState.activeIdx)) return;
  GameState.doubleStepActive = !GameState.doubleStepActive;
  SoundFX.click();
  updateHUD();
}

async function useItemCard(p, idx, fromRemote = false, presetTarget = null) {
  if (NetworkAdapter.isClient()) {
    if (GameState.phase === 'AWAITING_ACTION' && NetworkAdapter.canControl(GameState.activeIdx) && !GameState.cardUsedThisTurn && !p.weakActiveThisTurn) {
      SoundFX.click();
      NetworkAdapter.sendAction('useCard', { index: idx });
    }
    return;
  }
  if (!fromRemote && !NetworkAdapter.canControl(p.id)) return;
  if (p.weakActiveThisTurn) {
    SoundFX.bad();
    await showBroadcastBanner('🤮', `【${p.name}】虛弱狀態中無法出牌`, '請直接擲骰子緩慢移動 1 格！', '#f43f5e', 1200);
    return;
  }
  const card = p.cards[idx];
  if (!card) return;
  let target = presetTarget;
  if (card.needTarget && !target) {
    stopTurnTimer();
    target = await selectTargetIn3D(p, `${card.icon} ${card.name}`, card.desc);
    if (!target) {
      if (!p.isAI) {
        startTurnTimer(() => {
          if (GameState.phase === 'AWAITING_ACTION' && GameState.activeIdx === p.id) handleRollClick(true);
        });
      }
      return;
    }
  }

  const tok = GameState.sessionToken;
  stopTurnTimer();
  p.cards.splice(idx, 1);
  GameState.cardUsedThisTurn = true;
  GameState.phase = 'TILE_EVENT';
  updateHUD();

  if (card.id === 'boba') {
    await spawnProjectileVFX(p, target, 0xf43f5e);
    if (target.regiftShield) {
      target.regiftShield = false;
      SoundFX.regift();
      FXOverlay.flashScreen('rgba(168, 85, 247, 0.32)', 400);
      await showBroadcastBanner('🙅', `【${target.name}】禮貌婉拒轉送！`, `「我在飲控，這杯珍奶請你喝！」【${p.name}】反喝 +6% 肥胖！`, '#a855f7');
      await spawnProjectileVFX(target, p, 0xc084fc);
      triggerCameraShake(0.3);
      await applyObesityChange(p, 6, '全糖珍奶被婉拒轉回');
    } else {
      await showBroadcastBanner('🧋', `【${p.name}】請【${target.name}】喝全糖珍奶！`, '目標 +6% 肥胖並中斷連擊！', '#f43f5e');
      triggerCameraShake(0.24);
      await applyObesityChange(target, 6, '被請喝全糖珍奶');
    }
  } else if (card.id === 'spam') {
    const victims = GameState.players.filter(o => o.id !== p.id && Math.min(Math.abs(o.tile - target.tile), 24 - Math.abs(o.tile - target.tile)) <= 2);
    await showBroadcastBanner('🍕', `【${p.name}】在宵夜群組放毒！`, `波及 ${victims.map(v => v.short).join('、')} 各 +4% 肥胖！`, '#f97316');
    await spawnProjectileVFX(p, target, 0xf97316);
    triggerCameraShake(0.24);
    for (const v of victims) {
      if (v.regiftShield) {
        v.regiftShield = false;
        SoundFX.regift();
        spawn3DFloatSprite(v, '🙅 已讀不回轉送!', '#c084fc');
        await spawnProjectileVFX(v, p, 0xc084fc);
        await applyObesityChange(p, 4, '群組放毒被反貼美食照');
      } else {
        await applyObesityChange(v, 4, '宵夜群組放毒');
      }
    }
  } else if (card.id === 'dessert') {
    await spawnProjectileVFX(p, target, 0xfb7185);
    if (target.regiftShield) {
      target.regiftShield = false;
      SoundFX.regift();
      FXOverlay.flashScreen('rgba(168, 85, 247, 0.32)', 400);
      await showBroadcastBanner('🙅', `【${target.name}】微笑把提拉米蘇推回去！`, `【${p.name}】只好自己吃掉：+4% 肥胖・下回步數 -1！`, '#a855f7');
      await spawnProjectileVFX(target, p, 0xc084fc);
      modifyStepMod(p, -1);
      await applyObesityChange(p, 4, '提拉米蘇被婉拒轉回');
    } else {
      modifyStepMod(target, -1);
      await showBroadcastBanner('🍰', `【${p.name}】硬塞提拉米蘇給【${target.name}】！`, '「吃一口不會胖啦！」目標 +4% 肥胖且吃飽犯睏下回步數 -1！', '#f43f5e');
      await applyObesityChange(target, 4, '被硬塞提拉米蘇');
    }
  } else if (card.id === 'bingewatch') {
    await spawnProjectileVFX(p, target, 0xf59e0b);
    if (target.regiftShield) {
      target.regiftShield = false;
      SoundFX.regift();
      FXOverlay.flashScreen('rgba(168, 85, 247, 0.32)', 400);
      await showBroadcastBanner('🙅', `【${target.name}】堅持早睡反推一部更長的神劇！`, `【${p.name}】自己熬夜追劇：水腫 +3%・下回步數 -2！`, '#a855f7');
      await spawnProjectileVFX(target, p, 0xc084fc);
      modifyStepMod(p, -2);
      await applyObesityChange(p, 3, '反被推坑熬夜追劇');
    } else {
      modifyStepMod(target, -2);
      await showBroadcastBanner('🛋️', `【${p.name}】推坑【${target.name}】熬夜追神劇！`, '沙發馬鈴薯發作：水腫 +3%・中斷連擊・下回步數 -2！', '#f59e0b');
      await applyObesityChange(target, 3, '熬夜追劇水腫');
    }
  } else if (card.id === 'remedy') {
    await spawnProjectileVFX(p, target, 0xa855f7);
    let victim = target;
    if (target.regiftShield) {
      target.regiftShield = false;
      SoundFX.regift();
      FXOverlay.flashScreen('rgba(168, 85, 247, 0.32)', 400);
      await showBroadcastBanner('🙅', `【${target.name}】禮貌婉拒網紅偏方！`, `反送給【${p.name}】自己開盲盒試吃！`, '#a855f7');
      await spawnProjectileVFX(target, p, 0xc084fc);
      victim = p;
    }
    const lucky = await runInteractiveDiceCheck(victim, {
      title: `【${victim.name}】試吃網紅業配偏方`, desc: '擲出 5～6 點 (33%) 虛驚一場無事發生；1～4 點 (67%) 拉肚子虛弱 1 回合！',
      threshold: 5, successText: '虛驚一場！純屬吃心酸 (0%)', failText: '狂拉肚子！下回虛弱限步1＋禁卡'
    });
    if (lucky) {
      await showBroadcastBanner('🧪', `【${victim.name}】偏方毫無效果！`, '純屬智商稅虛驚一場（0% 變化）', '#0ea5e9');
      addBattleLog(`🧪 【${victim.name}】試吃網紅偏方毫無反應，虛驚一場（0%）`, 'info');
      SoundFX.good(); await sleep(650);
    } else {
      victim.weakTurns = Math.max(victim.weakTurns, 1);
      await showBroadcastBanner('🚽', `【${victim.name}】喝到偏方狂拉肚子！`, '下回合進入虛弱狀態（禁卡＋限步 1 格）！', '#f43f5e');
      SoundFX.bad(); await sleep(800);
    }
  } else if (card.id === 'swapbento') {
    await spawnProjectileVFX(p, target, 0xf97316);
    let taker = p, victim = target;
    if (target.regiftShield) {
      target.regiftShield = false;
      SoundFX.regift();
      FXOverlay.flashScreen('rgba(168, 85, 247, 0.32)', 400);
      await showBroadcastBanner('🙅', `【${target.name}】抓包並把炸雞便當塞回去！`, `反過來拿走【${p.name}】的道具（無牌則 +3%）！`, '#a855f7');
      await spawnProjectileVFX(target, p, 0xc084fc);
      taker = target; victim = p;
    }
    if (victim.cards.length > 0) {
      const taken = victim.cards.splice(Math.floor(Math.random() * victim.cards.length), 1)[0];
      if (taker.cards.length < getMaxCards(taker)) taker.cards.push(taken);
      SoundFX.coin();
      await showBroadcastBanner('🍱', `【${taker.name}】換便當順手拿走道具！`, `獲得【${victim.name}】的「${taken.icon}${taken.name}」！`, '#f97316');
      addBattleLog(`🍱 【${taker.name}】換便當拿走了【${victim.name}】的「${taken.icon}${taken.name}」！`, 'warn');
    } else {
      await showBroadcastBanner('🍱', `【${victim.name}】沒手牌可換，只好把炸雞便當吃掉！`, '嘴饞 +3% 肥胖！', '#f43f5e');
      await applyObesityChange(victim, 3, '吃掉炸雞便當');
    }
  } else if (card.id === 'regift') {
    p.regiftShield = true;
    SoundFX.regift();
    await showBroadcastBanner('🙅', `【${p.name}】啟動「禮貌婉拒轉送」護罩！`, '下次遇到對手請珍奶／塞甜點／放毒將微笑轉送回去！', '#a855f7');
    addBattleLog(`🙅 【${p.name}】開啟了「禮貌婉拒轉送」護罩！`, 'info');
  } else if (card.id === 'spin') {
    await showBroadcastBanner('🚴', `【${p.name}】揪【${target.name}】上飛輪課！`, '雙方同時 -5% 肥胖 & +1 健康度！', '#10b981');
    await spawnProjectileVFX(p, target, 0x10b981);
    addHealth(p, 1, '飛輪結盟'); addHealth(target, 1, '飛輪結盟');
    await applyObesityChange(p, -5, '飛輪結盟', 'health');
    await applyObesityChange(target, -5, '飛輪結盟', 'health');
  } else if (card.id === 'checkup') {
    p.weakTurns = 0; p.blurredTurns = 0; p.reboundTurns = 0; p.sideEffectShield = true;
    await showBroadcastBanner('🩺', `【${p.name}】完成定期回診檢查！`, '清除所有異常・獲得副作用免疫盾！', '#0ea5e9');
    SoundFX.good();
  } else if (card.id === 'coffee') {
    await presentEventModal({
      icon: '☕', badge: '無糖黑咖啡・精準控步', title: '請選擇本回合步數微調方向',
      desc: '可加速搶黃金寶箱／診所，或慢走精準踩點／閃避美食陷阱！（移動至少 1 格）',
      options: [
        {
          icon: '⚡', label: '加速快走 (+2 步)',
          effects: [{ text: '👟 本回合步數 +2', tone: 'good' }],
          action: async () => {
            modifyStepMod(p, 2);
            await showBroadcastBanner('☕', `【${p.name}】喝黑咖啡加速前進！`, '本回合擲骰步數額外 +2！', '#0ea5e9');
            SoundFX.good();
          }
        },
        {
          icon: '🛑', label: '放慢腳步 (-2 步)',
          effects: [{ text: '👟 本回合步數 -2 (最少 1 格)', tone: 'info' }],
          action: async () => {
            modifyStepMod(p, -2);
            await showBroadcastBanner('☕', `【${p.name}】喝黑咖啡放慢步調！`, '本回合擲骰步數 -2（最少移動 1 格）！', '#0ea5e9');
            SoundFX.good();
          }
        }
      ]
    }, p);
  } else if (card.id === 'will') {
    p.foodShield = true;
    await showBroadcastBanner('🛡️', `【${p.name}】啟動防彈意志力！`, '下次踩到美食格免檢直接克制並 -3%！', '#10b981');
    SoundFX.good();
  } else if (card.id === 'mealrep') {
    await showBroadcastBanner('🥤', `【${p.name}】使用代餐救急包！`, '立即 -6% 肥胖！', '#10b981');
    await applyObesityChange(p, -6, '代餐救急包');
  } else if (card.id === 'water2k') {
    await showBroadcastBanner('💧', `【${p.name}】喝足 2000cc 白開水！`, '-3% 肥胖・+1 健康度！', '#10b981');
    addHealth(p, 1, '充足飲水'); await applyObesityChange(p, -3, '充足飲水', 'health', { noCombo: true });
  } else if (card.id === 'menu') {
    p.reboundTurns = 0; p.weakTurns = 0; if (p.stepMod < 0) p.stepMod = 0;
    await showBroadcastBanner('📋', `【${p.name}】營養師調整菜單！`, '+1 健康度・解除反彈、虛弱與減速！', '#a855f7');
    addHealth(p, 1, '調整菜單'); SoundFX.good();
  } else if (card.id === 'saline') {
    await spawnProjectileVFX(p, target, 0x06b6d4);
    let victim = target;
    if (target.regiftShield) {
      target.regiftShield = false;
      SoundFX.regift();
      FXOverlay.flashScreen('rgba(168, 85, 247, 0.32)', 400);
      await showBroadcastBanner('🙅', `【${target.name}】識破並把生理食鹽水換回去！`, `【${p.name}】自己的藥效被掉包（無藥效則喝能量飲 +5%）！`, '#a855f7');
      await spawnProjectileVFX(target, p, 0xc084fc);
      victim = p;
    }
    if (victim.dotTurns > 0) {
      const lostDrug = victim.dotName || '瘦瘦針';
      victim.dotTurns = 0; victim.dotAmount = 0;
      triggerCameraShake(0.28);
      await showBroadcastBanner('💉', `【${victim.name}】的「${lostDrug}」被掉包成生理食鹽水！`, '剩餘持續藥效全部失效，並嘴饞 +4% 肥胖！', '#0284c7');
      await applyObesityChange(victim, 4, '瘦瘦針被掉包成食鹽水');
    } else {
      await showBroadcastBanner('🥤', `【${victim.name}】沒在打針，被順手灌了一瓶含糖能量飲！`, '+5% 肥胖並中斷燃脂連擊！', '#f43f5e');
      await applyObesityChange(victim, 5, '被灌含糖能量飲');
    }
  } else if (card.id === 'hiitcard') {
    modifyStepMod(p, -1);
    await showBroadcastBanner('⚡', `【${p.name}】隨時開練 Tabata 高強度間歇！`, '-7% 肥胖・+1 健康度・下回腿軟步數 -1！', '#10b981');
    addHealth(p, 1, 'Tabata間歇');
    await applyObesityChange(p, -7, 'Tabata間歇衝刺', 'health');
  }

  if (!isSessionAlive(tok) || await checkWinCondition()) return;
  GameState.phase = 'AWAITING_ACTION';
  updateHUD();
  if (!p.isAI) {
    startTurnTimer(() => {
      if (GameState.phase === 'AWAITING_ACTION' && GameState.activeIdx === p.id) handleRollClick(true);
    });
  }
}

async function handleRollClick(fromRemote = false) {
  if (GameState.phase !== 'AWAITING_ACTION') return;
  if (NetworkAdapter.isClient()) {
    if (!NetworkAdapter.canControl(GameState.activeIdx)) return;
    const rollBtn = document.getElementById('btn-roll');
    if (rollBtn) { rollBtn.disabled = true; rollBtn.textContent = '🎲 送出擲骰…'; }
    SoundFX.click();
    NetworkAdapter.sendAction('roll');
    return;
  }
  if (!fromRemote && !NetworkAdapter.canControl(GameState.activeIdx)) return;

  const tok = GameState.sessionToken;
  stopTurnTimer();
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  GameState.phase = 'ROLLING';
  updateHUD();

  const diceCnt = GameState.diceCount === 1 ? 1 : 2;
  const rolls = [];
  for (let d = 0; d < diceCnt; d++) {
    rolls.push(GameState.devLockedDice > 0 ? GameState.devLockedDice : (Math.floor(Math.random() * 6) + 1));
  }
  const roll = rolls.reduce((a, b) => a + b, 0);

  let steps = roll;
  let modText = '';
  if (p.weakActiveThisTurn) {
    steps = 1;
    modText = '🤮 噁心虛弱・限走 1 格';
  } else {
    if (GameState.doubleStepActive) {
      steps *= 2; p.doubleStepUsed = true; GameState.doubleStepActive = false;
      modText = `⚡ 健康步數 ×2 ➜ 共走 ${steps} 格！`;
    }
    if (p.stepMod !== 0) {
      const m = p.stepMod;
      steps = Math.max(1, steps + m);
      p.stepMod = 0;
      modText = `${modText ? modText + '・' : ''}${m > 0 ? `☕ 步數 +${m}` : `🐢 步數 ${m}`} ➜ 走 ${steps} 格`;
    }
  }

  // Play 3D center die(s) launch + 3D CSS tumbling dice showcase simultaneously!
  await Promise.all([
    animate3DDie(rolls),
    FXOverlay.playDiceStage({ playerName: p.name, playerColor: p.colorHex, rolls, roll, steps, modifierText: modText })
  ]);
  if (!isSessionAlive(tok)) return;

  let backward = false;
  if (p.blurredTurns > 0) {
    p.blurredTurns--;
    if (Math.random() < 0.5) {
      backward = true;
      await showBroadcastBanner('😵', `【${p.name}】視力模糊走錯方向！`, `往後倒退 ${steps} 格！`, '#f59e0b', 1400);
    }
  }
  const rollLogTxt = rolls.length >= 2 ? `<b>${rolls[0]}+${rolls[1]}=${roll}</b>` : `<b>${roll}</b>`;
  if (!backward) addBattleLog(`🎲 【${p.name}】擲出 ${rollLogTxt} 點，實際移動 <b>${steps}</b> 格！`, 'info');

  // Dynamic brisk hop speed so 2-dice (2~12 steps) & x2 bursts feel energetic and snappy!
  const hopDur = steps <= 6 ? 275 : (steps <= 10 ? 210 : 155);
  const hopGap = steps <= 6 ? 45 : 22;

  GameState.phase = 'MOVING';
  for (let i = 0; i < steps; i++) {
    const next = backward ? (p.tile - 1 + 24) % 24 : (p.tile + 1) % 24;
    const off = getPlayerOffsetOnTile(p.id);
    const toPos = new THREE.Vector3(tileCoords[next].x + off.x, 0.38, tileCoords[next].z + off.z);
    SoundFX.hop();
    if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('hop', { playerId: p.id, toTile: next, dur: hopDur, spin: backward });
    await animateHop(p.rig.root, p.rig.root.position.clone(), toPos, hopDur, backward);
    if (!isSessionAlive(tok)) return;
    p.tile = next;
    pulseTile(next, null);

    if (!backward && next === 0 && i < steps - 1) {
      SoundFX.coin();
      giveRandomCard(p);
      addCoins(p, SharedGameConfig.ECONOMY.START_PASS_REWARD, '經過起點發薪');
      if (p.health >= 3) await applyObesityChange(p, SharedGameConfig.START_HEALTH_BONUS || -5, '經過健檢中心健康獎勵', 'health', true);
      else await showBroadcastBanner('🏥', `【${p.name}】經過年度健檢中心！`, GameState.economyEnabled ? '抽 1 張道具卡・發薪 +6 🪙！' : '抽 1 張道具卡！', '#10b981', 1050);
      if (await checkWinCondition()) return;
    }
    updateHUD();
    await sleep(hopGap);
  }

  await resolveFinalLanding(p);
}

async function resolveFinalLanding(p) {
  await sleep(160);
  const landedTileId = p.tile;

  // Final Landing Tile Spotlight Pulse!
  pulseTile(landedTileId, BOARD_TILES[landedTileId]?.color || 0x10b981);

  // Dual / Single Golden Chest check
  if (GameState.chestTiles.includes(landedTileId)) {
    SoundFX.victory();
    FXOverlay.burstConfetti({ count: 80, originX: 0.5, originY: 0.42, spread: 1.15 });
    FXOverlay.flashScreen('rgba(251, 191, 36, 0.34)', 450);
    triggerCameraShake(0.3);
    const chestLoss = Math.abs(SharedGameConfig.CHEST_OBESITY_LOSS || -9);
    const coinMsg = GameState.economyEnabled ? `・+${SharedGameConfig.ECONOMY.CHEST_REWARD} 🪙` : '';
    await showBroadcastBanner('🎁', `【${p.name}】精準停在 3D 黃金寶箱格！`, `-${chestLoss}% 肥胖・+1 健康度・+1 道具卡${coinMsg}！`, '#f59e0b', 1850);
    addHealth(p, 1, '黃金寶箱');
    giveRandomCard(p);
    addCoins(p, SharedGameConfig.ECONOMY.CHEST_REWARD, '黃金寶箱');
    await applyObesityChange(p, -chestLoss, '黃金寶箱大獎', 'health');
    if (await checkWinCondition()) return;
    spawnGoldenChest(landedTileId);
  }

  await resolveLandedTile(p, BOARD_TILES[landedTileId]);
}

function animate3DDie(rollsOrVal, fromRemote = false) {
  const rolls = Array.isArray(rollsOrVal) ? rollsOrVal : [Number(rollsOrVal) || 1];
  if (!fromRemote && NetworkAdapter.isHost()) NetworkAdapter.emitFX('die', { rolls, result: rolls[0] });
  return new Promise(resolve => {
    SoundFX.roll();
    const isDual = rolls.length >= 2 && dieMesh2;
    const start = performance.now(), dur = 980;
    const faceMap = { 1:[0,0,Math.PI/2], 2:[0,0,-Math.PI/2], 3:[0,0,0], 4:[Math.PI,0,0], 5:[-Math.PI/2,0,0], 6:[Math.PI/2,0,0] };
    const r1 = faceMap[rolls[0]] || [0,0,0];
    const r2 = faceMap[rolls[1]] || [0,0,0];
    const baseScale = GameState.diceCount !== 1 ? 0.88 : 1.0;
    const x1 = GameState.diceCount !== 1 ? -0.88 : 0;
    let bounced = false;

    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      let h = 0;
      if (t < 0.72) {
        h = Math.sin((t / 0.72) * Math.PI) * 3.8;
      } else {
        if (!bounced) {
          bounced = true;
          spawn3DParticles(new THREE.Vector3(0, 1.4, 0), 0xfacc15, isDual ? 26 : 18, 0.13);
          spawnShockwave(new THREE.Vector3(0, 0.8, 0), 0xfbbf24);
        }
        h = Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.85;
      }
      const sc = (t > 0.7 && t < 0.78 ? 1.12 : 1.0) * baseScale;
      const spreadX = isDual ? Math.sin(Math.min(1, t / 0.72) * Math.PI) * 0.65 : 0;

      dieMesh.position.set(x1 - spreadX, 1.72 + h, 0);
      dieMesh.scale.set(sc, (2 * baseScale) - sc, sc);
      dieMesh.rotation.set(
        r1[0] + (1 - ease) * Math.PI * 6,
        r1[1] + (1 - ease) * Math.PI * 5,
        r1[2] + (1 - ease) * Math.PI * 4
      );

      if (isDual && dieMesh2.visible) {
        const h2 = t < 0.76 ? Math.sin((t / 0.76) * Math.PI) * 4.1 : Math.sin(((t - 0.76) / 0.24) * Math.PI) * 0.75;
        dieMesh2.position.set(0.88 + spreadX, 1.72 + h2, 0);
        dieMesh2.scale.set(sc, (2 * baseScale) - sc, sc);
        dieMesh2.rotation.set(
          r2[0] - (1 - ease) * Math.PI * 5,
          r2[1] - (1 - ease) * Math.PI * 6,
          r2[2] + (1 - ease) * Math.PI * 4
        );
      }

      if (t < 1) requestAnimationFrame(step);
      else {
        dieMesh.position.set(x1, 1.72, 0);
        dieMesh.scale.setScalar(baseScale);
        dieMesh.rotation.set(...r1);
        if (isDual && dieMesh2.visible) {
          dieMesh2.position.set(0.88, 1.72, 0);
          dieMesh2.scale.setScalar(baseScale);
          dieMesh2.rotation.set(...r2);
        }
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}

function animateHop(obj, from, to, dur = 390, spin = false) {
  return new Promise(resolve => {
    const start = performance.now();
    const dx = to.x - from.x, dz = to.z - from.z;
    const targetYaw = (Math.hypot(dx, dz) > 0.05) ? Math.atan2(dx, dz) : obj.rotation.y;
    const owner = GameState.players.find(pl => pl.rig && pl.rig.root === obj);

    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      obj.position.lerpVectors(from, to, t);
      obj.position.y = from.y + Math.sin(t * Math.PI) * 1.28;
      obj.rotation.y = spin ? (targetYaw + t * Math.PI * 2) : targetYaw;

      // Playful squash & stretch (squash on launch/landing, stretch mid-air!)
      let sy = 1.0;
      if (t < 0.14) sy = 1 - (t / 0.14) * 0.14;
      else if (t < 0.84) sy = 1 + Math.sin(((t - 0.14) / 0.7) * Math.PI) * 0.16;
      else sy = 1 - Math.sin(((t - 0.84) / 0.16) * Math.PI) * 0.18;
      const sxz = 1 / Math.sqrt(sy);
      obj.scale.set(sxz, sy, sxz);

      if (owner && owner.rig.leftLeg && owner.rig.rightLeg) {
        const stride = Math.sin(t * Math.PI) * 0.72;
        owner.rig.leftLeg.rotation.x = stride;
        owner.rig.rightLeg.rotation.x = -stride;
      }

      if (t < 1) requestAnimationFrame(step);
      else {
        obj.position.copy(to);
        obj.scale.set(1, 1, 1);
        obj.rotation.y = targetYaw;
        if (owner && owner.rig.leftLeg && owner.rig.rightLeg) {
          owner.rig.leftLeg.rotation.x = 0;
          owner.rig.rightLeg.rotation.x = 0;
        }
        spawn3DParticles(to, 0xffffff, 5, 0.06);
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}

/* ==================== TILE OPTIONS (v5.0 STRENGTHENED & 4 SPECIALIZED CLINICS!) ==================== */
function getSportOptions(p, tile) {
  const coachExtra = p.talent === 'coach' ? 2 : 0;
  const paidCost = GameState.economyEnabled ? SharedGameConfig.ECONOMY.SPORT_PAID_COST : 0;
  const costChip = paidCost > 0 ? [{ text: `🪙 花費 ${paidCost} 幣`, tone: 'warn' }] : [];
  const freeChip = GameState.economyEnabled ? [{ text: '🪙 免費 (0 幣)', tone: 'info' }] : [];
  const coachNote = coachExtra ? ' (教練-2%)' : '';

  if (tile.variant === 'gym') {
    return [
      {
        icon: '🔥', label: '大重量深蹲硬舉', disabled: !canAfford(p, paidCost),
        effects: [...costChip, { text: `📉 -${9 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️ +1 健康・🦵下回-1步', tone: 'warn' }],
        action: async () => { if (paidCost) addCoins(p, -paidCost, tile.name, true); modifyStepMod(p, -1); await showBroadcastBanner('🏋️', `【${p.name}】完成大重量訓練！`, `-${9 + coachExtra}% 肥胖・+1 健康・下回 -1 步`, '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(9 + coachExtra), tile.name, 'health'); }
      },
      {
        icon: '💪', label: '核心增肌專班 (專屬)', disabled: !canAfford(p, paidCost),
        effects: [...costChip, { text: `📉 -${4 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️❤️ +2 健康・🦵下回-1步', tone: 'warn' }],
        action: async () => { if (paidCost) addCoins(p, -paidCost, '核心增肌', true); modifyStepMod(p, -1); await showBroadcastBanner('💪', `【${p.name}】專攻核心增肌！`, `-${4 + coachExtra}% 肥胖・+2 健康・鐵腿下回 -1 步`, '#10b981'); addHealth(p, 2, '核心增肌'); await applyObesityChange(p, -(4 + coachExtra), '核心增肌', 'health'); }
      },
      {
        icon: '🧘', label: '徒手伸展修復',
        effects: [...freeChip, { text: `📉 -${3 + coachExtra}% 肥胖`, tone: 'good' }, { text: '🩺 解除反彈期與減速', tone: 'info' }],
        action: async () => { p.reboundTurns = 0; if (p.stepMod < 0) p.stepMod = 0; await showBroadcastBanner('🧘', `【${p.name}】徒手修復恢復狀態`, `-${3 + coachExtra}% 肥胖・解除反彈與減速`, '#0ea5e9'); await applyObesityChange(p, -(3 + coachExtra), '筋膜放鬆', 'health'); }
      }
    ];
  }
  if (tile.variant === 'spin') {
    return [
      {
        icon: '🔥', label: '魔鬼衝刺飛輪', disabled: !canAfford(p, paidCost),
        effects: [...costChip, { text: `📉 -${9 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️ +1 健康・🦵下回-1步', tone: 'warn' }],
        action: async () => { if (paidCost) addCoins(p, -paidCost, tile.name, true); modifyStepMod(p, -1); await showBroadcastBanner('🚴', `【${p.name}】爆汗魔鬼飛輪！`, `-${9 + coachExtra}% 肥胖・+1 健康・下回 -1 步`, '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(9 + coachExtra), tile.name, 'health'); }
      },
      {
        icon: '🎵', label: '動感節奏有氧 (專屬)',
        effects: [...freeChip, { text: `📉 -${6 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️ +1 健康・⚡下回+1步', tone: 'info' }],
        action: async () => { modifyStepMod(p, 1); await showBroadcastBanner('🎵', `【${p.name}】節奏有氧超暢快！`, `-${6 + coachExtra}% 肥胖・+1 健康・下回步數 +1`, '#0ea5e9'); addHealth(p, 1, '節奏有氧'); await applyObesityChange(p, -(6 + coachExtra), '節奏有氧', 'health'); }
      },
      {
        icon: '🧘', label: '低強度舒緩踩踏',
        effects: [...freeChip, { text: `📉 -${3 + coachExtra}% 肥胖`, tone: 'good' }, { text: '🩺 解除虛弱與模糊', tone: 'info' }],
        action: async () => { p.weakTurns = 0; p.blurredTurns = 0; await showBroadcastBanner('🧘', `【${p.name}】舒緩踩踏清異常`, `-${3 + coachExtra}% 肥胖・解除虛弱與模糊`, '#0ea5e9'); await applyObesityChange(p, -(3 + coachExtra), '舒緩踩踏', 'health'); }
      }
    ];
  }
  if (tile.variant === 'swim') {
    return [
      {
        icon: '🔥', label: 'HIIT 燃脂循環', disabled: !canAfford(p, paidCost),
        effects: [...costChip, { text: `📉 -${9 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️ +1 健康・🦵下回-1步', tone: 'warn' }],
        action: async () => { if (paidCost) addCoins(p, -paidCost, tile.name, true); modifyStepMod(p, -1); await showBroadcastBanner('🔥', `【${p.name}】完成 HIIT 循環！`, `-${9 + coachExtra}% 肥胖・+1 健康・下回 -1 步`, '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(9 + coachExtra), tile.name, 'health'); }
      },
      {
        icon: '🏊', label: '全身自由式游泳 (專屬)',
        effects: [...freeChip, { text: `📉 -${7 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️ +1 健康・清虛弱/模糊', tone: 'info' }],
        action: async () => { p.weakTurns = 0; p.blurredTurns = 0; await showBroadcastBanner('🏊', `【${p.name}】暢快游泳全身燃脂！`, `-${7 + coachExtra}% 肥胖・+1 健康・清除虛弱與模糊`, '#0ea5e9'); addHealth(p, 1, '全身游泳'); await applyObesityChange(p, -(7 + coachExtra), '全身游泳', 'health'); }
      },
      {
        icon: '♨️', label: '水療復健池 (專屬)', disabled: !canAfford(p, paidCost),
        effects: [...costChip, { text: `📉 -${3 + coachExtra}% 肥胖`, tone: 'good' }, { text: '🩺 獲得副作用免疫盾', tone: 'purple' }],
        action: async () => { if (paidCost) addCoins(p, -paidCost, '水療復健', true); p.sideEffectShield = true; await showBroadcastBanner('♨️', `【${p.name}】水療復健強化防護！`, `-${3 + coachExtra}% 肥胖・獲得副作用免疫盾`, '#a855f7'); await applyObesityChange(p, -(3 + coachExtra), '水療復健', 'health'); }
      }
    ];
  }
  return [
    {
      icon: '🔥', label: '間歇衝刺跑',
      effects: [...freeChip, { text: `📉 -${8 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️ +1 健康・🦵下回-1步', tone: 'warn' }],
      action: async () => { modifyStepMod(p, -1); await showBroadcastBanner('🔥', `【${p.name}】河濱間歇衝刺！`, `-${8 + coachExtra}% 肥胖・+1 健康・下回 -1 步`, '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(8 + coachExtra), tile.name, 'health'); }
    },
    {
      icon: '🏃', label: '免費慢跑 30 分鐘',
      effects: [...freeChip, { text: `📉 -${6 + coachExtra}% 肥胖${coachNote}`, tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
      action: async () => { await showBroadcastBanner('🏃', `【${p.name}】穩定慢跑燃脂！`, `-${6 + coachExtra}% 肥胖・+1 健康度`, '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(6 + coachExtra), tile.name, 'health'); }
    },
    {
      icon: '🧘', label: '伸展收操拉筋',
      effects: [...freeChip, { text: `📉 -${3 + coachExtra}% 肥胖`, tone: 'good' }, { text: '🩺 解除減速與反彈', tone: 'info' }],
      action: async () => { p.reboundTurns = 0; if (p.stepMod < 0) p.stepMod = 0; await showBroadcastBanner('🧘', `【${p.name}】舒緩拉筋恢復狀態`, `-${3 + coachExtra}% 肥胖・解除負面減速`, '#0ea5e9'); await applyObesityChange(p, -(3 + coachExtra), '舒緩拉筋', 'health'); }
    }
  ];
}

function getVeggieOptions(p, tile) {
  const zenExtra = p.talent === 'zen' ? (SharedGameConfig.ZEN_VEGGIE_BONUS || 3) : 0;
  const zenNote = zenExtra ? ` (自律-${zenExtra}%)` : '';
  const paidCost = GameState.economyEnabled ? SharedGameConfig.ECONOMY.VEGGIE_PAID_COST : 0;
  const costChip = paidCost > 0 ? [{ text: `🪙 花費 ${paidCost} 幣`, tone: 'warn' }] : [];
  const freeChip = GameState.economyEnabled ? [{ text: '🪙 免費 (0 幣)', tone: 'info' }] : [];

  if (tile.variant === 'mom') {
    return [
      {
        icon: '🥦', label: '獨享滿滿愛心燙青菜',
        effects: [...freeChip, { text: `📉 -${7 + zenExtra}% 肥胖${zenNote}`, tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
        action: async () => { await showBroadcastBanner('🥦', `【${p.name}】吃光媽媽愛心燙青菜！`, `-${7 + zenExtra}% 肥胖・+1 健康度`, '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(7 + zenExtra), tile.name, 'health'); }
      },
      {
        icon: '🤝', label: '外帶分享給盟友 (3D選角)',
        effects: [...freeChip, { text: `📉 自己-${5 + zenExtra}% / 盟友-5%`, tone: 'good' }, { text: '❤️ 雙方各 +1 健康度', tone: 'info' }],
        action: async () => {
          const ally = p.isAI
            ? AIEngine.pickBestTarget(p, 'ally')
            : await selectTargetIn3D(p, '🥦 分享愛心燙青菜', '請點選場上一名玩家一起分享燙青菜，雙方雙贏！');
          if (ally) {
            await showBroadcastBanner('🤝', `【${p.name}】分享燙青菜給【${ally.name}】！`, `【${p.name}】-${5 + zenExtra}%・【${ally.name}】-5%・雙方各 +1 健康度！`, '#22c55e');
            await spawnProjectileVFX(p, ally, 0x22c55e);
            addHealth(p, 1, '愛心分享'); addHealth(ally, 1, '獲贈燙青菜');
            await applyObesityChange(p, -(5 + zenExtra), '愛心分享', 'health');
            await applyObesityChange(ally, -5, '獲贈燙青菜', 'health');
          } else {
            addHealth(p, 1, tile.name); await applyObesityChange(p, -(5 + zenExtra), tile.name, 'health');
          }
        }
      }
    ];
  }
  if (tile.variant === 'salad') {
    return [
      {
        icon: '🥬', label: '雙倍高纖燃脂沙拉', disabled: !canAfford(p, paidCost),
        effects: [...costChip, { text: `📉 -${7 + zenExtra}% 肥胖${zenNote}`, tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
        action: async () => { if (paidCost) addCoins(p, -paidCost, tile.name, true); await showBroadcastBanner('🥬', `【${p.name}】享用高纖沙拉吧！`, `-${7 + zenExtra}% 肥胖・+1 健康度`, '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(7 + zenExtra), tile.name, 'health'); }
      },
      {
        icon: '🍵', label: '腸胃舒緩調理盤 (專屬)',
        effects: [...freeChip, { text: `📉 -${4 + zenExtra}% 肥胖・+1❤️${zenNote}`, tone: 'good' }, { text: '🩺 徹底清除虛弱/模糊/反彈', tone: 'info' }],
        action: async () => { p.weakTurns = 0; p.blurredTurns = 0; p.reboundTurns = 0; await showBroadcastBanner('🍵', `【${p.name}】腸胃調理全身舒暢！`, `-${4 + zenExtra}% 肥胖・+1 健康・清除所有異常`, '#10b981'); addHealth(p, 1, '腸胃調理'); await applyObesityChange(p, -(4 + zenExtra), '腸胃調理', 'health'); }
      }
    ];
  }
  if (tile.variant === 'med') {
    return [
      {
        icon: '🥑', label: '地中海酪梨高纖餐', disabled: !canAfford(p, paidCost),
        effects: [...costChip, { text: `📉 -${7 + zenExtra}% 肥胖${zenNote}`, tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
        action: async () => { if (paidCost) addCoins(p, -paidCost, tile.name, true); await showBroadcastBanner('🥑', `【${p.name}】享用高纖地中海餐！`, `-${7 + zenExtra}% 肥胖・+1 健康度`, '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(7 + zenExtra), tile.name, 'health'); }
      },
      {
        icon: '🛡️', label: '飽足抗誘惑輕食 (專屬)',
        effects: [...freeChip, { text: `📉 -${4 + zenExtra}% 肥胖・+1❤️${zenNote}`, tone: 'good' }, { text: '🛡️ 獲得美食免疫護盾', tone: 'info' }],
        action: async () => { p.foodShield = true; await showBroadcastBanner('🛡️', `【${p.name}】飽足感滿滿不怕美食！`, `-${4 + zenExtra}% 肥胖・+1 健康・獲得美食免疫盾`, '#10b981'); addHealth(p, 1, '地中海輕食'); await applyObesityChange(p, -(4 + zenExtra), '地中海輕食', 'health'); }
      }
    ];
  }
  return [
    {
      icon: '🥗', label: '高蛋白水煮燃脂盒', disabled: !canAfford(p, paidCost),
      effects: [...costChip, { text: `📉 -${8 + zenExtra}% 肥胖${zenNote}`, tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
      action: async () => { if (paidCost) addCoins(p, -paidCost, tile.name, true); await showBroadcastBanner('🥗', `【${p.name}】享用高蛋白健康餐盒！`, `-${8 + zenExtra}% 肥胖・+1 健康度`, '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -(8 + zenExtra), tile.name, 'health'); }
    },
    {
      icon: '🍱', label: '均衡機能調理餐',
      effects: [...freeChip, { text: `📉 -${4 + zenExtra}% 肥胖・+1❤️${zenNote}`, tone: 'good' }, { text: '🩺 解除反彈期與減速', tone: 'info' }],
      action: async () => { p.reboundTurns = 0; if (p.stepMod < 0) p.stepMod = 0; await showBroadcastBanner('🍱', `【${p.name}】均衡飲食穩定代謝！`, `-${4 + zenExtra}% 肥胖・+1 健康・解除反彈與減速`, '#10b981'); addHealth(p, 1, '均衡調理'); await applyObesityChange(p, -(4 + zenExtra), '均衡調理', 'health'); }
    }
  ];
}

function getClinicOptions(p, tile) {
  const locked = p.dotTurns > 0;
  const isVIP = p.talent === 'vip';
  const vipExtra = isVIP ? (SharedGameConfig.VIP_INJECT_BONUS || 3) : 0;
  const vipNote = vipExtra ? ` (VIP-${vipExtra}%)` : '';
  const discount = isVIP ? SharedGameConfig.ECONOMY.VIP_CLINIC_DISCOUNT : 0;

  const cMild   = GameState.economyEnabled ? Math.max(1, SharedGameConfig.ECONOMY.CLINIC_COSTS.mild   - discount) : 0;
  const cWeekly = GameState.economyEnabled ? Math.max(1, SharedGameConfig.ECONOMY.CLINIC_COSTS.weekly - discount) : 0;
  const cStrong = GameState.economyEnabled ? Math.max(1, SharedGameConfig.ECONOMY.CLINIC_COSTS.strong - discount) : 0;
  const cSpec   = GameState.economyEnabled ? Math.max(2, 6 - discount) : 0;
  const cSafeWk = GameState.economyEnabled ? Math.max(3, 9 - discount) : 0;

  const rMildBloat  = isVIP ? 10 : 20;
  const rWeeklyNaus = isVIP ? 25 : 35;
  const rStrongNaus = isVIP ? 30 : 40;
  const rStrongBlur = isVIP ? 10 : 15;
  const rStrongSafe = 100 - rStrongNaus - rStrongBlur;

  // ALWAYS available 0-coin, never-locked Health Consultation option (Prevents ALL clinic soft-locks & supports pure-health play!)
  const freeConsultOption = {
    icon: '🩺', label: tile.variant === 'c1' ? '精密體脂檢測與衛教 (專屬)' : '免費衛教諮詢',
    effects: [
      ...(GameState.economyEnabled ? [{ text: '🪙 免費 (0 幣)', tone: 'info' }] : []),
      { text: tile.variant === 'c1' ? '❤️ +1 健康度・🃏 +1 道具卡' : '❤️ +1 健康度 (Lv5滿級轉-4%)', tone: 'good' },
      { text: '✅ 0% 副作用・永不鎖定', tone: 'info' }
    ],
    action: async () => {
      if (tile.variant === 'c1') {
        await showBroadcastBanner('🩺', `【${p.name}】完成精密體脂檢測！`, '+1 健康度・獲贈 1 張道具卡', '#10b981');
        addHealth(p, 1, '體脂檢測衛教');
        giveRandomCard(p);
      } else {
        await showBroadcastBanner('🩺', `【${p.name}】選擇醫師衛教諮詢！`, '+1 健康度・穩健累積代謝複利', '#10b981');
        addHealth(p, 1, '衛教諮詢');
      }
      SoundFX.good(); await sleep(650);
    }
  };

  // Bespoke specialty treatment on c2 / c3 / c4
  const specialtyList = [];
  if (tile.variant === 'c2') {
    const cryoLoss = (GameState.economyEnabled ? 10 : 8) + vipExtra;
    specialtyList.push({
      icon: '✨', label: '冷凍減脂體雕艙 (專屬)', disabled: !canAfford(p, cSpec),
      effects: [
        ...(cSpec ? [{ text: `🪙 花費 ${cSpec} 幣`, tone: 'warn' }] : []),
        { text: `📉 立即 -${cryoLoss}% 肥胖${vipNote}`, tone: 'info' },
        { text: '✅ 0% 腸胃副作用・🦵下回-1步', tone: 'good' }
      ],
      action: async () => {
        if (cSpec) addCoins(p, -cSpec, '冷凍體雕艙', true);
        modifyStepMod(p, -1);
        await showBroadcastBanner('✨', `【${p.name}】體驗冷凍減脂體雕艙！`, `立即 -${cryoLoss}% 肥胖・0% 腸胃副作用・術後水腫下回 -1 步`, '#0ea5e9');
        await applyObesityChange(p, -cryoLoss, '冷凍減脂體雕', 'drug');
      }
    });
  } else if (tile.variant === 'c3') {
    const cockLoss = (GameState.economyEnabled ? 12 : 10) + vipExtra;
    specialtyList.push({
      icon: '🧪', label: '雙效雞尾酒處方 (專屬)', disabled: !canAfford(p, cSpec),
      effects: [
        ...(cSpec ? [{ text: `🪙 花費 ${cSpec} 幣`, tone: 'warn' }] : []),
        { text: `📉 立即 -${cockLoss}% & +1❤️${vipNote}`, tone: 'good' },
        { text: '🩺 解除反彈與虛弱 (0%風險)', tone: 'info' }
      ],
      action: async () => {
        if (cSpec) addCoins(p, -cSpec, '雙效雞尾酒處方', true);
        p.reboundTurns = 0; p.weakTurns = 0; if (p.stepMod < 0) p.stepMod = 0;
        await showBroadcastBanner('🧪', `【${p.name}】接受專科雙效雞尾酒處方！`, `-${cockLoss}% 肥胖・+1 健康・解除反彈與虛弱！`, '#10b981');
        addHealth(p, 1, '雞尾酒營養處方');
        await applyObesityChange(p, -cockLoss, '雙效雞尾酒處方', 'drug');
      }
    });
  } else if (tile.variant === 'c4') {
    const safeTurns = GameState.economyEnabled ? 3 : 2;
    const safeInst = 5 + vipExtra;
    const totalSafeLoss = safeInst + safeTurns * 8;
    specialtyList.push({
      icon: '🛡️', label: '醫師監護安全療程 (專屬)', disabled: locked || !canAfford(p, cSafeWk),
      effects: [
        ...(cSafeWk ? [{ text: `🪙 花費 ${cSafeWk} 幣`, tone: 'warn' }] : []),
        { text: `📉 立即-${safeInst}% + ${safeTurns}回各-8% (共-${totalSafeLoss}%)`, tone: 'purple' },
        { text: '✅ 止吐護胃處方・0% 副作用！', tone: 'good' }
      ],
      action: async () => {
        if (cSafeWk) addCoins(p, -cSafeWk, '醫師監護療程', true);
        await handleInjection(p, {
          name: '監護長效針', instant: safeInst, dotTurns: safeTurns, dotAmt: 8,
          noSideEffect: true, reboundGain: 2
        });
      }
    });
  }

  const mildInst = 11 + vipExtra;
  const wkInst   = 5 + vipExtra;
  const wkTotal  = wkInst + 24;
  const strInst  = 16 + vipExtra;
  const strTotal = strInst + 18;

  return [
    freeConsultOption,
    ...specialtyList,
    {
      icon: '💉', label: '溫和日打型 (善纖達)', disabled: locked || !canAfford(p, cMild),
      effects: [
        ...(cMild ? [{ text: `🪙 花費 ${cMild} 幣`, tone: 'warn' }] : []),
        { text: `📉 立即 -${mildInst}% & 🛡️下回美食免檢${vipNote}`, tone: 'purple' },
        { text: `⚠️ ${rMildBloat}% 胃脹氣 (下回步數-1)`, tone: 'warn' }
      ],
      action: async () => {
        if (cMild) addCoins(p, -cMild, '溫和日打', true);
        await handleInjection(p, {
          name: '溫和日打', instant: mildInst, dotTurns: 0, dotAmt: 0, grantFoodShield: true,
          risk: [{ label: '安全過關', prob: 100 - rMildBloat, type: 'safe', color: '#10b981' }, { label: '輕微脹氣', prob: rMildBloat, type: 'bloat', color: '#f59e0b' }]
        });
      }
    },
    {
      icon: '🧬', label: '長效週打型 (GLP-1)', disabled: locked || !canAfford(p, cWeekly),
      effects: [
        ...(cWeekly ? [{ text: `🪙 花費 ${cWeekly} 幣`, tone: 'warn' }] : []),
        { text: `📉 立即-${wkInst}% + 3回各-8% (共-${wkTotal}%)`, tone: 'purple' },
        { text: `💊 抑食-2・🤮${rWeeklyNaus}%虛弱 (健康<3反彈)`, tone: 'bad' }
      ],
      action: async () => {
        if (cWeekly) addCoins(p, -cWeekly, '長效週打', true);
        await handleInjection(p, {
          name: '長效週打', instant: wkInst, dotTurns: 3, dotAmt: 8, reboundGain: 2,
          risk: [{ label: '安全過關', prob: 100 - rWeeklyNaus, type: 'safe', color: '#10b981' }, { label: '噁心虛弱', prob: rWeeklyNaus, type: 'nausea', color: '#f43f5e' }]
        });
      }
    },
    {
      icon: '⚡', label: '強效雙重型 (猛健樂)', disabled: locked || !canAfford(p, cStrong),
      effects: [
        ...(cStrong ? [{ text: `🪙 花費 ${cStrong} 幣`, tone: 'warn' }] : []),
        { text: `📉 立即-${strInst}% + 2回各-9% (共-${strTotal}%)`, tone: 'purple' },
        { text: `💊 抑食-2・🤮${rStrongNaus}%虛弱 / ${rStrongBlur}%模糊`, tone: 'bad' }
      ],
      action: async () => {
        if (cStrong) addCoins(p, -cStrong, '猛健樂', true);
        await handleInjection(p, {
          name: '猛健樂', instant: strInst, dotTurns: 2, dotAmt: 9, reboundGain: 3,
          risk: [{ label: '安全過關', prob: rStrongSafe, type: 'safe', color: '#10b981' }, { label: '噁心虛弱', prob: rStrongNaus, type: 'nausea', color: '#f43f5e' }, { label: '視力模糊', prob: rStrongBlur, type: 'blur', color: '#a855f7' }]
        });
      }
    }
  ];
}

async function resolveLandedTile(p, tile) {
  GameState.phase = 'TILE_EVENT';
  updateHUD();

  if (tile.type === 'start') {
    const startLoss = Math.abs(SharedGameConfig.START_HEALTH_BONUS || -5);
    const coinTxt = GameState.economyEnabled ? `・+${SharedGameConfig.ECONOMY.START_PASS_REWARD} 🪙` : '';
    await showBroadcastBanner('🏥', `【${p.name}】抵達年度健檢中心！`, (p.health >= 3 ? `抽 1 張道具卡・健康獎勵 -${startLoss}% 肥胖` : '獲得 1 張道具卡') + coinTxt, '#10b981');
    giveRandomCard(p);
    addCoins(p, SharedGameConfig.ECONOMY.START_PASS_REWARD, '健檢中心獎勵');
    if (p.health >= 3) await applyObesityChange(p, -startLoss, '健檢健康獎勵', 'health');
  } else if (tile.type === 'daily') {
    const coinTxt = GameState.economyEnabled ? `・+${SharedGameConfig.ECONOMY.DAILY_REWARD} 🪙` : '';
    await showBroadcastBanner(tile.icon, `【${p.name}】來到${tile.name}`, `平靜的一天，獲得 1 張互動道具卡${coinTxt}！`, '#64748b');
    giveRandomCard(p);
    addCoins(p, SharedGameConfig.ECONOMY.DAILY_REWARD, tile.name);
    SoundFX.good();
  } else if (tile.type === 'sport') {
    await presentEventModal({ icon: tile.icon, badge: '運動健身格', title: tile.name, desc: tile.desc, options: getSportOptions(p, tile) }, p);
  } else if (tile.type === 'veggie') {
    await presentEventModal({ icon: tile.icon, badge: '健康飲食格', title: tile.name, desc: tile.desc, options: getVeggieOptions(p, tile) }, p);
  } else if (tile.type === 'food') {
    const isRebounding = p.dotTurns === 0 && p.reboundTurns > 0;
    const reboundAdd = isRebounding ? 4 : 0;
    const totalGain = tile.gain + reboundAdd;
    const bingeCost = GameState.economyEnabled ? SharedGameConfig.ECONOMY.FOOD_BINGE_COST : 0;
    const canBinge = canAfford(p, bingeCost);
    if (p.foodShield) {
      p.foodShield = false;
      await showBroadcastBanner('🛡️', `【${p.name}】抑食／意志力護盾生效！`, `直接免疫「${tile.name}」並反過來 -3% 肥胖！`, '#10b981');
      await applyObesityChange(p, -3, '護盾克制美食', 'health', { noCombo: p.talent !== 'zen' });
    } else {
      const isZen = p.talent === 'zen';
      const zenBonus = isZen ? 1 : 0;
      const drugSuppress = p.dotTurns > 0 ? 2 : 0;
      const threshold = Math.min(6, Math.max(1, 4 - p.health - zenBonus - drugSuppress + (isRebounding ? 1 : 0)));
      const autoPass = threshold <= 1;
      const zenRewardTxt = isZen ? '🧘 自律達人 -3% 且疊加燃脂連擊！' : '🔥 0% 變化且保護連擊不斷';
      const passReason = drugSuppress > 0 ? '💊 瘦瘦針抑食生效，對高熱量完全沒胃口！' : '超強自律無視美食誘惑！';
      await presentEventModal({
        icon: tile.icon, badge: '美食誘惑格', title: tile.name,
        desc: isRebounding
          ? `⚠️ 處於停藥反彈期！克制門檻 +1，破功或爆吃額外 +4% 肥胖！`
          : (drugSuppress > 0 ? `💊 瘦瘦針藥效持續中（食慾抑制）：克制門檻自動 -2！` : tile.desc),
        options: [
          {
            icon: '🛡️', label: autoPass ? (drugSuppress > 0 ? '💊 針劑抑食無胃口 (必過)' : '超強自律免疫誘惑 (必過)') : '克制忍住不吃',
            effects: autoPass
              ? [{ text: drugSuppress > 0 ? '💊 藥效抑食／體質達標免擲骰必過！' : '✅ 健康度/天賦達標免擲骰必過！', tone: 'good' }, { text: zenRewardTxt, tone: 'info' }]
              : [{ text: `🎲 擲骰 ≥ ${threshold} 成功 (${isZen ? '自律-3%' : '0%保連擊'})`, tone: 'good' }, { text: `⚠️ 失敗破功 +${totalGain}%`, tone: 'bad' }],
            action: async () => {
              if (autoPass) {
                await showBroadcastBanner('🛡️', `【${p.name}】${passReason}`, isZen ? '免疫發胖並觸發 🧘 自律達人 -3% 肥胖！' : '免疫發胖（0%）並保護燃脂連擊不斷！', '#10b981');
                addBattleLog(`🛡️ 【${p.name}】直接免疫「${tile.name}」（免擲骰）！`, 'good');
                if (isZen) await applyObesityChange(p, -3, '自律克制美食', 'health', { noCombo: false });
                else { SoundFX.good(); await sleep(650); }
                return;
              }
              const ok = await runInteractiveDiceCheck(p, {
                title: `克制「${tile.name}」誘惑`,
                desc: `健康度 ${p.health}${isZen ? '＋自律達人' : ''}${drugSuppress ? '＋💊針劑抑食(-2)' : ''}${isRebounding ? '（反彈期+1）' : ''}，擲出 ${threshold}～6 點成功！`,
                threshold, successText: isZen ? '克制成功！自律達人 -3%' : '克制成功！免疫發胖 (0% 保連擊)', failText: `意志破功！+${totalGain}% 肥胖`
              });
              if (ok) {
                await showBroadcastBanner('💪', `【${p.name}】成功抵擋美食誘惑！`, isZen ? '克制成功並觸發 🧘 自律達人 -3% 肥胖！' : '免疫發胖（0%）並保護連擊不斷！', '#10b981');
                addBattleLog(`💪 【${p.name}】克制住「${tile.name}」誘惑！`, 'good');
                if (isZen) await applyObesityChange(p, -3, '自律克制美食', 'health', { noCombo: false });
                else { SoundFX.good(); await sleep(650); }
              } else {
                await showBroadcastBanner('🤤', `【${p.name}】破功狂嗑${tile.name}！`, `+${totalGain}% 肥胖`, '#f43f5e');
                await applyObesityChange(p, totalGain, `${tile.name}破功`);
              }
            }
          },
          {
            icon: tile.icon, label: canBinge ? '放棄掙扎大吃紓壓' : `荷包見底 (需 ${bingeCost} 🪙)`,
            disabled: !canBinge,
            effects: [
              ...(bingeCost > 0 ? [{ text: `🪙 花費 ${bingeCost} 幣`, tone: 'warn' }] : []),
              { text: `📈 +${totalGain}% 肥胖`, tone: 'bad' },
              { text: `🃏 獲得 ${tile.cards} 張道具卡`, tone: 'info' }
            ],
            action: async () => {
              if (bingeCost > 0) addCoins(p, -bingeCost, `爆吃${tile.name}`, true);
              await showBroadcastBanner(tile.icon, `【${p.name}】大吃${tile.name}換道具！`, `+${totalGain}% 肥胖・獲得 ${tile.cards} 張道具卡`, '#f97316');
              for (let k = 0; k < tile.cards; k++) giveRandomCard(p);
              await applyObesityChange(p, totalGain, `爆吃${tile.name}`);
            }
          }
        ]
      }, p);
    }
  } else if (tile.type === 'clinic') {
    const locked = p.dotTurns > 0;
    const isVIP = p.talent === 'vip';
    await presentEventModal({
      icon: '💉', badge: '醫療減重診所', title: tile.name,
      desc: locked
        ? `⚠️ 體內已有「${p.dotName}」藥效持續中，針劑類選項已鎖定（仍可使用本院專屬特色服務）！`
        : (isVIP ? '💎 醫美 VIP 天賦生效：療程額外 -3% 肥胖、副作用風險 -10%' + (GameState.economyEnabled ? '、費用 -2 🪙！' : '！') : tile.desc),
      options: getClinicOptions(p, tile)
    }, p);
  } else if (tile.type === 'fate') {
    const ev = FATE_EVENTS[Math.floor(Math.random() * FATE_EVENTS.length)];
    await triggerFateEvent(p, ev);
  }

  if (GameState.phase === 'SETUP' || await checkWinCondition()) return;
  await endTurnAndAdvance();
}

async function triggerFateEvent(p, ev) {
  if (ev.type === 'instant') await ev.action(p);
  else {
    await presentEventModal({
      icon: ev.icon, badge: '命運抉擇事件', title: ev.title, desc: ev.desc,
      options: ev.options.map(o => ({ icon: o.icon, label: o.label, effects: o.effects, action: () => o.action(p) }))
    }, p);
  }
}

async function handleInjection(p, cfg) {
  p.injectionsUsed++;
  spawnEnergyBeam(p, 0xa855f7);
  SoundFX.inject();
  if (cfg.grantFoodShield) {
    p.foodShield = true;
  }
  if (cfg.instant > 0) {
    await applyObesityChange(p, -cfg.instant, `施打${cfg.name}`, 'drug');
    if (await checkWinCondition()) return;
  }
  if (cfg.dotTurns > 0) {
    p.dotTurns = cfg.dotTurns;
    p.dotAmount = cfg.dotAmt;
    p.dotName = cfg.name;
    p.reboundGain = cfg.reboundGain || SharedGameConfig.REBOUND_NATURAL_GAIN;
    addBattleLog(`💉 【${p.name}】施打 ${cfg.name}，接下來 ${cfg.dotTurns} 回合每回自動 -${cfg.dotAmt}%（藥效期美食門檻 -2）！`, 'info');
  } else if (cfg.grantFoodShield) {
    addBattleLog(`💉 【${p.name}】施打 ${cfg.name}，獲得「🛡️ 下回美食免檢護盾」！`, 'info');
  }

  if (cfg.noSideEffect) {
    await showBroadcastBanner('🛡️', `【${p.name}】止吐護胃處方生效！`, '醫師全程監護・0% 副作用安心瘦身！', '#10b981');
    updateHUD();
    return;
  }
  if (p.sideEffectShield) {
    p.sideEffectShield = false;
    await showBroadcastBanner('🩺', `【${p.name}】回診護盾生效！`, '完全免疫本次針劑副作用！', '#0ea5e9');
    updateHUD();
    return;
  }
  const outcome = await spinRouletteWheel(`${cfg.name}・副作用檢定`, cfg.risk);
  if (outcome.type === 'safe') {
    await showBroadcastBanner('✅', `【${p.name}】安全過關！`, '未出現明顯副作用', '#10b981');
  } else if (outcome.type === 'bloat') {
    modifyStepMod(p, -1); p.sideEffectsHit++;
    await showBroadcastBanner('😣', `【${p.name}】輕微胃脹氣！`, '下回合移動步數 -1', '#f59e0b');
  } else if (outcome.type === 'nausea') {
    p.weakTurns = Math.max(p.weakTurns, 1); p.sideEffectsHit++;
    triggerCameraShake(0.35);
    if (p.health === 0) {
      p.reboundTurns = Math.max(p.reboundTurns, 3);
      p.reboundGain = Math.max(p.reboundGain || 2, cfg.reboundGain || 2);
      await showBroadcastBanner('🤮', `【${p.name}】噁心虛弱 ＋ 0 健康代謝疲勞！`, '下回禁卡限步1・藥效75%・停藥反彈期延長為 3 回合！', '#f43f5e', 2000);
      addBattleLog(`⚠️ 【${p.name}】健康度為 0 卻中副作用，觸發「代謝疲勞」（反彈期延長為 3 回合）！`, 'bad');
    } else {
      p.health = Math.max(0, p.health - 1);
      await showBroadcastBanner('🤮', `【${p.name}】觸發噁心虛弱副作用！`, '下回禁卡・步數鎖定 1 格・藥效75%・健康度 -1', '#f43f5e', 1800);
    }
  } else if (outcome.type === 'blur') {
    p.blurredTurns = 2; p.sideEffectsHit++;
    triggerCameraShake(0.35);
    if (p.health === 0) {
      p.reboundTurns = Math.max(p.reboundTurns, 3);
      p.reboundGain = Math.max(p.reboundGain || 2, cfg.reboundGain || 2);
    }
    await showBroadcastBanner('😵', `【${p.name}】觸發視力模糊警訊！`, '連續 2 回合有 50% 機率走反方向！', '#a855f7');
  }
  updateHUD();
}

function recordObesitySnapshot(label) {
  if (!GameState.players.length) return;
  if (!Array.isArray(GameState.historyLabels)) GameState.historyLabels = ['開局'];
  GameState.historyLabels.push(label);
  GameState.players.forEach(pl => {
    if (!Array.isArray(pl.obesityHistory)) pl.obesityHistory = [SharedGameConfig.INITIAL_OBESITY];
    pl.obesityHistory.push(Math.round(pl.obesity));
  });
}

async function checkWinCondition() {
  if (GameState.phase === 'GAME_OVER') return true;
  const winners = GameState.players
    .filter(p => p.obesity <= SharedGameConfig.WIN_OBESITY)
    .sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  if (winners.length > 0) {
    stopTurnTimer();
    GameState.phase = 'GAME_OVER';
    recordObesitySnapshot(`R${GameState.round}達標`);
    const champ = winners[0];
    await showBroadcastBanner('🏆', `【${champ.name}】率先達成 ≤ ${SharedGameConfig.WIN_OBESITY}% 瘦身目標！`, '恭喜奪得本局冠軍！', champ.colorHex, 2100);
    showGameOverModal(champ, `率先將肥胖值降至 ${Math.round(champ.obesity)}%（達標門檻 ≤ ${SharedGameConfig.WIN_OBESITY}%）！`);
    return true;
  }
  return false;
}

async function endTurnAndAdvance() {
  const tok = GameState.sessionToken;
  stopTurnTimer();
  if (!isSessionAlive(tok)) return;
  if (await checkWinCondition()) return;

  const nextIdx = GameState.activeIdx + 1;
  if (nextIdx >= GameState.players.length) {
    // Full round completed -> record every player's obesity for the settlement curve!
    recordObesitySnapshot(`R${GameState.round}`);
    if (GameState.round >= GameState.maxRounds) {
      GameState.phase = 'GAME_OVER';
      const ranked = [...GameState.players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
      const champ = ranked[0];
      await showBroadcastBanner('🏁', `全部 ${GameState.maxRounds} 回合結束！`, `由【${champ.name}】以 ${Math.round(champ.obesity)}% 肥胖值奪冠！`, champ.colorHex, 2100);
      showGameOverModal(champ, `完成全部 ${GameState.maxRounds} 回合，最終肥胖值最低（${Math.round(champ.obesity)}%，健康度 ${champ.health}/5）！`);
      return;
    }
    GameState.round += 1;
    GameState.activeIdx = 0;
    addBattleLog(`🔔 <b>第 ${GameState.round - 1} 回合全員結束！</b>進入第 <b>${GameState.round}/${GameState.maxRounds}</b> 回合！`, 'info');
    await showBroadcastBanner('🔔', `第 ${GameState.round - 1} 回合結束！`, `即將進入第 ${GameState.round}/${GameState.maxRounds} 回合`, '#0ea5e9', 1300);
  } else {
    GameState.activeIdx = nextIdx;
  }

  updateHUD();
  await sleep(240);
  if (!isSessionAlive(tok)) return;
  runTurnPipeline();
}
