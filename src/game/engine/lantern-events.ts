import type { IRng } from '../core/rng';
import * as THREE from 'three';
import {
  CharKey,
  FLIGHT_FROM,
  FLIGHT_STEP,
  HOME_END,
  ITEM_DEFS,
  ITEM_ORDER,
  ItemType,
  LanternKind,
  Point2D,
  ProgressStage,
  RANDOM_EVENT_DEFS,
  RING_TILES,
  RandomEventId,
  STAGE_CUM_TARGETS,
  STAGE_ROUND_BUDGETS,
  STEP_EXCLUSIVE_GLOBAL_EVENTS,
} from '../constants';
import { PlaneData, PlaneParts } from '../pieces';
import type { BearReactionKind, EngineCtx } from './types';

const STACK_STEP_Y = 0.625;
const lerpAngle = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export function getProgressStage(ctx: EngineCtx): ProgressStage {
  const maxDone = Math.max(
    0,
    ...ctx.players.map((_, pid) => ctx.planesOf(pid).filter((p) => p.pos === HOME_END).length),
  );
  return Math.min(3, maxDone) as ProgressStage;
}

export function pickWeightedItem(
  weights: Record<ItemType, number>,
  exclude?: Set<ItemType>,
  rng?: IRng,
): ItemType {
  const candidates = ITEM_ORDER.filter(
    (it) => (!exclude || !exclude.has(it)) && (weights[it] ?? 0) > 0,
  );
  if (candidates.length === 0) {
    const fallback = ITEM_ORDER.filter((it) => !exclude || !exclude.has(it));
    return fallback[0] ?? ITEM_ORDER[0];
  }
  const total = candidates.reduce((acc, it) => acc + weights[it], 0);
  let r = (rng ? rng.next() : Math.random()) * total;
  for (const it of candidates) {
    r -= weights[it];
    if (r <= 0) return it;
  }
  return candidates[candidates.length - 1];
}

/** 检查阶段 0/1 是否存在 3~4 只同阵营叠叠乐已超过棋盘一半格子（pos > 25 且未完赛） */
export function findEarlyMegaStackOwner(ctx: EngineCtx): number | null {
  const stage = getProgressStage(ctx);
  if (stage > 1) return null;
  const counts = new Map<string, { pid: number; pos: number; count: number }>();
  for (const pl of ctx.planes) {
    if (pl.pos > 25 && pl.pos < HOME_END) {
      const key = `${pl.pid}:${pl.pos}`;
      const cur = counts.get(key);
      if (cur) cur.count += 1;
      else counts.set(key, { pid: pl.pid, pos: pl.pos, count: 1 });
    }
  }
  let best: { pid: number; pos: number; count: number } | null = null;
  for (const entry of counts.values()) {
    if (entry.count >= 3 && (!best || entry.pos > best.pos)) {
      best = entry;
    }
  }
  return best ? best.pid : null;
}

/**
 * 阶段预算 12/8/8/12：仅在阶段 0/1 且当前累计大轮数 < (前置累轮数 + 当前阶段轮数 / 2) 时，
 * 若存在 3~4 只叠叠乐超过棋盘一半格子，为接下来 3 个回合（主要面向其他玩家）将奶油派炸弹获取率提升至 50%，
 * 直到叠叠乐被拆散或被退回一半格子（pos <= 25）及后面。
 */
export function updateMegaStackMissileBoost(ctx: EngineCtx, justEndedPid: number): void {
  const ownerPid = findEarlyMegaStackOwner(ctx);
  if (ownerPid === null) {
    ctx.megaStackMissileBoostTurns = 0;
    ctx.megaStackOwnerPid = null;
    return;
  }
  const stage = getProgressStage(ctx);
  const stageBudgets = [12, 8, 8, 12];
  const prevCum = stage === 0 ? 0 : stageBudgets[0];
  const earlyThreshold = prevCum + stageBudgets[stage] / 2; // 阶段 0 -> 6 轮，阶段 1 -> 16 轮
  const curRound = Math.max(1, ...ctx.playerTurnCount);

  if (justEndedPid === ownerPid && curRound < earlyThreshold) {
    ctx.megaStackMissileBoostTurns = 3;
    ctx.megaStackOwnerPid = ownerPid;
  } else if (ctx.megaStackMissileBoostTurns > 0) {
    ctx.megaStackMissileBoostTurns = Math.max(0, ctx.megaStackMissileBoostTurns - 1);
    if (ctx.megaStackMissileBoostTurns === 0) {
      ctx.megaStackOwnerPid = null;
    }
  } else if (curRound < earlyThreshold && ctx.megaStackOwnerPid !== ownerPid) {
    ctx.megaStackMissileBoostTurns = 3;
    ctx.megaStackOwnerPid = ownerPid;
  }
}

export function isMegaStackMissileBoostActiveFor(ctx: EngineCtx, pid: number): boolean {
  const liveOwner = findEarlyMegaStackOwner(ctx);
  if (liveOwner === null) {
    ctx.megaStackMissileBoostTurns = 0;
    ctx.megaStackOwnerPid = null;
    return false;
  }
  return ctx.megaStackMissileBoostTurns > 0 && pid !== liveOwner;
}

export function hasGlobalEvent(ctx: EngineCtx, id: RandomEventId): boolean {
  return ctx.activeGlobalEvents.some((ev) => ev.id === id);
}

export function getPacingDeltas(ctx: EngineCtx): {
  stage: number;
  deltaStage: number;
  deltaTotal: number;
} {
  const stage = getProgressStage(ctx);
  const curRound = Math.max(1, ...ctx.playerTurnCount);
  const deltaStage = ctx.stageRounds - STAGE_ROUND_BUDGETS[stage];
  const deltaTotal = curRound - STAGE_CUM_TARGETS[stage];
  return { stage, deltaStage, deltaTotal };
}

export function getExcludedLanternRingSet(ctx: EngineCtx): Set<number> {
  const ex = new Set<number>(ctx.world.shopRingIndices ?? []);
  for (const pl of ctx.players) {
    // 排除每位玩家起点格(pos=1, 即 start+3)之前的两格(start+1 / start+2)，避免该玩家永远踩不到
    ex.add((pl.start + 1) % 52);
    ex.add((pl.start + 2) % 52);
    ex.add((pl.start + 2 + FLIGHT_FROM) % 52);
    ex.add((pl.start + 2 + FLIGHT_FROM + FLIGHT_STEP) % 52);
  }
  for (const p of ctx.planes) {
    if (p.pos >= 1 && p.pos <= 50) {
      ex.add(ctx.ringIndexOf(p));
    }
  }
  for (const bl of ctx.boardLanterns) {
    if (bl.ringIdx >= 0) ex.add(bl.ringIdx);
  }
  for (const hp of ctx.honeyPots) {
    if (hp.ringIdx >= 0) ex.add(hp.ringIdx);
  }
  return ex;
}

export function pickRingTileInQuadrant(
  ctx: EngineCtx,
  q: number,
  excluded: Set<number>,
  minDist: number,
): number {
  const cands: number[] = [];
  for (let offset = 0; offset < 13; offset++) {
    const idx = q * 13 + offset;
    if (excluded.has(idx)) continue;
    const spacedOk = ctx.boardLanterns.every((bl) => {
      const d = Math.abs(idx - bl.ringIdx);
      return Math.min(d, 52 - d) >= minDist;
    });
    if (spacedOk) cands.push(idx);
  }
  if (cands.length === 0) return -1;
  return cands[Math.floor(ctx.rng.next() * cands.length)];
}

export function syncFlightRouteVisuals(ctx: EngineCtx): void {
  const resting = hasGlobalEvent(ctx, 'flightRest');
  if (ctx.world.flightRouteLines) {
    for (const fl of ctx.world.flightRouteLines) {
      if (resting) {
        fl.mat.color.setHex(0x9bb3d8);
        fl.mat.opacity = 0.36;
      } else {
        fl.mat.color.setHex(fl.baseColor);
        fl.mat.opacity = 0.95;
      }
    }
  }
  if (ctx.world.flightHoverPlanes) {
    for (const fh of ctx.world.flightHoverPlanes) {
      fh.ringMat.opacity = resting ? 0.14 : 0.35;
    }
  }
}

