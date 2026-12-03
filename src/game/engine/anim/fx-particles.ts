import * as THREE from 'three';
import { DICE_REST_Y } from '../../pieces';
import type { EngineCtx } from '../types';

const _scratchDiceScale = new THREE.Vector3();

export function stepTimeOfDayBlend(ctx: EngineCtx, dt: number): void {
  if (ctx.todBlend < 1) {
    ctx.todBlend = Math.min(1, ctx.todBlend + dt / 6.0);
    ctx.applyTimeOfDayLerp(ctx.todBlend);
  }
}

export function updateFxAndDiceParticles(ctx: EngineCtx, dt: number, t: number): void {
  if (ctx.lanternBurstFx.length > 0) {
    for (let bi = ctx.lanternBurstFx.length - 1; bi >= 0; bi--) {
      const fx = ctx.lanternBurstFx[bi];
      const k = (ctx.timeMs - fx.startMs) / fx.durMs;
      if (k >= 1) {
        ctx.scene.remove(fx.group);
        ctx.disposeObject3D(fx.group);
        ctx.lanternBurstFx.splice(bi, 1);
        continue;
      }
      const ease = 1 - Math.pow(1 - k, 3);
      fx.ring.scale.setScalar(1 + ease * 3.2);
      fx.ringMat.opacity = (1 - k) * 0.88;
      for (const pt of fx.particles) {
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.vy -= 3.2 * dt;
        pt.mesh.rotation.x += dt * 7;
        pt.mesh.rotation.y += dt * 6;
        const sc = Math.max(0.01, (1 - k) * 1.15);
        pt.mesh.scale.setScalar(sc);
        (pt.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - k * 1.05);
      }
    }
  }
  if (ctx.eventFxList.length > 0) {
    for (let ei = ctx.eventFxList.length - 1; ei >= 0; ei--) {
      const fx = ctx.eventFxList[ei];
      const k = (ctx.timeMs - fx.startMs) / fx.durMs;
      if (k >= 1) {
        ctx.scene.remove(fx.group);
        ctx.disposeObject3D(fx.group);
        ctx.eventFxList.splice(ei, 1);
        continue;
      }
      fx.onUpdate(k, dt);
    }
  }

  ctx.pickHints.forEach((m) => {
    if (m.visible) {
      m.position.y = (m.userData.baseY as number) + Math.sin(t * 3.2) * 0.12;
      m.children[0].rotation.y += dt * 2;
    }
  });

  const inFireworksGame = ctx.phase === 'fireworksGame';
  if (ctx.fireworksDiceRig) {
    ctx.fireworksDiceRig.group.visible = inFireworksGame;
    if (inFireworksGame && ctx.fireworksState) {
      ctx.fireworksState.seats.forEach((s, idx) => {
        const fd = ctx.fireworksDiceRig!.dice[idx];
        if (!fd) return;
        const waiting = s.value === null && !s.rolling;
        const pulse = waiting ? 0.55 + 0.45 * Math.sin(t * 4.2 + idx) : 0;
        fd.ringMat.opacity = waiting ? 0.65 + pulse * 0.35 : 0.28;
        fd.ring.scale.setScalar(waiting ? 1.0 + pulse * 0.12 : 0.92);
        if (waiting) {
          fd.mesh.position.y = DICE_REST_Y + 0.08 + Math.sin(t * 3.0 + idx * 1.1) * 0.04;
        }
      });
    }
  }

  if (inFireworksGame) {
    ctx.diceRig.dice.visible = false;
    ctx.diceRig.diceShadow.visible = false;
    ctx.diceRig.dice2.visible = false;
    ctx.diceRig.dice2Shadow.visible = false;
    ctx.diceRig.diceHint.visible = false;
  } else if (!ctx.stage4CampfireActive) {
    ctx.diceRig.dice.visible = true;
    ctx.diceRig.diceShadow.visible = true;
    const showingTwin = ctx.twinDice !== null || (ctx.phase === 'rolling' && ctx.twinDiceUsedForRoll);
    const targetDiceScale = showingTwin
      ? 0.47
      : ctx.phase === 'awaitRoll' && !ctx.isAI() && ctx.diceHovered
        ? 0.58
        : 0.52;
    _scratchDiceScale.set(targetDiceScale, targetDiceScale, targetDiceScale);
    ctx.diceRig.dice.scale.lerp(_scratchDiceScale, Math.min(1, dt * 12));
    if (!showingTwin && ctx.phase !== 'rolling') {
      ctx.diceRig.dice2.visible = false;
      ctx.diceRig.dice2Shadow.visible = false;
      ctx.diceRig.dice.position.x = THREE.MathUtils.lerp(
        ctx.diceRig.dice.position.x,
        0,
        Math.min(1, dt * 10),
      );
      ctx.diceRig.diceShadow.position.x = ctx.diceRig.dice.position.x;
    }

    if (ctx.diceRig.diceHint.visible) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
      const rippleCycle = (t * 0.72) % 1;
      ctx.diceRig.dhRing.scale.setScalar(
        (ctx.diceHovered ? 1.24 : 1.12) + pulse * 0.1,
      );
      (ctx.diceRig.dhRing.material as THREE.MeshBasicMaterial).opacity =
        (ctx.diceHovered ? 0.98 : 0.84) + pulse * 0.16;
      ctx.diceRig.dhRipple.scale.setScalar(1 + rippleCycle * 0.95);
      (ctx.diceRig.dhRipple.material as THREE.MeshBasicMaterial).opacity =
        (1 - rippleCycle) * (ctx.diceHovered ? 0.78 : 0.58);

      const idleFloatY =
        DICE_REST_Y + (ctx.diceHovered ? 0.24 : 0.16) + Math.sin(t * 3.2) * 0.055;
      ctx.diceRig.dice.position.y = THREE.MathUtils.lerp(
        ctx.diceRig.dice.position.y,
        idleFloatY,
        Math.min(1, dt * 10),
      );
      const shadowScale = Math.max(0.68, 1 - (ctx.diceRig.dice.position.y - DICE_REST_Y) * 0.85);
      ctx.diceRig.diceShadow.scale.setScalar(shadowScale);
      ctx.diceRig.diceMaterials.forEach((m) => {
        m.emissive.setHex(0xffeaa8);
        m.emissiveIntensity = (ctx.diceHovered ? 0.26 : 0.14) + pulse * 0.1;
      });
    } else {
      if (ctx.phase !== 'rolling') {
        ctx.diceRig.dice.position.y = THREE.MathUtils.lerp(
          ctx.diceRig.dice.position.y,
          DICE_REST_Y,
          Math.min(1, dt * 12),
        );
      }
      ctx.diceRig.diceShadow.scale.setScalar(1);
      ctx.diceRig.diceMaterials.forEach((m) => {
        m.emissiveIntensity = 0;
      });
    }
  }

  const hd = ctx.diceRig.dice.position.y - DICE_REST_Y;
  (ctx.diceRig.diceShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
    0.06,
    0.28 - 0.12 * hd,
  );
  ctx.diceRig.diceShadow.scale.setScalar(1 + 0.15 * hd);
  if (ctx.diceRig.dice2.visible) {
    const hd2 = ctx.diceRig.dice2.position.y - DICE_REST_Y;
    (ctx.diceRig.dice2Shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.06,
      0.26 - 0.12 * hd2,
    );
    ctx.diceRig.dice2Shadow.scale.setScalar(1 + 0.15 * hd2);
  }
}

export function stepActiveAnimsAndHighlights(ctx: EngineCtx, t: number): void {
  for (let i = ctx.anims.length - 1; i >= 0; i--) {
    const a = ctx.anims[i];
    const k = Math.min((ctx.timeMs - a.t0) / a.dur, 1);
    a.fn(k);
    if (k >= 1) {
      ctx.anims.splice(i, 1);
      a.res();
    }
  }

  ctx.hlRings.forEach((r) => {
    const s = 1 + Math.sin(t * 6) * 0.12;
    r.scale.set(s, s, s);
    const m = r.material as THREE.MeshBasicMaterial;
    m.opacity = 0.7 + Math.sin(t * 6) * 0.3;
    m.transparent = true;
  });
}
