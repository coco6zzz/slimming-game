/* =====================================================================================
   [MODULE 1] SharedGameConfig (v5.2 健康滿層疊加紅利 × 診所防卡死修復 × 四天賦精準平衡版)
   - 已全面移除戰鬥／PK 環節，保留並擴充 14 張緊扣「飲控・美食誘惑・瘦瘦針」主題的互動道具卡
   ===================================================================================== */
const SharedGameConfig = {
  INITIAL_OBESITY: 80,
  WIN_OBESITY: 10,
  DEFAULT_DICE_COUNT: 2,
  INITIAL_CARDS: 2,
  PASSIVE_HEALTH_LOSS: [0, 1, 3, 4, 5, 7],
  HEALTH_OVERFLOW_LOSS: -4,
  COMBO_BONUS_2: -3,
  COMBO_BONUS_3: -5,
  COMBO_BONUS_4: -6,
  COACH_COMBO_4: -7,
  LV5_HEALTH_MULTIPLIER: 1.3,
  CHEST_OBESITY_LOSS: -9,
  START_HEALTH_BONUS: -5,
  DUAL_CHEST_OBESITY_TRIGGER: 35,
  REBOUND_SUPPRESS_HEALTH: 3,
  REBOUND_NATURAL_GAIN: 2,
  VIP_INJECT_BONUS: 3,
  ZEN_VEGGIE_BONUS: 3,

  // 可開關的金幣經濟模式（破產保護：每個地塊都保留 0 元免費選項）
  ECONOMY: {
    INITIAL_COINS: 10,
    START_PASS_REWARD: 6,
    DAILY_REWARD: 3,
    CHEST_REWARD: 5,
    CLINIC_COSTS: { mild: 4, weekly: 7, strong: 10 },
    VIP_CLINIC_DISCOUNT: 2,
    SPORT_PAID_COST: 2,
    VEGGIE_PAID_COST: 2,
    FOOD_BINGE_COST: 2
  },

  // 6 種可於房間內自由切換的 3D Q 版角色建模（全部支援動態胖瘦體型變化！）
  CHARACTER_MODELS: [
    { id: 'human', icon: '🏃', name: '元氣運動員', desc: '經典 Q 版造型＋專屬天賦頭飾' },
    { id: 'bear',  icon: '🐻', name: '圓滾胖達熊', desc: '毛絨圓耳、奶油圓肚與可愛小圓尾' },
    { id: 'cat',   icon: '🐱', name: '橘貓小霸王', desc: '粉嫩尖耳、俏皮鬍鬚與翹翹貓尾巴' },
    { id: 'bunny', icon: '🐰', name: '蹦蹦長耳兔', desc: '超萌雙長兔耳、兔牙微笑與毛球尾' },
    { id: 'dino',  icon: '🦖', name: '呆萌小恐龍', desc: '彩色背鰭刺、Q 萌長吻與恐龍小尾' },
    { id: 'robot', icon: '🤖', name: '未來機甲寶', desc: '發光護目鏡、天線光球與能量核心' }
  ],

  // 4 大開局角色天賦（搭配專屬 3D 頭飾／造型配件！）
  TALENTS: [
    {
      id: 'coach',
      icon: '🏋️',
      name: '健身教練',
      short: '開局+1❤️/運動-2%/4連擊-7%',
      desc: '開局自帶 +1❤️ 健康度、運動格額外 -2% 肥胖，且 4 層燃脂連擊上限提升至 -7%（專屬 3D 運動帽＋啞鈴造型）。'
    },
    {
      id: 'zen',
      icon: '🧘',
      name: '自律達人',
      short: '開局美食盾/飲食-3%/克制疊連擊',
      desc: '開局自帶「🛡️ 美食盾」、健康飲食格額外 -3% 肥胖、美食門檻 -1 且免疫吃播，成功克制美食可 -3% 並疊加燃脂連擊！'
    },
    {
      id: 'vip',
      icon: '💎',
      name: '醫美 VIP',
      short: '療程額外-3%/風險-10%',
      desc: '診所施打針劑或專屬醫美療程額外 -3% 肥胖、副作用機率 -10%，金幣模式費用 -2 幣（專屬 3D 墨鏡＋金冠造型）。'
    },
    {
      id: 'tycoon',
      icon: '🃏',
      name: '道具大亨',
      short: '開局3卡/上限4張',
      desc: '開局直接獲得 3 張道具卡（一般玩家 2 張），手牌上限擴充至 4 張（專屬 3D 紳士禮帽造型）。'
    }
  ],

  // 3 種 AI 電腦補位流派
  AI_PROFILES: [
    { id: 'gym',    icon: '🤖🏋️', label: '健身狂 AI',  defaultTalent: 'coach',  defaultModel: 'dino',  desc: '穩健累積健康複利，偏好運動與健康餐' },
    { id: 'drug',   icon: '🤖💉', label: '針劑流 AI',  defaultTalent: 'vip',    defaultModel: 'cat',   desc: '熱衷嘗試各類瘦瘦針與美食惡作劇，節奏極快' },
    { id: 'hybrid', icon: '🤖⚖️', label: '雙軌派 AI',  defaultTalent: 'tycoon', defaultModel: 'robot', desc: '先養健康防反彈，再抓時機打針與搶寶箱' }
  ],

  // 8 種生活化快捷表情／互動泡泡
  EMOTES: [
    { id: 'boba',   icon: '🧋', text: '請喝珍奶!' },
    { id: 'cake',   icon: '🍰', text: '分你吃甜點' },
    { id: 'drug',   icon: '💉', text: '瘦瘦針警告' },
    { id: 'help',   icon: '😱', text: '別害我破功' },
    { id: 'fire',   icon: '🔥', text: '燃脂衝刺!' },
    { id: 'muscle', icon: '💪', text: '自律超人' },
    { id: 'laugh',  icon: '🤣', text: '笑死哈哈' },
    { id: 'regift', icon: '🙅', text: '禮貌婉拒!' }
  ],

  TEAM_PRESETS: [
    { id: 0, name: '玩家 1 (紅)', short: '紅隊', color: 0xef4444, colorHex: '#ef4444' },
    { id: 1, name: '玩家 2 (藍)', short: '藍隊', color: 0x2563eb, colorHex: '#2563eb' },
    { id: 2, name: '玩家 3 (綠)', short: '綠隊', color: 0x059669, colorHex: '#059669' },
    { id: 3, name: '玩家 4 (黃)', short: '黃隊', color: 0xd97706, colorHex: '#f59e0b' },
    { id: 4, name: '玩家 5 (紫)', short: '紫隊', color: 0x9333ea, colorHex: '#a855f7' },
    { id: 5, name: '玩家 6 (青)', short: '青隊', color: 0x0891b2, colorHex: '#06b6d4' }
  ],

  BOARD_TILES: [
    { id: 0,  type: 'start',  name: '年度健檢中心',   icon: '🏥', color: 0x10b981, desc: '經過或停留：抽 1 張道具卡（金幣模式 +6 幣）；若健康度 ≥ 3 額外 -5% 肥胖。' },
    { id: 1,  type: 'daily',  variant: 'store', name: '超商補給站',     icon: '🏪', color: 0x6366f1, desc: '平靜日常，免費獲得 1 張互動道具卡（金幣模式 +3 幣）。' },
    { id: 2,  type: 'sport',  variant: 'jog',   name: '河濱慢跑道',     icon: '🏃', color: 0x0284c7, desc: '間歇衝刺 (-8%, +1❤️)、免費慢跑 (-6%, +1❤️) 或伸展收操解除減速。' },
    { id: 3,  type: 'food',   variant: 'boba',  name: '手搖飲一條街',   icon: '🧋', color: 0xf43f5e, desc: '高糖誘惑！可克制忍住保護連擊，或爆喝全糖換取道具卡。', gain: 6, cards: 1 },
    { id: 4,  type: 'veggie', variant: 'bento', name: '原型健康餐盒',   icon: '🥗', color: 0x16a34a, desc: '高蛋白燃脂盒 (-8%, +1❤️) 或免費機能調理餐 (-4%, +1❤️, 清異常)。' },
    { id: 5,  type: 'clinic', variant: 'c1',    name: '減重門診 A',     icon: '💉', color: 0x9333ea, desc: '專屬「精密體脂檢測 (+1❤️ & 抽1卡)」或施打三級強化瘦瘦針（藥效期自帶抑食效果！）。' },
    { id: 6,  type: 'fate',   variant: 'q1',    name: '生活突發事件',   icon: '❓', color: 0xf59e0b, desc: '隨機觸發 18 種貼近生活的減重與健康抉擇事件！' },
    { id: 7,  type: 'daily',  variant: 'park',  name: '公園散步',       icon: '🌳', color: 0x6366f1, desc: '微風徐徐，獲得 1 張互動道具卡（金幣模式 +3 幣）。' },
    { id: 8,  type: 'sport',  variant: 'gym',   name: '重訓健身房',     icon: '🏋️', color: 0x0284c7, desc: '大重量深蹲 (-9%, +1❤️) 或專屬「核心增肌專班 (-4%, +2❤️, 下回-1步)」！' },
    { id: 9,  type: 'food',   variant: 'fry',   name: '夜市鹽酥雞攤',   icon: '🍗', color: 0xf43f5e, desc: '香氣撲鼻！反彈期克制門檻 +1 且破功額外 +4% 肥胖！', gain: 7, cards: 1 },
    { id: 10, type: 'veggie', variant: 'salad', name: '生菜沙拉吧',     icon: '🥬', color: 0x16a34a, desc: '高纖燃脂 (-7%, +1❤️) 或腸胃舒緩沙拉 (-4%, +1❤️, 徹底清除虛弱/模糊/反彈)。' },
    { id: 11, type: 'clinic', variant: 'c2',    name: '醫美體雕診所 B', icon: '💉', color: 0x9333ea, desc: '提供「🩺 免費衛教諮詢 (+1❤️)」、專屬「✨ 冷凍減脂體雕艙」或三級強化瘦瘦針！' },
    { id: 12, type: 'fate',   variant: 'phone', name: '社群演算法',     icon: '📱', color: 0xf59e0b, desc: '演算法推播神祕貼文與生活事件，考驗你的臨場決策！' },
    { id: 13, type: 'daily',  variant: 'clean', name: '週末大掃除',     icon: '🧹', color: 0x6366f1, desc: '整理家裡翻出 1 張實用道具卡（金幣模式 +3 幣）！' },
    { id: 14, type: 'sport',  variant: 'spin',  name: '飛輪有氧教室',   icon: '🚴', color: 0x0284c7, desc: '魔鬼衝刺 (-9%, +1❤️) 或專屬「節奏有氧 (-6%, +1❤️, 下回步數+1)」！' },
    { id: 15, type: 'food',   variant: 'bbq',   name: '吃到飽燒肉店',   icon: '🥩', color: 0xf43f5e, desc: '終極誘惑！狂吃一頓 +9% 肥胖，但直接補滿 2 張道具卡！', gain: 9, cards: 2 },
    { id: 16, type: 'veggie', variant: 'mom',   name: '媽媽愛心燙青菜', icon: '🥦', color: 0x16a34a, desc: '獨享滿滿燙青菜 (-7%, +1❤️)，或外帶分享給 3D 場上盟友雙方各 -5% & +1❤️！' },
    { id: 17, type: 'clinic', variant: 'c3',    name: '專科減重中心 C', icon: '💉', color: 0x9333ea, desc: '提供「🩺 免費衛教諮詢 (+1❤️)」、專屬「🧪 雙效雞尾酒處方」或三級強化瘦瘦針！' },
    { id: 18, type: 'fate',   variant: 'q2',    name: '生活突發事件',   icon: '❓', color: 0xf59e0b, desc: '命運轉折點！可能大逆轉也可能遇到美食誘惑。' },
    { id: 19, type: 'daily',  variant: 'sleep', name: '早睡早起日',     icon: '🛌', color: 0x6366f1, desc: '充足睡眠恢復精力，抽 1 張道具卡（金幣模式 +3 幣）。' },
    { id: 20, type: 'sport',  variant: 'swim',  name: '國民運動中心',   icon: '🏊', color: 0x0284c7, desc: 'HIIT 循環 (-9%, +1❤️) 或專屬「全身游泳 (-7%, +1❤️, 清虛弱模糊)」！' },
    { id: 21, type: 'food',   variant: 'ramen', name: '深夜拉麵店',     icon: '🍜', color: 0xf43f5e, desc: '濃郁豚骨湯頭！反彈期克制門檻 +1 且破功額外 +4%！', gain: 7, cards: 1 },
    { id: 22, type: 'veggie', variant: 'med',   name: '高纖地中海餐',   icon: '🥑', color: 0x16a34a, desc: '地中海高纖餐 (-7%, +1❤️) 或專屬「🛡️ 飽足抗誘惑輕食 (-4%, +1❤️ & 美食盾)」！' },
    { id: 23, type: 'clinic', variant: 'c4',    name: '綜合醫院門診 D', icon: '💉', color: 0x9333ea, desc: '提供「🩺 免費衛教諮詢 (+1❤️)」、專屬「🛡️ 醫師監護安全療程 (0%副作用)」或三級瘦瘦針！' }
  ],

  // 14 張緊扣「瘦身・美食誘惑・飲控生活」主題道具卡（無戰鬥/武俠詞彙）
  ITEM_CARDS: [
    // --- 6 張主題陷害／惡作劇道具 ---
    { id: 'boba',       name: '請客喝全糖珍奶', icon: '🧋', type: '美食陷害 (3D選角)', tone: 'bad',    chip: '目標 +6% 肥胖',      desc: '熱情請場上一名玩家喝全糖去冰珍奶，讓對方 +6% 肥胖並中斷燃脂連擊！', tip: '用來拖慢快達標 10% 的領先者最有效！', needTarget: true },
    { id: 'spam',       name: '宵夜群組放毒',   icon: '🍕', type: '群體誘惑 (3D選角)', tone: 'bad',    chip: '目標及前後2格 +4%',   desc: '半夜在群組狂發鹹酥雞與披薩照，目標與其前後 2 格內其他玩家皆嘴饞 +4% 肥胖！', tip: '看到好幾人擠在同一區時放毒，效果直接翻倍！', needTarget: true },
    { id: 'dessert',    name: '塞一塊提拉米蘇', icon: '🍰', type: '甜點陷阱 (3D選角)', tone: 'bad',    chip: '目標 +4% & 下回-1步', desc: '笑著說「吃一口不會胖啦！」硬塞高糖甜點給指定玩家，對方 +4% 肥胖且吃飽犯睏下回步數 -1！', tip: '同時增加肥胖又讓對方減速，完美打亂踩點計劃！', needTarget: true },
    { id: 'bingewatch', name: '推坑熬夜追劇',   icon: '🛋️', type: '作息陷阱 (3D選角)', tone: 'warn',   chip: '目標 +3% & 下回-2步', desc: '安利神劇讓指定玩家熬夜當沙發馬鈴薯！對方水腫 +3% 肥胖、中斷連擊，且隔天沒精神下回步數 -2！', tip: '阻止領先者搶黃金寶箱或衝進診所的作息陷害神卡！', needTarget: true },
    { id: 'remedy',     name: '網紅業配偏方',   icon: '🧪', type: '盲盒惡作劇 (3D選角)', tone: 'warn', chip: '67% 虛弱 / 33% 無效',  desc: '推坑指定玩家試吃來路不明的瘦身果凍：擲出 1～4 點拉肚子虛弱 1 回合（禁卡＋限步1）；5～6 點純屬吃心酸無效（0%）！', tip: '絕不倒幫對手瘦身，有 67% 高機率打亂領先者節奏！', needTarget: true },
    { id: 'swapbento',  name: '偷換炸雞便當',   icon: '🍱', type: '換餐惡作劇 (3D選角)', tone: 'bad',  chip: '換走 1 卡 (無卡+3%)', desc: '偷偷把對手的健康餐盒換成炸雞腿便當——順手拿走對方 1 張道具卡；若對方手上沒卡，則改為嘴饞 +3% 肥胖！', tip: '看到有人握滿手牌時果斷出手拆牌！', needTarget: true },

    // --- 8 張生活防禦、結盟、控步與健康道具 ---
    { id: 'regift',     name: '禮貌婉拒轉送',   icon: '🙅', type: '防禦反制 (自身生效)', tone: 'purple', chip: '把下次美食陷害轉送回去', desc: '開啟禮貌飲控護罩！下次遭到對手「珍奶／放毒／甜點／追劇／偏方／偷換便當」任何陷害時，直接微笑轉送回對方身上！', tip: '跑在第一名時先掛著這張，讓想請客的人自己喝回去！', needTarget: false },
    { id: 'spin',       name: '揪團上飛輪課',   icon: '🚴', type: '運動結盟 (3D選角)',   tone: 'good',   chip: '雙方 -5% & +1❤️',     desc: '約場上一名玩家一起去踩飛輪流汗，雙方同時 -5% 肥胖且各 +1 健康度！', tip: '落後玩家互相拉抬，快速衝高健康複利！', needTarget: true },
    { id: 'checkup',    name: '定期回診檢查',   icon: '🩺', type: '醫療防禦 (自身生效)', tone: 'info',   chip: '清異常 + 副作用盾',   desc: '立即清除自身所有負面狀態，並獲得「免疫下一次針劑副作用」護盾。', tip: '打猛健樂之前先開這張，直接無傷享受藥效！', needTarget: false },
    { id: 'coffee',     name: '無糖黑咖啡',     icon: '☕', type: '精準控步 (自身生效)', tone: 'info',   chip: '自選步數 +2 或 -2',   desc: '提神控步神器！可自由選擇本回合擲骰步數「+2 加速」或「-2 慢走」（最少移動 1 格）。', tip: '算好距離，精準搶奪黃金寶箱、進診所或完美閃避美食格！', needTarget: false },
    { id: 'will',       name: '防彈意志力',     icon: '🛡️', type: '飲食防禦 (自身生效)', tone: 'good',   chip: '下回美食免檢且 -3%',  desc: '獲得美食護盾：下次踩到美食格免擲骰直接克制，並反過來 -3% 肥胖。', tip: '前方剛好有燒肉店或夜市時必備！', needTarget: false },
    { id: 'mealrep',    name: '代餐救急包',     icon: '🥤', type: '速效飲控 (自身生效)', tone: 'good',   chip: '立即 -6% 肥胖',       desc: '立即減少 6% 肥胖值（不增加健康度），衝刺終點線神卡。', tip: '肥胖值在 16% 左右時直接用來收尾達標！', needTarget: false },
    { id: 'water2k',    name: '喝足 2000cc 水', icon: '💧', type: '養生習慣 (自身生效)', tone: 'good',   chip: '-3% 肥胖 & +1❤️',     desc: '大幅提升水分代謝，立即 -3% 肥胖並 +1 健康度（不疊加燃脂連擊）！', tip: '穩定累積健康複利的萬用養生卡！', needTarget: false },
    { id: 'menu',       name: '營養師調整菜單', icon: '📋', type: '專業調理 (自身生效)', tone: 'purple', chip: '+1❤️ & 解除反彈虛弱', desc: '立即 +1 健康度，並解除停藥反彈期、虛弱與步數減緩狀態。', tip: '雙軌流核心卡，讓打完針的你絕不復胖！', needTarget: false },
    { id: 'saline',     name: '偷換生理食鹽水', icon: '💉', type: '醫療惡作劇 (3D選角)', tone: 'bad',    chip: '清空對手藥效 & +4%',  desc: '偷偷把對手的瘦瘦針掉包成生理食鹽水！若目標正在藥效持續期，立即清空剩餘藥效並使其 +4% 肥胖；若沒在打針，則改請喝含糖能量飲 +5% 肥胖！', tip: '專剋剛打完長效針或猛健樂的對手，直接廢掉對方後續藥效！', needTarget: true },
    { id: 'hiitcard',   name: '高強度間歇衝刺', icon: '⚡', type: '運動爆發 (自身生效)', tone: 'good',   chip: '-7% 肥胖 & +1❤️',     desc: '隨時隨地來一組 Tabata 燃脂衝刺！立即 -7% 肥胖、+1 健康度並疊加連擊，代價是下回合腿軟步數 -1。', tip: '連擊狀態下打出可一次暴扣 -12%～-13% 肥胖！', needTarget: false }
  ]
};

const TEAM_PRESETS = SharedGameConfig.TEAM_PRESETS;
const BOARD_TILES  = SharedGameConfig.BOARD_TILES;
const ITEM_CARDS   = SharedGameConfig.ITEM_CARDS;
const TALENTS      = SharedGameConfig.TALENTS;
const CHARACTER_MODELS = SharedGameConfig.CHARACTER_MODELS;
const AI_PROFILES  = SharedGameConfig.AI_PROFILES;
const EMOTES       = SharedGameConfig.EMOTES;

if (typeof window !== 'undefined') {
  window.SharedGameConfig = SharedGameConfig;
  window.TEAM_PRESETS = TEAM_PRESETS;
  window.BOARD_TILES  = BOARD_TILES;
  window.ITEM_CARDS   = ITEM_CARDS;
  window.TALENTS      = TALENTS;
  window.CHARACTER_MODELS = CHARACTER_MODELS;
  window.AI_PROFILES  = AI_PROFILES;
  window.EMOTES       = EMOTES;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SharedGameConfig;
}