export function syncBoardLanternMeshes(ctx: EngineCtx): void {
  const pool = ctx.world.mysteryLanterns;
  if (!pool) return;
  for (let i = 0; i < pool.length; i++) {
    const meshItem = pool[i];
    const state = ctx.boardLanterns[i];
    if (!meshItem) continue;
    if (!state || state.ringIdx < 0) {
      meshItem.group.visible = false;
      continue;
    }
    const tile = RING_TILES[state.ringIdx];
    if (!tile) {
      meshItem.group.visible = false;
      continue;
    }
    const wasHidden = !meshItem.group.visible;
    const movedCell =
      Math.abs(meshItem.group.position.x - tile.cx) > 0.05 ||
      Math.abs(meshItem.group.position.z - tile.cz) > 0.05;
    meshItem.setKind(state.kind);
    meshItem.group.position.set(tile.cx, 0, tile.cz);
    if (wasHidden || movedCell) {
      meshItem.spawnAtMs = ctx.timeMs;
      meshItem.group.scale.setScalar(0.01);
    }
    meshItem.group.visible = true;
  }
}

/** 向棋盘追加一批灯笼（绝不消掉已有灯笼；紫灯上限 4、金灯上限 4；每区严格最多 2 盏且带防扎堆最小环路间距） */
export function addLanternBatch(
  ctx: EngineCtx,
  kinds: LanternKind[],
  opts?: { fx?: boolean; notice?: boolean },
): void {
  const PER_QUAD_MAX = 2;
  const MAX_GOOD = 4;
  const MAX_RANDOM = 4;
  const MAX_TOTAL = MAX_GOOD + MAX_RANDOM;
  if (ctx.boardLanterns.length >= MAX_TOTAL) return;

  const quadCounts = [0, 0, 0, 0];
  let goodCount = 0;
  let randomCount = 0;
  for (const bl of ctx.boardLanterns) {
    if (bl.ringIdx >= 0 && bl.ringIdx < 52) {
      quadCounts[Math.floor(bl.ringIdx / 13)] += 1;
    }
    if (bl.kind === 'good') goodCount += 1;
    else randomCount += 1;
  }

  const excluded = getExcludedLanternRingSet(ctx);
  const spawned: { ringIdx: number; kind: LanternKind }[] = [];

  for (const kind of kinds) {
    if (ctx.boardLanterns.length >= MAX_TOTAL) break;
    if (kind === 'good' && goodCount >= MAX_GOOD) continue;
    if (kind === 'random' && randomCount >= MAX_RANDOM) continue;

    const eligibleQuads = [0, 1, 2, 3].filter((q) => quadCounts[q] < PER_QUAD_MAX);
    if (eligibleQuads.length === 0) break;

    // 随机洗牌后按当前区域灯笼数升序排列（优先补 0 盏的区，其次 1 盏的区）
    for (let i = eligibleQuads.length - 1; i > 0; i--) {
      const j = Math.floor(ctx.rng.next() * (i + 1));
      [eligibleQuads[i], eligibleQuads[j]] = [eligibleQuads[j], eligibleQuads[i]];
    }
    eligibleQuads.sort((a, b) => quadCounts[a] - quadCounts[b]);

    let picked = -1;
    let pickedQuad = -1;
    // 同一灯数层级内优先满足更大最小环路间距（4 -> 3 -> 2），防止同区及跨角扎堆
    for (const tier of [0, 1]) {
      const tierQuads = eligibleQuads.filter((q) => quadCounts[q] === tier);
      if (tierQuads.length === 0) continue;
      for (const minDist of [4, 3, 2]) {
        for (const q of tierQuads) {
          const candidate = pickRingTileInQuadrant(ctx, q, excluded, minDist);
          if (candidate >= 0) {
            picked = candidate;
            pickedQuad = q;
            break;
          }
        }
        if (picked >= 0) break;
      }
      if (picked >= 0) break;
    }

    if (picked >= 0 && pickedQuad >= 0) {
      ctx.boardLanterns.push({ ringIdx: picked, kind });
      excluded.add(picked);
      quadCounts[pickedQuad] += 1;
      if (kind === 'good') goodCount += 1;
      else randomCount += 1;
      spawned.push({ ringIdx: picked, kind });
    }
  }

  if (spawned.length > 0) {
    syncBoardLanternMeshes(ctx);
    if (opts?.fx) {
      for (const item of spawned) {
        const tile = RING_TILES[item.ringIdx];
        if (tile) ctx.spawnLanternBurst(tile.cx, tile.cz, item.kind);
      }
      ctx.audio.play('beep', { freq: 880, dur: 0.1, wave: 'triangle', gain: 0.095, delaySec: 0 });
      ctx.audio.play('beep', { freq: 1174.66, dur: 0.14, wave: 'triangle', gain: 0.095, delaySec: 0.09 });
    }
    if (opts?.notice) {
      const goodAdded = spawned.filter((s) => s.kind === 'good').length;
      const randomAdded = spawned.filter((s) => s.kind === 'random').length;
      const parts: string[] = [];
      if (goodAdded > 0) parts.push(`${goodAdded} 盏金色福运灯`);
      if (randomAdded > 0) parts.push(`${randomAdded} 盏星紫奇遇灯`);
      const accentColor = goodAdded > 0 ? '#d97706' : '#7c3aed';
      const noticeText = `🏮 棋盘新刷出 ${parts.join(' + ')}，踩中可触发奇遇！`;
      ctx.lanternSpawnNotice = {
        key: ++ctx.lanternSpawnNoticeKey,
        text: noticeText,
        accentColor,
      };
      ctx.setMsg(noticeText, accentColor, 4200);
    }
  }
}

export function tickRoundEventPacing(ctx: EngineCtx): boolean {
  const curRound = Math.max(1, ...ctx.playerTurnCount);
  if (curRound <= ctx.lastEventRoundTicked) return false;
  ctx.lastEventRoundTicked = curRound;

  const stage = getProgressStage(ctx);
  const budget = STAGE_ROUND_BUDGETS[stage]; // [12, 8, 8, 12]
  if (stage !== ctx.eventStage) {
    ctx.eventStage = stage;
    ctx.stageRounds = 1;
    if (ctx.activeGlobalEvents.some((ev) => ev.isFallback)) {
      const curP = ctx.cur();
      ctx.endCityFireworks(curP.name, curP.key, '战局推进');
    }
  } else {
    ctx.stageRounds += 1;
  }

  // 最早第 8 轮或进度推进至阶段 1 时才首次解锁奇遇灯笼，去掉开局初始灯笼
  let unlockedNow = false;
  if (!ctx.lanternsUnlocked && (curRound >= 8 || stage >= 1)) {
    ctx.lanternsUnlocked = true;
    unlockedNow = true;
    addLanternBatch(ctx, ['random', 'random', 'random', 'random'], {
      fx: true,
      notice: true,
    });
  }

  if (ctx.lanternsUnlocked && !unlockedNow) {
    if (ctx.stageRounds === 1) {
      addLanternBatch(ctx, ['random', 'random', 'random', 'random'], {
        fx: true,
        notice: true,
      });
    } else if (ctx.stageRounds === Math.floor(budget / 2)) {
      addLanternBatch(ctx, ['random', 'random', 'random', 'random'], {
        fx: true,
        notice: true,
      });
    } else if (ctx.stageRounds > budget && (ctx.stageRounds - (budget + 1)) % 3 === 0) {
      addLanternBatch(ctx, ['good', 'good', 'random', 'random'], {
        fx: true,
        notice: true,
      });
    }
  }

  // 单阶段滞留达到 B[s] + 4（16/12/12/16）起，触发全员合力投骰子小游戏；未点燃则每过 3 轮再次触发
  if (
    !hasGlobalEvent(ctx, 'cityFireworks') &&
    ctx.stageRounds >= budget + 4 &&
    (ctx.stageRounds === budget + 4 || (ctx.stageRounds - (budget + 4)) % 3 === 0)
  ) {
    ctx.emitSnapshot();
    return true;
  }

  ctx.emitSnapshot();
  return false;
}

