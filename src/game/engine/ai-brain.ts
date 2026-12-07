import {
  AI_PERSONALITIES,
  AiPersonality,
  FLIGHT_FROM,
  FLIGHT_STEP,
  HOME_END,
  ItemType,
} from '../constants';
import { PlaneData } from '../pieces';
import type { EngineCtx } from './types';

export function computeEnemyBoardThreat(
  ctx: EngineCtx,
  me: number,
  enemyPid: number,
): number {
  if (me === enemyPid) return 0;
  const myPlanes = ctx.planesOf(me).filter((p) => p.pos >= 1 && p.pos < HOME_END && !p.shielded);
  const enemyPlanes = ctx.planesOf(enemyPid);
  const enemyP = ctx.players[enemyPid];
  const enemyInv = ctx.playerItems[enemyPid];
  if (!myPlanes.length || !enemyP) return 0;

  let raw = 0;
  for (const mp of myPlanes) {
    const weight = mp.pos === 54 ? 1.25 : 0.45 + (mp.pos / 50) * 0.85;
    if (mp.pos >= 1 && mp.pos <= 50) {
      const myRing = ctx.ringIndexOf(mp);
      for (const ep of enemyPlanes) {
        if (ep.pos >= 1 && ep.pos <= 50) {
          const d = (myRing - ctx.ringIndexOf(ep) + 52) % 52;
          if (d >= 1 && d <= 6) {
            raw += 0.34 * weight;
          } else if (d >= 7 && d <= 10) {
            const midPos = ep.pos + (d - 4);
            if (midPos >= 1 && midPos <= 49 && midPos % 4 === 2) {
              raw += 0.18 * weight;
            }
          }
        } else if (ep.pos === 0) {
          const startRing = (enemyP.start + 2) % 52;
          const d = (myRing - startRing + 52) % 52;
          if (d >= 1 && d <= 6) raw += 0.22 * weight;
        }
      }
    } else if (mp.pos === 54 && (ctx.players[me].slotId + 2) % 4 === enemyP.slotId) {
      if (enemyPlanes.some((ep) => ep.pos >= 8 && ep.pos <= 17)) raw += 0.36;
    }
  }
  if (enemyInv) {
    if (enemyInv.missile > 0) raw += 0.16;
    if (enemyInv.sixDie > 0 || enemyInv.twinDice > 0) raw += 0.12;
  }
  return Math.min(1, raw);
}

export function computeThreatCoeff(
  ctx: EngineCtx,
  me: number,
  enemyPid: number,
): number {
  if (me === enemyPid) return 1.0;
  const p: AiPersonality = ctx.players[me]?.personality ?? 'tactician';
  const offense = ctx.offenseScores[me]?.[enemyPid] ?? 0;
  const gSeverity = Math.min(1.0, offense / 2.0);
  const boardThreat = computeEnemyBoardThreat(ctx, me, enemyPid);
  const sensitivity =
    p === 'vengeful' ? 2.2 : p === 'tactician' ? 1.25 : p === 'rusher' ? 0.75 : 0.35;
  return 1.0 + sensitivity * (0.78 * gSeverity + 0.22 * boardThreat);
}

export function getTopThreatPid(ctx: EngineCtx, pid: number): number {
  let bestPid = -1;
  let bestCoeff = 1.45;
  for (let j = 0; j < ctx.players.length; j++) {
    if (j === pid) continue;
    const coeff = computeThreatCoeff(ctx, pid, j);
    if (coeff > bestCoeff) {
      bestCoeff = coeff;
      bestPid = j;
    }
  }
  return bestPid;
}

export function aiChooseShopItem(
  ctx: EngineCtx,
  offer: ItemType[],
  pid: number,
): ItemType {
  const P = ctx.players[pid];
  const p: AiPersonality = P.personality ?? 'tactician';
  const myPlanes = ctx.planesOf(pid);
  const stuckInBase = myPlanes.filter((q) => q.pos === -1).length;
  const enemyLeaderPos = Math.max(
    0,
    ...ctx.planes.filter((q) => q.pid !== pid && q.pos < HOME_END).map((q) => q.pos),
  );

  const hasMissileTargets = ctx.buildTargetChoices('missile', pid).length > 0;
  if (p === 'tactician') {
    if (hasMissileTargets && enemyLeaderPos >= 34 && offer.includes('missile')) return 'missile';
    if (stuckInBase >= 3 && offer.includes('sixDie')) return 'sixDie';
  }
  if (
    p === 'vengeful' &&
    hasMissileTargets &&
    getTopThreatPid(ctx, pid) >= 0 &&
    offer.includes('missile')
  ) {
    return 'missile';
  }
  const prio = AI_PERSONALITIES[p].shopPriority;
  return prio.find((it) => offer.includes(it)) ?? offer[0];
}

