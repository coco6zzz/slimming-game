/* =====================================================================================
   [MODULE 7] DevTools (開發者除錯抽屜與自動化巡檢工具)
   ===================================================================================== */
function toggleDevDrawer() {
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
  if (stat === 'obesity') await applyObesityChange(p, delta, '除錯調整', 'other', true);
  else if (stat === 'health') addHealth(p, delta, '除錯調整');
  updateHUD();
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
    o.rig.root.position.set(tileCoords[targetTile].x + off.x, 0.18, tileCoords[targetTile].z + off.z);
  });
  updateHUD();
  const picked = await selectTargetIn3D(p, '除錯：同格重疊選角', `已將兩位對手移至 #${targetTile}，請點擊該格測試重疊選擇盤！`);
  if (picked) addBattleLog(`🛠️ [除錯] 重疊選角成功選中【${picked.name}】`, 'good');
}

function devJumpToLastPlayer() {
  if (!GameState.players.length) return;
  GameState.activeIdx = GameState.players.length - 1;
  GameState.phase = 'AWAITING_ACTION';
  addBattleLog(`🛠️ [除錯] 已跳至本輪末位玩家【${GameState.players[GameState.activeIdx].name}】`, 'warn');
  updateHUD();
}

async function devTriggerGlobalEvent() {
  await triggerRandomGlobalEvent();
}

async function devTestPK() {
  const p = GameState.players[GameState.activeIdx];
  const rival = GameState.players.find(x => x.id !== p.id);
  if (p && rival) await triggerTilePK(p, rival);
}

function devApplyWeakness() {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  p.weakActiveThisTurn = true;
  addBattleLog(`🛠️ [除錯] 【${p.name}】立即進入虛弱狀態（禁卡＋限步 1）`, 'warn');
  updateHUD();
}

function devRespawnChest() {
  spawnGoldenChest(GameState.chestTile);
}

function devClearStatuses() {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  p.weakTurns = 0; p.weakActiveThisTurn = 0; p.blurredTurns = 0;
  p.reboundTurns = 0; p.dotTurns = 0; p.stepMod = 0;
  addBattleLog(`🧹 [除錯] 已清除【${p.name}】所有異常與持續狀態`, 'good');
  updateHUD();
}

async function devTeleportTile(tileId) {
  const p = GameState.players[GameState.activeIdx];
  if (!p) return;
  p.tile = tileId;
  const off = getPlayerOffsetOnTile(p.id);
  p.rig.root.position.set(tileCoords[tileId].x + off.x, 0.18, tileCoords[tileId].z + off.z);
  updateHUD();
  await resolveFinalLanding(p);
}

async function devTriggerFate(idx) {
  const p = GameState.players[GameState.activeIdx];
  if (!p || !FATE_EVENTS[idx]) return;
  await triggerFateEvent(p, FATE_EVENTS[idx]);
  updateHUD();
}

function devGiveCard(idx) {
  const p = GameState.players[GameState.activeIdx];
  if (!p || !ITEM_CARDS[idx]) return;
  if (p.cards.length >= 3) p.cards.shift();
  p.cards.push({ ...ITEM_CARDS[idx] });
  addBattleLog(`🛠️ [除錯] 塞入「${ITEM_CARDS[idx].icon}${ITEM_CARDS[idx].name}」給【${p.name}】`, 'info');
  SoundFX.click();
  updateHUD();
}

function runAutoSmokeTest() {
  const checks = [
    ['24 格棋盤設定完整', BOARD_TILES.length === 24],
    ['10 種道具卡設定完整', ITEM_CARDS.length === 10],
    ['18 種命運事件完整', FATE_EVENTS.length === 18],
    ['10 種全場突發事件完整', GLOBAL_EVENTS.length === 10],
    ['初始肥胖=80 / 勝利=10', SharedGameConfig.INITIAL_OBESITY === 80 && SharedGameConfig.WIN_OBESITY === 10],
    ['P0 連擊封頂=-3 / Lv5=1.25x', SharedGameConfig.COMBO_BONUS_MAX === -3 && SharedGameConfig.LV5_HEALTH_MULTIPLIER === 1.25],
    ['3D 場景與骰子載入', Boolean(scene && camera && renderer && dieMesh && chestMesh)],
    ['黃金寶箱已生成', GameState.chestTile >= 1 && GameState.chestTile < 24],
    ['核心函式已定義', typeof checkWinCondition === 'function' && typeof endTurnAndAdvance === 'function' && typeof presentEventModal === 'function']
  ];
  const out = checks.map(([name, ok]) => `${ok ? '[PASS]' : '[FAIL]'} ${name}`).join('\n');
  document.getElementById('dev-smoke-out').textContent = out;
  if (checks.every(c => c[1])) SoundFX.good(); else SoundFX.bad();
}