export function showRandomEventBanner(
  ctx: EngineCtx,
  id: RandomEventId,
  lanternKind: LanternKind,
  actorName: string,
  actorCharKey: CharKey,
  detailText: string,
  overrides?: {
    labelOverride?: string;
    badgeOverride?: string;
    actionLabel?: string;
    titleOverride?: string;
  },
): void {
  const def = RANDOM_EVENT_DEFS[id];
  ctx.randomEventBannerKey += 1;
  const dur = Math.max(2200, Math.round(3300 / ctx.getEventAnimSpeed()));
  ctx.randomEventBanner = {
    key: ctx.randomEventBannerKey,
    id,
    name: def.name,
    icon: def.icon,
    scope: def.scope,
    lanternKind,
    theme: def.theme,
    badgeText: def.badgeText,
    actorName,
    actorCharKey,
    detailText,
    accentColor: def.accentColor,
    durationMs: dur,
    ...(overrides ?? {}),
  };
  if (ctx.randomEventBannerTimer !== null) {
    ctx.time.clearTimeout(ctx.randomEventBannerTimer);
  }
  ctx.randomEventBannerTimer = ctx.time.setTimeout(() => {
    ctx.randomEventBanner = null;
    ctx.randomEventBannerTimer = null;
    if (!ctx.disposed) ctx.emitSnapshot();
  }, dur);
  ctx.emitSnapshot();
}

export function ringToSwapRelPos(plStart: number, rIdx: number): number {
  const rel = (rIdx - plStart - 2 + 104) % 52;
  // 严格限制在 1..49，排除起点前不可达格与终点入口/走廊区域(>= 50)
  return rel >= 1 && rel <= 49 ? rel : -1;
}

export function findSwapCandidates(ctx: EngineCtx, actorPlane: PlaneData): PlaneData[] {
  if (actorPlane.pos < 1 || actorPlane.pos > 49) return [];
  const P = ctx.players[actorPlane.pid];
  const myRing = ctx.ringIndexOf(actorPlane);
  return ctx.planes.filter((q) => {
    if (q.pid === actorPlane.pid || q.pos < 1 || q.pos > 49 || q.animating) return false;
    const tRing = ctx.ringIndexOf(q);
    if (tRing === myRing) return false;
    const T = ctx.players[q.pid];
    return (
      ringToSwapRelPos(P.start, tRing) > 0 &&
      ringToSwapRelPos(T.start, myRing) > 0
    );
  });
}

export function pickEventForLantern(
  ctx: EngineCtx,
  kind: LanternKind,
  allowExtraRoll = true,
  actorPlane?: PlaneData,
): RandomEventId {
  const { deltaStage, deltaTotal } = getPacingDeltas(ctx);
  const isOver = deltaStage > 0 || deltaTotal > 0;
  const isTooFast = deltaStage <= 0 && deltaTotal <= -6;
  const canSwapPos = actorPlane ? findSwapCandidates(ctx, actorPlane).length > 0 : false;
  const canPlaceHoneyPot =
    ctx.honeyPots.length < 2 && ctx.getValidHoneyPotRingIndices().length > 0;
  const hasActiveStepGlobal = STEP_EXCLUSIVE_GLOBAL_EVENTS.some((id) => hasGlobalEvent(ctx, id));

  const isEligible = (id: RandomEventId, ignoreActiveFilter = false): boolean => {
    if (!allowExtraRoll && id === 'luckyExtra') return false;
    if (!canSwapPos && id === 'swapPos') return false;
    if (!canPlaceHoneyPot && id === 'honeyNap') return false;
    // 锦鲤、穿堂风、满城烟火互相严格互斥，不会同时生效或随到另一个
    if (hasActiveStepGlobal && STEP_EXCLUSIVE_GLOBAL_EVENTS.includes(id)) return false;
    if (!ignoreActiveFilter && hasGlobalEvent(ctx, id)) return false;
    return true;
  };

  const pickFrom = (pool: RandomEventId[]): RandomEventId => {
    const freshPool = pool.filter((id) => isEligible(id, false));
    const eligiblePool =
      freshPool.length > 0 ? freshPool : pool.filter((id) => isEligible(id, true));
    const finalPool =
      eligiblePool.length > 0 ? eligiblePool : (['windBoost'] as RandomEventId[]);
    return finalPool[Math.floor(ctx.rng.next() * finalPool.length)];
  };

  if (kind === 'good') {
    const goodGlobals = (['koiTailwind', 'wishDirect'] as RandomEventId[]).filter((id) =>
      isEligible(id, false),
    );
    if (isOver && goodGlobals.length > 0 && ctx.rng.next() < 0.65) {
      return pickFrom(goodGlobals);
    }
    return pickFrom(['koiTailwind', 'wishDirect', 'windBoost', 'luckyExtra']);
  }

  if (isTooFast) {
    const r = ctx.rng.next();
    const slowGlobals = (['headwind', 'flightRest'] as RandomEventId[]).filter((id) =>
      isEligible(id, false),
    );
    if (r < 0.42 && slowGlobals.length > 0) return pickFrom(slowGlobals);
    if (r < 0.72) return pickFrom(['beeDetour', 'honeyNap']);
    return pickFrom(['swapPos', 'gardenBox']);
  }
  return pickFrom([
    'swapPos',
    'swapPos',
    'gardenBox',
    'beeDetour',
    'honeyNap',
    'headwind',
    'flightRest',
    'windBoost',
    'luckyExtra',
  ]);
}