export function oppCrossFlyThreat(
  ctx: EngineCtx,
  myPid: number,
): { immediate: boolean; near: boolean; oppPid: number } {
  const opp = ctx.slotPlayer((ctx.players[myPid].slotId + 2) % 4);
  if (!opp) return { immediate: false, near: false, oppPid: -1 };
  const oppPid = ctx.players.indexOf(opp);
  const oppPlanes = ctx.planesOf(oppPid);
  const immediate = oppPlanes.some((q) => q.pos >= 8 && q.pos <= 17);
  const near = oppPlanes.some((q) => q.pos >= 1 && q.pos <= 7);
  return { immediate, near, oppPid };
}

export function evaluatePlaneStompRisk(
  ctx: EngineCtx,
  plane: PlaneData,
): { rawProb: number; valueRisk: number; pursuerPids: number[] } {
  if (plane.pos < 1 || plane.pos >= HOME_END) {
    return { rawProb: 0, valueRisk: 0, pursuerPids: [] };
  }
  const me = plane.pid;
  const myPlanes = ctx.planesOf(me);
  const stackCount = myPlanes.filter((q) => q.pos === plane.pos).length;
  if (plane.pos >= 51 && plane.pos !== 54) {
    return { rawProb: 0, valueRisk: 0, pursuerPids: [] };
  }

  let rawProb = 0;
  const pursuerSet = new Set<number>();

  if (plane.pos === 54) {
    const ct = oppCrossFlyThreat(ctx, me);
    if (ct.oppPid >= 0) {
      const oppInv = ctx.playerItems[ct.oppPid];
      if (ct.immediate) {
        rawProb += 0.3 + (oppInv?.sixDie || oppInv?.twinDice ? 0.14 : 0);
        pursuerSet.add(ct.oppPid);
      } else if (ct.near) {
        rawProb += 0.1;
      }
    }
  } else {
    const myRing = ctx.ringIndexOf(plane);
    for (const q of ctx.planes) {
      if (q.pid === me) continue;
      const oppP = ctx.players[q.pid];
      const oppInv = ctx.playerItems[q.pid];
      const oppPersonality: AiPersonality = oppP?.personality ?? 'tactician';
      const aggroMult =
        oppPersonality === 'rusher' || oppPersonality === 'vengeful' ? 1.15 : 0.95;

      if (q.pos >= 1 && q.pos <= 50) {
        const d = (myRing - ctx.ringIndexOf(q) + 52) % 52;
        if (d >= 1 && d <= 6) {
          let pHit = (1 / 6) * aggroMult;
          if (d === 6 && (oppInv?.sixDie ?? 0) > 0) pHit += 0.16;
          if ((oppInv?.twinDice ?? 0) > 0 || (oppInv?.refuel ?? 0) > 0) pHit += 0.08;
          rawProb += pHit;
          pursuerSet.add(q.pid);
        } else if (d >= 7 && d <= 10) {
          const midPos = q.pos + (d - 4);
          if (midPos >= 1 && midPos <= 49 && midPos % 4 === 2) {
            rawProb += 0.14 * aggroMult;
            pursuerSet.add(q.pid);
          }
        }
      } else if (q.pos === 0 && oppP) {
        const startRing = (oppP.start + 2) % 52;
        const d = (myRing - startRing + 52) % 52;
        if (d >= 1 && d <= 6) {
          rawProb += 0.15 * aggroMult + (d === 6 && (oppInv?.sixDie ?? 0) > 0 ? 0.12 : 0);
          pursuerSet.add(q.pid);
        }
      }
    }
    const enemyHasMissile = ctx.players.some(
      (_, pid) => pid !== me && (ctx.playerItems[pid]?.missile ?? 0) > 0,
    );
    if (enemyHasMissile && (plane.pos >= 22 || stackCount >= 2)) {
      rawProb += stackCount >= 2 ? 0.18 : 0.1;
    }
  }

  const progressFactor = plane.pos === 54 ? 1.55 : 0.45 + (plane.pos / 50) * 1.15;
  const stackMult = 1 + (stackCount - 1) * 0.75;
  const valueRisk = rawProb * 100 * progressFactor * stackMult;
  return { rawProb, valueRisk, pursuerPids: Array.from(pursuerSet) };
}

