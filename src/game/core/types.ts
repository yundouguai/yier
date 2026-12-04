/**
 * 引擎无关的纯核心数据结构定义
 * 零 Three.js / DOM / Cocos 依赖，符合 Cocos Creator 3.8.8 isolatedModules 约束。
 */

import type {
  CharKey,
  GamePhase,
  ItemType,
  LanternKind,
  PlayerKdaStats,
  PlayerQuestState,
  Point2D,
  ProgressStage,
  RandomEventId,
} from './schema';

/** 纯数据棋子状态（已剥离 Three.js mesh / shieldMesh） */
export interface PlaneState {
  pid: number;
  idx: number;
  pos: number;
  animating: boolean;
  phase: number;
  shielded: boolean;
  stompCount: number;
  honeySleep?: boolean;
  enteredSeq?: number;
}

/** 统一棋子键名，用于在渲染壳中通过 Map<string, PlaneVisual> 绑定视图节点 */
export function planeKey(pid: number, idx: number): string {
  return `${pid}:${idx}`;
}

export interface HoneyPotState {
  id: number;
  ringIdx: number;
  remainingRounds: number;
  actedPids: Set<number>;
  skipFirstTurnTick: boolean;
  placedByPid: number;
  spawnAtMs: number;
}

export interface FireworksSeatState {
  pid: number;
  value: number | null;
  rolling: boolean;
  usedCake: boolean;
}

export interface FireworksState {
  targetSum: number;
  status: 'rolling' | 'success' | 'fail';
  seats: FireworksSeatState[];
  onDone: () => void;
}

export interface ActiveGlobalEvent {
  id: RandomEventId;
  remainingRounds: number;
  isFallback: boolean;
  triggerSeq: number;
  actedPidsThisRound?: Set<number>;
  skipFirstTurnTick?: boolean;
  pendingEndInfo?: {
    actorName: string;
    actorCharKey: CharKey;
    actionLabel: string;
  };
}

export interface DefenderMove {
  plane: PlaneState;
  toX: number;
  toZ: number;
  fromX: number;
  fromZ: number;
}

export interface ShieldHuddlePlan {
  ringIdx: number;
  attackerPid: number;
  victimPid: number;
  victimCount: number;
  victimIndices: number[];
  centerX: number;
  centerZ: number;
}

export type AiEmoteKind =
  | 'roll6'
  | 'capture'
  | 'captured'
  | 'shieldBlock'
  | 'flight'
  | 'goal'
  | 'steal'
  | 'missileHit'
  | 'shopBuy';

export type BearReactionKind = 'cheer' | 'surprised' | 'dizzy' | 'happy' | 'sleep';

/** 棋盘 3D 锚点规格：用于 Web Three.js 与 Cocos Creator 3.8.8 对齐逻辑格位 */
export interface BoardAnchorSpec {
  mapId: string;
  outerRingCount: number;
  homeEnd: number;
  flightFrom: number;
  flightStep: number;
  stackOffsets: readonly Point2D[];
}

/** 纯逻辑只读对局快照视图（供规则层、AI 层与回放校验消费） */
export interface MatchStateView {
  phase: GamePhase;
  turn: number;
  turnCount: number;
  die: number | null;
  stage: ProgressStage;
  planes: readonly PlaneState[];
  playerItems: readonly (readonly ItemType[])[];
  playerQuests: readonly PlayerQuestState[];
  playerKda: readonly PlayerKdaStats[];
  honeyPots: readonly HoneyPotState[];
  activeGlobalEvents: readonly ActiveGlobalEvent[];
  lanternRingIndices: readonly { ringIdx: number; kind: LanternKind }[];
  winnerPid: number | null;
}