export async function animateBearEventReaction(
  ctx: EngineCtx,
  stack: PlaneData[],
  kind: BearReactionKind,
): Promise<void> {
  if (!stack.length || ctx.disposed) return;
  const dur =
    kind === 'honeyNap' || kind === 'gardenBoxBoot'
      ? 1700
      : kind === 'luckyExtra' || kind === 'gardenBoxItem'
        ? 1600
        : kind === 'beeBlocked'
          ? 1450
          : 1300;
  const savedYaws = stack.map((p) => p.mesh.rotation.y);
  stack.forEach((p) => {
    p.animating = true;
  });

  await ctx.tweenEvent(dur, (k) => {
    for (let i = 0; i < stack.length; i++) {
      const p = stack[i];
      const pt = p.mesh.userData.parts as PlaneParts;
      if (kind === 'luckyExtra') {
        ctx.setBearFace(p, { squint: true, mouthOpen: true });
        const wave = Math.sin(k * Math.PI * 6);
        const pulse = Math.abs(Math.sin(k * Math.PI * 3));
        pt.animRoot.rotation.y = k * Math.PI * 2;
        pt.animRoot.position.y = pulse * 0.06;
        pt.animRoot.scale.set(1 - pulse * 0.03, 1 + pulse * 0.08, 1 - pulse * 0.03);
        pt.leftArm.rotation.z = 1.42 + wave * 0.34;
        pt.rightArm.rotation.z = -1.42 - wave * 0.34;
        pt.headPivot.rotation.z = Math.sin(k * Math.PI * 4) * 0.18;
      } else if (kind === 'honeyNap') {
        ctx.setBearFace(p, { squint: true, mouthOpen: false });
        const nod = Math.max(0, Math.sin(k * Math.PI * 2.5));
        const sway = Math.sin(k * Math.PI * 2);
        pt.headPivot.rotation.x = 0.14 + nod * 0.32;
        pt.headPivot.rotation.z = sway * 0.24;
        pt.animRoot.rotation.z = sway * 0.14;
        pt.animRoot.scale.set(1.02, 0.94 + (1 - nod) * 0.04, 1.02);
        pt.leftArm.rotation.set(0.32, 0, 0.18);
        pt.rightArm.rotation.set(0.32, 0, -0.18);
      } else if (kind === 'gardenBoxItem') {
        if (k < 0.32) {
          const t = k / 0.32;
          ctx.setBearFace(p, { squint: false, mouthOpen: false });
          pt.headPivot.rotation.x = t * 0.32;
          pt.animRoot.rotation.x = t * 0.12;
          pt.leftArm.rotation.set(-t * 0.72, 0, 0.25);
          pt.rightArm.rotation.set(-t * 0.72, 0, -0.25);
        } else {
          const u = (k - 0.32) / 0.68;
          ctx.setBearFace(p, { squint: true, mouthOpen: true });
          const pop = Math.sin(u * Math.PI * 2.5);
          pt.headPivot.rotation.set(0, 0, Math.sin(u * Math.PI * 4) * 0.16);
          pt.animRoot.rotation.set(0, Math.sin(u * Math.PI) * 0.45, 0);
          pt.animRoot.scale.set(1, 1 + Math.abs(pop) * 0.09, 1);
          pt.leftArm.rotation.set(0, 0, 1.48 + pop * 0.28);
          pt.rightArm.rotation.set(0, 0, -1.48 - pop * 0.28);
        }
      } else if (kind === 'gardenBoxBoot') {
        if (k < 0.28) {
          const t = k / 0.28;
          ctx.setBearFace(p, { squint: false, mouthOpen: false });
          pt.headPivot.rotation.x = t * 0.3;
          pt.leftArm.rotation.set(-t * 0.68, 0, 0.22);
          pt.rightArm.rotation.set(-t * 0.68, 0, -0.22);
        } else {
          const u = (k - 0.28) / 0.72;
          ctx.setBearFace(p, { squint: true, mouthOpen: u < 0.35 });
          pt.animRoot.rotation.x = -Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.18;
          pt.animRoot.scale.set(1.03, 0.92 + (1 - u) * 0.04, 1.03);
          pt.headPivot.rotation.x = 0.26;
          pt.headPivot.rotation.y = Math.sin(u * Math.PI * 5) * 0.48 * (1 - u * 0.35);
          pt.leftArm.rotation.set(0.26, 0, 0.14);
          pt.rightArm.rotation.set(0.26, 0, -0.14);
        }
      } else if (kind === 'beeBlocked') {
        if (k < 0.52) {
          ctx.setBearFace(p, { squint: true, mouthOpen: false });
          pt.animRoot.rotation.x = -0.12;
          pt.leftArm.rotation.set(-1.18, 0, 0.48);
          pt.rightArm.rotation.set(-1.18, 0, -0.48);
          pt.headPivot.rotation.z = Math.sin(k * Math.PI * 8) * 0.12;
        } else {
          const u = (k - 0.52) / 0.48;
          ctx.setBearFace(p, { squint: false, mouthOpen: true });
          pt.animRoot.rotation.x = 0;
          pt.animRoot.scale.setScalar(1 + Math.sin(u * Math.PI) * 0.08);
          pt.leftArm.rotation.set(0, 0, 1.15 * Math.sin(u * Math.PI));
          pt.rightArm.rotation.set(0, 0, -1.15 * Math.sin(u * Math.PI));
          pt.headPivot.rotation.set(0, 0, 0);
        }
      } else {
        ctx.setBearFace(p, { squint: false, mouthOpen: k > 0.65 });
        pt.headPivot.rotation.y = Math.sin(k * Math.PI * 3) * 0.46;
        pt.leftArm.rotation.z = 0.35 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.4;
        pt.rightArm.rotation.z = -0.35 - Math.abs(Math.sin(k * Math.PI * 2)) * 0.4;
      }
    }
  });

  stack.forEach((p, idx) => ctx.resetBearRig(p, savedYaws[idx]));
}

export async function fleeFromBeesBackward(
  ctx: EngineCtx,
  stack: PlaneData[],
  fromPos: number,
  toPos: number,
): Promise<void> {
  if (!stack.length) return;
  const lead = stack[0];
  const P = ctx.players[lead.pid];
  const pts: Point2D[] = [];
  for (let pos = fromPos; pos >= toPos; pos--) {
    pts.push(ctx.posToCell(P, pos));
  }
  if (pts.length < 2) return;

  const baseCount = ctx.planes.filter(
    (q) => !stack.includes(q) && q.pid === lead.pid && q.pos === toPos,
  ).length;
  const starts = stack.map((pl) => ({
    x: pl.mesh.position.x,
    y: pl.mesh.position.y,
    z: pl.mesh.position.z,
    yaw: pl.mesh.rotation.y,
  }));
  stack.forEach((pl) => {
    pl.pos = toPos;
    pl.animating = true;
    ctx.stampArrival(pl);
  });

  const endYaw = ctx.faceTravelDir(lead);
  const totalSegs = pts.length - 1;
  const firstFleeYaw = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  ctx.spawnBeeChaseFx(pts, 1750);

  const stepY = ctx.getStackStepY(ctx.getPlaneBoardScale(lead, stack));
  await ctx.tweenEvent(1700, (k) => {
    for (let i = 0; i < stack.length; i++) {
      const pl = stack[i];
      const m = pl.mesh;
      const pt = m.userData.parts as PlaneParts;
      const st = starts[i];
      const runY = 0.12 + i * stepY;
      const landY = 0.12 + (baseCount + i) * stepY;
      ctx.setBearFace(pl, { squint: true, mouthOpen: true });

      if (k < 0.22) {
        const u = k / 0.22;
        m.position.set(st.x, THREE.MathUtils.lerp(st.y, runY, u), st.z);
        m.rotation.set(0, lerpAngle(st.yaw, firstFleeYaw, u), 0);
        pt.animRoot.rotation.x = -Math.sin(u * Math.PI) * 0.22;
        pt.animRoot.rotation.z = Math.sin(u * Math.PI * 4) * 0.14;
        pt.headPivot.rotation.y = Math.sin(u * Math.PI * 4) * 0.4;
        pt.leftArm.rotation.z = 1.55;
        pt.rightArm.rotation.z = -1.55;
      } else if (k < 0.88) {
        const u = (k - 0.22) / 0.66;
        const segPos = u * totalSegs;
        const segIdx = Math.min(totalSegs - 1, Math.floor(segPos));
        const segT = segPos - segIdx;
        const a = pts[segIdx];
        const b = pts[segIdx + 1];
        const x = THREE.MathUtils.lerp(a[0], b[0], segT);
        const z = THREE.MathUtils.lerp(a[1], b[1], segT);
        const fleeYaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
        const curY = u > 0.84 ? THREE.MathUtils.lerp(runY, landY, (u - 0.84) / 0.16) : runY;
        m.position.set(x, curY, z);
        m.rotation.set(0, fleeYaw, 0);
        pt.animRoot.position.y = 0;
        pt.animRoot.rotation.x = 0.3;
        pt.animRoot.rotation.z = Math.sin(u * Math.PI * 10) * 0.15;
        const stride = Math.sin(u * Math.PI * 14);
        pt.leftFoot.rotation.x = stride * 0.94;
        pt.rightFoot.rotation.x = -stride * 0.94;
        pt.leftArm.rotation.z = 1.48 + Math.sin(u * Math.PI * 12) * 0.34;
        pt.rightArm.rotation.z = -1.48 - Math.sin(u * Math.PI * 12) * 0.34;
        pt.headPivot.rotation.y = Math.sin(u * Math.PI * 6) * 0.42;
      } else {
        const u = (k - 0.88) / 0.12;
        const last = pts[pts.length - 1];
        const lastPrev = pts[pts.length - 2];
        const fleeYaw = Math.atan2(last[0] - lastPrev[0], last[1] - lastPrev[1]);
        m.position.set(last[0], landY, last[1]);
        m.rotation.set(0, lerpAngle(fleeYaw, endYaw, u), 0);
        pt.animRoot.rotation.x = THREE.MathUtils.lerp(0.3, 0, u);
        pt.animRoot.rotation.z = 0;
        pt.leftFoot.rotation.x = 0;
        pt.rightFoot.rotation.x = 0;
        pt.leftArm.rotation.z = THREE.MathUtils.lerp(1.48, 0, u);
        pt.rightArm.rotation.z = THREE.MathUtils.lerp(-1.48, 0, u);
        pt.headPivot.rotation.y = 0;
      }
    }
  });

  const dest = pts[pts.length - 1];
  stack.forEach((pl, i) => {
    const landY = 0.12 + (baseCount + i) * stepY;
    pl.mesh.position.set(dest[0], landY, dest[1]);
    pl.mesh.userData.stackBaseX = dest[0];
    pl.mesh.userData.stackBaseY = landY;
    pl.mesh.userData.stackBaseZ = dest[1];
    pl.mesh.userData.stackBaseYaw = endYaw;
    pl.mesh.userData.stackIdx = baseCount + i;
    pl.mesh.userData.stackTotal = baseCount + stack.length;
    ctx.resetBearRig(pl, endYaw);
  });
}

