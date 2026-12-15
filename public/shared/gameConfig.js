/* =====================================================================================
   [MODULE 1] SharedGameConfig (v2.0 前後端共用設定檔)
   - 包含：基礎平衡參數、4 大角色天賦、3 種 AI 流派、8 種快捷表情、金幣經濟參數、24 格地塊、13 張道具卡
   ===================================================================================== */
const SharedGameConfig = {
  INITIAL_OBESITY: 80,
  WIN_OBESITY: 10,
  COMBO_BONUS_2: -2,
  COMBO_BONUS_MAX: -3,
  LV5_HEALTH_MULTIPLIER: 1.25,
  REBOUND_NATURAL_GAIN: 2,

  // 可開關的金幣經濟模式數值（破產保護：每個地塊都保留 0 元選項）
  ECONOMY: {
    INITIAL_COINS: 10,
    START_PASS_REWARD: 6,
    DAILY_REWARD: 3,
    CHEST_REWARD: 4,
    PK_STEAL_COINS: 2,
    CLINIC_COSTS: { mild: 4, weekly: 7, strong: 10 },
    VIP_CLINIC_DISCOUNT: 2,
    SPORT_PAID_COST: 2,
    VEGGIE_PAID_COST: 2,
    FOOD_BINGE_COST: 2
  },

  // 4 大開局角色天賦
  TALENTS: [
    {
      id: 'coach',
      icon: '🏋️',
      name: '健身教練',
      short: '運動額外 -1%',
      desc: '運動格所有減重選項額外多減 1% 肥胖，且體能檢定更穩定。'
    },
    {
      id: 'zen',
      icon: '🧘',
      name: '自律達人',
      short: '美食門檻 -1',
      desc: '美食格克制門檻永久 -1（更容易免發胖），並免疫宵夜吃播誘惑。'
    },
    {
      id: 'vip',
      icon: '💎',
      name: '醫美 VIP',
      short: '針劑風險 -10%',
      desc: '診所施打針劑時副作用機率 -10%（安全率 +10%）；金幣模式下打針費用 -2 幣！'
    },
    {
      id: 'tycoon',
      icon: '🃏',
      name: '道具大亨',
      short: '開局2卡/上限4張',
      desc: '開局直接獲得 2 張道具卡，且手牌上限從 3 張擴充至 4 張！'
    }
  ],

  // 3 種 AI 電腦補位流派
  AI_PROFILES: [
    { id: 'gym',    icon: '🤖🏋️', label: '健身狂 AI',  defaultTalent: 'coach',  desc: '穩健累積健康複利，偏好運動與健康餐' },
    { id: 'drug',   icon: '🤖💉', label: '猛健樂 AI',  defaultTalent: 'vip',    desc: '大膽打針衝刺與干擾對手，追求極速完賽' },
    { id: 'hybrid', icon: '🤖⚖️', label: '雙軌策略 AI', defaultTalent: 'tycoon', desc: '先養健康防反彈，再抓時機打針與搶寶箱' }
  ],

  // 8 種全房同步快捷表情／嗆聲彈幕
  EMOTES: [
    { id: 'boba',   icon: '🧋', text: '請喝珍奶!' },
    { id: 'drug',   icon: '💉', text: '猛健樂警告' },
    { id: 'help',   icon: '😱', text: '救命啊!' },
    { id: 'fire',   icon: '🔥', text: '燃起來了' },
    { id: 'muscle', icon: '💪', text: '自律超人' },
    { id: 'laugh',  icon: '🤣', text: '笑死哈哈' },
    { id: 'shield', icon: '🛡️', text: '休想害我' },
    { id: 'win',    icon: '🏆', text: '我要贏了' }
  ],

  TEAM_PRESETS: [
    { id: 0, name: '玩家 1 (紅)', short: '紅隊', color: 0xf43f5e, colorHex: '#f43f5e' },
    { id: 1, name: '玩家 2 (藍)', short: '藍隊', color: 0x3b82f6, colorHex: '#3b82f6' },
    { id: 2, name: '玩家 3 (綠)', short: '綠隊', color: 0x10b981, colorHex: '#10b981' },
    { id: 3, name: '玩家 4 (黃)', short: '黃隊', color: 0xf59e0b, colorHex: '#f59e0b' },
    { id: 4, name: '玩家 5 (紫)', short: '紫隊', color: 0xa855f7, colorHex: '#a855f7' },
    { id: 5, name: '玩家 6 (青)', short: '青隊', color: 0x06b6d4, colorHex: '#06b6d4' }
  ],

  BOARD_TILES: [
    { id: 0,  type: 'start',  name: '年度健檢中心',   icon: '🏥', color: 0x10b981, desc: '經過或停留：抽 1 張道具卡（金幣模式 +6 幣）；若健康度 ≥ 3 額外 -3% 肥胖。' },
    { id: 1,  type: 'daily',  name: '超商補給站',     icon: '🏪', color: 0x94a3b8, desc: '平靜日常，免費獲得 1 張互動道具卡（金幣模式 +3 幣）。' },
    { id: 2,  type: 'sport',  variant: 'jog',    name: '河濱慢跑道',     icon: '🏃', color: 0x0ea5e9, desc: '間歇衝刺 (-7%)、免費慢跑 (-4%) 或伸展收操解除減速。' },
    { id: 3,  type: 'food',   name: '手搖飲一條街',   icon: '🧋', color: 0xf43f5e, desc: '高糖誘惑！可克制忍住保護連擊，或爆喝全糖換取道具卡。', gain: 6, cards: 1 },
    { id: 4,  type: 'veggie', variant: 'bento',  name: '原型健康餐盒',   icon: '🥗', color: 0x22c55e, desc: '高纖燃脂餐 (-6%, +1❤️) 或免費機能調理餐 (-3%, +1❤️, 清異常)。' },
    { id: 5,  type: 'clinic', name: '減重門診 A',     icon: '💉', color: 0xa855f7, desc: '免費衛教諮詢 (+1❤️) 或施打三級瘦瘦針（藥效中鎖定防過量）。' },
    { id: 6,  type: 'fate',   name: '生活突發事件',   icon: '❓', color: 0xf59e0b, desc: '隨機觸發 18 種高互動生活與對賭命運事件！' },
    { id: 7,  type: 'daily',  name: '公園散步',       icon: '🌳', color: 0x94a3b8, desc: '微風徐徐，獲得 1 張互動道具卡（金幣模式 +3 幣）。' },
    { id: 8,  type: 'sport',  variant: 'gym',    name: '重訓健身房',     icon: '🏋️', color: 0x0ea5e9, desc: '專屬「核心增肌訓練」可一次獲得 +2❤️ 健康度，或大重量燃脂！' },
    { id: 9,  type: 'food',   name: '夜市鹽酥雞攤',   icon: '🍗', color: 0xf43f5e, desc: '香氣撲鼻！反彈期克制門檻 +1 且破功額外 +4% 肥胖！', gain: 7, cards: 1 },
    { id: 10, type: 'veggie', variant: 'salad',  name: '生菜沙拉吧',     icon: '🥬', color: 0x22c55e, desc: '高纖燃脂 (-5%, +1❤️) 或腸胃舒緩沙拉（徹底清除虛弱/模糊/反彈）。' },
    { id: 11, type: 'clinic', name: '醫美體雕診所 B', icon: '💉', color: 0xa855f7, desc: '選擇免費諮詢或施打溫和／長效／猛健樂針劑。' },
    { id: 12, type: 'fate',   name: '社群演算法',     icon: '📱', color: 0xf59e0b, desc: '演算法推播神祕事件，考驗你的臨場決策！' },
    { id: 13, type: 'daily',  name: '週末大掃除',     icon: '🧹', color: 0x94a3b8, desc: '整理家裡翻出 1 張實用道具卡（金幣模式 +3 幣）！' },
    { id: 14, type: 'sport',  variant: 'spin',   name: '飛輪有氧教室',   icon: '🚴', color: 0x0ea5e9, desc: '專屬「節奏有氧」燃脂 -4% 同時讓下回步數 +1！' },
    { id: 15, type: 'food',   name: '吃到飽燒肉店',   icon: '🥩', color: 0xf43f5e, desc: '終極誘惑！狂吃一頓 +9% 肥胖，但直接補滿 2 張道具卡！', gain: 9, cards: 2 },
    { id: 16, type: 'veggie', variant: 'mom',    name: '媽媽愛心燙青菜', icon: '🥦', color: 0x22c55e, desc: '獨享滿滿膳食纖維，或外帶一份分享給 3D 場上盟友雙贏！' },
    { id: 17, type: 'clinic', name: '專科減重中心 C', icon: '💉', color: 0xa855f7, desc: '專科醫師評估：衛教諮詢或進階針劑療程。' },
    { id: 18, type: 'fate',   name: '生活突發事件',   icon: '❓', color: 0xf59e0b, desc: '命運轉折點！可能大逆轉也可能踩雷。' },
    { id: 19, type: 'daily',  name: '早睡早起日',     icon: '🛌', color: 0x94a3b8, desc: '充足睡眠恢復精力，抽 1 張道具卡（金幣模式 +3 幣）。' },
    { id: 20, type: 'sport',  variant: 'swim',   name: '國民運動中心',   icon: '🏊', color: 0x0ea5e9, desc: '專屬「全身游泳」燃脂並解除虛弱／模糊，或溫水 SPA 領副作用盾！' },
    { id: 21, type: 'food',   name: '深夜拉麵店',     icon: '🍜', color: 0xf43f5e, desc: '濃郁豚骨湯頭！反彈期克制門檻 +1 且破功額外 +4%！', gain: 7, cards: 1 },
    { id: 22, type: 'veggie', variant: 'med',    name: '高纖地中海餐',   icon: '🥑', color: 0x22c55e, desc: '優質油脂與蔬果，專屬提供「🛡️ 防彈美食免疫盾」！' },
    { id: 23, type: 'clinic', name: '綜合醫院門診 D', icon: '💉', color: 0xa855f7, desc: '完整醫療評估：衛教諮詢或三級瘦瘦針。' }
  ],

  // 13 種高互動道具卡（新增：熱量反彈鏡、乾坤大挪移、順手牽羊）
  ITEM_CARDS: [
    { id: 'boba',     name: '請客喝全糖珍奶', icon: '🧋', type: '干擾 (3D選角)',     tone: 'bad',    chip: '目標 +6% 肥胖',      desc: '點選場上一名對手，立刻讓對方肥胖值 +6% 並中斷連擊！（會被熱量反彈鏡彈回）', tip: '狙擊第一名或快達標 10% 的領先者最有效！', needTarget: true },
    { id: 'spam',     name: '宵夜群組放毒',   icon: '🍕', type: '群體干擾 (3D選角)', tone: 'bad',    chip: '目標及前後2格 +4%',   desc: '點選一名對手，該對手與其前後 2 格內所有對手皆 +4% 肥胖！', tip: '看到好幾人擠在附近時丟出，效益瞬間翻倍！', needTarget: true },
    { id: 'remedy',   name: '網紅業配偏方',   icon: '🧪', type: '混亂盲盒 (3D選角)', tone: 'warn',   chip: '67% 虛弱 / 33% -4%',  desc: '強迫指定對手開盲盒擲骰：1～4 點拉肚子虛弱 1 回合（禁卡＋限步1）；5～6 點意外 -4%（不疊連擊）！', tip: '干擾率高達 67%，專門打亂領先者節奏！', needTarget: true },
    { id: 'spin',     name: '揪團上飛輪課',   icon: '🚴', type: '結盟互助 (3D選角)', tone: 'good',   chip: '雙方 -4% & +1❤️',     desc: '點選一名對手結盟，雙方同時 -4% 肥胖且各 +1 健康度！', tip: '落後玩家互相拉抬，快速衝高健康複利！', needTarget: true },
    { id: 'mirror',   name: '熱量反彈鏡',     icon: '🪞', type: '反制 (自身生效)',   tone: 'purple', chip: '反彈下次對手攻擊',   desc: '張開 1 次反彈護盾！下次遭到對手「珍奶／放毒／偏方／脂肪轉移」攻擊時，完全免疫並反彈回對方身上！', tip: '衝到第一名時先掛這面鏡子，讓狙擊者自食惡果！', needTarget: false },
    { id: 'swap',     name: '乾坤大挪移',     icon: '🔄', type: '換位 (3D選角)',     tone: 'warn',   chip: '與指定對手互換格子', desc: '點選場上任一名對手，雙方瞬間互換所在棋盤位置！（不重複觸發原地塊事件）', tip: '看到對手停在黃金寶箱或診所前，直接跟對方換位搶資源！', needTarget: true },
    { id: 'steal',    name: '順手牽羊',       icon: '🧲', type: '奪牌 (3D選角)',     tone: 'bad',    chip: '偷 1 張卡 (無卡+3%)', desc: '點選一名對手，隨機偷走對方 1 張道具卡；若對方手上沒卡，則改為讓對方驚嚇 +3% 肥胖！', tip: '看到領先者握滿 3 張手牌時果斷出手拆牌！', needTarget: true },
    { id: 'checkup',  name: '定期回診檢查',   icon: '🩺', type: '防禦 (自身生效)',   tone: 'info',   chip: '清異常 + 副作用盾',   desc: '立即清除自身所有負面狀態，並獲得「免疫下一次針劑副作用」護盾。', tip: '打猛健樂之前先開這張，直接無傷享受藥效！', needTarget: false },
    { id: 'coffee',   name: '無糖黑咖啡',     icon: '☕', type: '控步 (自身生效)',   tone: 'info',   chip: '自選步數 +2 或 -2',   desc: '精準控步神器！可自由選擇本回合擲骰步數「+2 衝刺」或「-2 煞車」（最少移動 1 格）。', tip: '算好距離，精準搶奪黃金寶箱、觸發 PK 或完美閃避美食格！', needTarget: false },
    { id: 'will',     name: '防彈意志力',     icon: '🛡️', type: '防禦 (自身生效)',   tone: 'good',   chip: '下回美食免檢且 -2%',  desc: '獲得美食護盾：下次踩到美食格免擲骰直接克制，並反過來 -2% 肥胖。', tip: '前方剛好有燒肉店或夜市時必備！', needTarget: false },
    { id: 'mealrep',  name: '代餐救急包',     icon: '🥤', type: '增益 (自身生效)',   tone: 'good',   chip: '立即 -5% 肥胖',       desc: '立即減少 5% 肥胖值（不增加健康度），衝刺終點線神卡。', tip: '肥胖值在 15% 左右時直接用來收尾奪冠！', needTarget: false },
    { id: 'water2k',  name: '喝足 2000cc 水', icon: '💧', type: '養生 (自身生效)',   tone: 'good',   chip: '-2% 肥胖 & +1❤️',     desc: '大幅提升水分代謝，立即 -2% 肥胖並 +1 健康度！', tip: '無痛累積健康複利與燃脂連擊！', needTarget: false },
    { id: 'menu',     name: '營養師調整菜單', icon: '📋', type: '調理 (自身生效)',   tone: 'purple', chip: '+1❤️ & 解除反彈虛弱', desc: '立即 +1 健康度，並解除停藥反彈期、虛弱與步數減緩狀態。', tip: '雙軌流核心卡，讓打完針的你絕不復胖！', needTarget: false }
  ]
};

const TEAM_PRESETS = SharedGameConfig.TEAM_PRESETS;
const BOARD_TILES  = SharedGameConfig.BOARD_TILES;
const ITEM_CARDS   = SharedGameConfig.ITEM_CARDS;
const TALENTS      = SharedGameConfig.TALENTS;
const AI_PROFILES  = SharedGameConfig.AI_PROFILES;
const EMOTES       = SharedGameConfig.EMOTES;

if (typeof window !== 'undefined') {
  window.SharedGameConfig = SharedGameConfig;
  window.TEAM_PRESETS = TEAM_PRESETS;
  window.BOARD_TILES  = BOARD_TILES;
  window.ITEM_CARDS   = ITEM_CARDS;
  window.TALENTS      = TALENTS;
  window.AI_PROFILES  = AI_PROFILES;
  window.EMOTES       = EMOTES;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SharedGameConfig;
}
