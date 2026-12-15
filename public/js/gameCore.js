/* =====================================================================================
   [MODULE 5] GameCoreFSM (核心回合狀態機、P0 平衡運算、道具與地塊結算)
   ===================================================================================== */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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
  p.health = Math.max(0, Math.min(5, p.health + delta));
  if (p.health !== before) {
    spawn3DFloatSprite(p, `${delta > 0 ? '+' : ''}${p.health - before} ❤️ (${reason})`, delta > 0 ? '#34d399' : '#fb7185');
    addBattleLog(`❤️ 【${p.name}】${reason}：健康度 ${before} → <b>${p.health}</b>`, delta > 0 ? 'good' : 'warn');
  }
  updateHUD();
}

function giveRandomCard(p, silent = false) {
  if (p.cards.length >= 3) {
    if (!silent) addBattleLog(`🃏 【${p.name}】手牌已滿 (3/3)，無法再抽卡`, 'info');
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

// P0-1: Combo capped at -3%, Lv5 multiplier calibrated to 1.25x, supports noCombo flag
async function applyObesityChange(player, delta, reason = '', source = 'other', opts = false) {
  const { isPassive = false, noCombo = false } = typeof opts === 'boolean' ? { isPassive: opts } : (opts || {});
  let finalDelta = delta;
  let comboBonus = 0;

  if (finalDelta < 0 && !isPassive && !noCombo) {
    player.combo = (player.combo || 0) + 1;
    if (player.combo >= 3) comboBonus = SharedGameConfig.COMBO_BONUS_MAX; // -3%
    else if (player.combo === 2) comboBonus = SharedGameConfig.COMBO_BONUS_2; // -2%
    if (player.health >= 5) finalDelta = Math.round(finalDelta * SharedGameConfig.LV5_HEALTH_MULTIPLIER); // 1.25x
    finalDelta += comboBonus;
  } else if (finalDelta > 0 && !isPassive) {
    if (player.combo >= 2) {
      spawn3DFloatSprite(player, '💔 燃脂連擊中斷!', '#f97316');
      addBattleLog(`💔 【${player.name}】變胖導致 🔥 燃脂連擊 x${player.combo} 中斷！`, 'warn');
    }
    player.combo = 0;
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
    SoundFX.good();
  } else if (finalDelta > 0) {
    spawn3DParticles(player.rig.root.position, 0xf43f5e, 18);
    spawnShockwave(player.rig.root.position, 0xf43f5e);
    if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('particles', { playerId: player.id, colorHex: 0xf43f5e, count: 18, shockwave: true, sfx: 'bad' });
    spawn3DFloatSprite(player, `+${finalDelta}% 肥胖 (${reason})`, '#fb7185');
    addBattleLog(`📈 【${player.name}】${reason}：肥胖 ${before}% → <b>${after}%</b> (+${finalDelta}%)`, 'bad');
    SoundFX.bad();
  }
  updateHUD();
  await sleep(680);
}

async function runTurnPipeline() {
  GameState.phase = 'TURN_START';
  GameState.doubleStepActive = false;
  GameState.cardUsedThisTurn = false;
  updateHUD();

  if (GameState.activeIdx === 0 && GameState.round >= 2 && GameState.round % 2 === 0) {
    await triggerRandomGlobalEvent();
    if (await checkWinCondition()) return;
  }

  const p = GameState.players[GameState.activeIdx];
  p.weakActiveThisTurn = false;
  await showBroadcastBanner('👉', `輪到【${p.name}】行動！`, `第 ${GameState.round}/${GameState.maxRounds} 回合・目前肥胖 ${Math.round(p.obesity)}%`, p.colorHex, 1300);

  // P0-2: Weakness check BEFORE DoT (no full turn skip! Instead: disable cards, lock steps=1, halve DoT)
  if (p.weakTurns > 0) {
    p.weakTurns--;
    p.weakActiveThisTurn = true;
    await showBroadcastBanner('🤮', `【${p.name}】處於噁心虛弱狀態！`, '本回合無法出牌・移動步數固定為 1 格・藥效減半（免坐牢仍可行動）', '#f43f5e', 1750);
    addBattleLog(`🤮 【${p.name}】噁心虛弱生效：本回禁卡、步數鎖定 1 格、藥效減半！`, 'bad');
  }

  // 1. Passive Health Metabolism (Lv2:-2%, Lv3:-3%, Lv4:-4%, Lv5:-5%)
  if (p.health >= 2) {
    await applyObesityChange(p, -p.health, `健康 Lv${p.health} 基礎代謝`, 'health', true);
    if (await checkWinCondition()) return;
  }

  // 2. Ongoing Injection DoT (Halved during weakness!)
  if (p.dotTurns > 0) {
    const actualDot = p.weakActiveThisTurn ? Math.ceil(p.dotAmount / 2) : p.dotAmount;
    spawnEnergyBeam(p, 0xa855f7);
    SoundFX.inject();
    await applyObesityChange(p, -actualDot, p.weakActiveThisTurn ? `${p.dotName} 藥效(虛弱減半)` : `${p.dotName} 持續藥效`, 'drug', true);
    p.dotTurns--;
    if (p.dotTurns === 0 && p.health < 2) {
      p.reboundTurns = Math.max(p.reboundTurns, 2);
      spawn3DFloatSprite(p, `⚠️ 停藥反彈期 (${p.reboundTurns}回)`, '#f97316');
      addBattleLog(`⚠️ 【${p.name}】藥效結束且健康度 < 2，進入 ${p.reboundTurns} 回合「停藥反彈期」！`, 'warn');
    }
    if (await checkWinCondition()) return;
  } else if (p.reboundTurns > 0) {
    // P0-2: Real rebound pressure! Natural +2% if health < 2
    if (p.health < 2) {
      await applyObesityChange(p, SharedGameConfig.REBOUND_NATURAL_GAIN, '停藥食慾反彈', 'other', true);
    } else {
      addBattleLog(`🛡️ 【${p.name}】健康度 ≥ 2，成功壓制本回合停藥自然反彈！`, 'good');
    }
    p.reboundTurns--;
  }

  GameState.phase = 'AWAITING_ACTION';
  updateHUD();
  NetworkAdapter.emitSnapshot(GameState);
}

async function triggerRandomGlobalEvent() {
  if (GameState.globalEventQueue.length === 0) {
    GameState.globalEventQueue = [...GLOBAL_EVENTS].sort(() => Math.random() - 0.5);
  }
  const ev = GameState.globalEventQueue.pop();
  await showBroadcastBanner(ev.icon, ev.title, ev.sub, ev.color, 2100);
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

async function useItemCard(p, idx, fromRemote = false) {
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
  let target = null;
  if (card.needTarget) {
    target = await selectTargetIn3D(p, `${card.icon} ${card.name}`, card.desc);
    if (!target) return;
  }

  p.cards.splice(idx, 1);
  GameState.cardUsedThisTurn = true;
  GameState.phase = 'TILE_EVENT';
  updateHUD();

  if (card.id === 'boba') {
    await showBroadcastBanner('🧋', `【${p.name}】請【${target.name}】喝全糖珍奶！`, '目標 +6% 肥胖並中斷連擊！', '#f43f5e');
    await spawnProjectileVFX(p, target, 0xf43f5e);
    await applyObesityChange(target, 6, '被請喝全糖珍奶');
  } else if (card.id === 'spam') {
    const victims = GameState.players.filter(o => o.id !== p.id && Math.min(Math.abs(o.tile - target.tile), 24 - Math.abs(o.tile - target.tile)) <= 2);
    await showBroadcastBanner('🍕', `【${p.name}】在宵夜群組放毒！`, `波及 ${victims.map(v => v.short).join('、')} 各 +4% 肥胖！`, '#f97316');
    await spawnProjectileVFX(p, target, 0xf97316);
    for (const v of victims) await applyObesityChange(v, 4, '宵夜群組放毒');
  } else if (card.id === 'remedy') {
    // P0-3: Buffed remedy -> 67% (1~4) diarrhea weakness / 33% (5~6) lucky -4% (noCombo)
    await spawnProjectileVFX(p, target, 0xa855f7);
    const lucky = await runInteractiveDiceCheck(target, {
      title: `【${target.name}】被迫開網紅偏方盲盒`, desc: '擲出 5～6 點 (33%) 意外 -4%；1～4 點 (67%) 拉肚子虛弱 1 回合！',
      threshold: 5, successText: '意外有效！-4% 肥胖 (不疊連擊)', failText: '狂拉肚子！下回虛弱限步1＋禁卡'
    });
    if (lucky) {
      await showBroadcastBanner('🧪', `【${target.name}】偏方竟意外有效！`, '-4% 肥胖（不疊連擊）', '#10b981');
      await applyObesityChange(target, -4, '網紅偏方奇效', 'other', { noCombo: true });
    } else {
      target.weakTurns = Math.max(target.weakTurns, 1);
      await showBroadcastBanner('🚽', `【${target.name}】喝到偏方狂拉肚子！`, '下回合進入虛弱狀態（禁卡＋限步 1 格）！', '#f43f5e');
      SoundFX.bad(); await sleep(800);
    }
  } else if (card.id === 'spin') {
    await showBroadcastBanner('🚴', `【${p.name}】揪【${target.name}】上飛輪課！`, '雙方同時 -4% 肥胖 & +1 健康度！', '#10b981');
    await spawnProjectileVFX(p, target, 0x10b981);
    addHealth(p, 1, '飛輪結盟'); addHealth(target, 1, '飛輪結盟');
    await applyObesityChange(p, -4, '飛輪結盟', 'health');
    await applyObesityChange(target, -4, '飛輪結盟', 'health');
  } else if (card.id === 'checkup') {
    p.weakTurns = 0; p.blurredTurns = 0; p.reboundTurns = 0; p.sideEffectShield = true;
    await showBroadcastBanner('🩺', `【${p.name}】完成定期回診檢查！`, '清除所有異常・獲得副作用免疫盾！', '#0ea5e9');
    SoundFX.good();
  } else if (card.id === 'coffee') {
    // P0-3: Choose +2 or -2 steps!
    await presentEventModal({
      icon: '☕', badge: '無糖黑咖啡・精準控步', title: '請選擇本回合步數微調方向',
      desc: '可加速搶黃金寶箱／診所，或減速精準踩點／閃避美食陷阱！（移動至少 1 格）',
      options: [
        {
          icon: '⚡', label: '加速衝刺 (+2 步)',
          effects: [{ text: '👟 本回合步數 +2', tone: 'good' }],
          action: async () => {
            p.stepMod += 2;
            await showBroadcastBanner('☕', `【${p.name}】喝黑咖啡加速衝刺！`, '本回合擲骰步數額外 +2！', '#0ea5e9');
            SoundFX.good();
          }
        },
        {
          icon: '🛑', label: '精準煞車 (-2 步)',
          effects: [{ text: '👟 本回合步數 -2 (最少 1 格)', tone: 'info' }],
          action: async () => {
            p.stepMod -= 2;
            await showBroadcastBanner('☕', `【${p.name}】喝黑咖啡冷靜煞車！`, '本回合擲骰步數 -2（最少移動 1 格）！', '#0ea5e9');
            SoundFX.good();
          }
        }
      ]
    });
  } else if (card.id === 'will') {
    p.foodShield = true;
    await showBroadcastBanner('🛡️', `【${p.name}】啟動防彈意志力！`, '下次踩到美食格免檢直接克制並 -2%！', '#10b981');
    SoundFX.good();
  } else if (card.id === 'mealrep') {
    await showBroadcastBanner('🥤', `【${p.name}】使用代餐救急包！`, '立即 -5% 肥胖！', '#10b981');
    await applyObesityChange(p, -5, '代餐救急包');
  } else if (card.id === 'water2k') {
    await showBroadcastBanner('💧', `【${p.name}】喝足 2000cc 白開水！`, '-2% 肥胖・+1 健康度！', '#10b981');
    addHealth(p, 1, '充足飲水'); await applyObesityChange(p, -2, '充足飲水', 'health');
  } else if (card.id === 'menu') {
    p.reboundTurns = 0; p.weakTurns = 0; if (p.stepMod < 0) p.stepMod = 0;
    await showBroadcastBanner('📋', `【${p.name}】營養師調整菜單！`, '+1 健康度・解除反彈、虛弱與減速！', '#a855f7');
    addHealth(p, 1, '調整菜單'); SoundFX.good();
  }

  if (await checkWinCondition()) return;
  GameState.phase = 'AWAITING_ACTION';
  updateHUD();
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
  const p = GameState.players[GameState.activeIdx];
  GameState.phase = 'ROLLING';
  updateHUD();

  let roll = GameState.devLockedDice > 0 ? GameState.devLockedDice : (Math.floor(Math.random() * 6) + 1);
  await animate3DDie(roll);

  let steps = roll;
  if (p.weakActiveThisTurn) {
    steps = 1;
    await showBroadcastBanner('🤮', `【${p.name}】噁心虛弱限步！`, `雖骰出 ${roll} 點，但身體不適僅能移動 1 格`, '#f43f5e', 1350);
  } else {
    if (GameState.doubleStepActive) {
      steps *= 2; p.doubleStepUsed = true; GameState.doubleStepActive = false;
    }
    if (p.stepMod !== 0) {
      steps = Math.max(1, steps + p.stepMod);
      p.stepMod = 0;
    }
  }

  let backward = false;
  if (p.blurredTurns > 0) {
    p.blurredTurns--;
    if (Math.random() < 0.5) {
      backward = true;
      await showBroadcastBanner('😵', `【${p.name}】視力模糊走錯方向！`, `往後倒退 ${steps} 格！`, '#f59e0b', 1500);
    }
  }
  if (!backward) addBattleLog(`🎲 【${p.name}】擲出 <b>${roll}</b> 點，實際移動 <b>${steps}</b> 格！`, 'info');

  GameState.phase = 'MOVING';
  for (let i = 0; i < steps; i++) {
    const next = backward ? (p.tile - 1 + 24) % 24 : (p.tile + 1) % 24;
    const off = getPlayerOffsetOnTile(p.id);
    const toPos = new THREE.Vector3(tileCoords[next].x + off.x, 0.18, tileCoords[next].z + off.z);
    SoundFX.hop();
    if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('hop', { playerId: p.id, toTile: next, dur: 410, spin: backward });
    await animateHop(p.rig.root, p.rig.root.position.clone(), toPos, 410, backward);
    p.tile = next;

    if (!backward && next === 0 && i < steps - 1) {
      SoundFX.coin();
      giveRandomCard(p);
      if (p.health >= 3) await applyObesityChange(p, -3, '經過健檢中心健康獎勵', 'health', true);
      else await showBroadcastBanner('🏥', `【${p.name}】經過年度健檢中心！`, '抽 1 張道具卡！', '#10b981', 1200);
      if (await checkWinCondition()) return;
    }
    updateHUD();
    await sleep(95);
  }

  await resolveFinalLanding(p);
}

async function resolveFinalLanding(p) {
  await sleep(160);
  const landedTileId = p.tile;

  if (landedTileId === GameState.chestTile) {
    SoundFX.victory();
    await showBroadcastBanner('🎁', `【${p.name}】精準停在 3D 黃金寶箱格！`, '-6% 肥胖・+1 健康度・獲得 1 張道具卡！', '#f59e0b', 1900);
    addHealth(p, 1, '黃金寶箱');
    giveRandomCard(p);
    await applyObesityChange(p, -6, '黃金寶箱大獎', 'health');
    if (await checkWinCondition()) return;
    spawnGoldenChest(landedTileId);
  }

  const rivals = GameState.players.filter(o => o.id !== p.id && o.tile === landedTileId && landedTileId !== 0);
  if (rivals.length === 1) {
    await triggerTilePK(p, rivals[0]);
    if (await checkWinCondition()) return;
  } else if (rivals.length > 1) {
    let chosenRival = rivals[0];
    await presentEventModal({
      icon: '⚔️', badge: '最終同格狹路相逢！', title: `與 ${rivals.length} 位對手停在同一格`,
      desc: '請選擇一位對手進行體能拚骰 PK（每 2 點健康額外 +1 點）！',
      options: rivals.map(rv => ({
        icon: '🥊', label: `挑戰 ${rv.name}`,
        effects: [{ text: `目前肥胖 ${Math.round(rv.obesity)}%`, tone: 'info' }, { text: `❤️ 健康 ${rv.health}/5・🃏 ${rv.cards.length} 張卡`, tone: 'warn' }],
        action: async () => { chosenRival = rv; }
      }))
    });
    await triggerTilePK(p, chosenRival);
    if (await checkWinCondition()) return;
  }

  await resolveLandedTile(p, BOARD_TILES[landedTileId]);
}

async function triggerTilePK(challenger, defender) {
  await showBroadcastBanner('⚔️', `狹路相逢！${challenger.short} VS ${defender.short}`, '停在同一格觸發體能拚骰 PK（每 2 點健康額外 +1 點）！', '#e11d48', 1800);
  const cBonus = Math.floor(challenger.health / 2);
  const dBonus = Math.floor(defender.health / 2);
  const cRoll = Math.floor(Math.random() * 6) + 1;
  const dRoll = Math.floor(Math.random() * 6) + 1;
  await animate3DDie(cRoll);
  const cTotal = cRoll + cBonus;
  const dTotal = dRoll + dBonus;

  if (cTotal === dTotal) {
    await showBroadcastBanner('🤝', `PK 平手！(${cTotal} vs ${dTotal})`, '雙方握手言和，各 -2% 肥胖', '#0ea5e9', 1600);
    addBattleLog(`⚔️ 【${challenger.name}】與【${defender.name}】同格 PK 平手 (${cTotal} vs ${dTotal})，各 -2%`, 'info');
    await applyObesityChange(challenger, -2, 'PK平手', 'health', true);
    await applyObesityChange(defender, -2, 'PK平手', 'health', true);
    return;
  }

  const winner = cTotal > dTotal ? challenger : defender;
  const loser  = cTotal > dTotal ? defender : challenger;
  let stealText = '額外 -2% 肥胖';
  if (loser.cards.length > 0 && winner.cards.length < 3) {
    const stolen = loser.cards.splice(Math.floor(Math.random() * loser.cards.length), 1)[0];
    winner.cards.push(stolen);
    stealText = `並搶走「${stolen.icon}${stolen.name}」`;
  }
  await showBroadcastBanner('🏆', `PK 勝出：【${winner.name}】(${Math.max(cTotal, dTotal)} vs ${Math.min(cTotal, dTotal)})`, `贏家 -4% ${stealText}・輸家氣到暴食 +4%`, winner.colorHex, 2000);
  addBattleLog(`⚔️ 【${challenger.name}】(${cTotal}) vs 【${defender.name}】(${dTotal}) → 【${winner.name}】勝出！`, 'warn');
  await spawnProjectileVFX(winner, loser, 0xe11d48);
  await applyObesityChange(winner, stealText.includes('額外') ? -6 : -4, '同格PK勝出', 'health');
  await applyObesityChange(loser, 4, 'PK落敗氣吃');
  updateHUD();
}

function animate3DDie(result, fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) NetworkAdapter.emitFX('die', { result });
  return new Promise(resolve => {
    SoundFX.roll();
    const start = performance.now(), dur = 1150;
    const faceRot = { 1:[0,0,Math.PI/2], 2:[0,0,-Math.PI/2], 3:[0,0,0], 4:[Math.PI,0,0], 5:[-Math.PI/2,0,0], 6:[Math.PI/2,0,0] }[result] || [0,0,0];
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      dieMesh.position.y = 1.35 + Math.sin(t * Math.PI) * 3.2;
      dieMesh.rotation.set(faceRot[0] + (1 - ease) * Math.PI * 6, faceRot[1] + (1 - ease) * Math.PI * 5, faceRot[2] + (1 - ease) * Math.PI * 4);
      if (t < 1) requestAnimationFrame(step);
      else { dieMesh.position.y = 1.35; dieMesh.rotation.set(...faceRot); resolve(); }
    };
    requestAnimationFrame(step);
  });
}

function animateHop(obj, from, to, dur = 410, spin = false) {
  return new Promise(resolve => {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      obj.position.lerpVectors(from, to, t);
      obj.position.y = from.y + Math.sin(t * Math.PI) * 1.15;
      if (spin) obj.rotation.y = t * Math.PI * 2;
      if (t < 1) requestAnimationFrame(step);
      else { obj.position.copy(to); obj.rotation.y = 0; resolve(); }
    };
    requestAnimationFrame(step);
  });
}