export function simulateMoveOutcome(
  p: PlaneData,
  die: number,
): { pos: number; ringStops: number[]; jump: boolean; fly: boolean; bounced: boolean } {
  if (p.pos === -1) {
    return { pos: 0, ringStops: [] as number[], jump: false, fly: false, bounced: false };
  }
  // Match the backend predictor and actual walk: reflect at both 56 and 51.
  let np = p.pos, direction = 1, reachedEnd = false;
  for (let step = 0; step < die; step++) {
    if (np === HOME_END) direction = -1;
    if (np === 51 && direction === -1) direction = 1;
    np += direction;
    reachedEnd ||= np === HOME_END;
  }
  const bounced = reachedEnd && np !== HOME_END;
  if (np === HOME_END) {
    return { pos: HOME_END, ringStops: [] as number[], jump: false, fly: false, bounced };
  }
  const ringStops: number[] = [];
  if (np >= 1 && np <= 50) ringStops.push(np);
  let jump = false;
  let fly = false;
  if (!bounced && np >= 1 && np <= 49 && np % 4 === 2) {
    if (np === FLIGHT_FROM) {
      fly = true;
      jump = true;
      np = FLIGHT_FROM + FLIGHT_STEP;
      ringStops.push(np);
      np += 4;
      ringStops.push(np);
    } else {
      jump = true;
      np += 4;
      ringStops.push(np);
      if (np === FLIGHT_FROM) {
        fly = true;
        np = FLIGHT_FROM + FLIGHT_STEP;
        ringStops.push(np);
      }
    }
  }
  return { pos: np, ringStops, jump, fly, bounced };
}

export function ringThreatScore(
  ctx: EngineCtx,
  ringIdx: number,
  myPid: number,
): number {
  let threat = 0;
  for (const q of ctx.planes) {
    if (q.pid === myPid || q.pos < 1 || q.pos > 50) continue;
    const qr = ctx.ringIndexOf(q);
    const d = (ringIdx - qr + 52) % 52;
    if (d >= 1 && d <= 6) {
      threat += 1;
    } else if (d >= 7 && d <= 10) {
      const midPos = q.pos + (d - 4);
      if (midPos >= 1 && midPos <= 49 && midPos % 4 === 2) {
        threat += 0.55;
      }
    }
  }
  return threat;
}

