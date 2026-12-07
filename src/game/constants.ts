import type {
  Point2D,
  RectTile,
  TriTile,
  RingTile,
  Species,
  CharKey,
  PlayerType,
  CharacterDef,
  SlotDef,
  AiPersonality,
  AiPersonalityDef,
  PlayerConfig,
  SeatConfig,
  ItemType,
  ItemCategory,
  ItemDef,
  ProgressStage,
  PlayerQuestState,
  PlayerKdaStats,
  ItemTargetChoice,
  GamePhase,
  GraphicsQuality,
  CameraMode,
  HudPlayerSnapshot,
  TimeOfDay,
  TimeOfDayPreset,
  MapId,
  MapConfig,
  KillBannerEvent,
  GiftQuestEvent,
  HudEmoteEvent,
  LanternKind,
  RandomEventTheme,
  RandomEventId,
  RandomEventDef,
  ActiveGlobalEventSnapshot,
  RandomEventBannerSnapshot,
  LanternSpawnNotice,
  FireworksDiceSeatSnapshot,
  FireworksGameSnapshot,
  GameHudSnapshot,
  CharTalentDef,
} from './core/schema';
export type {
  Point2D,
  RectTile,
  TriTile,
  RingTile,
  Species,
  CharKey,
  PlayerType,
  CharacterDef,
  SlotDef,
  AiPersonality,
  AiPersonalityDef,
  PlayerConfig,
  SeatConfig,
  ItemType,
  ItemCategory,
  ItemDef,
  ProgressStage,
  PlayerQuestState,
  PlayerKdaStats,
  ItemTargetChoice,
  GamePhase,
  GraphicsQuality,
  CameraMode,
  HudPlayerSnapshot,
  TimeOfDay,
  TimeOfDayPreset,
  MapId,
  MapConfig,
  KillBannerEvent,
  GiftQuestEvent,
  HudEmoteEvent,
  LanternKind,
  RandomEventTheme,
  RandomEventId,
  RandomEventDef,
  ActiveGlobalEventSnapshot,
  RandomEventBannerSnapshot,
  LanternSpawnNotice,
  FireworksDiceSeatSnapshot,
  FireworksGameSnapshot,
  GameHudSnapshot,
  CharTalentDef,
} from './core/schema';

import { DEFAULT_GAME_CONFIG } from './config';

export const AI_PERSONALITY_ORDER: AiPersonality[] = DEFAULT_GAME_CONFIG.characters.AI_PERSONALITY_ORDER;

export const AI_PERSONALITIES: Record<AiPersonality, AiPersonalityDef> = DEFAULT_GAME_CONFIG.characters.AI_PERSONALITIES;

export const ITEM_ORDER: ItemType[] = DEFAULT_GAME_CONFIG.items.ITEM_ORDER;

export const ITEM_DEFS: Record<ItemType, ItemDef> = DEFAULT_GAME_CONFIG.items.ITEM_DEFS;

/** 按阶段（全场最多完赛棋子数 0/1/2/3）配置「一二的馈赠」各道具权重/概率 */
export const GIFT_QUEST_ITEM_WEIGHTS: Record<ProgressStage, Record<ItemType, number>> = DEFAULT_GAME_CONFIG.items.GIFT_QUEST_ITEM_WEIGHTS;

/** 按阶段（全场最多完赛棋子数 0/1/2/3）配置「道具商店」各道具出现权重/概率 */
export const SHOP_ITEM_WEIGHTS: Record<ProgressStage, Record<ItemType, number>> = DEFAULT_GAME_CONFIG.items.SHOP_ITEM_WEIGHTS;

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

export const STAGE_ROUND_BUDGETS = DEFAULT_GAME_CONFIG.lanterns.STAGE_ROUND_BUDGETS;
export const STAGE_CUM_TARGETS = DEFAULT_GAME_CONFIG.lanterns.STAGE_CUM_TARGETS;

export const RANDOM_EVENT_ORDER: RandomEventId[] = DEFAULT_GAME_CONFIG.lanterns.RANDOM_EVENT_ORDER;

export const RANDOM_EVENT_DEFS: Record<RandomEventId, RandomEventDef> = DEFAULT_GAME_CONFIG.lanterns.RANDOM_EVENT_DEFS;

export const STEP_EXCLUSIVE_GLOBAL_EVENTS: RandomEventId[] = DEFAULT_GAME_CONFIG.lanterns.STEP_EXCLUSIVE_GLOBAL_EVENTS;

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
export const HOME_END = DEFAULT_GAME_CONFIG.board.HOME_END;
export const FLIGHT_FROM = DEFAULT_GAME_CONFIG.board.FLIGHT_FROM;
export const FLIGHT_STEP = DEFAULT_GAME_CONFIG.board.FLIGHT_STEP;

export const CHARS: Record<CharKey, CharacterDef> = DEFAULT_GAME_CONFIG.characters.CHARS;

export const CHAR_TALENTS: Record<CharKey, CharTalentDef> = DEFAULT_GAME_CONFIG.characters.CHAR_TALENTS;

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

export const SEAT_ORDER: Record<number, number[]> = DEFAULT_GAME_CONFIG.board.SEAT_ORDER;

export const SEAT_NAMES = DEFAULT_GAME_CONFIG.board.SEAT_NAMES;

export const DEFAULT_SEATS: SeatConfig[] = DEFAULT_GAME_CONFIG.characters.DEFAULT_SEATS;

export const STACK_OFF: Point2D[] = DEFAULT_GAME_CONFIG.board.STACK_OFF;

export const ORIENT: Record<number, [number, number, number]> = DEFAULT_GAME_CONFIG.board.ORIENT;

export const HUD_PIPS: Record<number, number[]> = DEFAULT_GAME_CONFIG.board.HUD_PIPS;

export const NEUTRAL_CELL = DEFAULT_GAME_CONFIG.board.NEUTRAL_CELL;
export const lineOf = (P: PlayerConfig) => (P.key === 'yier' ? 0x4a4a55 : P.color);
export const ringColor = (P: PlayerConfig) => (P.key === 'yier' ? 0x4a4a55 : 0xffffff);
export const toColorHex = (c: number) => '#' + c.toString(16).padStart(6, '0');
