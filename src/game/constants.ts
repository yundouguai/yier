export type Point2D = [number, number];

export interface RectTile {
  kind: 'rect';
  x: number;
  z: number;
  w: number;
  d: number;
  cx: number;
  cz: number;
}

export interface TriTile {
  kind: 'tri';
  pts: Point2D[];
  cx: number;
  cz: number;
}

export type RingTile = RectTile | TriTile;

export type Species = 'panda' | 'bear';
export type CharKey = 'yier' | 'caomei' | 'xiangyu' | 'bubu' | 'mocha' | 'haiyan';
export type PlayerType = 'human' | 'ai';

export interface CharacterDef {
  key: CharKey;
  name: string;
  species: Species;
  body: number;
  ear: number;
  foot: number;
  blush: number;
  color: number;
  colorLight: number;
  baseTint: number;
  uiColor: string;
}

export interface SlotDef {
  slotId: number;
  start: number;
  court: Point2D;
  launch: Point2D;
  gate: Point2D;
  gateAxis: 'x' | 'z';
  home: Point2D[];
  final: Point2D;
  base: Point2D[];
  toy: Point2D;
  finalYaw: number;
}

export type AiPersonality = 'vengeful' | 'chill' | 'rusher' | 'tactician';

export interface AiPersonalityDef {
  id: AiPersonality;
  name: string;
  badge: string;
  icon: string;
  color: string;
  desc: string;
  shopPriority: ItemType[];
}

export const AI_PERSONALITY_ORDER: AiPersonality[] = [
  'vengeful',
  'chill',
  'rusher',
  'tactician',
];

export const AI_PERSONALITIES: Record<AiPersonality, AiPersonalityDef> = {
  vengeful: {
    id: 'vengeful',
    name: '记仇型',
    badge: '记仇',
    icon: '😠',
    color: '#e11d48',
    desc: '记小本本！被踩或被炸必记仇，优先导弹与追击报复',
    shopPriority: ['missile', 'shield', 'sixDie', 'refuel', 'twinDice'],
  },
  chill: {
    id: 'chill',
    name: '佛系型',
    badge: '佛系',
    icon: '🍵',
    color: '#0d9488',
    desc: '随缘出行，偏爱护盾保平安，极少主动踩人与乱放导弹',
    shopPriority: ['shield', 'refuel', 'twinDice', 'sixDie', 'missile'],
  },
  rusher: {
    id: 'rusher',
    name: '激进速通',
    badge: '激进',
    icon: '⚡',
    color: '#ea580c',
    desc: '只想最快通关！狂抢加速道具，挡路敌机一律踩回起点',
    shopPriority: ['sixDie', 'refuel', 'twinDice', 'missile', 'shield'],
  },
  tactician: {
    id: 'tactician',
    name: '精算稳健',
    badge: '精算',
    icon: '🧠',
    color: '#6366f1',
    desc: '讲究收益与节奏，擅长叠机推进与精准打击领跑者',
    shopPriority: ['sixDie', 'missile', 'shield', 'twinDice', 'refuel'],
  },
};

export type PlayerConfig = CharacterDef &
  SlotDef & {
    type: PlayerType;
    personality?: AiPersonality;
  };

export interface SeatConfig {
  on: boolean;
  char: CharKey;
  type: PlayerType;
  personality?: AiPersonality;
}

export type ItemType = 'sixDie' | 'twinDice' | 'refuel' | 'shield' | 'missile';
export type ItemCategory = 'attack' | 'defense' | 'counter';

export interface ItemDef {
  type: ItemType;
  name: string;
  category: ItemCategory;
  categoryLabel: string;
  icon: string;
  shortEffect: string;
  limitNote: string;
  desc: string;
  accentColor: string;
}

export const ITEM_ORDER: ItemType[] = ['sixDie', 'twinDice', 'refuel', 'shield', 'missile'];

