import { beep } from '../audio';
import {
  HOME_END,
  ITEM_ORDER,
  ItemType,
  LanternKind,
  RANDOM_EVENT_DEFS,
  RandomEventId,
  TimeOfDay,
} from '../constants';
import type { EngineCtx } from './types';

export function setGmDie(ctx: EngineCtx, val: number | null): void {
  if (val !== null && (val < 1 || val > 6)) return;
  ctx.gmNextDie = val;
  ctx.emitSnapshot();
  if (
    val !== null &&
    ctx.phase === 'awaitRoll' &&
    !ctx.isAI() &&
    !ctx.paused &&
    !ctx.disposed &&
    !ctx.itemBusy
  ) {
    if (ctx.pendingItemTarget !== null) ctx.cancelItemTarget();
    void ctx.doRoll();
  }
}

export function resolveGmTargetPid(ctx: EngineCtx, pid?: number): number {
  if (pid !== undefined && ctx.players[pid]) return pid;
  if (ctx.players[ctx.turn]?.type === 'human') return ctx.turn;
  const firstHuman = ctx.players.findIndex((p) => p.type === 'human');
  return firstHuman >= 0 ? firstHuman : ctx.turn;
}

export function gmGrantItem(ctx: EngineCtx, type: ItemType, pid?: number): void {
  if (ctx.disposed) return;
  const targetPid = resolveGmTargetPid(ctx, pid);
  const inv = ctx.playerItems[targetPid];
  if (!inv) return;
  inv[type] = (inv[type] ?? 0) + 1;
  beep(740, 0.07, 'triangle', 0.1);
  ctx.emitSnapshot();
}

export function gmClearItems(ctx: EngineCtx, pid?: number): void {
  if (ctx.disposed) return;
  const targetPid = resolveGmTargetPid(ctx, pid);
  const inv = ctx.playerItems[targetPid];
  if (!inv) return;
  for (const k of ITEM_ORDER) {
    inv[k] = 0;
  }
  if (targetPid === ctx.turn) {
    ctx.armedSixDie = false;
    ctx.armedTwinDice = false;
    if (!ctx.refuelCarriedOver) ctx.armedRefuel = false;
    if (ctx.pendingItemTarget !== null) ctx.cancelItemTarget();
  }
  beep(420, 0.08, 'triangle', 0.1);
  ctx.emitSnapshot();
}

export function gmTeleportPlane(
  ctx: EngineCtx,
  pid: number,
  idx: number,
  targetPos: number,
): void {
  if (ctx.disposed) return;
  const plane = ctx.planes.find((p) => p.pid === pid && p.idx === idx);
  const P = ctx.players[pid];
  if (!plane || !P) return;
  const clamped = Math.max(-1, Math.min(HOME_END, Math.round(targetPos)));
  plane.pos = clamped;
  if (clamped < 0 || clamped === HOME_END) {
    plane.shielded = false;
  }
  ctx.relayout();
  ctx.syncShieldVisuals();
  ctx.syncTimeOfDay();
  if (ctx.phase === 'awaitMove') {
    ctx.highlight(ctx.movable);
  }
  const posLabel =
    clamped === -1
      ? '基地 (-1)'
      : clamped === 0
        ? '起点 (0)'
        : clamped === HOME_END
          ? '终点 (56)'
          : clamped >= 51
            ? `终点走廊 ${clamped - 50} (${clamped})`
            : `外圈第 ${clamped} 格`;
  beep(760, 0.09, 'triangle', 0.12);
  ctx.setMsg(`⚡ [GM] ${P.name} #${idx + 1} 已瞬移至 ${posLabel}`, P.uiColor);
  ctx.emitSnapshot();
}

export function setGmTimeOfDay(ctx: EngineCtx, tod: TimeOfDay): void {
  if (ctx.disposed) return;
  if (ctx.timeOfDay === tod && ctx.todBlend >= 1) return;
  ctx.todFrom = ctx.mapConfig.timePresets[ctx.timeOfDay];
  ctx.todTo = ctx.mapConfig.timePresets[tod];
  ctx.timeOfDay = tod;
  ctx.todBlend = 0;
  ctx.onEnterTimeOfDay(tod);
  ctx.emitSnapshot();
}

export function setGameSpeed(ctx: EngineCtx, speed: number, gmMode = false): void {
  const maxCap = gmMode ? 8.0 : 1.5;
  const clamped = Math.min(maxCap, Math.max(1.0, Math.round(speed * 10) / 10));
  if (ctx.gameSpeed === clamped) return;
  ctx.gameSpeed = clamped;
  ctx.emitSnapshot();
}

export function runGmAutoRoll(ctx: EngineCtx): void {
  if (
    ctx.disposed ||
    !ctx.gmAutoPlay ||
    ctx.paused ||
    ctx.phase !== 'awaitRoll' ||
    ctx.isAI() ||
    ctx.itemBusy
  ) {
    return;
  }
  if (ctx.pendingItemTarget !== null) ctx.cancelItemTarget();
  const canTryItems =
    (!ctx.turnUsedAtkDef || !ctx.turnUsedDef) &&
    !ctx.armedSixDie &&
    !ctx.armedTwinDice &&
    !ctx.armedRefuel;
  if (!canTryItems) {
    void ctx.doRoll();
    return;
  }
  void ctx.aiTryUseItems().then((usedItem) => {
    if (ctx.disposed || !ctx.gmAutoPlay || ctx.phase !== 'awaitRoll' || ctx.isAI()) return;
    if (usedItem) {
      const delay = Math.max(300, 1200 / ctx.gameSpeed);
      ctx.after(delay, () => {
        if (
          !ctx.disposed &&
          ctx.gmAutoPlay &&
          ctx.phase === 'awaitRoll' &&
          !ctx.isAI() &&
          !ctx.itemBusy
        ) {
          void ctx.doRoll();
        }
      });
    } else {
      void ctx.doRoll();
    }
  });
}

