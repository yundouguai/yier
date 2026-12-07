import * as THREE from 'three';

import { HOME_END, RANDOM_EVENT_DEFS, RING_TILES } from '../constants';
import { PlaneData } from '../pieces';
import { canvasFont } from '../fonts';
import type { EngineCtx } from './types';

const TIMEOUT = 30000;

export function getHoneyBadgeTexture(ctx: EngineCtx, rounds: number): THREE.CanvasTexture {
  const clamped = Math.max(0, Math.min(99, Math.round(rounds)));
  const cached = ctx.honeyBadgeTexCache.get(clamped);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx2d = canvas.getContext('2d')!;
  ctx2d.clearRect(0, 0, 128, 128);

  // 圆形蜜蜡徽章（保证 1~10 都呈正圆不拉伸）
  ctx2d.beginPath();
  ctx2d.arc(64, 64, 54, 0, Math.PI * 2);
  const grad = ctx2d.createRadialGradient(54, 48, 8, 64, 64, 56);
  grad.addColorStop(0, '#fffbeb');
  grad.addColorStop(0.55, '#fde68a');
  grad.addColorStop(1, '#f59e0b');
  ctx2d.fillStyle = grad;
  ctx2d.fill();

  ctx2d.lineWidth = 7;
  ctx2d.strokeStyle = '#92400e';
  ctx2d.stroke();

  ctx2d.beginPath();
  ctx2d.arc(64, 64, 46, 0, Math.PI * 2);
  ctx2d.lineWidth = 2.5;
  ctx2d.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx2d.stroke();

  ctx2d.fillStyle = '#78350f';
  ctx2d.textAlign = 'center';
  ctx2d.textBaseline = 'middle';
  ctx2d.font = canvasFont('display', clamped >= 10 ? 50 : 56, 400);
  ctx2d.fillText(String(clamped), 64, 59);

  ctx2d.fillStyle = '#b45309';
  ctx2d.font = canvasFont('ui', 20, 700);
  ctx2d.fillText('轮', 64, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  ctx.honeyBadgeTexCache.set(clamped, tex);
  return tex;
}

export function initHoneyPotMeshes(ctx: EngineCtx): void {
  // 2 个可复用的 3D 蜂蜜罐（场上最多 2 个）
  const lathePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.26, 0.18),
    new THREE.Vector2(0.21, 0.27),
    new THREE.Vector2(0.165, 0.31),
    new THREE.Vector2(0.205, 0.345),
    new THREE.Vector2(0.18, 0.365),
    new THREE.Vector2(0.135, 0.345),
    new THREE.Vector2(0.0, 0.34),
  ];
  const potGeo = new THREE.LatheGeometry(lathePts, 22);
  const potMat = new THREE.MeshStandardMaterial({
    color: 0xd97724,
    roughness: 0.42,
    metalness: 0.05,
  });
  const collarGeo = new THREE.TorusGeometry(0.178, 0.032, 10, 22);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.35,
  });
  const honeyPoolGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.045, 20);
  const honeyMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
    roughness: 0.18,
    metalness: 0.08,
  });
  const dripGeo = new THREE.SphereGeometry(0.042, 10, 10);
  const stickGeo = new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xa16207,
    roughness: 0.65,
  });
  const dipperHeadGeo = new THREE.SphereGeometry(0.046, 12, 10);
  const ringGeo = new THREE.RingGeometry(0.30, 0.38, 28);
  ringGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 2; i++) {
    const group = new THREE.Group();
    group.visible = false;

    const potBody = new THREE.Group();
    potBody.position.y = 0.14;
    group.add(potBody);

    const jar = new THREE.Mesh(potGeo, potMat);
    jar.castShadow = true;
    jar.receiveShadow = true;
    potBody.add(jar);

    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.345;
    collar.castShadow = true;
    potBody.add(collar);

    const honeyPool = new THREE.Mesh(honeyPoolGeo, honeyMat);
    honeyPool.position.y = 0.355;
    potBody.add(honeyPool);

    // 罐沿垂落的金黄色蜂蜜滴
    const dripAngles = [0.2, 1.5, 3.1, 4.7];
    for (let d = 0; d < dripAngles.length; d++) {
      const ang = dripAngles[d];
      const drip = new THREE.Mesh(dripGeo, honeyMat);
      drip.scale.set(0.85, 1.45, 0.85);
      drip.position.set(Math.cos(ang) * 0.205, 0.295 - (d % 2) * 0.03, Math.sin(ang) * 0.205);
      potBody.add(drip);
    }

    // 倾斜插在罐中的木质蜂蜜棒
    const dipperPivot = new THREE.Group();
    dipperPivot.position.set(0.04, 0.36, 0.02);
    dipperPivot.rotation.set(0.36, 0.4, -0.46);
    const stick = new THREE.Mesh(stickGeo, woodMat);
    stick.position.y = 0.1;
    stick.castShadow = true;
    dipperPivot.add(stick);
    const dipHead = new THREE.Mesh(dipperHeadGeo, honeyMat);
    dipHead.position.y = -0.02;
    dipperPivot.add(dipHead);
    potBody.add(dipperPivot);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const groundRing = new THREE.Mesh(ringGeo, ringMat);
    groundRing.position.y = 0.132;
    group.add(groundRing);

    const badgeMat = new THREE.SpriteMaterial({
      map: getHoneyBadgeTexture(ctx, 10),
      transparent: true,
      depthTest: false,
    });
    const badgeSprite = new THREE.Sprite(badgeMat);
    badgeSprite.position.set(0, 0.78, 0);
    badgeSprite.scale.set(0.5, 0.5, 1);
    badgeSprite.renderOrder = 20;
    group.add(badgeSprite);

    ctx.scene.add(group);
    ctx.honeyPotMeshes.push({
      group,
      potBody,
      badgeSprite,
      badgeMat,
      ringMat,
      lastRounds: 10,
      phase: i * 1.9,
      spawnAtMs: 0,
    });
  }

  // 52 个外圈格子可选摆放高亮环（仅在 honeyPotPlace 阶段点亮可放格）
  const hintRingGeo = new THREE.RingGeometry(0.28, 0.38, 28);
  hintRingGeo.rotateX(-Math.PI / 2);
  const hintFillGeo = new THREE.CircleGeometry(0.28, 24);
  hintFillGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < RING_TILES.length; i++) {
    const tile = RING_TILES[i];
    const group = new THREE.Group();
    group.position.set(tile.cx, 0.133, tile.cz);
    group.visible = false;

    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(hintFillGeo, fillMat);
    group.add(fill);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(hintRingGeo, ringMat);
    ring.position.y = 0.002;
    group.add(ring);

    ctx.scene.add(group);
    ctx.honeyPotHintMeshes.push({
      group,
      ring,
      ringMat,
      fill,
      fillMat,
      ringIdx: i,
    });
  }
}