export const ITEM_DEFS: Record<ItemType, ItemDef> = {
  sixDie: {
    type: 'sixDie',
    name: '幸运草莓蛋糕',
    category: 'attack',
    categoryLabel: '加速甜点',
    icon: '🍰',
    shortEffect: '下次必出 6 点',
    limitNote: '没有连投效果',
    desc: '下一次掷骰必定出 6 点。',
    accentColor: '#e85d75',
  },
  twinDice: {
    type: 'twinDice',
    name: '双倍珍珠奶茶',
    category: 'attack',
    categoryLabel: '加速饮品',
    icon: '🧋',
    shortEffect: '同时掷两颗骰子',
    limitNote: '总和 ≥5 可起飞 · 无连投',
    desc: '同时掷两颗骰子，按点数之和前进。',
    accentColor: '#c97b3e',
  },
  refuel: {
    type: 'refuel',
    name: '再来一口小饼干',
    category: 'attack',
    categoryLabel: '元气零食',
    icon: '🍪',
    shortEffect: '额外多一次投骰',
    limitNote: '连 6 仍计入上限',
    desc: '本回合移动后再额外投骰 1 次。',
    accentColor: '#d98a2b',
  },
  shield: {
    type: 'shield',
    name: '软绵绵泡泡罩',
    category: 'counter',
    categoryLabel: '反制守护',
    icon: '🫧',
    shortEffect: '抵挡一次踩踏、航线击落、导弹或小黄蜂',
    limitNote: '不可叠加 · 合体留 1 层',
    desc: '为场上非基地、非终点的小熊整叠套盾，抵挡一次踩踏、航线击落、导弹或小黄蜂；不阻止蜂蜜醉睡或换位。抹茶反震仅在外环被踩碎盾时触发。',
    accentColor: '#3b9ae1',
  },
  missile: {
    type: 'missile',
    name: '奶油派炸弹',
    category: 'attack',
    categoryLabel: '俏皮恶作剧',
    icon: '🥧',
    shortEffect: '敌方棋子后退 6 格',
    limitNote: '起点终点除外 · 最多退至起点',
    desc: '指定敌方小熊后退 6 格（叠叠乐整体同退）。',
    accentColor: '#9b6bff',
  },
};

export type ProgressStage = 0 | 1 | 2 | 3;

/** 按阶段（全场最多完赛棋子数 0/1/2/3）配置「一二的馈赠」各道具权重/概率 */
export const GIFT_QUEST_ITEM_WEIGHTS: Record<ProgressStage, Record<ItemType, number>> = {
  // 阶段 0：奶油派 0%、泡泡罩 10%，其余 3 种平分剩余 90%
  0: { sixDie: 30, twinDice: 30, refuel: 30, shield: 10, missile: 0 },
  // 阶段 1：奶油派 5%、泡泡罩 10%，其余 3 种平分剩余 85%
  1: { sixDie: 85 / 3, twinDice: 85 / 3, refuel: 85 / 3, shield: 10, missile: 5 },
  // 阶段 2~3：奶油派 10%，其余 4 种平分剩余 90%
  2: { sixDie: 22.5, twinDice: 22.5, refuel: 22.5, shield: 22.5, missile: 10 },
  3: { sixDie: 18.75, twinDice: 18.75, refuel: 18.75, shield: 18.75, missile: 25 },
};

/** 按阶段（全场最多完赛棋子数 0/1/2/3）配置「道具商店」各道具出现权重/概率 */
export const SHOP_ITEM_WEIGHTS: Record<ProgressStage, Record<ItemType, number>> = {
  // 阶段 0：奶油派 0%，其余 4 种平均分配
  0: { sixDie: 25, twinDice: 25, refuel: 25, shield: 25, missile: 0 },
  // 阶段 1：奶油派 10%，其余 4 种平分剩余 90%
  1: { sixDie: 20, twinDice: 20, refuel: 20, shield: 20, missile: 20 },
  // 阶段 2~3：所有道具概率平均分配
  2: { sixDie: 20, twinDice: 20, refuel: 20, shield: 20, missile: 20 },
  3: { sixDie: 20, twinDice: 20, refuel: 20, shield: 20, missile: 20 },
};

export interface PlayerQuestState {
  roll1: number;
  roll2: number;
  stomped: number;
}

export interface PlayerKdaStats {
  stomps: number;
  stomped: number;
  shieldBreaks: number;
}

export interface ItemTargetChoice {
  pid: number;
  idx: number;
  ownerName: string;
  ownerColor: string;
  pos: number;
  shielded: boolean;
  stackCount: number;
}

export type GamePhase =
  | 'idle'
  | 'awaitRoll'
  | 'rolling'
  | 'awaitMove'
  | 'moving'
  | 'shopChoice'
  | 'honeyPotPlace'
  | 'fireworksGame'
  | 'aiWait'
  | 'over';

export type GraphicsQuality = 'high' | 'medium' | 'low';

export type CameraMode = 'follow' | 'top' | 'free';

