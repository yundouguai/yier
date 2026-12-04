/**
 * 奇遇灯笼全局事件纯规则（回合倒计时与互斥检查，零 Three.js 依赖）
 */

import type { RandomEventId } from './schema';
import type { PresentationEvent } from './events';
import type { ActiveGlobalEvent } from './types';

export interface GlobalEventTickResult {
  active: ActiveGlobalEvent[];
  expired: ActiveGlobalEvent[];
  events: PresentationEvent[];
}

export function hasActiveGlobalEvent(
  list: readonly ActiveGlobalEvent[],
  id: RandomEventId,
): boolean {
  for (let i = 0; i < list.length; i++) {
    if (list[i].id === id && list[i].remainingRounds > 0) return true;
  }
  return false;
}

export function tickGlobalEventsForTurnPure(
  list: readonly ActiveGlobalEvent[],
  currentPid: number,
  playerCount: number,
): GlobalEventTickResult {
  const active: ActiveGlobalEvent[] = [];
  const expired: ActiveGlobalEvent[] = [];
  const events: PresentationEvent[] = [];

  for (let i = 0; i < list.length; i++) {
    const ev = list[i];
    if (ev.skipFirstTurnTick) {
      ev.skipFirstTurnTick = false;
      active.push(ev);
      continue;
    }
    if (!ev.actedPidsThisRound) {
      ev.actedPidsThisRound = new Set<number>();
    }
    ev.actedPidsThisRound.add(currentPid);
    if (ev.actedPidsThisRound.size >= playerCount) {
      ev.actedPidsThisRound.clear();
      ev.remainingRounds -= 1;
    }
    if (ev.remainingRounds <= 0) {
      expired.push(ev);
      events.push({ type: 'GLOBAL_EVENT_EXPIRED', eventId: ev.id });
    } else {
      active.push(ev);
    }
  }

  return { active, expired, events };
}