export async function glideWithWind(
  ctx: EngineCtx,
  stack: PlaneData[],
  fromPos: number,
  toPos: number,
): Promise<void> {
  if (!stack.length || toPos <= fromPos) return;
  const lead = stack[0];
  const P = ctx.players[lead.pid];
  const pts: Point2D[] = [];
  for (let pos = fromPos; pos <= toPos; pos++) {
    pts.push(ctx.posToCell(P, pos));
  }
  if (pts.length < 2) return;

  const baseCount = ctx.planes.filter(
    (q) => !stack.includes(q) && q.pid === lead.pid && q.pos === toPos,
  ).length;
  const starts = stack.map((pl) => ({
    x: pl.mesh.position.x,
    y: pl.mesh.position.y,
    z: pl.mesh.position.z,
    yaw: pl.mesh.rotation.y,
  }));
  stack.forEach((pl) => {
    pl.pos = toPos;
    pl.animating = true;
    ctx.stampArrival(pl);
  });

  const endYaw = ctx.faceTravelDir(lead);
  const totalSegs = pts.length - 1;
  const firstGlideYaw = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);

  const stepY = ctx.getStackStepY(ctx.getPlaneBoardScale(lead, stack));
  await ctx.tweenEvent(1650, (k) => {
    for (let i = 0; i < stack.length; i++) {
      const pl = stack[i];
      const m = pl.mesh;
      const pt = m.userData.parts as PlaneParts;
      const st = starts[i];
      const landY = 0.12 + (baseCount + i) * stepY;
      const cruiseY = 0.72 + i * stepY;
      ctx.setBearFace(pl, { squint: true, mouthOpen: true });

      if (k < 0.18) {
        const u = k / 0.18;
        const ease = 1 - Math.pow(1 - u, 2);
        m.position.set(st.x, THREE.MathUtils.lerp(st.y, cruiseY, ease), st.z);
        m.rotation.set(0, lerpAngle(st.yaw, firstGlideYaw, ease), 0);
        pt.animRoot.rotation.x = ease * 0.34;
        pt.leftArm.rotation.z = ease * 1.4;
        pt.rightArm.rotation.z = -ease * 1.4;
        pt.leftFoot.rotation.x = -ease * 0.55;
        pt.rightFoot.rotation.x = -ease * 0.55;
      } else if (k < 0.84) {
        const u = (k - 0.18) / 0.66;
        const segPos = u * totalSegs;
        const segIdx = Math.min(totalSegs - 1, Math.floor(segPos));
        const segT = segPos - segIdx;
        const a = pts[segIdx];
        const b = pts[segIdx + 1];
        const x = THREE.MathUtils.lerp(a[0], b[0], segT);
        const z = THREE.MathUtils.lerp(a[1], b[1], segT);
        const glideYaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
        const wave = Math.sin(u * Math.PI * 2.5) * 0.055;
        m.position.set(x, cruiseY + wave, z);
        m.rotation.set(0, glideYaw, 0);
        pt.animRoot.rotation.x = 0.34;
        pt.animRoot.rotation.z = Math.sin(u * Math.PI * 2) * 0.15;
        pt.leftArm.rotation.z = 1.4 + Math.sin(u * Math.PI * 4) * 0.08;
        pt.rightArm.rotation.z = -1.4 - Math.sin(u * Math.PI * 4) * 0.08;
        pt.leftFoot.rotation.x = -0.55;
        pt.rightFoot.rotation.x = -0.55;
      } else {
        const u = (k - 0.84) / 0.16;
        const ease = 1 - Math.pow(1 - u, 2);
        const dest = pts[pts.length - 1];
        const prev = pts[pts.length - 2];
        const lastGlideYaw = Math.atan2(dest[0] - prev[0], dest[1] - prev[1]);
        m.position.set(dest[0], THREE.MathUtils.lerp(cruiseY, landY, ease), dest[1]);
        m.rotation.set(0, lerpAngle(lastGlideYaw, endYaw, ease), 0);
        pt.animRoot.rotation.x = THREE.MathUtils.lerp(0.34, 0, ease);
        pt.animRoot.rotation.z = 0;
        pt.leftArm.rotation.z = THREE.MathUtils.lerp(1.4, 0, ease);
        pt.rightArm.rotation.z = THREE.MathUtils.lerp(-1.4, 0, ease);
        pt.leftFoot.rotation.x = THREE.MathUtils.lerp(-0.55, 0, ease);
        pt.rightFoot.rotation.x = THREE.MathUtils.lerp(-0.55, 0, ease);
      }
    }
  });

  const dest = pts[pts.length - 1];
  stack.forEach((pl, i) => {
    const landY = 0.12 + (baseCount + i) * stepY;
    pl.mesh.position.set(dest[0], landY, dest[1]);
    pl.mesh.userData.stackBaseX = dest[0];
    pl.mesh.userData.stackBaseY = landY;
    pl.mesh.userData.stackBaseZ = dest[1];
    pl.mesh.userData.stackBaseYaw = endYaw;
    pl.mesh.userData.stackIdx = baseCount + i;
    pl.mesh.userData.stackTotal = baseCount + stack.length;
    ctx.resetBearRig(pl, endYaw);
  });
}

