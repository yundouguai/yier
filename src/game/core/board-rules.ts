/**
 * 棋盘拓扑、阶段判定、移动规则与确定性状态哈希（纯 TypeScript，零引擎依赖）
 */

import type { ProgressStage } from './schema';
import type { PlaneState } from './types';

export const OUTER_RING_LEN = 52;
export const DEFAULT_HOME_END = 56;
export const DEFAULT_FLIGHT_FROM = 18;
export const DEFAULT_FLIGHT_STEP = 12;

/** 将棋子相对位置 pos (0..50) 映射到外圈绝对格位 ringIdx (0..51)，非外圈返回 -1 */
export function toRingIdx(slotStart: number, pos: number): number {
  if (pos < 0 || pos > 50) return -1;
  return (slotStart + pos) % OUTER_RING_LEN;
}

/** 计算当前对局进度阶段（0..3：取所有玩家中已到达终点棋子数的最大值，上限 3） */
export function computeProgressStage(
  planes: readonly PlaneState[],
  playerCount: number,
  homeEnd = DEFAULT_HOME_END,
): ProgressStage {
  let maxDone = 0;
  for (let pid = 0; pid < playerCount; pid++) {
    let done = 0;
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i];
      if (p.pid === pid && p.pos === homeEnd) {
        done += 1;
      }
    }
    if (done > maxDone) maxDone = done;
  }
  return Math.min(3, maxDone) as ProgressStage;
}

/** 判定步进后的目标格位（含终点反弹规则） */
export function computeStepDestination(
  fromPos: number,
  steps: number,
  homeEnd = DEFAULT_HOME_END,
): number {
  if (fromPos < 0) return 0;
  const raw = fromPos + steps;
  if (raw <= homeEnd) return raw;
  return homeEnd - (raw - homeEnd);
}

/** 判定棋子落点是否为己方同色外圈格（外圈步数 > 0 且 mod 4 === 0 且 pos <= 48） */
export function isSameColorJumpPos(pos: number): boolean {
  return pos > 0 && pos <= 48 && pos % 4 === 0;
}

/** 判定棋子落点是否触发超级航线飞跃 */
export function isFlightTriggerPos(pos: number, flightFrom = DEFAULT_FLIGHT_FROM): boolean {
  return pos === flightFrom;
}

/** 比较同格两只棋子的先来后到顺序（用于叠叠乐底部/顶部结算） */
export function compareArrivalOrder(a: PlaneState, b: PlaneState): number {
  const ea = a.enteredSeq ?? 0;
  const eb = b.enteredSeq ?? 0;
  if (ea !== eb) return ea - eb;
  if (a.pid !== b.pid) return a.pid - b.pid;
  return a.idx - b.idx;
}

/**
 * 计算确定性 FNV-1a 32 位状态哈希
 * 用于 Web 原型与 Cocos Creator 3.8.8 跨端回放一致性校验（Replay Diff）。
 */
export function computePlanesStateHash(planes: readonly PlaneState[], turn: number, die: number | null): string {
  let hash = 0x811c9dc5;
  const feed = (v: number): void => {
    hash ^= v & 0xff;
    hash = Math.imul(hash, 0x01000193);
  };
  feed(turn);
  feed(die === null ? 255 : die);
  for (let i = 0; i < planes.length; i++) {
    const p = planes[i];
    feed(p.pid);
    feed(p.idx);
    feed(p.pos + 2);
    feed(p.shielded ? 1 : 0);
    feed(p.honeySleep ? 1 : 0);
    feed(p.stompCount);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
