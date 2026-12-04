/**
 * 合作烟花 4 骰子小游戏纯规则（零 Three.js / DOM 依赖）
 */

import type { PresentationEvent } from './events';
import type { IRng } from './rng';
import type { FireworksSeatState } from './types';

export interface FireworksRollResult {
  value: number;
  allDone: boolean;
  totalSum: number;
  success: boolean | null;
  events: PresentationEvent[];
}

export function createFireworksSeatsPure(playerCount: number): FireworksSeatState[] {
  const seats: FireworksSeatState[] = [];
  for (let pid = 0; pid < playerCount; pid++) {
    seats.push({ pid, value: null, rolling: false, usedCake: false });
  }
  return seats;
}

export function evaluateFireworksRollPure(
  seats: FireworksSeatState[],
  pid: number,
  targetSum: number,
  rng: IRng,
  usedCake = false,
  forcedValue?: number,
): FireworksRollResult {
  const value =
    typeof forcedValue === 'number'
      ? Math.max(1, Math.min(6, Math.round(forcedValue)))
      : rng.rollDie();
  const seat = seats.find((s) => s.pid === pid);
  if (seat) {
    seat.value = value;
    seat.rolling = false;
    seat.usedCake = usedCake;
  }

  const events: PresentationEvent[] = [
    { type: 'FIREWORKS_ROLLED', pid, value, usedCake },
  ];

  let allDone = true;
  let totalSum = 0;
  for (let i = 0; i < seats.length; i++) {
    const v = seats[i].value;
    if (v === null) {
      allDone = false;
    } else {
      totalSum += v;
    }
  }

  let success: boolean | null = null;
  if (allDone) {
    success = totalSum >= targetSum;
    events.push({
      type: 'FIREWORKS_FINISHED',
      success,
      totalSum,
      targetSum,
    });
  }

  return { value, allDone, totalSum, success, events };
}