export async function glideSwapPositions(
  ctx: EngineCtx,
  actorStack: PlaneData[],
  myDest: Point2D,
  myEndYaw: number,
  targetStack: PlaneData[],
  targetDest: Point2D,
  targetEndYaw: number,
): Promise<void> {
  const groups = [
    { stack: actorStack, dest: myDest, endYaw: myEndYaw, spinSign: 1 },
    { stack: targetStack, dest: targetDest, endYaw: targetEndYaw, spinSign: -1 },
  ];
  const records = groups.flatMap((g) => {
    const lead = g.stack[0];
    const baseCount = lead
      ? ctx.planes.filter(
          (q) => !g.stack.includes(q) && q.pid === lead.pid && q.pos === lead.pos,
        ).length
      : 0;
    const stepY = lead ? ctx.getStackStepY(ctx.getPlaneBoardScale(lead, g.stack)) : STACK_STEP_Y;
    return g.stack.map((pl, idx) => {
      pl.animating = true;
      return {
        pl,
        sx: pl.mesh.position.x,
        sy: pl.mesh.position.y,
        sz: pl.mesh.position.z,
        syaw: pl.mesh.rotation.y,
        dx: g.dest[0],
        dz: g.dest[1],
        landY: 0.12 + (baseCount + idx) * stepY,
        cruiseOffsetY: idx * stepY,
        endYaw: g.endYaw,
        baseIdx: baseCount + idx,
        total: baseCount + g.stack.length,
        spinSign: g.spinSign,
      };
    });
  });

  await ctx.tweenEvent(2000, (k) => {
    for (const r of records) {
      const m = r.pl.mesh;
      const pt = m.userData.parts as PlaneParts;
      const cruiseY = 0.95 + r.cruiseOffsetY;
      const flightYaw = Math.atan2(r.dx - r.sx, r.dz - r.sz);
      ctx.setBearFace(r.pl, { squint: true, mouthOpen: true });

      if (k < 0.2) {
        const u = k / 0.2;
        const ease = 1 - Math.pow(1 - u, 2);
        m.position.set(r.sx, THREE.MathUtils.lerp(r.sy, cruiseY, ease), r.sz);
        m.rotation.set(0, lerpAngle(r.syaw, flightYaw, ease), 0);
        pt.animRoot.rotation.x = ease * 0.28;
        pt.leftArm.rotation.z = ease * 1.42;
        pt.rightArm.rotation.z = -ease * 1.42;
        pt.leftFoot.rotation.x = -ease * 0.48;
        pt.rightFoot.rotation.x = -ease * 0.48;
      } else if (k < 0.84) {
        const u = (k - 0.2) / 0.64;
        const ease = u * u * (3 - 2 * u);
        const x = THREE.MathUtils.lerp(r.sx, r.dx, ease);
        const z = THREE.MathUtils.lerp(r.sz, r.dz, ease);
        const arcLift = Math.sin(u * Math.PI) * 0.82;
        m.position.set(x, cruiseY + arcLift, z);
        m.rotation.set(0, flightYaw, 0);
        pt.animRoot.rotation.x = 0.26;
        pt.animRoot.rotation.y = r.spinSign * u * Math.PI * 2;
        pt.animRoot.rotation.z = Math.sin(u * Math.PI * 2) * 0.16 * r.spinSign;
        pt.leftArm.rotation.z = 1.42;
        pt.rightArm.rotation.z = -1.42;
        pt.leftFoot.rotation.x = -0.48;
        pt.rightFoot.rotation.x = -0.48;
      } else {
        const u = (k - 0.84) / 0.16;
        const ease = 1 - Math.pow(1 - u, 2);
        m.position.set(r.dx, THREE.MathUtils.lerp(cruiseY, r.landY, ease), r.dz);
        m.rotation.set(0, lerpAngle(flightYaw, r.endYaw, ease), 0);
        pt.animRoot.rotation.x = THREE.MathUtils.lerp(0.26, 0, ease);
        pt.animRoot.rotation.y = 0;
        pt.animRoot.rotation.z = 0;
        pt.leftArm.rotation.z = THREE.MathUtils.lerp(1.42, 0, ease);
        pt.rightArm.rotation.z = THREE.MathUtils.lerp(-1.42, 0, ease);
        pt.leftFoot.rotation.x = THREE.MathUtils.lerp(-0.48, 0, ease);
        pt.rightFoot.rotation.x = THREE.MathUtils.lerp(-0.48, 0, ease);
      }
    }
  });

  for (const r of records) {
    const m = r.pl.mesh;
    m.position.set(r.dx, r.landY, r.dz);
    m.userData.stackBaseX = r.dx;
    m.userData.stackBaseY = r.landY;
    m.userData.stackBaseZ = r.dz;
    m.userData.stackBaseYaw = r.endYaw;
    m.userData.stackIdx = r.baseIdx;
    m.userData.stackTotal = r.total;
    ctx.resetBearRig(r.pl, r.endYaw);
  }
}

