/* =====================================================================================
   [MODULE 7] DevTools (v2.0 單機開發者除錯抽屜與自動化巡檢工具)
   ===================================================================================== */
function toggleDevDrawer() {
  closeMobileMenu();
  document.getElementById('dev-drawer').classList.toggle('hidden');
  SoundFX.click();
}

function initDevPanel() {
  const tilesGrid = document.getElementById('dev-tiles-grid');
  if (tilesGrid) {
    tilesGrid.innerHTML = BOARD_TILES.map(t => `
      <button onclick="devTeleportTile(${t.id})" class="btn-game py-1 px-1.5 rounded bg-sub text-[10px] font-black text-main truncate text-left" title="#${t.id} ${t.name}">
        ${t.icon}#${t.id}
      </button>`).join('');
  }
  const fatesGrid = document.getElementById('dev-fates-grid');
  if (fatesGrid) {
    fatesGrid.innerHTML = FATE_EVENTS.map((ev, idx) => `
      <button onclick="devTriggerFate(${idx})" class="btn-game py-1 px-1.5 rounded bg-sub text-[10px] font-black text-main truncate text-left" title="${ev.title}">
        ${ev.icon} ${ev.title.slice(0, 6)}
      </button>`).join('');
  }
  const cardsList = document.getElementById('dev-cards-list');
  if (cardsList) {
    cardsList.innerHTML = ITEM_CARDS.map((c, idx) => `
      <button onclick="devGiveCard(${idx})" class="btn-game w-full py-1 px-2 rounded bg-sub text-[10px] font-black text-main flex items-center justify-between">
        <span>${c.icon} ${c.name}</span><span class="text-emerald-600">+塞入</span>
      </button>`).join('');
  }
}

function devSetDice(n) {
  GameState.devLockedDice = n;
  document.querySelectorAll('.dd-btn').forEach(b => {
    const active = Number(b.dataset.dd) === n;
    b.className = active
      ? 'dd-btn btn-game py-1 rounded bg-emerald-500 text-white font-black'
      : 'dd-btn btn-game py-1 rounded bg-sub text-main font-black';
  });
  SoundFX.click();
}

async function devModPlayer(stat, delta) {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  if (stat === 'obesity') {
    await applyObesityChange(p, delta, '除錯調整', 'other', true);
    await checkWinCondition();
  } else if (stat === 'health') addHealth(p, delta, '除錯調整');
  updateHUD();
}

