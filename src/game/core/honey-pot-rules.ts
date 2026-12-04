/**
 * 蜂蜜罐陷阱纯规则（回合倒计时、放置与触发判定，零 Three.js 依赖）
 */

import type { PresentationEvent } from './events';
import type { HoneyPotState } from './types';

export interface HoneyPotTickResult {
  remaining: HoneyPotState[];
  expired: HoneyPotState[];
  events: PresentationEvent[];
}

/** 回合推进时更新蜂蜜罐剩余轮次 */
export function tickHoneyPotsForTurnPure(
  pots: readonly HoneyPotState[],
  currentPid: number,
  playerCount: number,
): HoneyPotTickResult {
  const remaining: HoneyPotState[] = [];
  const expired: HoneyPotState[] = [];
  const events: PresentationEvent[] = [];

  for (let i = 0; i < pots.length; i++) {
    const pot = pots[i];
    if (pot.skipFirstTurnTick && currentPid === pot.placedByPid) {
      pot.skipFirstTurnTick = false;
      remaining.push(pot);
      continue;
    }
    pot.actedPids.add(currentPid);
    if (pot.actedPids.size >= playerCount) {
      pot.actedPids.clear();
      pot.remainingRounds -= 1;
    }
    if (pot.remainingRounds <= 0) {
      expired.push(pot);
      events.push({ type: 'HONEY_POT_EXPIRED', id: pot.id, ringIdx: pot.ringIdx });
    } else {
      remaining.push(pot);
    }
  }

  return { remaining, expired, events };
}

/** 查找指定外圈格位是否存在蜂蜜罐 */
export function findHoneyPotAtRing(
  pots: readonly HoneyPotState[],
  ringIdx: number,
): HoneyPotState | null {
  for (let i = 0; i < pots.length; i++) {
    if (pots[i].ringIdx === ringIdx) return pots[i];
  }
  return null;
}