export interface HudPlayerSnapshot {
  charKey: CharKey;
  name: string;
  species: Species;
  type: PlayerType;
  colorHex: string;
  uiColor: string;
  doneCount: number;
  finishRank: number | null;
  active: boolean;
  items: Record<ItemType, number>;
  quest: PlayerQuestState;
  talentCharges?: number;
  personalBuffs?: {
    id: RandomEventId;
    icon: string;
    name: string;
    detail: string;
    accentColor: string;
  }[];
  kda: PlayerKdaStats;
}

export type TimeOfDay = 'morning' | 'noon' | 'afternoon' | 'evening';

export interface TimeOfDayPreset {
  label: string;
  icon: string;
  skyBgHex: number;
  skyZenithHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunColorHex: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  fillColorHex: number;
  fillIntensity: number;
  envIntensity: number;
  exposure: number;
  lanternEmissive: number;
  lanternLightScale: number;
  fireflyOpacity: number;
  mistOpacity: number;
  cloudOpacity: number;
  leafOpacity: number;
  starOpacity: number;
  waterTintHex: number;
}

export type MapId = 'ancient_city';

export interface MapConfig {
  id: MapId;
  name: string;
  subtitle: string;
  icon: string;
  skyBgHex: number;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  themeAccent: string;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunColorHex: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  fillColorHex: number;
  fillIntensity: number;
  enablePoemBubbles: boolean;
  enableCritterSpawns: boolean;
  timePresets: Record<TimeOfDay, TimeOfDayPreset>;
}

export const MAP_ORDER: MapId[] = ['ancient_city'];

export const MAPS: Record<MapId, MapConfig> = {
  ancient_city: {
    id: 'ancient_city',
    name: '古城 · 熊熊坊',
    subtitle: '护城河 · 熊熊坊 · 江南庭院',
    icon: '🏯',
    skyBgHex: 0xdbe8df,
    fogHex: 0xdbe8df,
    fogNear: 48,
    fogFar: 108,
    themeAccent: '#2c9a60',
    hemiSkyHex: 0xfff5e4,
    hemiGroundHex: 0x8ea874,
    hemiIntensity: 0.72,
    sunColorHex: 0xffdfb0,
    sunIntensity: 1.32,
    sunPosition: [8, 16, 7],
    fillColorHex: 0xd0e2f2,
    fillIntensity: 0.34,
    enablePoemBubbles: true,
    enableCritterSpawns: true,
    timePresets: {
      morning: {
        label: '清晨',
        icon: '🌅',
        skyBgHex: 0xfce0cf,
        skyZenithHex: 0x7cb8f0,
        skyHorizonHex: 0xfbe0d0,
        fogHex: 0xf9e2d2,
        fogNear: 38,
        fogFar: 96,
        hemiSkyHex: 0xfff0e6,
        hemiGroundHex: 0x87a872,
        hemiIntensity: 0.78,
        sunColorHex: 0xffbe88,
        sunIntensity: 1.48,
        sunPosition: [18, 5.2, 8],
        fillColorHex: 0xdce8ff,
        fillIntensity: 0.40,
        envIntensity: 0.36,
        exposure: 1.04,
        lanternEmissive: 0.35,
        lanternLightScale: 0.0,
        fireflyOpacity: 0.0,
        mistOpacity: 0.45,
        cloudOpacity: 0.32,
        leafOpacity: 0.0,
        starOpacity: 0.0,
        waterTintHex: 0xffeadc,
      },
      noon: {
        label: '中午',
        icon: '☀️',
        skyBgHex: 0xc5e6fc,
        skyZenithHex: 0x4b9ce8,
        skyHorizonHex: 0xcfeafd,
        fogHex: 0xd8ecf9,
        fogNear: 68,
        fogFar: 150,
        hemiSkyHex: 0xfff8e8,
        hemiGroundHex: 0x92ad77,
        hemiIntensity: 0.72,
        sunColorHex: 0xffe39a,
        sunIntensity: 1.28,
        sunPosition: [4, 24, 3],
        fillColorHex: 0xe2eff8,
        fillIntensity: 0.30,
        envIntensity: 0.34,
        exposure: 0.98,
        lanternEmissive: 0.05,
        lanternLightScale: 0.0,
        fireflyOpacity: 0.0,
        mistOpacity: 0.0,
        cloudOpacity: 0.92,
        leafOpacity: 0.0,
        starOpacity: 0.0,
        waterTintHex: 0xffffff,
      },
      afternoon: {
        label: '下午',
        icon: '🌇',
        skyBgHex: 0xf4b378,
        skyZenithHex: 0x4a66a6,
        skyHorizonHex: 0xf4ad72,
        fogHex: 0xefaa72,
        fogNear: 34,
        fogFar: 90,
        hemiSkyHex: 0xffc486,
        hemiGroundHex: 0x7b604b,
        hemiIntensity: 0.66,
        sunColorHex: 0xff7b36,
        sunIntensity: 1.88,
        sunPosition: [-19, 6.2, 8],
        fillColorHex: 0x9c90d0,
        fillIntensity: 0.36,
        envIntensity: 0.24,
        exposure: 1.03,
        lanternEmissive: 0.95,
        lanternLightScale: 0.38,
        fireflyOpacity: 0.16,
        mistOpacity: 0.0,
        cloudOpacity: 0.45,
        leafOpacity: 0.9,
        starOpacity: 0.1,
        waterTintHex: 0xffcfa4,
      },
      evening: {
        label: '夜晚',
        icon: '🌙',
        skyBgHex: 0x0f182e,
        skyZenithHex: 0x091024,
        skyHorizonHex: 0x18284a,
        fogHex: 0x14203d,
        fogNear: 28,
        fogFar: 82,
        hemiSkyHex: 0x3b5896,
        hemiGroundHex: 0x191e36,
        hemiIntensity: 0.52,
        sunColorHex: 0x9cc0ff,
        sunIntensity: 0.84,
        sunPosition: [-12, 16, -10],
        fillColorHex: 0x3b538a,
        fillIntensity: 0.36,
        envIntensity: 0.16,
        exposure: 1.0,
        lanternEmissive: 2.9,
        lanternLightScale: 1.0,
        fireflyOpacity: 1.0,
        mistOpacity: 0.0,
        cloudOpacity: 0.0,
        leafOpacity: 0.14,
        starOpacity: 0.96,
        waterTintHex: 0x5c7ca8,
      },
    },
  },
};