function devTestGameOver() {
  if (!GameState.players.length) return;
  GameState.sessionToken++;
  if (typeof abortAllActiveInteractions === 'function') abortAllActiveInteractions();
  // If tested early in Round 1, synthesize realistic 6-round fluctuation curves so user can inspect chart!
  if ((GameState.historyLabels || []).length < 3) {
    GameState.historyLabels = ['開局', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6'];
    const sampleCurves = [
      [80, 74, 65, 52, 41, 24, 9],
      [80, 66, 54, 61, 44, 38, 26],
      [80, 76, 70, 59, 46, 32, 18],
      [80, 72, 78, 63, 55, 48, 35],
      [80, 70, 58, 50, 56, 40, 29],
      [80, 75, 68, 62, 51, 39, 22]
    ];
    GameState.players.forEach((pl, i) => {
      const curve = sampleCurves[i % sampleCurves.length];
      pl.obesityHistory = [...curve];
      pl.obesity = curve[curve.length - 1];
      pl.healthLossTotal = Math.max(pl.healthLossTotal, 28 + (i % 3) * 12);
      pl.drugLossTotal = Math.max(pl.drugLossTotal, (i % 2) * 26);
    });
  }
  const ranked = [...GameState.players].sort((a, b) => a.obesity - b.obesity || b.health - a.health);
  showGameOverModal(ranked[0], '（除錯預覽）完整檢視結算報告與肥胖值波動曲線圖！');
}

function devSetObesity12() {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  p.obesity = 12;
  addBattleLog(`🛠️ [除錯] 【${p.name}】肥胖值設為 12%`, 'warn');
  updateHUD();
}

async function devTestRoulette() {
  await spinRouletteWheel('除錯測試轉盤', [
    { label: '安全過關', prob: 40, type: 'safe', color: '#10b981' },
    { label: '噁心虛弱', prob: 45, type: 'nausea', color: '#f43f5e' },
    { label: '視力模糊', prob: 15, type: 'blur', color: '#a855f7' }
  ]);
}

async function devTestOverlapSelect() {
  const p = GameState.players[GameState.activeIdx];
  const others = GameState.players.filter(x => x.id !== p.id);
  if (others.length < 2) return;
  const targetTile = (p.tile + 2) % 24;
  others.slice(0, 2).forEach(o => {
    o.tile = targetTile;
    const off = getPlayerOffsetOnTile(o.id);
    o.rig.root.position.set(tileCoords[targetTile].x + off.x, 0.38, tileCoords[targetTile].z + off.z);
  });
  updateHUD();
  const picked = await selectTargetIn3D(p, '除錯：同格重疊選角', `已將兩位對手移至 #${targetTile}，請點擊該格測試重疊選擇盤！`);
  if (picked) addBattleLog(`🛠️ [除錯] 重疊選角成功選中【${picked.name}】`, 'good');
}

function devJumpToLastPlayer() {
  if (!GameState.players.length) return;
  stopTurnTimer();
  GameState.activeIdx = GameState.players.length - 1;
  GameState.phase = 'AWAITING_ACTION';
  addBattleLog(`🛠️ [除錯] 已跳至本輪末位玩家【${GameState.players[GameState.activeIdx].name}】`, 'warn');
  updateHUD();
}

async function devTriggerGlobalEvent() { await triggerRandomGlobalEvent(); }

function devApplyWeakness() {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  p.weakActiveThisTurn = true;
  addBattleLog(`🛠️ [除錯] 【${p.name}】立即進入虛弱狀態（禁卡＋限步 1）`, 'warn');
  updateHUD();
}

function devRespawnChest() {
  spawnGoldenChest(-1, 2);
}

function devClearStatuses() {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  p.weakTurns = 0; p.weakActiveThisTurn = false; p.blurredTurns = 0;
  p.reboundTurns = 0; p.dotTurns = 0; p.stepMod = 0;
  addBattleLog(`🧹 [除錯] 已清除【${p.name}】所有異常與持續狀態`, 'good');
  updateHUD();
}

async function devTeleportTile(tileId) {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  stopTurnTimer();
  p.tile = tileId;
  const off = getPlayerOffsetOnTile(p.id);
  p.rig.root.position.set(tileCoords[tileId].x + off.x, 0.38, tileCoords[tileId].z + off.z);
  updateHUD();
  await resolveFinalLanding(p);
}

async function devTriggerFate(idx) {
  const p = GameState.players[GameState.activeIdx];
  if (!p || !FATE_EVENTS[idx]) return;
  stopTurnTimer();
  await triggerFateEvent(p, FATE_EVENTS[idx]);
  updateHUD();
}

function devGiveCard(idx) {
  const p = GameState.players[GameState.activeIdx];
  if (!p || !ITEM_CARDS[idx]) return;
  const lim = getMaxCards(p);
  if (p.cards.length >= lim) p.cards.shift();
  p.cards.push({ ...ITEM_CARDS[idx] });
  addBattleLog(`🛠️ [除錯] 塞入「${ITEM_CARDS[idx].icon}${ITEM_CARDS[idx].name}」給【${p.name}】`, 'info');
  SoundFX.click();
  updateHUD();
}

function runAutoSmokeTest() {
  const checks = [
    ['24 格棋盤設定完整', BOARD_TILES.length === 24],
    ['16 種純主題生活道具卡完整', ITEM_CARDS.length === 16],
    ['6 種 3D 建模 & 4 大天賦 & 3 種 AI', CHARACTER_MODELS.length === 6 && TALENTS.length === 4 && AI_PROFILES.length === 3],
    ['8 種快捷表情彈幕', EMOTES.length === 8],
    ['18 命運 + 10 全場突發事件', FATE_EVENTS.length === 18 && GLOBAL_EVENTS.length === 10],
    ['3D 場景/雙骰子/雙黃金寶箱就緒', Boolean(scene && camera && renderer && dieMesh && dieMesh2 && chestMeshes.length === 2)],
    ['黃金寶箱已生成', GameState.chestTiles.length >= 1],
    ['Models3D / FXOverlay / ObesityChart / 狀態檢視器就緒', typeof Models3D === 'object' && typeof FXOverlay === 'object' && typeof ObesityChart === 'object' && typeof getPlayerStatusEffects === 'function' && SharedGameConfig.INITIAL_CARDS === 2]
  ];
  const out = checks.map(([name, ok]) => `${ok ? '[PASS]' : '[FAIL]'} ${name}`).join('\n');
  document.getElementById('dev-smoke-out').textContent = out;
  if (checks.every(c => c[1])) SoundFX.good(); else SoundFX.bad();
}
