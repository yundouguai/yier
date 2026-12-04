/**
 * yier 纯逻辑核心统一出口
 * 严格遵循 Cocos Creator 3.8.8（ES2015 / isolatedModules / 无 .ts 后缀 / 显式 export type）。
 */

export { SeededRNG, createRng } from './rng';
export type { IRng } from './rng';

export { planeKey } from './types';
export type {
  ActiveGlobalEvent,
  AiEmoteKind,
  BearReactionKind,
  BoardAnchorSpec,
  DefenderMove,
  FireworksSeatState,
  FireworksState,
  HoneyPotState,
  MatchStateView,
  PlaneState,
  ShieldHuddlePlan,
} from './types';

export { PresentationEventQueue, assertNever } from './events';
export type { PresentationEvent, PresentationEventListener } from './events';

export type {
  IAudioPort,
  IEventPlayer,
  IStoragePort,
  ITimePort,
  SfxId,
  SfxPlayOptions,
} from './ports';

export {
  DEFAULT_FLIGHT_FROM,
  DEFAULT_FLIGHT_STEP,
  DEFAULT_HOME_END,
  OUTER_RING_LEN,
  compareArrivalOrder,
  computePlanesStateHash,
  computeProgressStage,
  computeStepDestination,
  isFlightTriggerPos,
  isSameColorJumpPos,
  toRingIdx,
} from './board-rules';

export {
  buildKillStreakEvent,
  pickUniqueShopOfferPure,
  resolveKillStreakInfo,
} from './quest-rules';
export type { KillStreakInfo } from './quest-rules';

export {
  findHoneyPotAtRing,
  tickHoneyPotsForTurnPure,
} from './honey-pot-rules';
export type { HoneyPotTickResult } from './honey-pot-rules';

export {
  createFireworksSeatsPure,
  evaluateFireworksRollPure,
} from './fireworks-rules';
export type { FireworksRollResult } from './fireworks-rules';

export {
  hasActiveGlobalEvent,
  tickGlobalEventsForTurnPure,
} from './lantern-rules';
export type { GlobalEventTickResult } from './lantern-rules';

export { ReplayRecorder, parseReplayLog } from './commands';
export type { GameCommand, ReplayEntry, ReplayLog } from './commands';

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
} from './schema';

export { MatchSession } from './match-session';
export type { DispatchResult, MatchSessionOptions } from './match-session';