export function toggleGmAutoPlay(ctx: EngineCtx): void {
  if (ctx.disposed) return;
  ctx.gmAutoPlay = !ctx.gmAutoPlay;
  ctx.emitSnapshot();
  if (!ctx.gmAutoPlay || ctx.paused || ctx.isAI() || ctx.itemBusy) return;
  if (ctx.phase === 'awaitRoll') {
    ctx.after(450, () => runGmAutoRoll(ctx));
  } else if (ctx.phase === 'awaitMove' && ctx.movable.length > 0 && ctx.die !== null) {
    const d = ctx.die;
    const picked = ctx.aiPick(ctx.movable);
    ctx.after(450, () => {
      if (!ctx.disposed && ctx.gmAutoPlay && ctx.phase === 'awaitMove' && !ctx.isAI()) {
        void ctx.performMove(picked.plane, d);
      }
    });
  } else if (ctx.phase === 'shopChoice' && ctx.shopOffer && ctx.shopOffer.length > 0) {
    const chosen = ctx.aiChooseShopItem(ctx.shopOffer, ctx.shopPid ?? ctx.turn);
    ctx.pickShopItem(chosen);
  }
}

export function gmTriggerRandomEvent(ctx: EngineCtx, eventId: RandomEventId): void {
  if (ctx.disposed) return;
  const curPlanes = ctx.planesOf(ctx.turn);
  const actorPlane =
    curPlanes.find((p) => p.pos >= 1 && p.pos <= 50) ??
    curPlanes.find((p) => p.pos >= 0 && p.pos < HOME_END) ??
    curPlanes[0];
  if (!actorPlane) return;
  const stack =
    actorPlane.pos >= 1 && actorPlane.pos < HOME_END
      ? curPlanes
          .filter((p) => p.pos === actorPlane.pos)
          .sort((a, b) => ctx.compareArrivalOrder(a, b))
      : [actorPlane];
  const def = RANDOM_EVENT_DEFS[eventId];
  const kind: LanternKind = def.tendency === 'boost' ? 'good' : 'random';
  const c = ctx.posToCell(ctx.players[actorPlane.pid], Math.max(0, actorPlane.pos));
  ctx.spawnLanternBurst(c[0], c[1], kind);
  void ctx.triggerMysteryEvent(eventId, kind, actorPlane, stack, true);
}

export function gmRespawnLanterns(ctx: EngineCtx): void {
  if (ctx.disposed) return;
  ctx.boardLanterns = [];
  ctx.addLanternBatch(['good', 'good', 'random', 'random'], { fx: true, notice: false });
  ctx.setMsg('🏮 GM 已重新刷出 4 盏问号奇遇灯笼（2 金 2 紫）！');
}

export function gmSpawnLanternAhead(
  ctx: EngineCtx,
  kind: LanternKind,
  stepsAhead = 1,
): void {
  if (ctx.disposed) return;
  const P = ctx.players[ctx.turn];
  const curPlanes = ctx.planesOf(ctx.turn);
  const actor =
    curPlanes.find((p) => p.pos >= 1 && p.pos <= 50) ?? curPlanes.find((p) => p.pos === 0);
  if (!actor || !P) {
    ctx.setMsg('⚠️ 当前玩家暂无在场外圈小熊，先起飞一只再刷灯笼吧~');
    return;
  }
  const targetRelPos = Math.min(50, Math.max(1, actor.pos + Math.max(1, stepsAhead)));
  const targetRingIdx = (P.start + 2 + targetRelPos) % 52;
  const existingIdx = ctx.boardLanterns.findIndex((b) => b.ringIdx === targetRingIdx);
  if (existingIdx >= 0) {
    ctx.boardLanterns[existingIdx].kind = kind;
  } else {
    if (ctx.boardLanterns.length >= 8) ctx.boardLanterns.shift();
    ctx.boardLanterns.push({ ringIdx: targetRingIdx, kind });
  }
  ctx.syncBoardLanternMeshes();
  ctx.setMsg(
    kind === 'good'
      ? `🏮 GM 已在 ${P.name} 前方 ${targetRelPos - actor.pos} 格刷出「金色福运灯」灯笼！`
      : `🏮 GM 已在 ${P.name} 前方 ${targetRelPos - actor.pos} 格刷出「星紫奇遇灯」灯笼！`,
    P.uiColor,
  );
}

export function gmClearRandomEvent(ctx: EngineCtx): void {
  if (ctx.disposed) return;
  if (ctx.honeyPotPlaceResolver) {
    ctx.resolveHoneyPotPlacement(-1, false);
  }
  ctx.activeGlobalEvents = [];
  ctx.randomEventBanner = null;
  ctx.honeyNapSkip = {};
  ctx.planes.forEach((p) => {
    p.honeySleep = false;
  });
  ctx.honeyPots = [];
  ctx.syncHoneyPotMeshes();
  ctx.syncFlightRouteVisuals();
  ctx.emitSnapshot();
  ctx.setMsg('🧹 GM 已清空当前全局奇遇、蜂蜜罐与状态效果');
}
