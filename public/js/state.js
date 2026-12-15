/* =====================================================================================
   [MODULE] GameState (全域遊戲狀態集中管理)
   ===================================================================================== */
const GameState = {
  teamCount: 4,
  players: [],
  round: 1,
  maxRounds: 8,
  activeIdx: 0,
  phase: 'SETUP',
  phaseBeforeTarget: 'AWAITING_ACTION',
  cameraMode: 'GOD',
  freeCamDragMode: 'PAN',
  doubleStepActive: false,
  cardUsedThisTurn: false,
  devLockedDice: 0,
  targetResolve: null,
  validTargetIds: [],
  globalEventQueue: [],
  chestTile: -1,
  battleLogs: []
};
