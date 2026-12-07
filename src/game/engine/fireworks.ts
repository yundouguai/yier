import * as THREE from 'three';

import {
  CharKey,
  ORIENT,
  RANDOM_EVENT_DEFS,
  STEP_EXCLUSIVE_GLOBAL_EVENTS,
} from '../constants';
import { DICE_REST_Y, createChibiDiceGeometry } from '../pieces';
import { canvasFont } from '../fonts';
import type { EngineCtx, FireworksState } from './types';

const TIMEOUT = 30000;

export function getZzzTexture(ctx: EngineCtx): THREE.CanvasTexture {
  if (ctx.zzzTexCache) return ctx.zzzTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx2d = canvas.getContext('2d')!;
  ctx2d.clearRect(0, 0, 128, 128);
  ctx2d.textAlign = 'center';
  ctx2d.textBaseline = 'middle';
  ctx2d.lineJoin = 'round';
  ctx2d.font = canvasFont('display', 74, 400);
  ctx2d.lineWidth = 14;
  ctx2d.strokeStyle = 'rgba(72, 42, 12, 0.85)';
  ctx2d.strokeText('Z', 64, 68);
  const grad = ctx2d.createLinearGradient(0, 22, 0, 108);
  grad.addColorStop(0, '#fff7cc');
  grad.addColorStop(1, '#fbbf24');
  ctx2d.fillStyle = grad;
  ctx2d.fillText('Z', 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, ctx.anisotropy || 1);
  ctx.zzzTexCache = tex;
  return tex;
}