export function syncHoneyPotMeshes(ctx: EngineCtx): void {
  for (let i = 0; i < ctx.honeyPotMeshes.length; i++) {
    const meshItem = ctx.honeyPotMeshes[i];
    const state = ctx.honeyPots[i];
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
    meshItem.group.position.set(tile.cx, 0, tile.cz);
    if (meshItem.lastRounds !== state.remainingRounds) {
      meshItem.lastRounds = state.remainingRounds;
      meshItem.badgeMat.map = getHoneyBadgeTexture(ctx, state.remainingRounds);
      meshItem.badgeMat.needsUpdate = true;
    }
    if (wasHidden || movedCell) {
      meshItem.spawnAtMs = state.spawnAtMs || ctx.timeMs;
      meshItem.group.scale.setScalar(0.01);
    }
    meshItem.group.visible = true;
  }
}

export function syncHoneyPotTileHighlights(ctx: EngineCtx): void {
  const active =
    ctx.phase === 'honeyPotPlace' &&
    ctx.honeyPotPlacerPid !== null &&
    ctx.players[ctx.honeyPotPlacerPid]?.type === 'human';
  for (const hm of ctx.honeyPotHintMeshes) {
    hm.group.visible = active && ctx.validHoneyPotRingSet.has(hm.ringIdx);
  }
}

