/**
 * 击杀连斩、商店刷新与任务奖励纯规则（零 DOM / Three.js / WebAudio 依赖）
 */

import type { ItemType, ProgressStage } from './schema';
import type { PresentationEvent } from './events';
import type { IRng } from './rng';

export interface KillStreakInfo {
  kills: number;
  title: string;
  cn: string;
  voice: string;
}

const KILL_STREAK_MAP: Record<number, { title: string; cn: string; voice: string }> = {
  2: { title: 'DOUBLE KILL!', cn: '双杀', voice: 'Double Kill!' },
  3: { title: 'TRIPLE KILL!', cn: '三杀', voice: 'Triple Kill!' },
  4: { title: 'QUADRA KILL!', cn: '四杀', voice: 'Quadra Kill!' },
  5: { title: 'PENTA KILL!', cn: '五杀', voice: 'Penta Kill!' },
};

export function resolveKillStreakInfo(kills: number): KillStreakInfo | null {
  if (kills < 2) return null;
  const info = KILL_STREAK_MAP[kills] ?? {
    title: 'LEGENDARY!',
    cn: '超神暴走',
    voice: 'Legendary!',
  };
  return { kills, ...info };
}

export function buildKillStreakEvent(killerPid: number, kills: number): PresentationEvent | null {
  const info = resolveKillStreakInfo(kills);
  if (!info) return null;
  return {
    type: 'KILL_STREAK_BANNER',
    killerPid,
    kills: info.kills,
    title: info.title,
    cn: info.cn,
    voice: info.voice,
  };
}

/** 商店 3 选 1 纯逻辑抽卡（使用注入式 SeededRNG） */
export function pickUniqueShopOfferPure(
  stage: ProgressStage,
  shopWeights: Record<ProgressStage, Record<ItemType, number>>,
  itemOrder: readonly ItemType[],
  boostedMissile: boolean,
  rng: IRng,
): ItemType[] {
  const weights = shopWeights[stage];
  const picked = new Set<ItemType>();
  const offer: ItemType[] = [];

  if (stage >= 3) {
    picked.add('missile');
    offer.push('missile');
  } else if (boostedMissile) {
    if (rng.chance(0.5)) {
      picked.add('missile');
      offer.push('missile');
    } else {
      picked.add('missile');
    }
  }

  while (offer.length < 3) {
    const next = rng.pickWeighted(weights, itemOrder, picked);
    picked.add(next);
    offer.push(next);
  }

  // Fisher-Yates shuffle via deterministic RNG
  for (let i = offer.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = offer[i];
    offer[i] = offer[j];
    offer[j] = tmp;
  }
  return offer;
}