export function initFireworksDiceRig(ctx: EngineCtx): void {
  const group = new THREE.Group();
  group.visible = false;
  ctx.scene.add(group);

  const coords: [number, number][] = [
    [-0.78, -0.52],
    [0.78, -0.52],
    [-0.78, 0.52],
    [0.78, 0.52],
  ];
  const dice: {
    mesh: THREE.Mesh;
    hitMesh: THREE.Mesh;
    shadow: THREE.Mesh;
    ring: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    homeX: number;
    homeZ: number;
  }[] = [];

  for (let i = 0; i < 4; i++) {
    const [hx, hz] = coords[i];
    const pl = ctx.players[i];
    const mesh = new THREE.Mesh(createChibiDiceGeometry(), ctx.diceRig.diceMaterials);
    mesh.position.set(hx, DICE_REST_Y, hz);
    mesh.scale.setScalar(0.42);
    mesh.castShadow = true;
    group.add(mesh);

    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 10, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    mesh.add(hitMesh);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 24),
      new THREE.MeshBasicMaterial({
        color: 0x201a12,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(hx, 0.2515, hz);
    group.add(shadow);

    const ringMat = new THREE.MeshBasicMaterial({
      color: pl?.color ?? 0xf59e0b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.39, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(hx, 0.254, hz);
    group.add(ring);

    dice.push({ mesh, hitMesh, shadow, ring, ringMat, homeX: hx, homeZ: hz });
  }
  ctx.fireworksDiceRig = { group, dice };
}

export function startFireworksCoopGame(ctx: EngineCtx, onDone: () => void): void {
  if (ctx.disposed || ctx.phase === 'over') return;
  if (!ctx.fireworksDiceRig) initFireworksDiceRig(ctx);

  const targetSum = 16;
  const prevCamPlane = ctx.camFollowPlane;
  const prevCamObj = ctx.camFollowObj;
  const prevCloseup = ctx.camFollowCloseup;
  const prevDualFocus = ctx.camDualFocusActive;

  ctx.phase = 'fireworksGame';
  ctx.deadline = null;
  ctx.clearHL();

  const hasHuman = ctx.players.some((p) => p.type === 'human');
  ctx.fireworksDeadline = hasHuman ? ctx.timeMs + 15000 : null;
  ctx.lastFireworksSec = hasHuman ? 15 : -1;

  ctx.fireworksState = {
    targetSum,
    status: 'rolling',
    seats: ctx.players.map((_, pid) => ({
      pid,
      value: null,
      rolling: false,
      usedCake: false,
    })),
    onDone: () => {
      if (!ctx.disposed) {
        ctx.camFollowPlane = prevCamPlane;
        ctx.camFollowObj = prevCamObj;
        ctx.camFollowCloseup = prevCloseup;
        ctx.camDualFocusActive = prevDualFocus;
      }
      onDone();
    },
  };

  if (ctx.fireworksDiceRig) {
    ctx.fireworksDiceRig.group.visible = true;
    ctx.fireworksDiceRig.dice.forEach((fd, idx) => {
      const active = idx < ctx.players.length;
      fd.mesh.visible = active;
      fd.shadow.visible = active;
      fd.ring.visible = active;
      if (active) {
        const pl = ctx.players[idx];
        fd.ringMat.color.setHex(pl.color);
        fd.ringMat.opacity = 0.9;
        fd.mesh.position.set(fd.homeX, DICE_REST_Y, fd.homeZ);
        fd.mesh.rotation.set(...ORIENT[6]);
        fd.mesh.scale.setScalar(0.42);
      }
    });
  }

  if (ctx.camMode === 'follow' && !ctx.camUserInteracting) {
    ctx.camFollowPlane = null;
    ctx.camFollowObj = null;
    ctx.camFollowCloseup = false;
    ctx.camDualFocusActive = false;
    const home = ctx.getHomeCameraPose();
    ctx.syncCameraGoalPreserveAzimuth(home.tx, home.ty, home.tz, home.radius * 0.92, 0.82);
  }

  ctx.setMsg(
    `🎆 全员合力点燃「满城烟火起」！每人投出中央骰子，点数总和 ≥ ${targetSum} 即刻狂欢！`,
    RANDOM_EVENT_DEFS.cityFireworks.accentColor,
    5000,
  );
  ctx.audio.play('beep', { freq: 659.25, dur: 0.12, wave: 'triangle', gain: 0.12, delaySec: 0 });
  ctx.audio.play('beep', { freq: 880, dur: 0.14, wave: 'triangle', gain: 0.12, delaySec: 0.09 });
  ctx.emitSnapshot();

  // AI 玩家依次延迟几秒自动投骰
  ctx.players.forEach((pl, idx) => {
    if (pl.type !== 'ai') return;
    const delayMs = 1100 + idx * 950 + Math.floor(ctx.rng.next() * 650);
    ctx.after(delayMs, () => {
      if (
        ctx.disposed ||
        ctx.phase !== 'fireworksGame' ||
        !ctx.fireworksState ||
        ctx.fireworksState.status !== 'rolling'
      ) {
        return;
      }
      const seat = ctx.fireworksState.seats[idx];
      if (!seat || seat.value !== null || seat.rolling) return;
      const curSum = ctx.fireworksState.seats.reduce((a, s) => a + (s.value ?? 0), 0);
      const unrolledCount = ctx.fireworksState.seats.filter((s) => s.value === null).length;
      const needed = ctx.fireworksState.targetSum - curSum;
      const cakes = ctx.playerItems[idx]?.sixDie ?? 0;
      const useCake =
        cakes > 0 && needed > unrolledCount && needed <= unrolledCount * 6 &&
        (cakes >= 2 || needed / Math.max(1, unrolledCount) >= 4.2 || ctx.rng.next() < 0.42);
      rollFireworksSeat(ctx, idx, useCake);
    });
  });
}

export function rollFireworksSeat(
  ctx: EngineCtx,
  pid: number,
  useCake = false,
): void {
  const state = ctx.fireworksState;
  if (
    ctx.disposed ||
    ctx.phase !== 'fireworksGame' ||
    !state ||
    state.status !== 'rolling'
  ) {
    return;
  }
  const seat = state.seats[pid];
  if (!seat || seat.value !== null || seat.rolling) return;

  if (useCake) {
    if ((ctx.playerItems[pid]?.sixDie ?? 0) <= 0) return;
    ctx.playerItems[pid].sixDie -= 1;
    seat.usedCake = true;
  }

  const val = useCake ? 6 : 1 + Math.floor(ctx.rng.next() * 6);
  seat.rolling = true;
  ctx.emitSnapshot();
  ctx.audio.play('roll');

  const fd = ctx.fireworksDiceRig?.dice[pid];
  const animPromise = fd
    ? (() => {
        const sx = fd.mesh.rotation.x;
        const sy = fd.mesh.rotation.y;
        const sz = fd.mesh.rotation.z;
        const [tx, ty, tz] = ORIENT[val];
        const d = () => (ctx.rng.next() < 0.5 ? 1 : -1);
        const rx = (4 + Math.floor(ctx.rng.next() * 2)) * Math.PI * 2 * d();
        const ry = (3 + Math.floor(ctx.rng.next() * 2)) * Math.PI * 2 * d();
        const rz = (3 + Math.floor(ctx.rng.next() * 2)) * Math.PI * 2 * d();
        return ctx.tween(1200, (t) => {
          const ease = 1 - Math.pow(1 - t, 3);
          fd.mesh.rotation.set(
            THREE.MathUtils.lerp(sx, tx + rx, ease),
            THREE.MathUtils.lerp(sy, ty + ry, ease),
            THREE.MathUtils.lerp(sz, tz + rz, ease),
          );
          fd.mesh.position.y = DICE_REST_Y + Math.sin(t * Math.PI) * 1.25;
        });
      })()
    : ctx.sleepEvent(800);

  void animPromise.then(() => {
    if (ctx.disposed || ctx.fireworksState !== state) return;
    if (fd) {
      fd.mesh.rotation.set(...ORIENT[val]);
      fd.mesh.position.y = DICE_REST_Y;
    }
    seat.rolling = false;
    seat.value = val;
    ctx.audio.play('beep', { freq: 460 + val * 55, dur: 0.09, wave: 'triangle', gain: 0.11 });
    ctx.emitSnapshot();

    if (state.seats.every((s) => s.value !== null && !s.rolling)) {
      void finishFireworksCoopGame(ctx, state);
    }
  });
}

export async function finishFireworksCoopGame(
  ctx: EngineCtx,
  state: FireworksState,
): Promise<void> {
  if (ctx.fireworksState !== state || state.status !== 'rolling') return;
  ctx.fireworksDeadline = null;
  ctx.lastFireworksSec = -1;
  const totalSum = state.seats.reduce((acc, s) => acc + (s.value ?? 0), 0);

  if (totalSum >= state.targetSum) {
    state.status = 'success';
    ctx.activeGlobalEvents = ctx.activeGlobalEvents.filter(
      (ev) => !STEP_EXCLUSIVE_GLOBAL_EVENTS.includes(ev.id),
    );
    ctx.activeGlobalEvents.push({
      id: 'cityFireworks',
      remainingRounds: 99,
      isFallback: true,
      triggerSeq: ++ctx.globalEventTriggerSeq,
    });
    ctx.syncFlightRouteVisuals();
    ctx.spawnFireworksVolleyFx();
    const curP = ctx.cur();
    ctx.showRandomEventBanner(
      'cityFireworks',
      'good',
      curP.name,
      curP.key,
      `全员合力掷出 ${totalSum} 点（≥${state.targetSum}），成功点燃满城烟火！${RANDOM_EVENT_DEFS.cityFireworks.shortDesc}`,
    );
    ctx.audio.play('lantern_good', { lanternTheme: 'festival', lanternEventId: 'cityFireworks' });
    ctx.emitSnapshot();
    await ctx.sleepEvent(1650);
  } else {
    state.status = 'fail';
    ctx.setMsg(
      `🎆 合力骰子总和 ${totalSum} 点（需 ≥${state.targetSum} 点），烟火暂未点燃，3 轮后再试！`,
      '#f97316',
      4500,
    );
    ctx.audio.play('beep', { freq: 340, dur: 0.14, wave: 'triangle', gain: 0.12, delaySec: 0 });
    ctx.audio.play('beep', { freq: 277, dur: 0.18, wave: 'triangle', gain: 0.11, delaySec: 0.12 });
    ctx.emitSnapshot();
    await ctx.sleepEvent(1750);
  }

  if (ctx.disposed || ctx.fireworksState !== state) return;
  if (ctx.fireworksDiceRig) {
    ctx.fireworksDiceRig.group.visible = false;
  }
  ctx.fireworksState = null;
  ctx.renderer.domElement.style.cursor = 'default';
  state.onDone();
}

export function gmTriggerFireworksGame(ctx: EngineCtx): void {
  if (ctx.disposed || ctx.phase === 'over' || ctx.phase === 'fireworksGame') return;
  const prevPhase = ctx.phase;
  const prevPending = ctx.pendingItemTarget;
  ctx.pendingItemTarget = null;
  startFireworksCoopGame(ctx, () => {
    if (ctx.disposed || ctx.phase === 'over') return;
    ctx.pendingItemTarget = prevPending;
    if (prevPhase === 'awaitRoll' || prevPhase === 'awaitMove') {
      ctx.phase = prevPhase;
      ctx.deadline = ctx.timeMs + TIMEOUT;
      if (prevPhase === 'awaitMove') {
        ctx.highlight(ctx.movable);
      }
      ctx.emitSnapshot();
    } else {
      ctx.phase = prevPhase === 'idle' ? 'awaitRoll' : prevPhase;
      ctx.emitSnapshot();
    }
  });
}

export function endCityFireworks(
  ctx: EngineCtx,
  actorName: string,
  actorCharKey: CharKey,
  actionLabel = '冲线破局',
): void {
  if (!ctx.activeGlobalEvents.some((ev) => ev.isFallback)) return;
  ctx.activeGlobalEvents = ctx.activeGlobalEvents.filter((ev) => !ev.isFallback);
  ctx.syncFlightRouteVisuals();
  ctx.setMsg(
    '🎆 满城烟火起已结束！外圈 +2 与终点免反弹效果散场，对局恢复常态~',
    RANDOM_EVENT_DEFS.cityFireworks.accentColor,
    4200,
  );
  ctx.audio.play('beep', { freq: 784, dur: 0.12, wave: 'triangle', gain: 0.1, delaySec: 0 });
  ctx.audio.play('beep', { freq: 659.25, dur: 0.14, wave: 'triangle', gain: 0.1, delaySec: 0.1 });
  ctx.audio.play('beep', { freq: 523.25, dur: 0.2, wave: 'sine', gain: 0.095, delaySec: 0.21 });
  ctx.showRandomEventBanner(
    'cityFireworks',
    'good',
    actorName,
    actorCharKey,
    '已有小熊冲线破局，外圈 +2 格加速与终点走廊免反弹效果已结束，对局恢复常态~',
    {
      labelOverride: '盛景收官',
      badgeOverride: '全城烟火散场',
      actionLabel,
      titleOverride: '满城烟火起 · 已结束',
    },
  );
}