// P0-3: Distinct options for every Sport & Veggie tile + P0-1 fast-track Food tile!
function getSportOptions(p, tile) {
  if (tile.variant === 'gym') {
    return [
      {
        icon: '🔥', label: '大重量深蹲硬舉',
        effects: [{ text: '📉 -7% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }, { text: '🦵 下回步數 -1', tone: 'warn' }],
        action: async () => { p.stepMod -= 1; await showBroadcastBanner('🏋️', `【${p.name}】完成大重量訓練！`, '-7% 肥胖・+1 健康・下回 -1 步', '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -7, tile.name, 'health'); }
      },
      {
        icon: '💪', label: '核心增肌專班 (專屬)',
        effects: [{ text: '📉 -3% 肥胖', tone: 'good' }, { text: '❤️❤️ +2 健康度！', tone: 'good' }],
        action: async () => { await showBroadcastBanner('💪', `【${p.name}】專攻核心增肌！`, '-3% 肥胖・一口氣 +2 健康度！', '#10b981'); addHealth(p, 2, '核心增肌'); await applyObesityChange(p, -3, '核心增肌', 'health'); }
      },
      {
        icon: '🧘', label: '筋膜滾筒修復',
        effects: [{ text: '📉 -2% 肥胖', tone: 'good' }, { text: '🩺 解除反彈期與減速', tone: 'info' }],
        action: async () => { p.reboundTurns = 0; if (p.stepMod < 0) p.stepMod = 0; await showBroadcastBanner('🧘', `【${p.name}】滾筒修復恢復狀態`, '-2% 肥胖・解除反彈與減速', '#0ea5e9'); await applyObesityChange(p, -2, '筋膜放鬆', 'health'); }
      }
    ];
  }
  if (tile.variant === 'spin') {
    return [
      {
        icon: '🔥', label: '魔鬼衝刺飛輪',
        effects: [{ text: '📉 -7% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }, { text: '🦵 下回步數 -1', tone: 'warn' }],
        action: async () => { p.stepMod -= 1; await showBroadcastBanner('🚴', `【${p.name}】爆汗魔鬼飛輪！`, '-7% 肥胖・+1 健康・下回 -1 步', '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -7, tile.name, 'health'); }
      },
      {
        icon: '🎵', label: '動感節奏有氧 (專屬)',
        effects: [{ text: '📉 -4% 肥胖', tone: 'good' }, { text: '❤️ +1 健康・⚡下回+1步', tone: 'info' }],
        action: async () => { p.stepMod += 1; await showBroadcastBanner('🎵', `【${p.name}】節奏有氧超暢快！`, '-4% 肥胖・+1 健康・下回步數 +1', '#0ea5e9'); addHealth(p, 1, '節奏有氧'); await applyObesityChange(p, -4, '節奏有氧', 'health'); }
      },
      {
        icon: '🧘', label: '低強度舒緩踩踏',
        effects: [{ text: '📉 -2% 肥胖', tone: 'good' }, { text: '🩺 解除虛弱與模糊', tone: 'info' }],
        action: async () => { p.weakTurns = 0; p.blurredTurns = 0; await showBroadcastBanner('🧘', `【${p.name}】舒緩踩踏清異常`, '-2% 肥胖・解除虛弱與模糊', '#0ea5e9'); await applyObesityChange(p, -2, '舒緩踩踏', 'health'); }
      }
    ];
  }
  if (tile.variant === 'swim') {
    return [
      {
        icon: '🔥', label: 'HIIT 燃脂循環',
        effects: [{ text: '📉 -7% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }, { text: '🦵 下回步數 -1', tone: 'warn' }],
        action: async () => { p.stepMod -= 1; await showBroadcastBanner('🔥', `【${p.name}】完成 HIIT 循環！`, '-7% 肥胖・+1 健康・下回 -1 步', '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -7, tile.name, 'health'); }
      },
      {
        icon: '🏊', label: '全身自由式游泳 (專屬)',
        effects: [{ text: '📉 -5% 肥胖', tone: 'good' }, { text: '❤️ +1 健康・清虛弱/模糊', tone: 'info' }],
        action: async () => { p.weakTurns = 0; p.blurredTurns = 0; await showBroadcastBanner('🏊', `【${p.name}】暢快游泳全身燃脂！`, '-5% 肥胖・+1 健康・清除虛弱與模糊', '#0ea5e9'); addHealth(p, 1, '全身游泳'); await applyObesityChange(p, -5, '全身游泳', 'health'); }
      },
      {
        icon: '♨️', label: '水療復健池 (專屬)',
        effects: [{ text: '📉 -2% 肥胖', tone: 'good' }, { text: '🩺 獲得副作用免疫盾', tone: 'purple' }],
        action: async () => { p.sideEffectShield = true; await showBroadcastBanner('♨️', `【${p.name}】水療復健強化防護！`, '-2% 肥胖・獲得副作用免疫盾', '#a855f7'); await applyObesityChange(p, -2, '水療復健', 'health'); }
      }
    ];
  }
  // Default: jog
  return [
    {
      icon: '🔥', label: '間歇衝刺跑',
      effects: [{ text: '📉 -7% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }, { text: '🦵 下回步數 -1', tone: 'warn' }],
      action: async () => { p.stepMod -= 1; await showBroadcastBanner('🔥', `【${p.name}】河濱間歇衝刺！`, '-7% 肥胖・+1 健康・下回 -1 步', '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -7, tile.name, 'health'); }
    },
    {
      icon: '🏃', label: '穩定慢跑 30 分鐘',
      effects: [{ text: '📉 -4% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
      action: async () => { await showBroadcastBanner('🏃', `【${p.name}】穩定慢跑燃脂！`, '-4% 肥胖・+1 健康度', '#10b981'); addHealth(p, 1, tile.name); await applyObesityChange(p, -4, tile.name, 'health'); }
    },
    {
      icon: '🧘', label: '伸展收操拉筋',
      effects: [{ text: '📉 -2% 肥胖', tone: 'good' }, { text: '🩺 解除減速與反彈', tone: 'info' }],
      action: async () => { p.reboundTurns = 0; if (p.stepMod < 0) p.stepMod = 0; await showBroadcastBanner('🧘', `【${p.name}】舒緩拉筋恢復狀態`, '-2% 肥胖・解除負面減速', '#0ea5e9'); await applyObesityChange(p, -2, '舒緩拉筋', 'health'); }
    }
  ];
}

function getVeggieOptions(p, tile) {
  if (tile.variant === 'mom') {
    return [
      {
        icon: '🥦', label: '獨享滿滿愛心燙青菜',
        effects: [{ text: '📉 -5% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
        action: async () => { await showBroadcastBanner('🥦', `【${p.name}】吃光媽媽愛心燙青菜！`, '-5% 肥胖・+1 健康度', '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -5, tile.name, 'health'); }
      },
      {
        icon: '🤝', label: '外帶分享給盟友 (3D選角)',
        effects: [{ text: '📉 雙方各 -4% 肥胖', tone: 'good' }, { text: '❤️ 雙方各 +1 健康度', tone: 'info' }],
        action: async () => {
          const ally = await selectTargetIn3D(p, '🥦 分享愛心燙青菜', '請點選場上一名玩家一起分享燙青菜，雙方雙贏！');
          if (ally) {
            await showBroadcastBanner('🤝', `【${p.name}】分享燙青菜給【${ally.name}】！`, '雙方同時 -4% 肥胖・各 +1 健康度！', '#22c55e');
            await spawnProjectileVFX(p, ally, 0x22c55e);
            addHealth(p, 1, '愛心分享'); addHealth(ally, 1, '獲贈燙青菜');
            await applyObesityChange(p, -4, '愛心分享', 'health');
            await applyObesityChange(ally, -4, '獲贈燙青菜', 'health');
          } else {
            addHealth(p, 1, tile.name); await applyObesityChange(p, -4, tile.name, 'health');
          }
        }
      }
    ];
  }
  if (tile.variant === 'salad') {
    return [
      {
        icon: '🥬', label: '雙倍高纖燃脂沙拉',
        effects: [{ text: '📉 -5% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
        action: async () => { await showBroadcastBanner('🥬', `【${p.name}】享用高纖沙拉吧！`, '-5% 肥胖・+1 健康度', '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -5, tile.name, 'health'); }
      },
      {
        icon: '🍵', label: '腸胃舒緩調理盤 (專屬)',
        effects: [{ text: '📉 -3% 肥胖・+1❤️', tone: 'good' }, { text: '🩺 徹底清除虛弱/模糊/反彈', tone: 'info' }],
        action: async () => { p.weakTurns = 0; p.blurredTurns = 0; p.reboundTurns = 0; await showBroadcastBanner('🍵', `【${p.name}】腸胃調理全身舒暢！`, '-3% 肥胖・+1 健康・清除所有異常', '#10b981'); addHealth(p, 1, '腸胃調理'); await applyObesityChange(p, -3, '腸胃調理', 'health'); }
      }
    ];
  }
  if (tile.variant === 'med') {
    return [
      {
        icon: '🥑', label: '地中海酪梨高纖餐',
        effects: [{ text: '📉 -5% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
        action: async () => { await showBroadcastBanner('🥑', `【${p.name}】享用高纖地中海餐！`, '-5% 肥胖・+1 健康度', '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -5, tile.name, 'health'); }
      },
      {
        icon: '🛡️', label: '飽足抗誘惑輕食 (專屬)',
        effects: [{ text: '📉 -3% 肥胖・+1❤️', tone: 'good' }, { text: '🛡️ 獲得美食免疫護盾', tone: 'info' }],
        action: async () => { p.foodShield = true; await showBroadcastBanner('🛡️', `【${p.name}】飽足感滿滿不怕美食！`, '-3% 肥胖・+1 健康・獲得美食免疫盾', '#10b981'); addHealth(p, 1, '地中海輕食'); await applyObesityChange(p, -3, '地中海輕食', 'health'); }
      }
    ];
  }
  // Default: bento
  return [
    {
      icon: '🥗', label: '高蛋白水煮燃脂盒',
      effects: [{ text: '📉 -6% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
      action: async () => { await showBroadcastBanner('🥗', `【${p.name}】享用高蛋白健康餐盒！`, '-6% 肥胖・+1 健康度', '#22c55e'); addHealth(p, 1, tile.name); await applyObesityChange(p, -6, tile.name, 'health'); }
    },
    {
      icon: '🍱', label: '均衡機能調理餐',
      effects: [{ text: '📉 -3% 肥胖・+1❤️', tone: 'good' }, { text: '🩺 解除反彈期與減速', tone: 'info' }],
      action: async () => { p.reboundTurns = 0; if (p.stepMod < 0) p.stepMod = 0; await showBroadcastBanner('🍱', `【${p.name}】均衡飲食穩定代謝！`, '-3% 肥胖・+1 健康・解除反彈與減速', '#10b981'); addHealth(p, 1, '均衡調理'); await applyObesityChange(p, -3, '均衡調理', 'health'); }
    }
  ];
}

async function resolveLandedTile(p, tile) {
  GameState.phase = 'TILE_EVENT';
  updateHUD();

  if (tile.type === 'start') {
    await showBroadcastBanner('🏥', `【${p.name}】抵達年度健檢中心！`, p.health >= 3 ? '抽 1 張道具卡・健康獎勵 -3% 肥胖' : '獲得 1 張道具卡', '#10b981');
    giveRandomCard(p);
    if (p.health >= 3) await applyObesityChange(p, -3, '健檢健康獎勵', 'health');
  } else if (tile.type === 'daily') {
    await showBroadcastBanner(tile.icon, `【${p.name}】來到${tile.name}`, '平靜的一天，獲得 1 張互動道具卡！', '#64748b');
    giveRandomCard(p); SoundFX.good();
  } else if (tile.type === 'sport') {
    await presentEventModal({ icon: tile.icon, badge: '運動健身格', title: tile.name, desc: tile.desc, options: getSportOptions(p, tile) });
  } else if (tile.type === 'veggie') {
    await presentEventModal({ icon: tile.icon, badge: '健康飲食格', title: tile.name, desc: tile.desc, options: getVeggieOptions(p, tile) });
  } else if (tile.type === 'food') {
    const reboundAdd = p.reboundTurns > 0 ? 4 : 0;
    const totalGain = tile.gain + reboundAdd;
    if (p.foodShield) {
      p.foodShield = false;
      await showBroadcastBanner('🛡️', `【${p.name}】防彈意志力生效！`, `直接免疫「${tile.name}」並反過來 -2% 肥胖！`, '#10b981');
      await applyObesityChange(p, -2, '意志力克制美食', 'health', { noCombo: true });
    } else {
      // P0-1 & P0-2: Rebound increases threshold by +1; threshold <= 1 auto-passes (0% & protects combo!)
      const threshold = Math.min(6, Math.max(1, 4 - p.health + (p.reboundTurns > 0 ? 1 : 0)));
      const autoPass = threshold <= 1;
      await presentEventModal({
        icon: tile.icon, badge: '美食誘惑格', title: tile.name,
        desc: reboundAdd ? `⚠️ 處於停藥反彈期！克制門檻 +1，破功或爆吃額外 +4% 肥胖！` : tile.desc,
        options: [
          {
            icon: '🛡️', label: autoPass ? '超強自律免疫誘惑 (必過)' : '克制忍住不吃',
            effects: autoPass
              ? [{ text: '✅ 健康度達標免擲骰必過！', tone: 'good' }, { text: '🔥 0% 變化且保護連擊不斷', tone: 'info' }]
              : [{ text: `🎲 擲骰 ≥ ${threshold} 成功 (0% 保連擊)`, tone: 'good' }, { text: `⚠️ 失敗破功 +${totalGain}%`, tone: 'bad' }],
            action: async () => {
              if (autoPass) {
                await showBroadcastBanner('🛡️', `【${p.name}】超強自律無視美食誘惑！`, '免疫發胖（0%）並保護燃脂連擊不斷！', '#10b981');
                addBattleLog(`🛡️ 【${p.name}】靠高健康度直接免疫「${tile.name}」（免擲骰）！`, 'good');
                SoundFX.good(); await sleep(700);
                return;
              }
              const ok = await runInteractiveDiceCheck(p, {
                title: `克制「${tile.name}」誘惑`,
                desc: `目前健康度 ${p.health}${reboundAdd ? '（反彈期門檻+1）' : ''}，擲出 ${threshold}～6 點即克制成功！`,
                threshold, successText: '克制成功！免疫發胖 (0% 保連擊)', failText: `意志破功！+${totalGain}% 肥胖`
              });
              if (ok) {
                await showBroadcastBanner('💪', `【${p.name}】成功抵擋美食誘惑！`, '免疫發胖（0%）並保護連擊不斷！', '#10b981');
                addBattleLog(`💪 【${p.name}】克制住「${tile.name}」誘惑，免疫發胖！`, 'good');
                SoundFX.good(); await sleep(650);
              } else {
                await showBroadcastBanner('🤤', `【${p.name}】破功狂嗑${tile.name}！`, `+${totalGain}% 肥胖`, '#f43f5e');
                await applyObesityChange(p, totalGain, `${tile.name}破功`);
              }
            }
          },
          {
            icon: tile.icon, label: '放棄掙扎大吃紓壓',
            effects: [{ text: `📈 +${totalGain}% 肥胖`, tone: 'bad' }, { text: `🃏 獲得 ${tile.cards} 張道具卡`, tone: 'info' }],
            action: async () => {
              await showBroadcastBanner(tile.icon, `【${p.name}】大吃${tile.name}換道具！`, `+${totalGain}% 肥胖・獲得 ${tile.cards} 張道具卡`, '#f97316');
              for (let k = 0; k < tile.cards; k++) giveRandomCard(p);
              await applyObesityChange(p, totalGain, `爆吃${tile.name}`);
            }
          }
        ]
      });
    }
  } else if (tile.type === 'clinic') {
    const locked = p.dotTurns > 0;
    await presentEventModal({
      icon: '💉', badge: '醫療減重診所', title: tile.name,
      desc: locked ? '⚠️ 體內已有針劑藥效持續中，為避免過量施打已鎖定打針選項！' : '自由選擇免費衛教諮詢，或自行承擔副作用與反彈風險施打瘦瘦針：',
      options: [
        {
          icon: '🩺', label: '免費衛教諮詢',
          effects: [{ text: '❤️ +1 健康度', tone: 'good' }, { text: '✅ 0% 副作用風險', tone: 'info' }],
          action: async () => {
            await showBroadcastBanner('🩺', `【${p.name}】選擇醫師衛教諮詢`, '+1 健康度・零風險穩健前進', '#10b981');
            addHealth(p, 1, '衛教諮詢'); SoundFX.good(); await sleep(700);
          }
        },
        {
          icon: '💉', label: '溫和日打型', disabled: locked,
          effects: [{ text: '📉 立即 -7% 肥胖', tone: 'purple' }, { text: '⚠️ 25% 胃脹氣 (下回步數-1)', tone: 'warn' }],
          action: async () => handleInjection(p, { name: '溫和日打', instant: 7, dotTurns: 0, dotAmt: 0, risk: [{ label: '安全過關', prob: 75, type: 'safe', color: '#10b981' }, { label: '輕微脹氣', prob: 25, type: 'bloat', color: '#f59e0b' }] })
        },
        {
          icon: '🧬', label: '長效週打型 (GLP-1)', disabled: locked,
          effects: [{ text: '📉 3回合共 -18% (-6%/回)', tone: 'purple' }, { text: '🤮 35% 虛弱限步1 & -1❤️', tone: 'bad' }],
          action: async () => handleInjection(p, { name: '長效週打', instant: 0, dotTurns: 3, dotAmt: 6, risk: [{ label: '安全過關', prob: 65, type: 'safe', color: '#10b981' }, { label: '噁心虛弱', prob: 35, type: 'nausea', color: '#f43f5e' }] })
        },
        {
          icon: '⚡', label: '強效雙重型 (猛健樂)', disabled: locked,
          effects: [{ text: '📉 立即-10% + 2回各-7%', tone: 'purple' }, { text: '🤮 45% 虛弱 / 15% 模糊倒退', tone: 'bad' }],
          action: async () => handleInjection(p, { name: '猛健樂', instant: 10, dotTurns: 2, dotAmt: 7, risk: [{ label: '安全過關', prob: 40, type: 'safe', color: '#10b981' }, { label: '噁心虛弱', prob: 45, type: 'nausea', color: '#f43f5e' }, { label: '視力模糊', prob: 15, type: 'blur', color: '#a855f7' }] })
        }
      ]
    });
  } else if (tile.type === 'fate') {
    const ev = FATE_EVENTS[Math.floor(Math.random() * FATE_EVENTS.length)];
    await triggerFateEvent(p, ev);
  }

  if (await checkWinCondition()) return;
  await endTurnAndAdvance();
}

async function triggerFateEvent(p, ev) {
  if (ev.type === 'instant') await ev.action(p);
  else {
    await presentEventModal({
      icon: ev.icon, badge: '命運抉擇事件', title: ev.title, desc: ev.desc,
      options: ev.options.map(o => ({ icon: o.icon, label: o.label, effects: o.effects, action: () => o.action(p) }))
    });
  }
}

async function handleInjection(p, cfg) {
  p.injectionsUsed++;
  spawnEnergyBeam(p, 0xa855f7);
  SoundFX.inject();
  if (cfg.instant > 0) await applyObesityChange(p, -cfg.instant, `施打${cfg.name}`, 'drug');
  if (cfg.dotTurns > 0) {
    p.dotTurns = cfg.dotTurns; p.dotAmount = cfg.dotAmt; p.dotName = cfg.name;
    addBattleLog(`💉 【${p.name}】施打 ${cfg.name}，接下來 ${cfg.dotTurns} 回合每回自動 -${cfg.dotAmt}%！`, 'info');
  }
  if (p.sideEffectShield) {
    p.sideEffectShield = false;
    await showBroadcastBanner('🩺', `【${p.name}】回診護盾生效！`, '完全免疫本次針劑副作用！', '#0ea5e9');
    return;
  }
  const outcome = await spinRouletteWheel(`${cfg.name}・副作用檢定`, cfg.risk);
  if (outcome.type === 'safe') {
    await showBroadcastBanner('✅', `【${p.name}】安全過關！`, '未出現明顯副作用', '#10b981');
  } else if (outcome.type === 'bloat') {
    p.stepMod -= 1; p.sideEffectsHit++;
    await showBroadcastBanner('😣', `【${p.name}】輕微胃脹氣！`, '下回合移動步數 -1', '#f59e0b');
  } else if (outcome.type === 'nausea') {
    p.weakTurns = Math.max(p.weakTurns, 1); p.sideEffectsHit++;
    // P0-2: Zero-health penalty triggers Metabolic Fatigue (3-turn rebound)!
    if (p.health === 0) {
      p.reboundTurns = Math.max(p.reboundTurns, 3);
      await showBroadcastBanner('🤮', `【${p.name}】噁心虛弱 ＋ 0 健康代謝疲勞！`, '下回禁卡限步1・藥效減半・反彈期延長為 3 回合！', '#f43f5e', 2100);
      addBattleLog(`⚠️ 【${p.name}】健康度為 0 卻中副作用，觸發「代謝疲勞」（反彈期延長為 3 回合）！`, 'bad');
    } else {
      p.health = Math.max(0, p.health - 1);
      await showBroadcastBanner('🤮', `【${p.name}】觸發噁心虛弱副作用！`, '下回禁卡・步數鎖定 1 格・藥效減半・健康度 -1', '#f43f5e', 1900);
    }
  } else if (outcome.type === 'blur') {
    p.blurredTurns = 2; p.sideEffectsHit++;
    if (p.health === 0) p.reboundTurns = Math.max(p.reboundTurns, 3);
    await showBroadcastBanner('😵', `【${p.name}】觸發視力模糊警訊！`, '連續 2 回合有 50% 機率走反方向！', '#a855f7');
  }
  updateHUD();
}

/* =====================================================================================
   [COMPLETED] Win Condition & Turn Progression Pipeline
   ===================================================================================== */
async function checkWinCondition() {
  if (GameState.phase === 'GAME_OVER') return true;
  const winners = GameState.players
    .filter(p => p.obesity <= SharedGameConfig.WIN_OBESITY)
    .sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  if (winners.length > 0) {
    GameState.phase = 'GAME_OVER';
    const champ = winners[0];
    await showBroadcastBanner('🏆', `【${champ.name}】率先達成 ≤ ${SharedGameConfig.WIN_OBESITY}% 瘦身目標！`, '恭喜奪得本局冠軍！', champ.colorHex, 2200);
    showGameOverModal(champ, `率先將肥胖值降至 ${Math.round(champ.obesity)}%（達標門檻 ≤ ${SharedGameConfig.WIN_OBESITY}%）！`);
    return true;
  }
  return false;
}

async function endTurnAndAdvance() {
  if (GameState.phase === 'GAME_OVER') return;
  if (await checkWinCondition()) return;

  const nextIdx = GameState.activeIdx + 1;
  if (nextIdx >= GameState.players.length) {
    // All teams finished this round!
    if (GameState.round >= GameState.maxRounds) {
      GameState.phase = 'GAME_OVER';
      const ranked = [...GameState.players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
      const champ = ranked[0];
      await showBroadcastBanner('🏁', `全部 ${GameState.maxRounds} 回合結束！`, `由【${champ.name}】以 ${Math.round(champ.obesity)}% 肥胖值奪冠！`, champ.colorHex, 2200);
      showGameOverModal(champ, `完成全部 ${GameState.maxRounds} 回合，最終肥胖值最低（${Math.round(champ.obesity)}%，健康度 ${champ.health}/5）！`);
      return;
    }
    GameState.round += 1;
    GameState.activeIdx = 0;
    addBattleLog(`🔔 <b>第 ${GameState.round - 1} 回合全員結束！</b>進入第 <b>${GameState.round}/${GameState.maxRounds}</b> 回合！`, 'info');
    await showBroadcastBanner('🔔', `第 ${GameState.round - 1} 回合結束！`, `即將進入第 ${GameState.round}/${GameState.maxRounds} 回合`, '#0ea5e9', 1350);
  } else {
    GameState.activeIdx = nextIdx;
  }

  updateHUD();
  await sleep(260);
  runTurnPipeline();
}