export async function triggerMysteryEvent(
  ctx: EngineCtx,
  eventId: RandomEventId,
  lanternKind: LanternKind,
  actorPlane: PlaneData,
  actorStack: PlaneData[],
  fromGm = false,
  chainDepth = 0,
): Promise<void> {
  const P = ctx.players[actorPlane.pid];
  let resolvedId = eventId;
  if (resolvedId === 'luckyExtra' && !fromGm && actorPlane.pid !== ctx.turn) {
    resolvedId = 'windBoost';
  }
  if (
    !fromGm &&
    STEP_EXCLUSIVE_GLOBAL_EVENTS.includes(resolvedId) &&
    STEP_EXCLUSIVE_GLOBAL_EVENTS.some((id) => id !== resolvedId && hasGlobalEvent(ctx, id))
  ) {
    // 锦鲤、穿堂风、满城烟火严格互斥，自动转化为个人顺风加成
    resolvedId = 'windBoost';
  }

  const def = RANDOM_EVENT_DEFS[resolvedId];
  let detail = def.shortDesc;
  const actorCell = ctx.posToCell(P, Math.max(0, actorPlane.pos));
  const activeStack = actorStack.length > 0 ? actorStack : [actorPlane];
  let triggerVisuals: (() => void) | null = null;
  let followUpAnimation: (() => Promise<void>) | null = null;
  const isPersonalEvent = def.scope === 'personal';

  const swapCandidates = resolvedId === 'swapPos' ? findSwapCandidates(ctx, actorPlane) : [];
  const swapTarget =
    swapCandidates.length > 0
      ? swapCandidates[Math.floor(ctx.rng.next() * swapCandidates.length)]
      : null;
  const hasDualSwapCam =
    resolvedId === 'swapPos' &&
    swapTarget !== null &&
    ctx.camMode === 'follow' &&
    !ctx.camUserInteracting;

  const validHoneyRings = resolvedId === 'honeyNap' ? ctx.getValidHoneyPotRingIndices() : [];
  const isInteractiveHoneyPlacement =
    resolvedId === 'honeyNap' &&
    P.type === 'human' &&
    !ctx.gmAutoPlay &&
    ctx.honeyPots.length < 2 &&
    validHoneyRings.length > 0;

  const manageCam =
    chainDepth === 0 &&
    isPersonalEvent &&
    !isInteractiveHoneyPlacement &&
    ctx.camMode === 'follow' &&
    !ctx.camUserInteracting;
  const prevCamPlane = ctx.camFollowPlane;
  const prevCamObj = ctx.camFollowObj;
  const prevCloseup = ctx.camFollowCloseup;
  const prevDualFocus = ctx.camDualFocusActive;
  if (hasDualSwapCam && swapTarget) {
    const targetCell = ctx.posToCell(
      ctx.players[swapTarget.pid],
      Math.max(0, swapTarget.pos),
    );
    ctx.focusDualSwapView(actorCell, targetCell);
  } else if (
    isPersonalEvent &&
    !isInteractiveHoneyPlacement &&
    ctx.camMode === 'follow' &&
    !ctx.camUserInteracting
  ) {
    ctx.camDualFocusActive = false;
    ctx.camFollowPlane = actorPlane;
    ctx.camFollowObj = actorPlane.mesh;
    ctx.camFollowCloseup = true;
  }

  try {
    if (
      resolvedId === 'headwind' ||
      resolvedId === 'flightRest' ||
      resolvedId === 'koiTailwind' ||
      resolvedId === 'wishDirect'
    ) {
      const isStepExclusive = STEP_EXCLUSIVE_GLOBAL_EVENTS.includes(resolvedId);
      ctx.activeGlobalEvents = ctx.activeGlobalEvents.filter((ev) =>
        isStepExclusive
          ? !STEP_EXCLUSIVE_GLOBAL_EVENTS.includes(ev.id)
          : ev.id !== resolvedId,
      );
      ctx.activeGlobalEvents.push({
        id: resolvedId,
        remainingRounds: def.durationRounds,
        isFallback: false,
        triggerSeq: ++ctx.globalEventTriggerSeq,
        actedPidsThisRound: new Set<number>(),
        skipFirstTurnTick: !fromGm && ctx.phase === 'moving',
      });
      syncFlightRouteVisuals(ctx);
      if (resolvedId === 'koiTailwind') {
        triggerVisuals = () => {
          ctx.spawnBoardBlessingWaveFx(0xffc947);
          ctx.audio.play('lantern_random', { lanternTheme: 'auspicious', lanternEventId: 'blessing' });
        };
      } else if (resolvedId === 'wishDirect') {
        triggerVisuals = () => {
          ctx.spawnBoardBlessingWaveFx(0xff7d95);
          ctx.audio.play('lantern_random', { lanternTheme: 'auspicious', lanternEventId: 'blessing' });
        };
      } else if (resolvedId === 'headwind') {
        triggerVisuals = () => {
          ctx.spawnWindVortexFx(0, 0, 0x7cb2ff, true);
          ctx.audio.play('lantern_random', { lanternTheme: 'weather', lanternEventId: 'headwind' });
        };
      } else {
        triggerVisuals = () => {
          ctx.spawnWindVortexFx(0, 0, 0x9fb8e8, true);
          ctx.audio.play('lantern_random', { lanternTheme: 'weather', lanternEventId: 'flightRest' });
        };
      }
      followUpAnimation = () => ctx.sleepEvent(1100);
    }

    if (resolvedId === 'cityFireworks') {
      ctx.activeGlobalEvents = ctx.activeGlobalEvents.filter(
        (ev) => !STEP_EXCLUSIVE_GLOBAL_EVENTS.includes(ev.id),
      );
      ctx.activeGlobalEvents.push({
        id: 'cityFireworks',
        remainingRounds: 99,
        isFallback: true,
        triggerSeq: ++ctx.globalEventTriggerSeq,
      });
      syncFlightRouteVisuals(ctx);
      triggerVisuals = () => {
        ctx.spawnFireworksVolleyFx();
        ctx.audio.play('lantern_random', { lanternTheme: 'festival', lanternEventId: 'cityFireworks' });
      };
      followUpAnimation = () => ctx.sleepEvent(1350);
    } else if (resolvedId === 'luckyExtra') {
      ctx.pendingLanternExtraRoll = true;
      detail = `${P.name} 吉星附体，免费获得 1 次额外摇骰机会！`;
      triggerVisuals = () => {
        ctx.spawnLuckyStarFx(actorCell[0], actorCell[1]);
        ctx.showPieceSpeech(actorPlane, '🎲 吉星连掷！再摇一次~', 2800);
        ctx.audio.play('lantern_random', { lanternTheme: 'auspicious', lanternEventId: 'luckyExtra' });
      };
      followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'luckyExtra');
    } else if (resolvedId === 'honeyNap') {
      if (ctx.honeyPots.length >= 2 || validHoneyRings.length === 0) {
        detail = `棋盘上已有 ${ctx.honeyPots.length} 个蜂蜜罐，暂无法继续摆放~`;
        triggerVisuals = () => {
          ctx.showPieceSpeech(actorPlane, '🍯 蜂蜜罐已经放满 2 个啦~', 2400);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'honeyNap' });
        };
        followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'beeHome');
      } else if (P.type === 'ai' || ctx.gmAutoPlay) {
        const pickedRing = ctx.pickAiHoneyPotTile(actorPlane.pid, validHoneyRings);
        const skipFirst = !fromGm && ctx.phase === 'moving';
        detail = `${P.name} 获得一二宝的蜂蜜罐，已在棋盘放好蜂蜜陷阱（持续 10 轮）！`;
        triggerVisuals = () => {
          ctx.showPieceSpeech(actorPlane, '🍯 嘿嘿，偷偷放好蜂蜜罐~', 2800);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'honeyNap' });
        };
        followUpAnimation = async () => {
          await ctx.sleepEvent(260);
          if (ctx.disposed) return;
          ctx.placeHoneyPotAt(pickedRing, actorPlane.pid, skipFirst);
          ctx.setMsg(
            `🍯 ${P.name} 在棋盘放下了「一二宝的蜂蜜罐」（持续 10 轮），踩中者下回合跳过投骰子！`,
            def.accentColor,
            3600,
          );
          ctx.emitSnapshot();
          await animateBearEventReaction(ctx, activeStack, 'honeyNap');
        };
      } else {
        detail = `${P.name} 获得一二宝的蜂蜜罐，15 秒内在棋盘任意格子摆放（持续 10 轮）！`;
        triggerVisuals = () => {
          ctx.showPieceSpeech(actorPlane, '🍯 选个任意格子放蜂蜜罐吧~', 2600);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'honeyNap' });
        };
        followUpAnimation = async () => {
          await ctx.waitForHoneyPotPlacement(actorPlane.pid, validHoneyRings, fromGm);
        };
      }
    } else if (resolvedId === 'gardenBox') {
      if (ctx.rng.next() < 0.8) {
        const got = ctx.grantRandomItem(actorPlane.pid);
        const idef = ITEM_DEFS[got];
        detail = `${P.name} 拆开灯笼福袋，开出 ${idef.icon} ${idef.name}！`;
        triggerVisuals = () => {
          ctx.spawnGardenBoxFx(actorCell[0], actorCell[1], true);
          ctx.showPieceSpeech(actorPlane, `${idef.icon} 开出${idef.name}！`, 2800);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'gardenBoxItem' });
        };
        followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'gardenBoxItem');
      } else {
        detail = `${P.name} 拆开灯笼福袋……噗！摸出一只陈年旧靴子！`;
        triggerVisuals = () => {
          ctx.spawnGardenBoxFx(actorCell[0], actorCell[1], false);
          ctx.showPieceSpeech(actorPlane, '🥾 啊这…陈年旧靴子！', 2800);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'gardenBoxBoot' });
        };
        followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'gardenBoxBoot');
      }
    } else if (resolvedId === 'beeDetour') {
      const leadBear = activeStack[0];
      const shieldedBear = activeStack.find((p) => p.shielded);
      if (leadBear.pos < 1 || leadBear.pos >= HOME_END) {
        detail = `小黄蜂绕了一圈，${P.name} 还没出门躲过一劫！`;
        triggerVisuals = () => {
          ctx.spawnBeeSwarmFx(actorCell[0], actorCell[1], true);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'beeBlocked' });
        };
        followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'beeHome');
      } else if (shieldedBear) {
        activeStack.forEach((p) => {
          p.shielded = false;
        });
        ctx.syncShieldVisuals();
        const cc = ctx.posToCell(P, leadBear.pos);
        detail =
          activeStack.length > 1
            ? `小黄蜂袭来，${P.name} 叠叠乐的泡泡罩合力弹飞蜜蜂啦！`
            : `小黄蜂袭来，${P.name} 的泡泡罩把蜜蜂弹飞啦！`;
        triggerVisuals = () => {
          ctx.spawnShieldBreak(cc[0], cc[1]);
          ctx.spawnBeeSwarmFx(cc[0], cc[1], true);
          ctx.showPieceSpeech(actorPlane, '🫧 泡泡罩弹飞蜜蜂啦！', 2800);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'beeBlocked' });
        };
        followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'beeBlocked');
      } else {
        const prevPos = leadBear.pos;
        const targetPos = Math.max(0, prevPos - 3);
        detail =
          activeStack.length > 1
            ? `惹到护林小黄蜂！${P.name} 的 ${activeStack.length} 只叠叠乐一起慌乱逃跑退后 3 格！`
            : `惹到护林小黄蜂！${P.name} 的小熊慌乱逃跑退后 3 格！`;
        triggerVisuals = () => {
          ctx.showPieceSpeech(actorPlane, '🐝 救命！蜜蜂追过来啦~', 2800);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'beeDetour' });
        };
        followUpAnimation = async () => {
          await fleeFromBeesBackward(ctx, activeStack, prevPos, targetPos);
          if (ctx.disposed) return;
          ctx.relayout();
          ctx.syncShieldVisuals();
          await ctx.checkHoneyPotLanding(leadBear);
          if (ctx.disposed) return;
          if (
            leadBear.pos >= 1 &&
            leadBear.pos <= 50 &&
            ctx.boardLanterns.some((bl) => bl.ringIdx === ctx.ringIndexOf(leadBear))
          ) {
            await ctx.waitForActionSpeech(160);
            if (ctx.disposed) return;
            await checkMysteryLanternLanding(ctx, leadBear, activeStack, chainDepth + 1);
          }
        };
      }
    } else if (resolvedId === 'windBoost') {
      const prevPos = actorPlane.pos;
      const targetPos = prevPos >= 1 && prevPos <= 50 ? Math.min(50, prevPos + 4) : prevPos;
      if (targetPos > prevPos) {
        detail = `清风踏云！${P.name} 乘风飞翔前进了 ${targetPos - prevPos} 格！`;
        triggerVisuals = () => {
          ctx.spawnWindVortexFx(actorCell[0], actorCell[1], 0x2dd4bf, false);
          ctx.showPieceSpeech(actorPlane, '🌪️ 清风踏云！乘风飞过去~', 2800);
          ctx.audio.play('lantern_random', { lanternTheme: 'auspicious', lanternEventId: 'windBoost' });
        };
        followUpAnimation = async () => {
          await glideWithWind(ctx, activeStack, prevPos, targetPos);
          if (ctx.disposed) return;
          ctx.relayout();
          ctx.syncShieldVisuals();
          ctx.lastCaptureRecoilTriggered = false;
          await ctx.captureAt(actorPlane);
          if (ctx.disposed || ctx.lastCaptureRecoilTriggered) return;
          await ctx.checkHoneyPotLanding(actorPlane);
          if (ctx.disposed) return;
          let movedByChainLantern = false;
          if (
            actorPlane.pos >= 1 &&
            actorPlane.pos <= 50 &&
            ctx.boardLanterns.some((bl) => bl.ringIdx === ctx.ringIndexOf(actorPlane))
          ) {
            await ctx.waitForActionSpeech(160);
            if (ctx.disposed) return;
            movedByChainLantern = await checkMysteryLanternLanding(
              ctx,
              actorPlane,
              activeStack,
              chainDepth + 1,
            );
          }
          if (
            !ctx.disposed &&
            !ctx.lastCaptureRecoilTriggered &&
            !movedByChainLantern &&
            actorPlane.pos >= 1 &&
            actorPlane.pos <= 49 &&
            actorPlane.pos % 4 === 2
          ) {
            await ctx.runSameColorAndFlightForStack(actorPlane, activeStack, false);
            if (ctx.disposed) return;
            ctx.relayout();
            ctx.syncShieldVisuals();
            await ctx.checkHoneyPotLanding(actorPlane);
            if (ctx.disposed) return;
            if (
              !ctx.lastCaptureRecoilTriggered &&
              actorPlane.pos >= 1 &&
              actorPlane.pos <= 50 &&
              ctx.boardLanterns.some((bl) => bl.ringIdx === ctx.ringIndexOf(actorPlane))
            ) {
              await ctx.waitForActionSpeech(160);
              if (ctx.disposed) return;
              await checkMysteryLanternLanding(ctx, actorPlane, activeStack, chainDepth + 1);
            }
          }
        };
      } else {
        triggerVisuals = () => {
          ctx.spawnWindVortexFx(actorCell[0], actorCell[1], 0x2dd4bf, false);
          ctx.audio.play('lantern_random', { lanternTheme: 'auspicious', lanternEventId: 'windBoost' });
        };
        followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'luckyExtra');
      }
    } else if (resolvedId === 'swapPos') {
      if (swapTarget) {
        const myRing = ctx.ringIndexOf(actorPlane);
        const target = swapTarget;
        const T = ctx.players[target.pid];
        const targetRing = ctx.ringIndexOf(target);
        const targetStack = ctx
          .planesOf(target.pid)
          .filter((q) => q.pos === target.pos && !q.animating)
          .sort((a, b) => ctx.compareArrivalOrder(a, b));

        const newMyPos = ringToSwapRelPos(P.start, targetRing);
        const newTargetPos = ringToSwapRelPos(T.start, myRing);

        activeStack.forEach((pl) => {
          pl.pos = newMyPos;
          ctx.stampArrival(pl);
        });
        targetStack.forEach((pl) => {
          pl.pos = newTargetPos;
          ctx.stampArrival(pl);
        });

        const myDest = ctx.posToCell(P, newMyPos);
        const targetDest = ctx.posToCell(T, newTargetPos);
        detail = `星光斗转！${P.name} 与 ${T.name} 御星飞换了棋盘天地！`;
        triggerVisuals = () => {
          ctx.spawnLanternBurst(myDest[0], myDest[1], 'random');
          ctx.spawnLanternBurst(targetDest[0], targetDest[1], 'random');
          ctx.spawnSwapArcFx(targetDest[0], targetDest[1], myDest[0], myDest[1]);
          ctx.showPieceSpeech(actorPlane, '✨ 乾坤大挪移！飞换位啦~', 3000);
          ctx.showPieceSpeech(target, '😲 咦？我怎么飞过来了！', 3000);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'swapPos' });
        };

        const myYaw = ctx.faceTravelDir(actorPlane);
        const tYaw = ctx.faceTravelDir(target);
        followUpAnimation = async () => {
          await glideSwapPositions(
            ctx,
            activeStack,
            myDest,
            myYaw,
            targetStack,
            targetDest,
            tYaw,
          );
          if (ctx.disposed) return;
          ctx.relayout();
          ctx.syncShieldVisuals();
          await ctx.waitForActionSpeech(160);
          if (ctx.disposed) return;
          if (actorPlane.pos >= 1 && actorPlane.pos <= 50) {
            await ctx.checkHoneyPotLanding(actorPlane);
            if (!ctx.disposed) {
              await checkMysteryLanternLanding(ctx, actorPlane, activeStack, chainDepth + 1);
            }
          }
          if (!ctx.disposed && target.pos >= 1 && target.pos <= 50) {
            await ctx.checkHoneyPotLanding(target);
            if (!ctx.disposed) {
              await checkMysteryLanternLanding(ctx, target, targetStack, chainDepth + 1);
            }
          }
        };
      } else {
        detail =
          actorPlane.pos >= 50
            ? `${P.name} 当前位于终点区域，星光换位不触发~`
            : `场上暂无非终点区的其他外圈小熊，星光换位未触发~`;
        triggerVisuals = () => {
          ctx.showPieceSpeech(actorPlane, '✨ 暂无可换位目标，未触发~', 2600);
          ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'swapPos' });
        };
        followUpAnimation = () => animateBearEventReaction(ctx, activeStack, 'beeHome');
      }
    }

    showRandomEventBanner(ctx, resolvedId, lanternKind, P.name, P.key, detail);
    if ((manageCam || hasDualSwapCam) && !ctx.disposed) {
      // 先留出镜头切换/推进缓冲，确保视角到位后再上演核心特效与动作
      await ctx.sleepEvent(hasDualSwapCam ? 340 : 280);
      if (ctx.disposed) return;
    }
    if (triggerVisuals) {
      triggerVisuals();
    }
    if (followUpAnimation) {
      await followUpAnimation();
    }
    if (manageCam && !ctx.disposed) {
      // 动作收尾后短暂定格，让玩家看清最终落位与表情
      await ctx.sleepEvent(260);
    }
    if (isPersonalEvent && !ctx.disposed) {
      await ctx.waitForActionSpeech(160);
    }
  } finally {
    if (manageCam && !ctx.disposed) {
      ctx.camDualFocusActive = prevDualFocus;
      ctx.camFollowPlane = prevCamPlane;
      ctx.camFollowObj = prevCamObj;
      ctx.camFollowCloseup = prevCloseup;
      if (!prevCamPlane && ctx.camMode === 'follow' && !ctx.camUserInteracting) {
        ctx.focusTurn();
      }
    }
  }
}