export interface KillBannerEvent {
  key: number;
  kills: number;
  title: string;
  subtitle: string;
  playerName: string;
  playerCharKey: CharKey;
  playerColor: string;
}

export interface GiftQuestEvent {
  questType?: 'gift' | 'bubu';
  isLocalHuman: boolean;
  playerName: string;
  playerCharKey: CharKey;
  playerColor: string;
  item: ItemType;
  key: number;
}

export interface HudEmoteEvent {
  pid: number;
  text: string;
  key: number;
}

export type LanternKind = 'good' | 'random';

export type RandomEventTheme = 'auspicious' | 'festival' | 'weather' | 'mischief';

export type RandomEventId =
  | 'headwind'
  | 'flightRest'
  | 'koiTailwind'
  | 'wishDirect'
  | 'beeDetour'
  | 'honeyNap'
  | 'gardenBox'
  | 'swapPos'
  | 'windBoost'
  | 'luckyExtra'
  | 'cityFireworks';

export interface RandomEventDef {
  id: RandomEventId;
  name: string;
  icon: string;
  scope: 'global' | 'personal';
  tendency: 'brake' | 'fun' | 'boost';
  theme: RandomEventTheme;
  durationRounds: number;
  shortDesc: string;
  codexHint: string;
  accentColor: string;
  badgeText: string;
}

export const STAGE_ROUND_BUDGETS = [12, 8, 8, 12] as const;
export const STAGE_CUM_TARGETS = [12, 20, 28, 40] as const;

export const RANDOM_EVENT_ORDER: RandomEventId[] = [
  'koiTailwind',
  'wishDirect',
  'windBoost',
  'luckyExtra',
  'cityFireworks',
  'gardenBox',
  'swapPos',
  'beeDetour',
  'honeyNap',
  'headwind',
  'flightRest',
];

