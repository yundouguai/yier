/**
 * 演出事件指令流（PresentationEvent）
 * Core 层同步结算游戏规则并产出事件队列；
 * Web 原型（ThreeEventPlayer）与 Cocos Creator 3.8.8（CocosEventPlayer）各自顺序消费。
 *
 * 双端在 switch (ev.type) 末尾调用 assertNever(ev)，
 * 当原型新增事件类型时，Cocos 端编译期自动报错提示补齐表现分支。
 */

import type {
  CharKey,
  ItemType,
  LanternKind,
  ProgressStage,
  RandomEventId,
} from './schema';

export type PresentationEvent =
  | { type: 'MATCH_STARTED'; seed: number; playerCount: number }
  | { type: 'TURN_STARTED'; pid: number; turnSeq: number; isBonus: boolean }
  | { type: 'DICE_ROLLED'; pid: number; value: number; twinDice?: [number, number] | null }
  | { type: 'PIECE_LAUNCHED'; pid: number; planeIdx: number; ringIdx: number }
  | { type: 'PIECE_HOPPED'; pid: number; planeIdx: number; fromPos: number; toPos: number; isBonusJump: boolean }
  | { type: 'PIECE_FLIGHT'; pid: number; planeIdx: number; fromPos: number; toPos: number }
  | { type: 'PIECE_CAPTURED'; attackerPid: number; victimPid: number; victimIdx: number; ringIdx: number; sentHome: boolean }
  | { type: 'SHIELD_BROKEN'; pid: number; planeIdx: number; ringIdx: number }
  | { type: 'MOCHA_RECOIL'; defenderPid: number; attackerPid: number; ringIdx: number }
  | { type: 'ITEM_GRANTED'; pid: number; item: ItemType; source: 'gift' | 'shop' | 'lantern' | 'talent' | 'gm' }
  | { type: 'ITEM_USED'; pid: number; item: ItemType; targetPid?: number; targetPlaneIdx?: number }
  | { type: 'SHOP_OPENED'; pid: number; offer: readonly ItemType[] }
  | { type: 'SHOP_PICKED'; pid: number; item: ItemType }
  | { type: 'LANTERN_SPAWNED'; ringIdx: number; kind: LanternKind }
  | { type: 'LANTERN_TRIGGERED'; pid: number; eventId: RandomEventId; ringIdx: number; remainingRounds: number }
  | { type: 'GLOBAL_EVENT_EXPIRED'; eventId: RandomEventId }
  | { type: 'HONEY_POT_PLACED'; id: number; placedByPid: number; ringIdx: number; remainingRounds: number }
  | { type: 'HONEY_POT_TRIGGERED'; id: number; victimPid: number; victimIdx: number; ringIdx: number }
  | { type: 'HONEY_POT_EXPIRED'; id: number; ringIdx: number }
  | { type: 'FIREWORKS_STARTED'; targetSum: number }
  | { type: 'FIREWORKS_ROLLED'; pid: number; value: number; usedCake: boolean }
  | { type: 'FIREWORKS_FINISHED'; success: boolean; totalSum: number; targetSum: number }
  | { type: 'QUEST_COMPLETED'; pid: number; questKind: 'gift' | 'bubu'; rewardItem?: ItemType }
  | { type: 'KILL_STREAK_BANNER'; killerPid: number; kills: number; title: string; cn: string; voice: string }
  | { type: 'STAGE_ADVANCED'; prevStage: ProgressStage; nextStage: ProgressStage }
  | { type: 'HUD_TOAST'; message: string; color?: string | null; durationMs?: number }
  | { type: 'TURN_ENDED'; pid: number; nextPid: number }
  | { type: 'MATCH_WON'; winnerPid: number; winnerCharKey: CharKey; totalTurns: number };

export type PresentationEventListener = (event: PresentationEvent) => void;

/** TypeScript 穷尽检查工具：确保双端 EventPlayer 覆盖所有事件分支 */
export function assertNever(x: never, context = 'PresentationEvent'): never {
  throw new Error(`Unhandled ${context}: ${JSON.stringify(x)}`);
}

/** 轻量级同步事件队列：同时支持实时订阅与回放日志录制 */
export class PresentationEventQueue {
  private readonly buffer: PresentationEvent[] = [];
  private readonly history: PresentationEvent[] = [];
  private readonly listeners = new Set<PresentationEventListener>();
  private recordHistory: boolean;

  constructor(recordHistory = false) {
    this.recordHistory = recordHistory;
  }

  public setRecording(enabled: boolean): void {
    this.recordHistory = enabled;
  }

  public emit(event: PresentationEvent): void {
    this.buffer.push(event);
    if (this.recordHistory) {
      this.history.push(event);
    }
    this.listeners.forEach((fn) => fn(event));
  }

  public emitAll(events: readonly PresentationEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      this.emit(events[i]);
    }
  }

  public drain(): PresentationEvent[] {
    if (this.buffer.length === 0) return [];
    return this.buffer.splice(0, this.buffer.length);
  }

  public peekAll(): readonly PresentationEvent[] {
    return this.buffer;
  }

  public getHistory(): readonly PresentationEvent[] {
    return this.history;
  }

  public clearHistory(): void {
    this.history.length = 0;
  }

  public subscribe(listener: PresentationEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
