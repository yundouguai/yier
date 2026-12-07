/**
 * 统一游戏指令协议（GameCommand）与确定性回放录制器（ReplayRecorder）
 * Web 原型（React HUD）与 Cocos Creator 3.8.8（UI Prefab）共享同一套指令集，
 * 任何玩法操作与 GM 调试动作均通过 dispatch(GameCommand) 进入引擎。
 */

import type {
  CameraMode,
  GraphicsQuality,
  ItemType,
  LanternKind,
  RandomEventId,
  SeatConfig,
  TimeOfDay,
} from './schema';

export type GameCommand =
  // 玩法核心指令
  | { type: 'START_MATCH' }
  | { type: 'TRIGGER_ACTION_POD' }
  | { type: 'PICK_MOVABLE_INDEX'; index: number }
  | { type: 'USE_ITEM'; item: ItemType }
  | { type: 'CANCEL_ITEM_TARGET' }
  | { type: 'PICK_ITEM_TARGET'; pid: number; planeIdx: number }
  | { type: 'PICK_SHOP_ITEM'; item: ItemType }
  | { type: 'ROLL_FIREWORKS_SEAT'; pid: number; useCake?: boolean }
  | { type: 'REACT_TO_HUMAN_EMOTE'; pid: number }
  // 会话与视角控制
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'SET_GAME_SPEED'; speed: number; gmMode?: boolean }
  | { type: 'SET_QUALITY'; quality: GraphicsQuality }
  | { type: 'SET_CAM_MODE'; mode: CameraMode }
  | { type: 'CYCLE_CAM_MODE' }
  | { type: 'RESET_VIEW' }
  // GM 调试指令
  | { type: 'GM_SET_DIE'; value: number | null }
  | { type: 'GM_GRANT_ITEM'; item: ItemType }
  | { type: 'GM_CLEAR_ITEMS' }
  | { type: 'GM_TELEPORT_PLANE'; pid: number; planeIdx: number; pos: number }
  | { type: 'GM_SET_TIME_OF_DAY'; timeOfDay: TimeOfDay }
  | { type: 'GM_TOGGLE_AUTO_PLAY' }
  | { type: 'GM_TRIGGER_FIREWORKS' }
  | { type: 'GM_TRIGGER_RANDOM_EVENT'; eventId: RandomEventId }
  | { type: 'GM_RESPAWN_LANTERNS' }
  | { type: 'GM_SPAWN_LANTERN_AHEAD'; kind: LanternKind; steps?: number }
  | { type: 'GM_CLEAR_RANDOM_EVENT' };

export interface ReplayEntry {
  seq: number;
  atMs: number;
  command: GameCommand;
  stateHashAfter?: string;
}

export interface ReplayLog {
  version: 1;
  seed: number;
  seats: SeatConfig[];
  entries: ReplayEntry[];
  finalStateHash?: string;
}

/** 非玩法状态变更的纯视图控制命令（默认不写入回放日志） */
const VIEW_ONLY_COMMANDS: ReadonlySet<GameCommand['type']> = new Set([
  'SET_QUALITY',
  'SET_CAM_MODE',
  'CYCLE_CAM_MODE',
  'RESET_VIEW',
  'TOGGLE_PAUSE',
  'SET_PAUSED',
]);

export class ReplayRecorder {
  private seed: number;
  private seats: SeatConfig[];
  private readonly entries: ReplayEntry[] = [];
  private seq = 0;

  constructor(seed: number, seats: SeatConfig[] = []) {
    this.seed = seed;
    this.seats = seats.map((s) => ({ ...s }));
  }

  public reset(seed: number, seats: SeatConfig[]): void {
    this.seed = seed;
    this.seats = seats.map((s) => ({ ...s }));
    this.entries.length = 0;
    this.seq = 0;
  }

  public record(command: GameCommand, atMs: number, stateHashAfter?: string): void {
    if (VIEW_ONLY_COMMANDS.has(command.type)) return;
    this.seq += 1;
    this.entries.push({
      seq: this.seq,
      atMs: Math.round(atMs),
      command,
      stateHashAfter,
    });
  }

  public exportLog(finalStateHash?: string): ReplayLog {
    return {
      version: 1,
      seed: this.seed,
      seats: this.seats.map((s) => ({ ...s })),
      entries: this.entries.map((e) => ({ ...e })),
      finalStateHash,
    };
  }

  public exportJson(finalStateHash?: string): string {
    return JSON.stringify(this.exportLog(finalStateHash), null, 2);
  }
}

export function parseReplayLog(raw: string): ReplayLog {
  const parsed = JSON.parse(raw) as Partial<ReplayLog>;
  if (parsed.version !== 1 || typeof parsed.seed !== 'number' || !Array.isArray(parsed.entries)) {
    throw new Error('Invalid ReplayLog JSON format');
  }
  return {
    version: 1,
    seed: parsed.seed,
    seats: Array.isArray(parsed.seats) ? parsed.seats : [],
    entries: parsed.entries,
    finalStateHash: parsed.finalStateHash,
  };
}