export const RANDOM_EVENT_DEFS: Record<RandomEventId, RandomEventDef> = {
  headwind: {
    id: 'headwind',
    name: '古城穿堂风',
    icon: '🍃',
    scope: 'global',
    tendency: 'brake',
    theme: 'weather',
    durationRounds: 2,
    shortDesc: '全员外圈步数 -1（最低走 1 格）',
    codexHint: '全员外圈步数 -1（持续 2 轮）',
    accentColor: '#4f78c4',
    badgeText: '全局干扰',
  },
  flightRest: {
    id: 'flightRest',
    name: '仙鹤歇翅中',
    icon: '☁️',
    scope: 'global',
    tendency: 'brake',
    theme: 'weather',
    durationRounds: 2,
    shortDesc: '4 条航线暂停直飞，落格改为同色跳',
    codexHint: '航线暂停直飞（持续 2 轮）',
    accentColor: '#5c72b8',
    badgeText: '全局干扰',
  },
  koiTailwind: {
    id: 'koiTailwind',
    name: '锦鲤衔风来',
    icon: '🎏',
    scope: 'global',
    tendency: 'boost',
    theme: 'auspicious',
    durationRounds: 2,
    shortDesc: '全员外圈 +2，掷出 4/5/6 可起飞',
    codexHint: '全员外圈 +2 且 4/5/6 可起飞（持续 2 轮）',
    accentColor: '#e58e26',
    badgeText: '全局增益',
  },
  wishDirect: {
    id: 'wishDirect',
    name: '花灯许愿夜',
    icon: '🏮',
    scope: 'global',
    tendency: 'boost',
    theme: 'auspicious',
    durationRounds: 2,
    shortDesc: '终点免反弹，外圈相遇友好借过',
    codexHint: '终点免反弹、外圈不踩人（持续 2 轮）',
    accentColor: '#e85d75',
    badgeText: '全局增益',
  },
  beeDetour: {
    id: 'beeDetour',
    name: '小黄蜂追追',
    icon: '🐝',
    scope: 'personal',
    tendency: 'brake',
    theme: 'mischief',
    durationRounds: 0,
    shortDesc: '当前小熊（含整叠叠叠乐）慌乱后退 3 格（泡泡罩可挡）',
    codexHint: '触发小熊慌乱后退 3 格',
    accentColor: '#d99a26',
    badgeText: '个人整蛊',
  },
  honeyNap: {
    id: 'honeyNap',
    name: '一二宝的蜂蜜罐',
    icon: '🍯',
    scope: 'personal',
    tendency: 'brake',
    theme: 'mischief',
    durationRounds: 0,
    shortDesc: '15 秒内在高亮合法格放置蜂蜜罐（持续 10 轮），踩中者下回合跳过投骰子',
    codexHint: '在高亮合法格放蜂蜜罐（10轮），踩中下回合跳过',
    accentColor: '#c97b3e',
    badgeText: '棋盘整蛊',
  },
  gardenBox: {
    id: 'gardenBox',
    name: '灯笼百宝箱',
    icon: '🎁',
    scope: 'personal',
    tendency: 'fun',
    theme: 'mischief',
    durationRounds: 0,
    shortDesc: '80% 获得随机道具卡，20% 摸出陈年旧靴子',
    codexHint: '80% 得道具 / 20% 摸空靴',
    accentColor: '#8f5cf6',
    badgeText: '个人随机',
  },
  swapPos: {
    id: 'swapPos',
    name: '星光乾坤移',
    icon: '✨',
    scope: 'personal',
    tendency: 'fun',
    theme: 'mischief',
    durationRounds: 0,
    shortDesc: '与场上随机 1 只非终点区对手小熊互换位置（无目标时不触发）',
    codexHint: '与非终点区对手换位',
    accentColor: '#a855f7',
    badgeText: '个人随机',
  },
  windBoost: {
    id: 'windBoost',
    name: '清风踏云步',
    icon: '🌪️',
    scope: 'personal',
    tendency: 'boost',
    theme: 'auspicious',
    durationRounds: 0,
    shortDesc: '当前小熊立刻乘风向前滑行 4 格',
    codexHint: '立刻向前滑行 4 格',
    accentColor: '#1f9d8b',
    badgeText: '个人增益',
  },
  luckyExtra: {
    id: 'luckyExtra',
    name: '吉星连掷令',
    icon: '🎲',
    scope: 'personal',
    tendency: 'boost',
    theme: 'auspicious',
    durationRounds: 0,
    shortDesc: '立刻免费获得 1 次额外摇骰机会',
    codexHint: '免费再掷一次骰子',
    accentColor: '#e88b26',
    badgeText: '个人增益',
  },
  cityFireworks: {
    id: 'cityFireworks',
    name: '满城烟火起',
    icon: '🎆',
    scope: 'global',
    tendency: 'boost',
    theme: 'festival',
    durationRounds: 99,
    shortDesc: '全员外圈 +2 格且终点免反弹',
    codexHint: '战局胶着时全员加速 +2 且终点免反弹',
    accentColor: '#e84d4d',
    badgeText: '全局增益',
  },
};

export const STEP_EXCLUSIVE_GLOBAL_EVENTS: RandomEventId[] = [
  'koiTailwind',
  'headwind',
  'cityFireworks',
];

export interface ActiveGlobalEventSnapshot {
  id: RandomEventId;
  name: string;
  icon: string;
  shortDesc: string;
  remainingRounds: number;
  isFallback: boolean;
  theme: RandomEventTheme;
  accentColor: string;
  triggerSeq: number;
}