/** 返回 true 表示事件已改变当前棋子位置（如换位/顺风+4/蜜蜂退3），后续不应再触发原格同色大跳 */
export async function checkMysteryLanternLanding(
  ctx: EngineCtx,
  actorPlane: PlaneData,
  actorStack: PlaneData[],
  chainDepth = 0,
): Promise<boolean> {
  if (chainDepth > 3 || actorPlane.pos < 1 || actorPlane.pos > 50) return false;
  const rIdx = ctx.ringIndexOf(actorPlane);
  const hitIdx = ctx.boardLanterns.findIndex((bl) => bl.ringIdx === rIdx);
  if (hitIdx < 0) return false;
  const kind = ctx.boardLanterns[hitIdx].kind;
  ctx.boardLanterns.splice(hitIdx, 1);
  syncBoardLanternMeshes(ctx);
  const tile = RING_TILES[rIdx];
  if (tile) {
    ctx.spawnLanternBurst(tile.cx, tile.cz, kind);
  }
  const prevPos = actorPlane.pos;
  const allowExtraRoll = actorPlane.pid === ctx.turn;
  const chosenId = pickEventForLantern(ctx, kind, allowExtraRoll, actorPlane);
  await triggerMysteryEvent(ctx, chosenId, kind, actorPlane, actorStack, false, chainDepth);
  return actorPlane.pos !== prevPos || chosenId === 'beeDetour';
}