export async function aiTryUseItems(ctx: EngineCtx): Promise<boolean> {
  const isAutoHuman = !ctx.isAI() && ctx.gmAutoPlay && ctx.phase === 'awaitRoll';
  if (ctx.disposed || (!isAutoHuman && (ctx.phase !== 'aiWait' || !ctx.isAI()))) return false;
  let usedAnyItem = false;
  const me = ctx.turn;
  const inv = ctx.playerItems[me];
  const P = ctx.players[me];
  const personality: AiPersonality = P.personality ?? 'tactician';
  const myTurnNow = ctx.playerTurnCount[me] ?? 0;
  const turnsHeld = (item: ItemType) => myTurnNow - (ctx.itemLastGainedTurn[me]?.[item] ?? -99);

  const myPlanes = ctx.planesOf(me);
  const activeBoard = myPlanes.filter((p) => p.pos >= 0 && p.pos < HOME_END);
  const boardRisks = activeBoard
    .filter((p) => !p.shielded)
    .map((p) => ({ plane: p, ...evaluatePlaneStompRisk(ctx, p) }))
    .sort((a, b) => b.valueRisk - a.valueRisk);
  const maxUnshieldedRisk = boardRisks[0]?.valueRisk ?? 0;
  const pursuerPidSet = new Set<number>(boardRisks.flatMap((r) => r.pursuerPids));

  const hasInBase = myPlanes.some((p) => p.pos === -1);
  const onBoardCount = activeBoard.length;
  const myDone = myPlanes.filter((p) => p.pos === HOME_END).length;
  const maxAllDone = Math.max(
    ...ctx.players.map((_, idx) => ctx.planesOf(idx).filter((p) => p.pos === HOME_END).length),
  );
  const maxActivePos = Math.max(
    0,
    ...ctx.planes.filter((p) => p.pos >= 1 && p.pos < HOME_END).map((p) => p.pos),
  );
  const totalHeldItems = inv.sixDie + inv.twinDice + inv.refuel + inv.shield + inv.missile;

  const isLateStage = maxAllDone >= 2 || myDone >= 2 || (maxAllDone >= 1 && maxActivePos >= 36);
  if (personality === 'chill') {
    if (totalHeldItems === 0) {
      ctx.chillSpreeActive[me] = false;
    } else if (
      !ctx.chillSpreeActive[me] &&
      isLateStage &&
      (totalHeldItems >= 2 || maxAllDone >= 3)
    ) {
      if (ctx.rng.next() < 0.88) {
        ctx.chillSpreeActive[me] = true;
      }
    }
  }
  const isChillSpree = personality === 'chill' && ctx.chillSpreeActive[me];
  const chillHoarding = personality === 'chill' && !isChillSpree && !isLateStage;

  const missileTargets =
    inv.missile > 0 && !ctx.turnUsedAtkDef ? ctx.buildTargetChoices('missile', me) : [];
  const isFinalPieceCrisis = (t: { plane: PlaneData }) => {
    const enemyPid = t.plane.pid;
    const enemyDone = ctx.planesOf(enemyPid).filter((q) => q.pos === HOME_END).length;
    if (enemyDone < 3) return false;
    const eInv = ctx.playerItems[enemyPid];
    const hasBoost =
      (eInv?.sixDie ?? 0) > 0 || (eInv?.twinDice ?? 0) > 0 || (eInv?.refuel ?? 0) > 0;
    return t.plane.pos >= 22 || (hasBoost && t.plane.pos >= 16);
  };
  const hasFinalCrisis = missileTargets.some(isFinalPieceCrisis);

  if (
    !ctx.turnUsedAtkDef &&
    !hasFinalCrisis &&
    !chillHoarding &&
    onBoardCount === 0 &&
    hasInBase &&
    inv.sixDie > 0
  ) {
    ctx.armedSixDie = true;
    if (ctx.isAI()) {
      inv.sixDie -= 1;
      ctx.turnUsedAtkDef = true;
      ctx.setMsg(`🎲 ${P.name} 使用了「幸运草莓蛋糕」！`, P.uiColor);
      ctx.showItemSplash(P, 'sixDie');
      ctx.emitAiEmote(me, 'useSpeedItem', 1800);
    }
    ctx.emitSnapshot();
    return true;
  }

  if (inv.missile > 0 && !ctx.turnUsedAtkDef && missileTargets.length > 0) {
    const held = turnsHeld('missile');
    const scored = missileTargets
      .map((t) => {
        const enemyPid = t.plane.pid;
        const enemyDone = ctx.planesOf(enemyPid).filter((q) => q.pos === HOME_END).length;
        const threatCoeff = computeThreatCoeff(ctx, me, enemyPid);
        const isStompPursuer = pursuerPidSet.has(enemyPid) && maxUnshieldedRisk >= 20;
        const finalCrisis = isFinalPieceCrisis(t);
        const shieldPenalty = finalCrisis
          ? t.plane.shielded
            ? 0.85
            : 1
          : t.plane.shielded
            ? 0.35
            : 1;
        const leadPart = t.plane.pos * 0.9 + enemyDone * 10;
        let score =
          (leadPart * (personality === 'vengeful' && !finalCrisis ? 0.45 : 0.9) +
            t.stackCount * 8 +
            (threatCoeff - 1.0) * (personality === 'vengeful' ? 52 : 34) +
            (isStompPursuer ? 26 : 0) +
            (finalCrisis ? 260 + t.plane.pos * 1.5 : 0)) *
          shieldPenalty;
        if (personality === 'rusher') score += enemyDone * 12;
        if (personality === 'tactician' && t.stackCount >= 2) score += 20;
        return { t, score, threatCoeff, enemyDone, isStompPursuer, finalCrisis };
      })
      .sort((a, b) => b.score - a.score);

    const best = scored[0];
    const emergency =
      best.finalCrisis ||
      best.t.plane.pos >= 44 ||
      (best.threatCoeff >= 2.2 && !best.t.plane.shielded && best.t.plane.pos >= 22);
    const canFireThisTurn =
      best.finalCrisis ||
      isChillSpree ||
      held >= 2 ||
      (held >= 1 && (emergency || best.isStompPursuer)) ||
      emergency;

    const shouldFire =
      canFireThisTurn &&
      (best.finalCrisis
        ? personality === 'chill'
          ? best.t.plane.pos >= 38 || ctx.rng.next() < 0.9
          : true
        : personality === 'vengeful'
          ? (best.threatCoeff >= 1.8 && best.t.plane.pos >= 10) ||
            best.t.plane.pos >= 28 ||
            best.isStompPursuer
          : personality === 'chill'
            ? isChillSpree
              ? best.t.plane.pos >= 12 || !best.t.plane.shielded
              : !best.t.plane.shielded &&
                (best.t.plane.pos >= 44 || (best.isStompPursuer && maxUnshieldedRisk >= 38))
            : personality === 'rusher'
              ? (!best.t.plane.shielded && best.t.plane.pos >= 20) || best.t.plane.pos >= 32
              : !best.t.plane.shielded &&
                (best.t.plane.pos >= 26 ||
                  best.t.stackCount >= 2 ||
                  best.isStompPursuer ||
                  best.threatCoeff >= 1.85));

    if (shouldFire && !ctx.turnUsedAtkDef) {
      inv.missile -= 1;
      ctx.turnUsedAtkDef = true;
      usedAnyItem = true;
      await ctx.fireMissile(me, best.t.plane);
      if (ctx.disposed) return true;
    }
  }

  if (!ctx.turnUsedAtkDef || !ctx.turnUsedDef) {
    const tryShield = async (minRisk: number, allowEvenLowRisk = false): Promise<boolean> => {
      if (inv.shield <= 0 || ctx.turnUsedDef) return false;
      const shieldCands = ctx.buildTargetChoices('shield', me);
      if (!shieldCands.length) return false;
      const endangered = shieldCands
        .map((c) => {
          const r = evaluatePlaneStompRisk(ctx, c.plane);
          return { c, valueRisk: r.valueRisk, rawProb: r.rawProb, pos: c.plane.pos };
        })
        .sort((a, b) => b.valueRisk - a.valueRisk || b.pos - a.pos);

      const top = endangered[0];
      const meetsRisk =
        (top.rawProb > 0 && top.valueRisk >= minRisk) || (allowEvenLowRisk && top.pos >= 12);
      if (meetsRisk) {
        inv.shield -= 1;
        top.c.plane.shielded = true;
        ctx.turnUsedDef = true;
        if (ctx.isAI() && !isChillSpree) ctx.turnUsedAtkDef = true;
        ctx.syncShieldVisuals();
        const cPos = ctx.posToCell(P, top.c.plane.pos);
        ctx.spawnShieldBreak(cPos[0], cPos[1]);
        ctx.setMsg('🫧 香布布~香布布~浑身香香的布布~', P.uiColor);
        ctx.showItemSplash(P, 'shield');
        ctx.emitAiEmote(me, 'useShield', 1800);
        usedAnyItem = true;
        ctx.emitSnapshot();
        return true;
      }
      return false;
    };

    const sixEval = () => {
      let exactGoal = false;
      let flyOrThreatStomp = false;
      for (const p of activeBoard) {
        if (p.pos === HOME_END - 6) exactGoal = true;
        if (p.pos === 0 || (p.pos >= 1 && p.pos <= 44)) {
          const L = simulateMoveOutcome(p, 6);
          if (L.fly) flyOrThreatStomp = true;
          for (const sp of L.ringStops) {
            const rIdx = (P.start + 2 + sp) % 52;
            for (const q of ctx.planes) {
              if (q.pid !== me && q.pos >= 1 && q.pos <= 50 && ctx.ringIndexOf(q) === rIdx) {
                if (
                  computeThreatCoeff(ctx, me, q.pid) >= 1.5 ||
                  q.pos >= 20 ||
                  personality === 'rusher'
                ) {
                  flyOrThreatStomp = true;
                }
              }
            }
          }
        }
      }
      return { exactGoal, flyOrThreatStomp };
    };

    const useSixDie = async () => {
      ctx.armedSixDie = true;
      if (ctx.isAI()) {
        inv.sixDie -= 1;
        ctx.turnUsedAtkDef = true;
        ctx.setMsg(`🎲 ${P.name} 使用了「幸运草莓蛋糕」！`, P.uiColor);
        ctx.showItemSplash(P, 'sixDie');
        ctx.emitAiEmote(me, 'useSpeedItem', 1800);
      }
      usedAnyItem = true;
      ctx.emitSnapshot();
    };

    const useRefuel = async () => {
      ctx.armedRefuel = true;
      if (ctx.isAI()) {
        inv.refuel -= 1;
        ctx.turnUsedAtkDef = true;
        ctx.setMsg(`⛽ ${P.name} 使用了「再来一口小饼干」！`, P.uiColor);
        ctx.showItemSplash(P, 'refuel');
        ctx.emitAiEmote(me, 'useSpeedItem', 1800);
      }
      usedAnyItem = true;
      ctx.emitSnapshot();
    };

    const useTwinDice = async () => {
      ctx.armedTwinDice = true;
      if (ctx.isAI()) {
        inv.twinDice -= 1;
        ctx.turnUsedAtkDef = true;
        ctx.setMsg(`⚙️ ${P.name} 启动了「双倍珍珠奶茶」！`, P.uiColor);
        ctx.showItemSplash(P, 'twinDice');
        ctx.emitAiEmote(me, 'useSpeedItem', 1800);
      }
      usedAnyItem = true;
      ctx.emitSnapshot();
    };

    const shieldUrgent = maxUnshieldedRisk >= 44;
    const shieldFloor =
      personality === 'chill'
        ? isChillSpree
          ? 10
          : chillHoarding
            ? 40
            : 18
        : personality === 'vengeful'
          ? 22
          : personality === 'tactician'
            ? 24
            : 34;

    if (personality === 'chill') {
      if (isChillSpree) {
        const poppedShield = await tryShield(shieldFloor, true);
        if (
          poppedShield &&
          !ctx.disposed &&
          !ctx.turnUsedAtkDef &&
          (inv.sixDie > 0 || inv.twinDice > 0 || inv.refuel > 0)
        ) {
          await ctx.sleep(900);
          if (ctx.disposed) return usedAnyItem;
        }
      } else if (
        (!chillHoarding || inv.shield >= 2 || shieldUrgent) &&
        (turnsHeld('shield') >= 1 || shieldUrgent) &&
        (await tryShield(shieldFloor))
      ) {
        return usedAnyItem;
      }
    } else if (
      (personality === 'tactician' || personality === 'vengeful') &&
      (turnsHeld('shield') >= 1 || shieldUrgent) &&
      (await tryShield(shieldFloor))
    ) {
      return usedAnyItem;
    }

    if (ctx.turnUsedAtkDef) return usedAnyItem;

    const twinEval = () => {
      if (onBoardCount === 0 && hasInBase) {
        return { expectedScore: 18, shouldTakeoff: true, highOvershootRisk: false };
      }
      const safeCount = activeBoard.filter((p) => p.pos >= 46).length;
      const highOvershootRisk = activeBoard.length > 0 && safeCount === activeBoard.length;
      let totalWeighted = 0;
      const weights = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
      for (let sum = 2; sum <= 12; sum++) {
        let bestSumScore = -999;
        for (const p of activeBoard) {
          const L = simulateMoveOutcome(p, sum);
          let sc = sum * 0.9;
          if (L.fly) sc += 26;
          else if (L.jump) sc += 14;
          if (L.pos === HOME_END) sc += 32;
          if (p.pos >= 51 && L.pos < p.pos) sc -= 24;
          for (const sp of L.ringStops) {
            const rIdx = (P.start + 2 + sp) % 52;
            if (
              ctx.planes.some(
                (q) => q.pid !== me && q.pos >= 1 && q.pos <= 50 && ctx.ringIndexOf(q) === rIdx,
              )
            ) {
              sc += 24;
            }
          }
          if (sc > bestSumScore) bestSumScore = sc;
        }
        totalWeighted += bestSumScore * (weights[sum] / 36);
      }
      return { expectedScore: totalWeighted, shouldTakeoff: false, highOvershootRisk };
    };
    const s6 = sixEval();
    const stwin = twinEval();
    const sixHeld = turnsHeld('sixDie');
    const twinHeld = turnsHeld('twinDice');
    const refuelHeld = turnsHeld('refuel');
    const escapeNeed = maxUnshieldedRisk >= 28;

    if (!chillHoarding && onBoardCount === 0 && hasInBase && inv.twinDice > 0 && stwin.shouldTakeoff) {
      await useTwinDice();
      return usedAnyItem;
    }

    if (personality === 'rusher') {
      if (
        inv.sixDie > 0 &&
        (s6.exactGoal ||
          s6.flyOrThreatStomp ||
          onBoardCount === 0 ||
          sixHeld >= 1 ||
          (activeBoard.some((p) => p.pos <= 48) && ctx.rng.next() < 0.85))
      ) {
        await useSixDie();
        return usedAnyItem;
      }
      if (
        inv.refuel > 0 &&
        (escapeNeed || (activeBoard.length > 0 && (refuelHeld >= 1 || ctx.rng.next() < 0.82)))
      ) {
        await useRefuel();
        return usedAnyItem;
      }
      if (
        inv.twinDice > 0 &&
        !stwin.highOvershootRisk &&
        (stwin.shouldTakeoff ||
          escapeNeed ||
          (activeBoard.some((p) => p.pos <= 45) && (twinHeld >= 1 || ctx.rng.next() < 0.8)))
      ) {
        await useTwinDice();
        return usedAnyItem;
      }
      if ((turnsHeld('shield') >= 1 || shieldUrgent) && (await tryShield(shieldFloor))) {
        return usedAnyItem;
      }
    } else if (personality === 'chill') {
      if (isChillSpree) {
        if (
          inv.sixDie > 0 &&
          (s6.exactGoal || hasInBase || activeBoard.some((p) => p.pos <= 50))
        ) {
          await useSixDie();
          return usedAnyItem;
        }
        if (
          inv.twinDice > 0 &&
          !stwin.highOvershootRisk &&
          (stwin.shouldTakeoff || activeBoard.length > 0)
        ) {
          await useTwinDice();
          return usedAnyItem;
        }
        if (inv.refuel > 0 && activeBoard.length > 0) {
          await useRefuel();
          return usedAnyItem;
        }
      } else if (!chillHoarding) {
        if (inv.sixDie > 0 && (s6.exactGoal || (sixHeld >= 2 && hasInBase && onBoardCount === 0))) {
          await useSixDie();
          return usedAnyItem;
        }
        if (
          inv.refuel > 0 &&
          ((refuelHeld >= 1 && escapeNeed) ||
            (refuelHeld >= 2 && activeBoard.some((p) => p.pos >= 18) && ctx.rng.next() < 0.5))
        ) {
          await useRefuel();
          return usedAnyItem;
        }
        if (
          inv.twinDice > 0 &&
          !stwin.highOvershootRisk &&
          ((twinHeld >= 1 && escapeNeed) ||
            (twinHeld >= 2 &&
              activeBoard.some((p) => p.pos >= 16 && p.pos <= 38) &&
              ctx.rng.next() < 0.45))
        ) {
          await useTwinDice();
          return usedAnyItem;
        }
      } else {
        if (
          inv.sixDie > 0 &&
          (s6.exactGoal || (onBoardCount === 0 && hasInBase && inv.sixDie >= 2))
        ) {
          await useSixDie();
          return usedAnyItem;
        }
      }
    } else if (personality === 'vengeful') {
      const hasHotThreat = getTopThreatPid(ctx, me) >= 0;
      if (
        inv.sixDie > 0 &&
        (s6.exactGoal ||
          (sixHeld >= 1 && (s6.flyOrThreatStomp || onBoardCount === 0)) ||
          (sixHeld >= 2 && hasInBase && hasHotThreat))
      ) {
        await useSixDie();
        return usedAnyItem;
      }
      if (
        inv.twinDice > 0 &&
        !stwin.highOvershootRisk &&
        ((twinHeld >= 1 &&
          (escapeNeed || (hasHotThreat && activeBoard.some((p) => p.pos >= 6 && p.pos <= 42)))) ||
          (twinHeld >= 2 && activeBoard.some((p) => p.pos >= 8 && p.pos <= 42)))
      ) {
        await useTwinDice();
        return usedAnyItem;
      }
      if (
        inv.refuel > 0 &&
        ((refuelHeld >= 1 && (escapeNeed || hasHotThreat)) ||
          (refuelHeld >= 2 && activeBoard.some((p) => p.pos >= 8)))
      ) {
        await useRefuel();
        return usedAnyItem;
      }
    } else {
      if (
        inv.sixDie > 0 &&
        (s6.exactGoal ||
          (sixHeld >= 1 && (s6.flyOrThreatStomp || (onBoardCount === 0 && hasInBase))) ||
          (sixHeld >= 2 && hasInBase && onBoardCount <= 1))
      ) {
        await useSixDie();
        return usedAnyItem;
      }
      if (
        inv.refuel > 0 &&
        ((refuelHeld >= 1 && escapeNeed) ||
          (refuelHeld >= 2 && activeBoard.some((p) => p.pos >= 14 && p.pos <= 46)))
      ) {
        await useRefuel();
        return usedAnyItem;
      }
      if (
        inv.twinDice > 0 &&
        !stwin.highOvershootRisk &&
        ((twinHeld >= 1 && escapeNeed && activeBoard.some((p) => p.pos <= 43)) ||
          (twinHeld >= 2 && activeBoard.some((p) => p.pos >= 16 && p.pos <= 40)))
      ) {
        await useTwinDice();
        return usedAnyItem;
      }
    }
  }
  return usedAnyItem;
}