export interface RandomEventBannerSnapshot {
  key: number;
  id: RandomEventId;
  name: string;
  icon: string;
  scope: 'global' | 'personal';
  lanternKind: LanternKind;
  theme: RandomEventTheme;
  badgeText: string;
  actorName: string;
  actorCharKey: CharKey;
  detailText: string;
  accentColor: string;
  labelOverride?: string;
  badgeOverride?: string;
  actionLabel?: string;
  titleOverride?: string;
  durationMs?: number;
}

export interface LanternSpawnNotice {
  key: number;
  text: string;
  accentColor: string;
}

export interface FireworksDiceSeatSnapshot {
  pid: number;
  charKey: CharKey;
  name: string;
  uiColor: string;
  isHuman: boolean;
  value: number | null;
  rolling: boolean;
  usedCake: boolean;
  cakeCount: number;
}

export interface FireworksGameSnapshot {
  targetSum: number;
  totalSum: number;
  secondsLeft: number | null;
  status: 'rolling' | 'success' | 'fail';
  seats: FireworksDiceSeatSnapshot[];
}

export interface GameHudSnapshot {
  mapId: MapId;
  timeOfDay: TimeOfDay;
  phase: GamePhase;
  turn: number;
  roundNumber: number;
  die: number | null;
  twinDice: [number, number] | null;
  hudDieFace: number;
  hudDieRolling: boolean;
  hudDiePopKey: number;
  sixChain: number;
  movableCount: number;
  paused: boolean;
  camMode: CameraMode;
  secondsLeft: number | null;
  message: string | null;
  messageColor: string | null;
  messageKey: number;
  latestEmote: HudEmoteEvent | null;
  splashText: string | null;
  splashAvatar: string;
  splashCharKey: CharKey;
  splashColor: string;
  splashVisible: boolean;
  splashItem: ItemType | null;
  splashKey: number;
  splashIsHuman: boolean;
  splashActorName: string | null;
  splashDetail: string | null;
  splashTargetCharKey: CharKey | null;
  splashTargetName: string | null;
  shakeKey: number;
  winnerPid: number | null;
  rankings: number[];
  gmDie: number | null;
  gmAutoPlay: boolean;
  gameSpeed: number;
  turnUsedAtkDef: boolean;
  turnUsedDef: boolean;
  armedSixDie: boolean;
  armedTwinDice: boolean;
  armedRefuel: boolean;
  lanternExtraRoll: boolean;
  pendingItemTarget: 'shield' | 'missile' | null;
  targetChoices: ItemTargetChoice[];
  shopOffer: ItemType[] | null;
  shopSecondsLeft: number | null;
  shopPid: number | null;
  honeyPotSecondsLeft: number | null;
  honeyPotCount: number;
  giftQuestEvent: GiftQuestEvent | null;
  killBanner: KillBannerEvent | null;
  activeGlobalEvent: ActiveGlobalEventSnapshot | null;
  activeGlobalEvents: ActiveGlobalEventSnapshot[];
  randomEventBanner: RandomEventBannerSnapshot | null;
  lanternSpawnNotice: LanternSpawnNotice | null;
  fireworksGame: FireworksGameSnapshot | null;
  players: HudPlayerSnapshot[];
}

export const rotCW = ([x, z]: Point2D, q: number): Point2D => {
  if (q === 0) return [x, z];
  if (q === 1) return [-z, x];
  if (q === 2) return [-x, -z];
  return [z, -x];
};

const QUAD0_TILES: RingTile[] = [
  { kind: 'rect', x: -6.30, z: 0.00, w: 1.16, d: 0.92, cx: -6.30, cz: 0.00 },
  { kind: 'rect', x: -6.30, z: -0.95, w: 1.16, d: 0.90, cx: -6.30, cz: -0.95 },
  { kind: 'rect', x: -6.30, z: -1.90, w: 1.16, d: 0.90, cx: -6.30, cz: -1.90 },
  { kind: 'tri', pts: [[-6.88, -2.40], [-5.72, -2.40], [-5.72, -3.56]], cx: -6.11, cz: -2.79 },
  { kind: 'rect', x: -5.17, z: -2.98, w: 1.00, d: 1.16, cx: -5.17, cz: -2.98 },
  { kind: 'rect', x: -4.12, z: -2.98, w: 1.00, d: 1.16, cx: -4.12, cz: -2.98 },
  { kind: 'tri', pts: [[-3.56, -3.50], [-3.56, -2.40], [-2.46, -2.40]], cx: -3.19, cz: -2.77 },
  { kind: 'tri', pts: [[-3.50, -3.56], [-2.40, -3.56], [-2.40, -2.46]], cx: -2.77, cz: -3.19 },
  { kind: 'rect', x: -2.98, z: -4.12, w: 1.16, d: 1.00, cx: -2.98, cz: -4.12 },
  { kind: 'rect', x: -2.98, z: -5.17, w: 1.16, d: 1.00, cx: -2.98, cz: -5.17 },
  { kind: 'tri', pts: [[-3.56, -5.72], [-2.40, -5.72], [-2.40, -6.88]], cx: -2.79, cz: -6.11 },
  { kind: 'rect', x: -1.90, z: -6.30, w: 0.90, d: 1.16, cx: -1.90, cz: -6.30 },
  { kind: 'rect', x: -0.95, z: -6.30, w: 0.90, d: 1.16, cx: -0.95, cz: -6.30 },
];

