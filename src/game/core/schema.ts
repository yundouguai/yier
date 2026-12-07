/**
 * yier 领域模型纯类型定义（零依赖，100% 自包含）
 * 供 src/game/core/* 与 Cocos Creator 3.8.8 共享，严禁导入外部目录或引擎模块。
 */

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

export type ProgressStage = 0 | 1 | 2 | 3;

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

export interface CharTalentDef {
  name: string;
  shortTag: string;
  desc: string;
  maxCharges: number; // 0 = 被动/开局即时生效
  accentBg: string;
  accentText: string;
  accentBorder: string;
}