export function pickRingTileAtXZ(x: number, z: number): number {
  for (let i = 0; i < RING_TILES.length; i++) {
    const t = RING_TILES[i];
    if (t.kind === 'rect') {
      if (Math.abs(x - t.x) <= t.w * 0.5 && Math.abs(z - t.z) <= t.d * 0.5) {
        return i;
      }
    } else {
      const [a, b, c] = t.pts;
      const s1 = (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (z - b[1]);
      const s2 = (x - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (z - c[1]);
      const s3 = (x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1]);
      const hasNeg = s1 < 0 || s2 < 0 || s3 < 0;
      const hasPos = s1 > 0 || s2 > 0 || s3 > 0;
      if (!(hasNeg && hasPos)) return i;
    }
  }
  return -1;
}

export function getValidHoneyPotRingIndices(ctx: EngineCtx): number[] {
  const flightRings = new Set<number>(
    (ctx.world.flightHoverPlanes ?? []).map((fh) => fh.ringIdx),
  );
  const lanternRings = new Set<number>(ctx.boardLanterns.map((bl) => bl.ringIdx));
  const potRings = new Set<number>(ctx.honeyPots.map((hp) => hp.ringIdx));
  const occupiedRings = new Set<number>();
  for (const p of ctx.planes) {
    if (p.pos >= 1 && p.pos <= 50) {
      occupiedRings.add(ctx.ringIndexOf(p));
    }
  }
  const valid: number[] = [];
  for (let i = 0; i < RING_TILES.length; i++) {
    if (ctx.shopRingSet.has(i)) continue;
    if (flightRings.has(i)) continue;
    if (lanternRings.has(i)) continue;
    if (potRings.has(i)) continue;
    if (occupiedRings.has(i)) continue;
    valid.push(i);
  }
  return valid;
}

export function pickAiHoneyPotTile(
  ctx: EngineCtx,
  placerPid: number,
  validRings: number[],
): number {
  if (validRings.length === 0) return -1;
  let bestRing = validRings[Math.floor(ctx.rng.next() * validRings.length)];
  let bestScore = -Infinity;
  for (const rIdx of validRings) {
    let score = ctx.rng.next() * 0.4;
    for (const p of ctx.planes) {
      if (p.pos < 0 || p.pos >= HOME_END) continue;
      const pPlayer = ctx.players[p.pid];
      if (!pPlayer) continue;
      const rel = p.pos === 0 ? 0 : p.pos;
      for (let step = 1; step <= 6; step++) {
        const checkPos = rel + step;
        if (checkPos >= 1 && checkPos <= 50) {
          const targetRing = (pPlayer.start + 2 + checkPos) % 52;
          if (targetRing === rIdx) {
            const progressWeight = 0.8 + checkPos / 40;
            if (p.pid === placerPid) score -= 2.2 * progressWeight;
            else score += 1.5 * progressWeight;
          }
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRing = rIdx;
    }
  }
  return bestRing;
}

export function placeHoneyPotAt(
  ctx: EngineCtx,
  ringIdx: number,
  placerPid: number,
  skipFirstTurnTick: boolean,
): void {
  if (ringIdx < 0 || ringIdx >= RING_TILES.length || ctx.honeyPots.length >= 2) return;
  ctx.honeyPots.push({
    id: ++ctx.honeyPotIdSeq,
    ringIdx,
    remainingRounds: 10,
    actedPids: new Set<number>(),
    skipFirstTurnTick,
    placedByPid: placerPid,
    spawnAtMs: ctx.timeMs,
  });
  syncHoneyPotMeshes(ctx);
  const tile = RING_TILES[ringIdx];
  if (tile) ctx.spawnHoneySplashFx(tile.cx, tile.cz);
}

export function waitForHoneyPotPlacement(
  ctx: EngineCtx,
  placerPid: number,
  validRings: number[],
  fromGm: boolean,
): Promise<number> {
  ctx.honeyPotPrevPhase = ctx.phase;
  ctx.honeyPotPlacerPid = placerPid;
  ctx.honeyPotFromGm = fromGm;
  ctx.validHoneyPotRingSet.clear();
  for (const r of validRings) ctx.validHoneyPotRingSet.add(r);
  ctx.hoveredHoneyPotRingIdx = -1;
  ctx.phase = 'honeyPotPlace';
  ctx.deadline = null;
  ctx.honeyPotDeadline = ctx.timeMs + 15000;
  ctx.lastHoneyPotSec = 15;
  syncHoneyPotTileHighlights(ctx);

  if (ctx.camMode === 'follow' && !ctx.camUserInteracting) {
    ctx.camFollowPlane = null;
    ctx.camFollowObj = null;
    ctx.camFollowCloseup = false;
    ctx.camDualFocusActive = false;
    const home = ctx.getHomeCameraPose();
    ctx.syncCameraGoalPreserveAzimuth(home.tx, home.ty, home.tz, home.radius * 1.04, home.phi);
  }

  const P = ctx.players[placerPid];
  ctx.setMsg(
    `🍯 ${P?.name ?? '玩家'} 请在 15 秒内点击高亮合法格放置蜂蜜罐！`,
    RANDOM_EVENT_DEFS.honeyNap.accentColor,
    4500,
  );
  ctx.emitSnapshot();

  return new Promise<number>((resolve) => {
    ctx.honeyPotPlaceResolver = resolve;
  });
}

export function resolveHoneyPotPlacement(
  ctx: EngineCtx,
  ringIdx: number,
  timedOut: boolean,
): void {
  const placerPid = ctx.honeyPotPlacerPid;
  const prevPhase = ctx.honeyPotPrevPhase;
  const skipFirstTurnTick = !ctx.honeyPotFromGm && prevPhase === 'moving';
  const resolver = ctx.honeyPotPlaceResolver;

  ctx.honeyPotPlaceResolver = null;
  ctx.honeyPotDeadline = null;
  ctx.lastHoneyPotSec = -1;
  ctx.honeyPotPlacerPid = null;
  ctx.honeyPotFromGm = false;
  ctx.validHoneyPotRingSet.clear();
  ctx.hoveredHoneyPotRingIdx = -1;
  ctx.renderer.domElement.style.cursor = 'default';
  syncHoneyPotTileHighlights(ctx);

  if (ctx.phase === 'honeyPotPlace') {
    ctx.phase = prevPhase;
    if (prevPhase === 'awaitRoll') {
      ctx.deadline = ctx.timeMs + TIMEOUT;
    }
  }

  if (!ctx.disposed && ringIdx >= 0 && placerPid !== null && ctx.honeyPots.length < 2) {
    placeHoneyPotAt(ctx, ringIdx, placerPid, skipFirstTurnTick);
    const P = ctx.players[placerPid];
    ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'honeyNap' });
    ctx.setMsg(
      timedOut
        ? `⏱️ 超时未操作，${P?.name ?? ''} 的「一二宝的蜂蜜罐」已随机放置（持续 10 轮）！`
        : `🍯 ${P?.name ?? ''} 放下了「一二宝的蜂蜜罐」（持续 10 轮），踩中者下回合跳过投骰子！`,
      RANDOM_EVENT_DEFS.honeyNap.accentColor,
      3600,
    );
  }

  ctx.emitSnapshot();
  if (resolver) resolver(ringIdx);
}

export async function checkHoneyPotLanding(
  ctx: EngineCtx,
  actorPlane: PlaneData,
): Promise<boolean> {
  if (ctx.disposed || actorPlane.pos < 1 || actorPlane.pos > 50) return false;
  const rIdx = ctx.ringIndexOf(actorPlane);
  const hitIdx = ctx.honeyPots.findIndex((hp) => hp.ringIdx === rIdx);
  if (hitIdx < 0) return false;

  ctx.honeyPots.splice(hitIdx, 1);
  syncHoneyPotMeshes(ctx);
  ctx.honeyNapSkip[actorPlane.pid] = true;
  ctx.planesOf(actorPlane.pid).forEach((p) => {
    if (p.pos === actorPlane.pos && p.pos >= 1 && p.pos <= 50) {
      p.honeySleep = true;
    }
  });

  const P = ctx.players[actorPlane.pid];
  const tile = RING_TILES[rIdx];
  if (tile) ctx.spawnHoneySplashFx(tile.cx, tile.cz);
  ctx.audio.play('lantern_random', { lanternTheme: 'mischief', lanternEventId: 'honeyNap' });
  ctx.setMsg(
    `🍯 ${P.name} 踩中了「一二宝的蜂蜜罐」！陷入「蜂蜜醉昏昏」，下回合跳过投骰子！`,
    RANDOM_EVENT_DEFS.honeyNap.accentColor,
    4200,
  );
  ctx.showPieceSpeech(actorPlane, '🍯 踩到蜂蜜罐啦…蜂蜜醉昏昏，下轮跳过 zZZ', 2800);
  ctx.emitSnapshot();
  await ctx.sleepEvent(420);
  return true;
}