export const RING_TILES: RingTile[] = [];
for (let q = 0; q < 4; q++) {
  for (const t of QUAD0_TILES) {
    const [cx, cz] = rotCW([t.cx, t.cz], q);
    if (t.kind === 'rect') {
      const [x, z] = rotCW([t.x, t.z], q);
      const swap = q % 2 === 1;
      RING_TILES.push({
        kind: 'rect',
        x,
        z,
        w: swap ? t.d : t.w,
        d: swap ? t.w : t.d,
        cx,
        cz,
      });
    } else {
      RING_TILES.push({
        kind: 'tri',
        pts: t.pts.map((p) => rotCW(p, q)),
        cx,
        cz,
      });
    }
  }
}

export const RING: Point2D[] = RING_TILES.map((t) => [t.cx, t.cz]);
export const HOME_END = 56;
export const FLIGHT_FROM = 18;
export const FLIGHT_STEP = 12;

export const CHARS: Record<CharKey, CharacterDef> = {
  yier: {
    key: 'yier',
    name: '奶白一二',
    species: 'panda',
    body: 0xf7f4ef,
    ear: 0x2b2b30,
    foot: 0x2b2b30,
    blush: 0xf7aa96,
    color: 0xf4f2ec,
    colorLight: 0xf7f5f0,
    baseTint: 0xf1ede6,
    uiColor: '#4a4a55',
  },
  caomei: {
    key: 'caomei',
    name: '草莓一二',
    species: 'panda',
    body: 0xe49da3,
    ear: 0x5a2e32,
    foot: 0x5a2e32,
    blush: 0xde7d74,
    color: 0xcc4c58,
    colorLight: 0xdd8d96,
    baseTint: 0xefcec9,
    uiColor: '#cc4c58',
  },
  xiangyu: {
    key: 'xiangyu',
    name: '香芋一二',
    species: 'panda',
    body: 0xb8a3da,
    ear: 0x41335a,
    foot: 0x41335a,
    blush: 0xd68faa,
    color: 0x8160bf,
    colorLight: 0xae98d4,
    baseTint: 0xdfd4f0,
    uiColor: '#7652ba',
  },
  bubu: {
    key: 'bubu',
    name: '焦糖布布',
    species: 'bear',
    body: 0x9e6839,
    ear: 0x9e6839,
    foot: 0x6b4322,
    blush: 0xeab832,
    color: 0xc5863f,
    colorLight: 0xe6c797,
    baseTint: 0xf5ebd9,
    uiColor: '#c5863f',
  },
  mocha: {
    key: 'mocha',
    name: '抹茶布布',
    species: 'bear',
    body: 0xc9d8ac,
    ear: 0xc9d8ac,
    foot: 0x8a9a5b,
    blush: 0xf2f0d5,
    color: 0x7fa845,
    colorLight: 0xc9dda2,
    baseTint: 0xedf1dc,
    uiColor: '#6c9835',
  },
  haiyan: {
    key: 'haiyan',
    name: '海盐布布',
    species: 'bear',
    body: 0xc3d6e2,
    ear: 0xc3d6e2,
    foot: 0x7c9bb0,
    blush: 0xf3e6e0,
    color: 0x4e9cc9,
    colorLight: 0xa9cde4,
    baseTint: 0xe4edf4,
    uiColor: '#3f8dbb',
  },
};

