import { pickUniqueShopOfferPure, resolveKillStreakInfo } from '../core/quest-rules';
import {
  GIFT_QUEST_ITEM_WEIGHTS,
  ITEM_DEFS,
  ITEM_ORDER,
  ItemType,
  SHOP_ITEM_WEIGHTS,
} from '../constants';
import type { EngineCtx } from './types';

export function recordTurnKillStreak(
  ctx: EngineCtx,
  killerPid: number,
  addedKills: number,
): void {
  if (addedKills <= 0) return;
  ctx.turnStompKills += addedKills;
  if (ctx.turnStompKills < 2) return;
  const kills = ctx.turnStompKills;
  const killer = ctx.players[killerPid];
  if (!killer) return;

  const info = resolveKillStreakInfo(kills);
  if (!info) return;

  ctx.killBanner = {
    key: ++ctx.killBannerKey,
    kills,
    title: info.title,
    subtitle: `${killer.name} · ${info.cn}（单回合连踩 ${kills} 只）`,
    playerName: killer.name,
    playerCharKey: killer.key,
    playerColor: killer.uiColor,
  };
  ctx.eventQueue.emit({
    type: 'KILL_STREAK_BANNER',
    killerPid,
    kills,
    title: info.title,
    cn: info.cn,
    voice: info.voice,
  });
  ctx.audio.play('kill_streak', { kills, voiceText: info.voice });
  ctx.emitSnapshot();
  if (ctx.killBannerTimer !== null) ctx.time.clearTimeout(ctx.killBannerTimer);
  if (ctx.randomEventBannerTimer !== null) ctx.time.clearTimeout(ctx.randomEventBannerTimer);
  ctx.killBannerTimer = ctx.time.setTimeout(() => {
    if (ctx.disposed) return;
    ctx.killBanner = null;
    ctx.emitSnapshot();
  }, 3400);
}

export function pickUniqueShopOffer(ctx: EngineCtx, pid?: number): ItemType[] {
  const stage = ctx.getProgressStage();
  const boostedMissile = pid !== undefined && ctx.isMegaStackMissileBoostActiveFor(pid);
  return pickUniqueShopOfferPure(stage, SHOP_ITEM_WEIGHTS, ITEM_ORDER, boostedMissile, ctx.rng);
}

export function grantItem(ctx: EngineCtx, pid: number, item: ItemType): void {
  ctx.playerItems[pid][item] += 1;
  if (ctx.itemLastGainedTurn[pid]) {
    ctx.itemLastGainedTurn[pid][item] = ctx.playerTurnCount[pid] ?? 0;
  }
}

export function grantRandomItem(ctx: EngineCtx, pid: number): ItemType {
  const stage = ctx.getProgressStage();
  let item: ItemType;
  if (ctx.isMegaStackMissileBoostActiveFor(pid)) {
    item =
      ctx.rng.next() < 0.5
        ? 'missile'
        : ctx.pickWeightedItem(GIFT_QUEST_ITEM_WEIGHTS[stage], new Set<ItemType>(['missile']));
  } else {
    item = ctx.pickWeightedItem(GIFT_QUEST_ITEM_WEIGHTS[stage]);
  }
  grantItem(ctx, pid, item);
  return item;
}

export function recordRollQuest(ctx: EngineCtx, pid: number, faces: number[]): void {
  const q = ctx.playerQuests[pid];
  if (!q) return;
  let touched = false;
  const has1 = faces.includes(1);
  const has2 = faces.includes(2);
  if (faces.length > 1 && has1 && has2) {
    // 动力装置双骰同轮最多计入 1 个任务骰面，优先补齐较缺的一侧
    if (q.roll1 <= q.roll2) q.roll1 += 1;
    else q.roll2 += 1;
    touched = true;
  } else if (has1) {
    q.roll1 += 1;
    touched = true;
  } else if (has2) {
    q.roll2 += 1;
    touched = true;
  }
  if (!touched) return;
  while (q.roll1 >= 1 && q.roll2 >= 1) {
    q.roll1 -= 1;
    q.roll2 -= 1;
    const got = grantRandomItem(ctx, pid);
    const def = ITEM_DEFS[got];
    const pl = ctx.players[pid];
    ctx.audio.play('beep', { freq: 820, dur: 0.12, wave: 'triangle', gain: 0.14 });
    ctx.setMsg(`🎯 ${pl.name} 完成「一二的馈赠」，获得 ${def.icon} ${def.name}！`, pl.uiColor);
    ctx.giftQuestEvent = {
      questType: 'gift',
      isLocalHuman: pl.type === 'human',
      playerName: pl.name,
      playerCharKey: pl.key,
      playerColor: pl.uiColor,
      item: got,
      key: ++ctx.giftQuestKey,
    };
    if (ctx.giftQuestTimer !== null) ctx.time.clearTimeout(ctx.giftQuestTimer);
    ctx.giftQuestTimer = ctx.time.setTimeout(() => {
      if (ctx.disposed) return;
      ctx.giftQuestEvent = null;
      ctx.emitSnapshot();
    }, pl.type !== 'human' ? 7400 : 8800);
  }
  ctx.emitSnapshot();
}

export function recordStompQuest(ctx: EngineCtx, victimPid: number, count = 1): void {
  const q = ctx.playerQuests[victimPid];
  if (!q) return;
  q.stomped += count;
  while (q.stomped >= 2) {
    q.stomped -= 2;
    const reward: ItemType = ctx.rng.next() < 0.7 ? 'shield' : 'twinDice';
    grantItem(ctx, victimPid, reward);
    const def = ITEM_DEFS[reward];
    const pl = ctx.players[victimPid];
    ctx.audio.play('beep', { freq: 720, dur: 0.12, wave: 'triangle', gain: 0.14 });
    ctx.setMsg(`${def.icon} ${pl.name} 触发「布布不烦恼」，任务奖励：${def.name} ×1！`, pl.uiColor);
    ctx.giftQuestEvent = {
      questType: 'bubu',
      isLocalHuman: pl.type === 'human',
      playerName: pl.name,
      playerCharKey: pl.key,
      playerColor: pl.uiColor,
      item: reward,
      key: ++ctx.giftQuestKey,
    };
    if (ctx.giftQuestTimer !== null) ctx.time.clearTimeout(ctx.giftQuestTimer);
    ctx.giftQuestTimer = ctx.time.setTimeout(() => {
      if (ctx.disposed) return;
      ctx.giftQuestEvent = null;
      ctx.emitSnapshot();
    }, pl.type !== 'human' ? 7400 : 8800);
  }
  ctx.emitSnapshot();
}

export function recordOffense(
  ctx: EngineCtx,
  victimPid: number,
  attackerPid: number,
  amount: number,
): void {
  if (victimPid === attackerPid) return;
  if (!ctx.offenseScores[victimPid]) return;
  const prev = ctx.offenseScores[victimPid][attackerPid] ?? 0;
  ctx.offenseScores[victimPid][attackerPid] = Math.min(2.5, prev + amount);
}

export function onRetaliationSuccess(
  ctx: EngineCtx,
  me: number,
  enemyPid: number,
  method: 'stomp' | 'missile',
): void {
  if (!ctx.offenseScores[me]) return;
  const cur = ctx.offenseScores[me][enemyPid] ?? 0;
  if (method === 'stomp') {
    ctx.offenseScores[me][enemyPid] = Math.max(0, cur * 0.35 - 0.55);
  } else {
    ctx.offenseScores[me][enemyPid] = Math.max(0, cur * 0.45 - 0.45);
  }
}