export function aiPick(ctx: EngineCtx, cands: { plane: PlaneData }[]): { plane: PlaneData } {
  const me = ctx.turn;
  const die = ctx.die ?? 1;
  const P = ctx.players[me];
  const personality: AiPersonality = P?.type === 'ai' ? (P.personality ?? 'tactician') : 'tactician';
  const myPlanes = ctx.planesOf(me);
  const doneCount = myPlanes.filter((q) => q.pos === HOME_END).length;
  const activeCount = myPlanes.filter((q) => q.pos >= 0 && q.pos < HOME_END).length;
  const leadPos = myPlanes.reduce((mx, q) => (q.pos < HOME_END && q.pos > mx ? q.pos : mx), -1);
  const crossThreat = oppCrossFlyThreat(ctx, me);
  const myTotalItems = Object.values(ctx.playerItems[me] ?? {}).reduce((a, b) => a + b, 0);

  const progressMult =
    personality === 'rusher'
      ? 1.55
      : personality === 'chill'
        ? 0.85
        : personality === 'tactician'
          ? 1.1
          : 1.0;
  const threatMult =
    personality === 'rusher'
      ? 0.45
      : personality === 'chill'
        ? 1.75
        : personality === 'vengeful'
          ? 0.85
          : 1.05;
  const stompBase =
    personality === 'rusher' ? 24 : personality === 'chill' ? 22 : personality === 'vengeful' ? 75 : 16;
  const flyKillBonus =
    personality === 'rusher' ? 138 : personality === 'chill' ? 45 : personality === 'vengeful' ? 105 : 125;

  let best = cands[0];
  let bs = -1e9;
  for (const c of cands) {
    const p = c.plane;
    const L = simulateMoveOutcome(p, die);
    const np = L.pos;
    const stackCount =
      p.pos <= 0 || p.pos >= HOME_END ? 1 : myPlanes.filter((q) => q.pos === p.pos).length;

    let s = 0;

    const haiyanAutoGoal = P.key === 'haiyan' && (ctx.talentCharges[me] ?? 0) > 0 && np >= 50;
    if (np === HOME_END || haiyanAutoGoal) {
      s =
        (personality === 'rusher' ? 400 : 350) +
        (doneCount === 0 ? 60 : 0) +
        (haiyanAutoGoal ? 1 : stackCount) * 35;
    } else if (p.pos >= 51) {
      const inDanger = p.pos === 54 && crossThreat.immediate;
      if (inDanger) {
        s = 82 - (L.bounced ? 14 : 0) + (np !== 54 ? 24 : 0);
      } else if (!L.bounced && np > p.pos) {
        s =
          46 +
          (np - 50) * 9 +
          (doneCount === 0 ? 34 : 0) -
          (np === 54 && (crossThreat.immediate || crossThreat.near) ? 28 : 0);
      } else {
        s =
          -155 -
          (L.bounced ? 55 : 0) -
          (np === 54 && (crossThreat.immediate || crossThreat.near) ? 28 : 0) +
          np * 0.5;
      }
    } else if (p.pos === -1) {
      const baseLaunch = personality === 'rusher' ? 90 : personality === 'chill' ? 68 : 76;
      s = baseLaunch - activeCount * 12;
    } else {
      const isLeadBear = p.pos >= 34 && p.pos === leadPos;
      const firstGoalBoost = doneCount === 0 && p.pos >= 36 ? 26 : 0;
      s =
        p.pos === 0
          ? 18 * progressMult
          : 10 +
            (p.pos * 0.62 + Math.max(0, np - p.pos) * 0.55) * progressMult +
            (isLeadBear ? 18 : 0) +
            firstGoalBoost;

      const leadWeight =
        personality === 'vengeful'
          ? 0.22
          : personality === 'chill'
            ? 0.35
            : personality === 'tactician'
              ? 0.95
              : 1.15;
      const threatWeight =
        personality === 'vengeful'
          ? 128
          : personality === 'tactician'
            ? 105
            : personality === 'rusher'
              ? 75
              : 40;
      const capturedSet = new Set<PlaneData>();
      for (const stopPos of L.ringStops) {
        const rIdx = (P.start + 2 + stopPos) % 52;
        for (const q of ctx.planes) {
          if (q.pid === me || q.pos < 1 || q.pos > 50) continue;
          if (ctx.ringIndexOf(q) === rIdx && !capturedSet.has(q)) {
            capturedSet.add(q);
            const enemyDone = ctx.planesOf(q.pid).filter((x) => x.pos === HOME_END).length;
            const leadScore = q.pos * 0.52 + enemyDone * 14;
            const threatCoeff = computeThreatCoeff(ctx, me, q.pid);
            const boardThreat = computeEnemyBoardThreat(ctx, me, q.pid);
            const shieldFactor = q.shielded ? 0.36 : 1.0;
            s +=
              (stompBase +
                leadScore * leadWeight +
                (threatCoeff - 1.0) * threatWeight +
                boardThreat * 28) *
              shieldFactor;
          }
        }
      }

      if (L.fly && crossThreat.oppPid >= 0) {
        const flyVictims = ctx.planesOf(crossThreat.oppPid).filter((q) => q.pos === 54).length;
        const threatCoeff = computeThreatCoeff(ctx, me, crossThreat.oppPid);
        const oppDone = ctx.planesOf(crossThreat.oppPid).filter((x) => x.pos === HOME_END).length;
        const flyThreatBonus = (threatCoeff - 1.0) * threatWeight + oppDone * 12 * leadWeight;
        s += flyVictims * (flyKillBonus + flyThreatBonus);
      }

      if (L.fly) s += personality === 'rusher' ? 76 : 48;
      else if (L.jump) s += personality === 'rusher' ? 42 : personality === 'tactician' ? 30 : 20;

      if (np >= 51) {
        s += 78 + (np - 50) * 3;
        if (np === 54) {
          if (crossThreat.immediate) s -= 42 * threatMult;
          else if (crossThreat.near) s -= 14 * threatMult;
        }
      } else if (np >= 1 && np <= 50) {
        const newRingIdx = (P.start + 2 + np) % 52;
        if (newRingIdx === (P.start + 40) % 52 && myTotalItems < 2) {
          s += personality === 'tactician' ? 30 : personality === 'chill' ? 14 : 18;
        }
        if (myPlanes.some((q) => q !== p && q.pos === np)) {
          const stackBonus = personality === 'tactician' ? 10 : 6;
          s += doneCount === 0 && leadPos >= 36 ? stackBonus * 0.5 : stackBonus;
        }
        const curThreat =
          p.pos >= 1 && p.pos <= 50 ? ringThreatScore(ctx, ctx.ringIndexOf(p), me) : 0;
        const newThreat = ringThreatScore(ctx, newRingIdx, me);
        if (curThreat > 0 && newThreat < curThreat) {
          s += (curThreat - newThreat) * (32 + p.pos * 0.3) * threatMult;
        }
        if (newThreat > 0) {
          const myShieldMult = p.shielded ? 0.2 : 1.0;
          const stackRiskMult = Math.min(2.0, 1 + (stackCount - 1) * 0.3);
          s -= newThreat * (22 + p.pos * 0.42 * stackRiskMult) * threatMult * myShieldMult;
        }
      }
    }

    s += ctx.rng.next() * 1.5;
    if (s > bs) {
      bs = s;
      best = c;
    }
  }
  return best;
}