export interface CharTalentDef {
  name: string;
  shortTag: string;
  desc: string;
  maxCharges: number; // 0 = 被动/开局即时生效
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export const CHAR_TALENTS: Record<CharKey, CharTalentDef> = {
  yier: {
    name: '甜梦先发',
    shortTag: '开局站起点',
    desc: '开局自动派 1 只小熊直接站上 START 起点台，第 1 回合即可出圈前进。',
    maxCharges: 0,
    accentBg: '#f1f5f9',
    accentText: '#334155',
    accentBorder: '#cbd5e1',
  },
  caomei: {
    name: '元气蹦跳',
    shortTag: '前2次补跳',
    desc: '本局前 2 次外圈移动若未落到己色格，自动补步至前方最近己色格并触发同色大跳（+4）。',
    maxCharges: 2,
    accentBg: '#fff1f2',
    accentText: '#be123c',
    accentBorder: '#fecdd3',
  },
  xiangyu: {
    name: '星愿百宝袋',
    shortTag: '开局2张卡',
    desc: '开局自动获得 2 张完全随机的道具卡（含蛋糕 / 奶茶 / 饼干 / 泡泡罩 / 奶油派炸弹）。',
    maxCharges: 0,
    accentBg: '#f5f3ff',
    accentText: '#6d28d9',
    accentBorder: '#ddd6fe',
  },
  bubu: {
    name: '三盾守门',
    shortTag: '前3只带盾',
    desc: '本局前 3 只从基地起飞的小熊，登上起点台时自动套上 1 层软绵绵泡泡罩。',
    maxCharges: 3,
    accentBg: '#fffbeb',
    accentText: '#b45309',
    accentBorder: '#fde68a',
  },
  mocha: {
    name: '茶香反震',
    shortTag: '破盾震退3格',
    desc: '① 首熊起飞自带泡泡罩（限 1 次）；② 己方任意护盾被踩碎时，将踩踏方震退 3 格（全局常驻）。',
    maxCharges: 1,
    accentBg: '#ecfdf5',
    accentText: '#047857',
    accentBorder: '#a7f3d0',
  },
  haiyan: {
    name: '顺风破蛋',
    shortTag: '首熊直达终点',
    desc: '己方第 1 只小熊到达终点入口及走廊（最后 6 格）时，直接顺风滑入终点完成归位（叠叠乐时仅 1 只进终点）。',
    maxCharges: 1,
    accentBg: '#f0f9ff',
    accentText: '#0369a1',
    accentBorder: '#bae6fd',
  },
};

export const CHAR_KEYS = Object.keys(CHARS) as CharKey[];

const BASE_YAWS = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];

export const SLOTS: SlotDef[] = [0, 1, 2, 3].map((q) => ({
  slotId: q,
  start: q * 13,
  court: rotCW([-5.68, -5.68], q),
  launch: rotCW([-7.08, -3.28], q),
  gate: rotCW([-6.85, -3.77], q),
  gateAxis: q % 2 === 0 ? 'z' : 'x',
  home: (
    [
      [-5.32, 0],
      [-4.54, 0],
      [-3.76, 0],
      [-2.98, 0],
      [-2.20, 0],
    ] as Point2D[]
  ).map((p) => rotCW(p, q)),
  final: rotCW([-1.18, 0], q),
  base: (
    [
      [-6.88, -6.88],
      [-5.62, -6.88],
      [-6.88, -5.62],
      [-5.62, -5.62],
    ] as Point2D[]
  ).map((p) => rotCW(p, q)),
  toy: rotCW([-4.42, -4.42], q),
  finalYaw: BASE_YAWS[q],
}));

export const SEAT_ORDER: Record<number, number[]> = {
  2: [0, 2],
  3: [0, 1, 2],
  4: [0, 1, 2, 3],
};

export const SEAT_NAMES = ['左上', '右上', '右下', '左下'] as const;

export const DEFAULT_SEATS: SeatConfig[] = [
  { on: true, char: 'yier', type: 'human' },
  { on: false, char: 'caomei', type: 'ai' },
  { on: true, char: 'bubu', type: 'ai' },
  { on: false, char: 'haiyan', type: 'ai' },
];

export const STACK_OFF: Point2D[] = [
  [0, 0],
  [0.2, 0.2],
  [-0.2, 0.2],
  [0.2, -0.2],
  [-0.2, -0.2],
];

export const ORIENT: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  5: [Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
};

export const HUD_PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export const NEUTRAL_CELL = 0x8f979b;
export const lineOf = (P: PlayerConfig) => (P.key === 'yier' ? 0x4a4a55 : P.color);
export const ringColor = (P: PlayerConfig) => (P.key === 'yier' ? 0x4a4a55 : 0xffffff);
export const toColorHex = (c: number) => '#' + c.toString(16).padStart(6, '0');
