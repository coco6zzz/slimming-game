/* =====================================================================================
   [MODULE] GameState (v4.2 全域遊戲狀態集中管理)
   ===================================================================================== */
const GameState = {
  teamCount: 4,
  players: [],
  round: 1,
  maxRounds: 8,
  diceCount: 2,
  activeIdx: 0,
  sessionToken: 0,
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
  chestTiles: [],
  finalSprintAnnounced: false,
  economyEnabled: false,
  turnTimerSec: 25,
  timerRemaining: 0,
  historyLabels: ['開局'],
  lastGameOverPayload: null,
  battleLogs: [],
  localSlots: [
    { name: '玩家 1',   talent: 'coach',  model: 'human', isAI: false, aiStyle: null },
    { name: '玩家 2',   talent: 'zen',    model: 'bunny', isAI: false, aiStyle: null },
    { name: '健身狂 AI', talent: 'coach',  model: 'dino',  isAI: true,  aiStyle: 'gym' },
    { name: '針劑流 AI', talent: 'vip',    model: 'cat',   isAI: true,  aiStyle: 'drug' },
    { name: '雙軌派 AI', talent: 'tycoon', model: 'robot', isAI: true,  aiStyle: 'hybrid' },
    { name: '玩家 6',   talent: 'zen',    model: 'bear',  isAI: false, aiStyle: null }
  ]
};
