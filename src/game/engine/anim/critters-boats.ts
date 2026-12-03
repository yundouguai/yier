import * as THREE from 'three';
import { sndBoatPoemChime } from '../../audio';
import type { EngineCtx } from '../types';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const _scratchBirdPos = new THREE.Vector3();
const _scratchBirdNext = new THREE.Vector3();
const _scratchBirdPrev = new THREE.Vector3();
const _scratchBirdOrb = new THREE.Vector3();
const _scratchHeadCrown = new THREE.Vector3();
const _scratchHeadQuat = new THREE.Quaternion();
const _scratchTargetQuat = new THREE.Quaternion();
const _scratchYawQuat = new THREE.Quaternion();
const _scratchUpAxis = new THREE.Vector3(0, 1, 0);
const _scratchHandleRear = new THREE.Vector3();
const _scratchHandleFore = new THREE.Vector3();

export function updateMoatKoisAndDucks(ctx: EngineCtx, dt: number, t: number): void {
  const wy = ctx.world.waterY;
  for (const k of ctx.world.swimKois) {
    const dirSign = Math.sign(k.speed) || 1;
    let speedMult = 1.0;
    let tailAmp = 1.0;
    let tailRate = 5.4;
    let rWave = 0;

    if (k.style === 'burst') {
      // 间歇摆尾冲刺 + 舒展胸鳍滑行
      const cycle = 0.5 + 0.5 * Math.sin(t * 0.9 + k.phase);
      const burst = Math.pow(cycle, 2.2);
      speedMult = 0.58 + burst * 1.15;
      tailAmp = 0.42 + burst * 1.05;
      tailRate = 4.2 + burst * 6.5;
      rWave = Math.sin(t * 0.38 + k.phase) * 0.55;
    } else if (k.style === 'dart') {
      // 灵动蛇形穿梭游动（幅度更大的横向摆巡）
      speedMult = 1.05 + 0.3 * Math.sin(t * 1.3 + k.phase);
      tailAmp = 1.15;
      tailRate = 7.4;
      rWave =
        Math.sin(t * 0.72 + k.phase) * 0.78 +
        Math.cos(t * 0.35 + k.phase * 1.7) * 0.42;
    } else if (k.style === 'hover') {
      // 悠闲慢游晃鳍
      speedMult = 0.65 + 0.22 * Math.sin(t * 0.65 + k.phase);
      tailAmp = 0.68;
      tailRate = 3.8;
      rWave = Math.sin(t * 0.28 + k.phase) * 0.48;
    } else {
      // 平稳巡游
      speedMult = 0.9 + 0.18 * Math.sin(t * 0.7 + k.phase);
      tailAmp = 0.9;
      tailRate = 5.2;
      rWave = Math.sin(t * 0.42 + k.phase) * 0.6;
    }

    const prevROff = k.rOff;
    k.rOff = THREE.MathUtils.clamp(k.baseROff + rWave, -1.38, 1.38);
    const r = ctx.world.moatChannelR(k.th, prevROff, 0.95);
    const px = Math.cos(k.th) * r;
    const pz = Math.sin(k.th) * r;
    const prevY = k.g.position.y;

    k.th += dt * k.speed * speedMult;
    k.swimPhase += dt * tailRate;

    const r2 = ctx.world.moatChannelR(k.th, k.rOff, 0.95);
    const nx = Math.cos(k.th) * r2;
    const nz = Math.sin(k.th) * r2;
    const depthWave =
      k.style === 'dart'
        ? Math.sin(t * 1.5 + k.phase) * 0.032
        : Math.sin(t * 1.1 + k.phase) * 0.018;
    const ny = wy - 0.11 + depthWave;

    k.g.position.set(nx, ny, nz);
    const dx = nx - px;
    const dz = nz - pz;
    const dy = ny - prevY;
    const horiz = Math.hypot(dx, dz) || 1e-4;
    k.g.rotation.y = Math.atan2(dx, dz);
    k.g.rotation.x = THREE.MathUtils.clamp(-dy / horiz * 0.65, -0.25, 0.25);
    k.g.rotation.z = THREE.MathUtils.clamp(((k.rOff - prevROff) / (dt || 0.016)) * dirSign * 0.18, -0.26, 0.26);

    // S型全身波浪传导：头 -> 中段尾柄 -> 尾鳍 + 胸鳍协同划水
    const headPivot = k.g.userData.headPivot as THREE.Group | undefined;
    const midPivot = k.g.userData.midPivot as THREE.Group | undefined;
    const tailPivot = k.g.userData.tail as THREE.Group | undefined;
    const finL = k.g.userData.finL as THREE.Group | undefined;
    const finR = k.g.userData.finR as THREE.Group | undefined;
    if (headPivot) headPivot.rotation.y = Math.sin(k.swimPhase) * 0.08 * tailAmp;
    if (midPivot) midPivot.rotation.y = Math.sin(k.swimPhase - 0.95) * 0.22 * tailAmp;
    if (tailPivot) tailPivot.rotation.y = Math.sin(k.swimPhase - 1.9) * 0.36 * tailAmp;
    if (finL && finR) {
      const pad = Math.sin(t * 2.9 + k.phase) * 0.24;
      finL.rotation.y = 0.28 + pad;
      finR.rotation.y = -0.28 - pad;
      finL.rotation.z = 0.12 + Math.cos(t * 2.9 + k.phase) * 0.14;
      finR.rotation.z = -0.12 - Math.cos(t * 2.9 + k.phase) * 0.14;
    }
  }
  for (const d of ctx.world.moatDucks) {
    const px = d.g.position.x;
    const pz = d.g.position.z;
    d.th += dt * d.speed;
    const baseR = ctx.world.moatChannelR(d.th, d.rOff, 0.92);
    const minBankR = ctx.world.moatInnerR(d.th) + 0.58;
    const maxBankR = ctx.world.moatOuterR(d.th) - 0.58;
    let targetAvoid = 0;
    for (const b of ctx.world.boats) {
      if (!b.g.visible) continue;
      const bTh = Math.atan2(b.g.position.z, b.g.position.x);
      let dAng = ((d.th - bTh + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (dAng < -Math.PI) dAng += Math.PI * 2;
      const absAng = Math.abs(dAng);
      if (absAng < 0.25) {
        const bR = Math.hypot(b.g.position.x, b.g.position.z);
        const rDiff = baseR - bR;
        const needGap = 1.48;
        if (Math.abs(rDiff) < needGap) {
          const weight = Math.pow(1 - absAng / 0.25, 0.75);
          // 优先往河道更宽敞的一侧丝滑让行，避免穿模进船身
          const spaceOut = maxBankR - bR;
          const spaceIn = bR - minBankR;
          const pushDir =
            Math.abs(rDiff) > 0.28
              ? Math.sign(rDiff)
              : spaceOut >= spaceIn
                ? 1
                : -1;
          const desiredR = THREE.MathUtils.clamp(bR + pushDir * needGap, minBankR, maxBankR);
          const shift = (desiredR - baseR) * weight;
          if (Math.abs(shift) > Math.abs(targetAvoid)) targetAvoid = shift;
        }
      }
    }
    const prevAvoid = (d.g.userData.avoidR as number | undefined) ?? 0;
    const nextAvoid = THREE.MathUtils.lerp(prevAvoid, targetAvoid, Math.min(1, dt * 4.5));
    d.g.userData.avoidR = nextAvoid;
    const r2 = THREE.MathUtils.clamp(baseR + nextAvoid, minBankR, maxBankR);
    const nx = Math.cos(d.th) * r2;
    const nz = Math.sin(d.th) * r2;
    d.g.position.set(nx, wy - 0.004 + Math.sin(t * 2 + d.bob) * 0.014, nz);
    if (Math.hypot(nx - px, nz - pz) > 1e-4) {
      d.g.rotation.y = Math.atan2(nx - px, nz - pz);
    }
  }
}

export function updateCrittersAndBoats(ctx: EngineCtx, dt: number, t: number): void {
  const wy = ctx.world.waterY;
  for (let i = ctx.world.critters.length - 1; i >= 0; i--) {
    const c = ctx.world.critters[i];
    c.ttl -= dt;
    const canDespawn =
      c.kind !== 'rabbit' || c.state === 'rest' || c.state === 'hop';
    if (c.ttl <= 0 && canDespawn) {
      ctx.scene.remove(c.g);
      ctx.disposeGeometryOnly(c.g);
      ctx.world.critters.splice(i, 1);
      continue;
    }
    if (c.kind === 'rabbit') {
      const bodyPivot = c.g.userData.bodyPivot as THREE.Group;
      const headPivot = c.g.userData.headPivot as THREE.Group;
      const earL = c.g.userData.earL as THREE.Group;
      const earR = c.g.userData.earR as THREE.Group;
      const pawL = c.g.userData.pawL as THREE.Group;
      const pawR = c.g.userData.pawR as THREE.Group;
      const hindPivot = c.g.userData.hindPivot as THREE.Group;
      const tailPivot = c.g.userData.tailPivot as THREE.Group;
      const shadowDisc = c.g.userData.shadowDisc as THREE.Mesh;
      const carrotGrp = c.g.userData.carrotGrp as THREE.Group;
      const grassGrp = c.g.userData.grassGrp as THREE.Group;
      const burrowGrp = c.g.userData.burrowGrp as THREE.Group;
      const dirtChips = c.g.userData.dirtChips as THREE.Mesh[];
      const px = c.g.position.x;
      const pz = c.g.position.z;

      carrotGrp.visible = c.state === 'eatCarrot';
      grassGrp.visible = c.state === 'graze';
      const showBurrow =
        c.state === 'dig' || c.state === 'burrow' || c.state === 'emerge';
      burrowGrp.visible = showBurrow;
      shadowDisc.visible = !showBurrow;
      if (c.state !== 'dig') {
        dirtChips.forEach((chip) => {
          chip.visible = false;
        });
      }

      if (c.state === 'rest') {
        c.rest -= dt;
        c.g.position.y = ctx.world.hillH(px, pz);
        bodyPivot.position.set(0, 0.02, 0);
        bodyPivot.rotation.set(-0.06 + Math.sin(t * 2.1 + c.phase) * 0.05, 0, 0);
        const br = Math.sin(t * 4.2 + c.phase);
        bodyPivot.scale.set(1 - br * 0.025, 1 + br * 0.035, 1 - br * 0.025);
        headPivot.rotation.set(
          Math.sin(t * 6.8 + c.phase) * 0.055,
          Math.sin(t * 1.6 + c.phase * 1.3) * 0.34,
          Math.sin(t * 2.3 + c.phase) * 0.14,
        );
        earL.rotation.set(
          -0.14 + Math.sin(t * 4.8 + c.phase) * 0.12,
          0,
          0.18 + Math.sin(t * 3.1 + c.phase) * 0.08,
        );
        earR.rotation.set(
          -0.1 + Math.cos(t * 4.1 + c.phase) * 0.14,
          0,
          -0.18 - Math.cos(t * 3.5 + c.phase) * 0.08,
        );
        pawL.rotation.set(0, 0, 0);
        pawR.rotation.set(0, 0, 0);
        hindPivot.rotation.x = 0;
        tailPivot.rotation.set(0, Math.sin(t * 5.0 + c.phase) * 0.15, 0);
        shadowDisc.scale.setScalar(1);
        (shadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.29;

        if (c.rest <= 0) {
          const roll = Math.random();
          if (roll < 0.44) {
            c.state = 'hop';
            c.hopT = 0;
            const hopDist = 2.35 * c.hopDur;
            const curR = Math.hypot(px, pz);
            const curTh = Math.atan2(pz, px);
            let chosenDir = c.dir;
            let found = false;
            for (let tryIdx = 0; tryIdx < 10; tryIdx++) {
              const cand =
                tryIdx === 0 && curR > 31.5
                  ? Math.atan2(-pz, -px) + rnd(-0.5, 0.5)
                  : tryIdx === 0 && curR < ctx.world.moatOuterR(curTh) + 1.85
                    ? curTh + rnd(-0.5, 0.5)
                    : c.dir + rnd(-1.1, 1.1) + tryIdx * 0.45;
              const nx = px + Math.cos(cand) * hopDist;
              const nz = pz + Math.sin(cand) * hopDist;
              const nr = Math.hypot(nx, nz);
              const nTh = Math.atan2(nz, nx);
              if (
                nr >= ctx.world.moatOuterR(nTh) + 1.5 &&
                nr <= 32.5 &&
                Math.min(Math.abs(nx), Math.abs(nz)) >= 1.55
              ) {
                chosenDir = cand;
                found = true;
                break;
              }
            }
            if (!found) {
              chosenDir = curR < 25.5 ? curTh : Math.atan2(-pz, -px);
            }
            c.dir = chosenDir;
            c.g.rotation.y = -c.dir + Math.PI / 2;
          } else if (roll < 0.67) {
            c.state = 'graze';
            c.stateT = 0;
            c.stateDur = rnd(2.2, 3.4);
          } else if (roll < 0.85) {
            c.state = 'eatCarrot';
            c.stateT = 0;
            c.stateDur = rnd(2.4, 3.6);
          } else {
            c.state = 'dig';
            c.stateT = 0;
            c.stateDur = rnd(1.8, 2.4);
          }
        }
      } else if (c.state === 'hop') {
        c.hopT += dt / c.hopDur;
        if (c.hopT >= 1) {
          c.hopT = 0;
          c.state = 'rest';
          c.rest = 0.32 + Math.random() * 0.95;
          c.g.position.y = ctx.world.hillH(px, pz);
          bodyPivot.position.set(0, 0.02, 0);
          bodyPivot.rotation.set(0.08, 0, 0);
          bodyPivot.scale.set(1.06, 0.92, 1.04);
          pawL.rotation.set(0, 0, 0);
          pawR.rotation.set(0, 0, 0);
          hindPivot.rotation.x = 0;
        } else {
          let nx = px + Math.cos(c.dir) * 2.35 * dt;
          let nz = pz + Math.sin(c.dir) * 2.35 * dt;
          const nTh = Math.atan2(nz, nx);
          const safeR = ctx.world.moatOuterR(nTh) + 1.38;
          const nr = Math.hypot(nx, nz);
          if (nr < safeR) {
            nx = Math.cos(nTh) * safeR;
            nz = Math.sin(nTh) * safeR;
            c.dir = nTh;
            c.g.rotation.y = -c.dir + Math.PI / 2;
          }
          c.g.position.x = nx;
          c.g.position.z = nz;
          c.g.position.y = ctx.world.hillH(nx, nz);

          const arc = Math.sin(c.hopT * Math.PI);
          const pitch = Math.cos(c.hopT * Math.PI);
          bodyPivot.position.set(0, 0.02 + arc * c.hopH, 0);
          bodyPivot.rotation.set(-pitch * 0.42, 0, 0);
          bodyPivot.scale.set(1 - arc * 0.08, 1 + arc * 0.14, 1 + arc * 0.08);
          pawL.rotation.set(-arc * 0.45, 0, 0);
          pawR.rotation.set(-arc * 0.45, 0, 0);
          hindPivot.rotation.x = arc * 0.72;
          headPivot.rotation.set(pitch * 0.16, 0, 0);
          earL.rotation.set(-0.15 - arc * 0.56, 0, 0.2);
          earR.rotation.set(-0.15 - arc * 0.48, 0, -0.2);
          tailPivot.rotation.set(-arc * 0.25, 0, 0);
          shadowDisc.scale.setScalar(1 - arc * 0.35);
          (shadowDisc.material as THREE.MeshBasicMaterial).opacity =
            0.29 * (1 - arc * 0.55);
        }
      } else if (c.state === 'graze') {
        c.stateT += dt;
        const u = Math.min(1, c.stateT / c.stateDur);
        const env = Math.min(1, u * 5.2, (1 - u) * 5.2);
        const nibblePhase = 0.5 + 0.5 * Math.sin(t * 2.8 + c.phase);
        const chewingLift = nibblePhase < 0.24 ? (0.24 - nibblePhase) / 0.24 : 0;

        c.g.position.y = ctx.world.hillH(px, pz);
        bodyPivot.position.set(0, 0.02, 0.02 * env);
        bodyPivot.rotation.set(0.28 * env * (1 - chewingLift * 0.5), 0, 0);
        bodyPivot.scale.set(1, 1 - 0.04 * env + Math.sin(t * 14) * 0.02, 1);

        headPivot.rotation.set(
          (0.58 * (1 - chewingLift * 0.65) + Math.sin(t * 16) * 0.11) * env,
          Math.sin(t * 4.2 + c.phase) * (chewingLift > 0 ? 0.24 : 0.1),
          Math.sin(t * 7.5) * 0.06 * env,
        );
        earL.rotation.set(0.1 + Math.sin(t * 6.5 + c.phase) * 0.1, 0, 0.16);
        earR.rotation.set(0.06 + Math.cos(t * 5.8 + c.phase) * 0.1, 0, -0.16);
        pawL.rotation.set(0.18 * env, 0, 0);
        pawR.rotation.set(0.18 * env, 0, 0);
        hindPivot.rotation.x = 0;
        tailPivot.rotation.set(0, Math.sin(t * 6.5 + c.phase) * 0.18, 0);
        shadowDisc.scale.setScalar(1);
        (shadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.29;

        grassGrp.scale.setScalar(Math.max(0.35, 1.0 - u * 0.45));
        grassGrp.rotation.z = Math.sin(t * 15) * 0.09 * (1 - chewingLift);

        if (u >= 1) {
          c.state = 'rest';
          c.rest = rnd(0.35, 0.95);
        }
      } else if (c.state === 'eatCarrot') {
        c.stateT += dt;
        const u = Math.min(1, c.stateT / c.stateDur);
        const env = Math.min(1, u * 5.2, (1 - u) * 5.2);

        c.g.position.y = ctx.world.hillH(px, pz);
        bodyPivot.position.set(0, 0.02 + 0.026 * env, 0);
        bodyPivot.rotation.set(-0.26 * env, 0, 0);
        bodyPivot.scale.set(
          1 - Math.sin(t * 14) * 0.015,
          1 + 0.04 * env,
          1,
        );

        pawL.rotation.set(-0.98 * env, 0, -0.24 * env);
        pawR.rotation.set(-0.98 * env, 0, 0.24 * env);
        headPivot.rotation.set(
          (0.24 + Math.sin(t * 16) * 0.09) * env,
          Math.sin(t * 3.4 + c.phase) * 0.14 * env,
          Math.sin(t * 5.0) * 0.06 * env,
        );
        earL.rotation.set(-0.08 + Math.sin(t * 7.2 + c.phase) * 0.14, 0, 0.22);
        earR.rotation.set(-0.08 + Math.cos(t * 6.6 + c.phase) * 0.14, 0, -0.22);
        hindPivot.rotation.x = 0.2 * env;
        tailPivot.rotation.set(0, Math.sin(t * 8.5 + c.phase) * 0.24, 0);
        shadowDisc.scale.setScalar(1);
        (shadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.29;

        carrotGrp.scale.setScalar((1 - u * 0.42) * env);
        carrotGrp.position.y = 0.165 + Math.sin(t * 16) * 0.008;
        carrotGrp.rotation.z = Math.sin(t * 8) * 0.08;

        if (u >= 1) {
          c.state = 'rest';
          c.rest = rnd(0.35, 0.95);
        }
      } else if (c.state === 'dig') {
        c.stateT += dt;
        const u = Math.min(1, c.stateT / c.stateDur);

        c.g.position.y = ctx.world.hillH(px, pz);
        const moundS = THREE.MathUtils.smoothstep(u, 0, 0.55);
        burrowGrp.scale.setScalar(0.18 + moundS * 0.82);

        bodyPivot.position.set(0, 0.02 + Math.abs(Math.sin(t * 24)) * 0.015, 0.04);
        bodyPivot.rotation.set(0.36, 0, Math.sin(t * 12) * 0.08);
        bodyPivot.scale.set(1, 1, 1);

        pawL.rotation.set(-0.32 + Math.sin(t * 26) * 0.72, 0, 0);
        pawR.rotation.set(-0.32 - Math.sin(t * 26) * 0.72, 0, 0);
        headPivot.rotation.set(0.42 + Math.sin(t * 13) * 0.06, 0, 0);
        earL.rotation.set(-0.38, 0, 0.22);
        earR.rotation.set(-0.35, 0, -0.22);
        hindPivot.rotation.x = 0;
        tailPivot.rotation.set(0, Math.sin(t * 12) * 0.18, 0);

        dirtChips.forEach((chip, idx) => {
          chip.visible = true;
          const p = (t * 2.3 + idx * 0.25) % 1;
          const side = idx % 2 === 0 ? 1 : -1;
          chip.position.set(
            side * (0.04 + p * 0.11),
            0.02 + Math.sin(p * Math.PI) * 0.2,
            -p * 0.35,
          );
          chip.rotation.set(p * 6, p * 4, idx);
        });

        if (u >= 1) {
          c.state = 'burrow';
          c.stateT = 0;
          c.stateDur = 1.45;
        }
      } else if (c.state === 'burrow') {
        c.stateT += dt;
        const u = Math.min(1, c.stateT / c.stateDur);
        c.g.position.y = ctx.world.hillH(px, pz);
        burrowGrp.scale.setScalar(1);

        if (u < 0.28) {
          const k = u / 0.28;
          const arc = Math.sin(k * Math.PI);
          bodyPivot.position.set(0, 0.02 + arc * 0.09, 0.04 + k * 0.21);
          bodyPivot.rotation.set(0.36 + k * 0.44, 0, 0);
          bodyPivot.scale.set(1, 1, 1);
          pawL.rotation.set(-0.45, 0, 0);
          pawR.rotation.set(-0.45, 0, 0);
          hindPivot.rotation.x = arc * 0.55;
        } else if (u < 0.78) {
          const k = (u - 0.28) / 0.5;
          bodyPivot.position.set(0, -k * 0.26, 0.25);
          bodyPivot.rotation.set(0.8, 0, Math.sin(t * 16) * 0.12);
          bodyPivot.scale.set(1, 1, 1);
          pawL.rotation.set(-0.55, 0, 0);
          pawR.rotation.set(-0.55, 0, 0);
          hindPivot.rotation.x = Math.sin(t * 20) * 0.42;
          tailPivot.rotation.set(0, Math.sin(t * 18) * 0.34, 0);
        } else {
          const k = (u - 0.78) / 0.22;
          bodyPivot.position.set(0, -0.26 - k * 0.1, 0.25);
          bodyPivot.rotation.set(0.8, 0, 0);
          bodyPivot.scale.setScalar(Math.max(0.01, 1 - k));
        }
        headPivot.rotation.set(0.3, 0, 0);
        earL.rotation.set(-0.45, 0, 0.18);
        earR.rotation.set(-0.45, 0, -0.18);

        if (u >= 1) {
          c.state = 'emerge';
          c.stateT = 0;
          c.stateDur = 1.55;
        }
      } else {
        // emerge: 探头张望后跳出地洞，土堆自然收拢消失
        c.stateT += dt;
        const u = Math.min(1, c.stateT / c.stateDur);
        c.g.position.y = ctx.world.hillH(px, pz);

        if (u < 0.32) {
          const k = u / 0.32;
          burrowGrp.scale.setScalar(1);
          bodyPivot.scale.setScalar(THREE.MathUtils.smoothstep(k, 0, 0.35) * 0.99 + 0.01);
          bodyPivot.position.set(0, -0.3 + k * 0.2, 0.22);
          bodyPivot.rotation.set(-0.2, 0, 0);
          headPivot.rotation.set(-0.1, 0, 0);
          earL.rotation.set(-0.1, 0, 0.18);
          earR.rotation.set(-0.1, 0, -0.18);
        } else if (u < 0.68) {
          const k = (u - 0.32) / 0.36;
          burrowGrp.scale.setScalar(1);
          bodyPivot.scale.set(1, 1, 1);
          bodyPivot.position.set(0, -0.1, 0.22);
          bodyPivot.rotation.set(-0.15, 0, 0);
          headPivot.rotation.set(0, Math.sin(k * Math.PI * 3.2) * 0.52, 0);
          earL.rotation.set(-0.08 + Math.sin(t * 8) * 0.12, 0, 0.2);
          earR.rotation.set(-0.08 + Math.cos(t * 7.5) * 0.12, 0, -0.2);
        } else {
          const k = (u - 0.68) / 0.32;
          const arc = Math.sin(k * Math.PI);
          burrowGrp.scale.setScalar(Math.max(0.01, 1 - k));
          bodyPivot.scale.set(1, 1, 1);
          bodyPivot.position.set(0, -0.1 + k * 0.12 + arc * 0.16, 0.22 * (1 - k));
          bodyPivot.rotation.set(-Math.cos(k * Math.PI) * 0.25, 0, 0);
          pawL.rotation.set(-arc * 0.4, 0, 0);
          pawR.rotation.set(-arc * 0.4, 0, 0);
          hindPivot.rotation.x = arc * 0.55;
          headPivot.rotation.set(0, 0, 0);
        }

        if (u >= 1) {
          c.state = 'rest';
          c.rest = rnd(0.45, 1.1);
          burrowGrp.visible = false;
          burrowGrp.scale.setScalar(1);
          bodyPivot.scale.set(1, 1, 1);
          bodyPivot.position.set(0, 0.02, 0);
        }
      }
    } else if (c.kind === 'bird') {
      if (c.perchTarget) {
        const pt = c.perchTarget;
        pt.headPivot.updateWorldMatrix(true, false);
        _scratchHeadCrown.set(0, 0.514, 0);
        pt.headPivot.localToWorld(_scratchHeadCrown);
        pt.headPivot.getWorldQuaternion(_scratchHeadQuat);
        _scratchYawQuat.setFromAxisAngle(_scratchUpAxis, c.perchYaw ?? Math.PI * 0.42);
        _scratchTargetQuat.copy(_scratchHeadQuat).multiply(_scratchYawQuat);

        const bodyRoot = c.g.userData.bodyRoot as THREE.Group;
        const birdHeadPivot = c.g.userData.headPivot as THREE.Group;
        const foldedWings = c.g.userData.foldedWings as THREE.Group;
        const flyTail = c.g.userData.flyTail as THREE.Mesh;
        const legsGrp = c.g.userData.legsGrp as THREE.Group;
        const lw = c.g.userData.lw as THREE.Group;
        const rw = c.g.userData.rw as THREE.Group;

        const applySeagullPose = (landBlend: number, flapSpeed: number, flapAmp: number) => {
          bodyRoot.position.y = landBlend * 0.145;
          legsGrp.visible = landBlend > 0.08;
          legsGrp.scale.set(1, Math.max(0.05, landBlend), 1);
          const isFolded = landBlend > 0.86;
          foldedWings.visible = isFolded;
          lw.visible = !isFolded;
          rw.visible = !isFolded;
          flyTail.visible = !isFolded;
          if (!isFolded) {
            c.flap += dt * flapSpeed;
            const w = Math.sin(c.flap) * flapAmp * (1 - 0.55 * landBlend);
            lw.rotation.set(0, -0.58 * landBlend, w);
            rw.rotation.set(0, 0.58 * landBlend, -w);
          }
        };

        const evalQuad = (
          a: THREE.Vector3,
          b: THREE.Vector3,
          d: THREE.Vector3,
          p: number,
          out: THREE.Vector3,
        ) => {
          const cp = THREE.MathUtils.clamp(p, 0, 1);
          const inv = 1 - cp;
          out
            .copy(a)
            .multiplyScalar(inv * inv)
            .addScaledVector(b, 2 * inv * cp)
            .addScaledVector(d, cp * cp);
        };

        if (c.perchPhase === 'approach') {
          c.perchT = (c.perchT ?? 0) + dt / (c.perchDur || 3.4);
          const p = Math.min(1, c.perchT);
          evalQuad(c.from, c.ctrl, _scratchHeadCrown, p, _scratchBirdPos);
          evalQuad(
            c.from,
            c.ctrl,
            _scratchHeadCrown,
            Math.min(1, p + 0.025),
            _scratchBirdNext,
          );
          c.g.position.copy(_scratchBirdPos);
          if (p < 0.985) {
            c.g.lookAt(_scratchBirdNext);
          }
          const orientBlend = THREE.MathUtils.smoothstep(p, 0.68, 1.0);
          if (orientBlend > 0) {
            c.g.quaternion.slerp(_scratchTargetQuat, orientBlend);
          }
          const landBlend = THREE.MathUtils.smoothstep(p, 0.78, 1.0);
          applySeagullPose(landBlend, p > 0.72 ? 15.5 : 8.2, p > 0.72 ? 0.58 : 0.42);
          if (p >= 1) {
            c.perchPhase = 'perch';
            c.perchT = 0;
            c.perchDur = rnd(8.5, 13.0);
          }
        } else if (c.perchPhase === 'perch') {
          c.perchT = (c.perchT ?? 0) + dt / (c.perchDur || 10.0);
          c.g.position.copy(_scratchHeadCrown);
          c.g.quaternion.copy(_scratchTargetQuat);
          applySeagullPose(1, 0, 0);
          const idlePhase = t * 1.55 + c.phase;
          birdHeadPivot.rotation.set(
            Math.max(0, Math.sin(t * 2.8 + c.phase)) * 0.08,
            Math.sin(idlePhase) * 0.28 + Math.sin(idlePhase * 2.6) * 0.09,
            Math.sin(t * 1.1 + c.phase) * 0.06,
          );
          bodyRoot.position.y = 0.145 + Math.sin(t * 3.1 + c.phase) * 0.004;
          if (c.perchT >= 1) {
            birdHeadPivot.rotation.set(0, 0, 0);
            c.from.copy(_scratchHeadCrown);
            const outAng = Math.atan2(_scratchHeadCrown.x, _scratchHeadCrown.z) + rnd(-0.7, 0.7);
            c.departCtrl = new THREE.Vector3(
              _scratchHeadCrown.x + Math.sin(outAng) * 6.5,
              _scratchHeadCrown.y + rnd(3.2, 4.6),
              _scratchHeadCrown.z + Math.cos(outAng) * 6.5,
            );
            c.departTo = new THREE.Vector3(
              Math.sin(outAng) * rnd(24, 29),
              rnd(7.5, 10.2),
              Math.cos(outAng) * rnd(24, 29),
            );
            c.perchPhase = 'depart';
            c.perchT = 0;
            c.perchDur = rnd(3.0, 4.0);
          }
        } else {
          c.perchT = (c.perchT ?? 0) + dt / (c.perchDur || 3.4);
          const p = c.perchT;
          if (p >= 1) {
            ctx.scene.remove(c.g);
            ctx.disposeGeometryOnly(c.g);
            ctx.world.critters.splice(i, 1);
            continue;
          }
          const ctrl = c.departCtrl ?? c.ctrl;
          const to = c.departTo ?? c.to;
          evalQuad(c.from, ctrl, to, p, _scratchBirdPos);
          evalQuad(c.from, ctrl, to, Math.min(1, p + 0.025), _scratchBirdNext);
          c.g.position.copy(_scratchBirdPos);
          c.g.lookAt(_scratchBirdNext);
          if (p < 0.22) {
            const startBlend = 1 - THREE.MathUtils.smoothstep(p, 0, 0.22);
            c.g.quaternion.slerp(_scratchTargetQuat, startBlend);
          }
          const landBlend = 1 - THREE.MathUtils.smoothstep(p, 0, 0.22);
          applySeagullPose(landBlend, 14.5, 0.62);
        }
        continue;
      }

      c.prog += dt / c.dur;
      if (c.prog >= 1) {
        ctx.scene.remove(c.g);
        ctx.disposeGeometryOnly(c.g);
        ctx.world.critters.splice(i, 1);
        continue;
      }
      const evalBirdPos = (p: number, out: THREE.Vector3) => {
        const cp = THREE.MathUtils.clamp(p, 0, 1);
        if (c.mode === 'circle') {
          const wIn = THREE.MathUtils.smoothstep(cp, 0, 0.24);
          const wOut = THREE.MathUtils.smoothstep(cp, 0.76, 1);
          const ang = c.phase + cp * c.circleSpeed;
          const baseH = (c.from.y + c.to.y) * 0.5;
          _scratchBirdOrb.set(
            Math.cos(ang) * c.circleR,
            baseH + Math.sin(cp * Math.PI * 4 + c.phase) * 0.42,
            Math.sin(ang) * c.circleR,
          );
          out.lerpVectors(c.from, _scratchBirdOrb, wIn);
          out.lerp(c.to, wOut);
        } else {
          const inv = 1 - cp;
          out
            .copy(c.from)
            .multiplyScalar(inv * inv)
            .addScaledVector(c.ctrl, 2 * inv * cp)
            .addScaledVector(c.to, cp * cp);
          if (c.mode === 'bound') {
            // 上下蹦跶式波浪起伏飞行
            out.y += Math.sin(cp * Math.PI * 13 + c.phase) * 0.46;
          } else if (c.mode === 'soar') {
            out.y += Math.sin(cp * Math.PI * 2 + c.phase) * 0.28;
          }
        }
        return out;
      };

      const pPrev = Math.max(0, c.prog - 0.015);
      const pNext = Math.min(1, c.prog + 0.015);
      evalBirdPos(pPrev, _scratchBirdPrev);
      evalBirdPos(c.prog, _scratchBirdPos);
      evalBirdPos(pNext, _scratchBirdNext);

      c.g.position.copy(_scratchBirdPos);
      if (pNext > c.prog) {
        c.g.lookAt(_scratchBirdNext);
      }

      // 计算水平转弯倾斜压坡角
      const v1x = _scratchBirdPos.x - _scratchBirdPrev.x;
      const v1z = _scratchBirdPos.z - _scratchBirdPrev.z;
      const v2x = _scratchBirdNext.x - _scratchBirdPos.x;
      const v2z = _scratchBirdNext.z - _scratchBirdPos.z;
      const turnCross = (v1x * v2z - v1z * v2x) * 26;
      const bank = THREE.MathUtils.clamp(turnCross, -0.52, 0.52);
      c.g.rotateZ(bank);

      const lw = c.g.userData.lw as THREE.Group;
      const rw = c.g.userData.rw as THREE.Group;

      if (c.mode === 'soar') {
        // 白鹭/大鸟：长时展翼滑翔 + 间歇慢速深振翅
        const flapWindow = Math.sin(t * 0.95 + c.phase);
        if (flapWindow > 0.35) {
          c.flap += dt * 6.2;
          const w = Math.sin(c.flap) * 0.52;
          lw.rotation.set(0, 0, w);
          rw.rotation.set(0, 0, -w);
        } else {
          const glideDihedral = -0.1 + Math.sin(t * 1.4 + c.phase) * 0.03;
          lw.rotation.set(0, 0.14, glideDihedral);
          rw.rotation.set(0, -0.14, -glideDihedral);
        }
      } else if (c.mode === 'circle') {
        // 盘旋滑翔：大部分时间平稳侧倾乘气流滑翔，偶尔轻拍几下翅膀维持高度
        const burst = Math.sin(t * 0.72 + c.phase);
        if (burst > 0.55) {
          c.flap += dt * 7.5;
          const w = Math.sin(c.flap) * 0.45;
          lw.rotation.set(0, 0.08, w);
          rw.rotation.set(0, -0.08, -w);
        } else {
          lw.rotation.set(0, 0.18, -0.06);
          rw.rotation.set(0, -0.18, 0.06);
        }
      } else if (c.mode === 'swoop') {
        // 燕子/翠鸟：俯冲掠水时收掠滑翔，拉起爬升时高频急振翅
        if (c.prog > 0.18 && c.prog < 0.52) {
          lw.rotation.set(0, 0.46, 0.14);
          rw.rotation.set(0, -0.46, -0.14);
        } else {
          c.flap += dt * 15;
          const w = Math.sin(c.flap) * 0.65;
          lw.rotation.set(0, 0.1, w);
          rw.rotation.set(0, -0.1, -w);
        }
      } else {
        // 雀类/知更鸟：上下蹦跶（爬升期急拍翅，波峰滑落期收拢翅膀）
        const wavePhase = c.prog * Math.PI * 13 + c.phase;
        const climbing = Math.cos(wavePhase) > -0.15;
        if (climbing) {
          c.flap += dt * 18;
          const w = Math.sin(c.flap) * 0.72;
          lw.rotation.set(0, 0, w);
          rw.rotation.set(0, 0, -w);
        } else {
          lw.rotation.set(0, 0.45, 0.42);
          rw.rotation.set(0, -0.45, -0.42);
        }
      }
    } else if (c.kind === 'fish') {
      c.prog += dt / 1.15;
      if (c.prog >= 1) {
        ctx.scene.remove(c.g);
        ctx.disposeGeometryOnly(c.g);
        ctx.world.critters.splice(i, 1);
        continue;
      }
      c.g.position.y = wy - 0.02 + Math.sin(c.prog * Math.PI) * c.h;
      c.g.rotation.x = -(Math.sin(c.prog * Math.PI) * 1.1 - 0.55);
      c.g.position.x += Math.sin(c.g.rotation.y) * dt * 0.85;
      c.g.position.z += Math.cos(c.g.rotation.y) * dt * 0.85;
      const midPivot = c.g.userData.midPivot as THREE.Group | undefined;
      const tailPivot = c.g.userData.tail as THREE.Group | undefined;
      if (midPivot) midPivot.rotation.y = Math.sin(t * 18) * 0.3;
      if (tailPivot) tailPivot.rotation.y = Math.sin(t * 18 - 0.8) * 0.52;
    } else {
      c.seed += dt;
      c.flap += dt * 13;
      const fw = Math.sin(c.flap) * 0.75;
      (c.g.userData.lw as THREE.Object3D).rotation.z = -fw;
      (c.g.userData.rw as THREE.Object3D).rotation.z = fw;
      c.g.position.x = c.cx + Math.sin(c.seed * 0.9) * 1.3;
      c.g.position.z = c.cz + Math.sin(c.seed * 0.7 + 2) * 1.3;
      c.g.position.y = -0.2 + Math.sin(c.seed * 1.35) * 0.28;
      c.g.rotation.y =
        Math.atan2(
          Math.cos(c.seed * 0.7 + 2) * Math.cos(c.seed * 0.7),
          Math.cos(c.seed * 0.9) * Math.cos(c.seed * 0.9),
        ) || c.g.rotation.y;
    }
  }

  // 护城河游船阶段控制：阶段 0/1/3/4 船上无乘客；仅阶段 2 青衣布布 & 白衣一二乘船泛舟并对诗
  const boats = ctx.world.boats;
  const passengersVisible = ctx.maxDoneStage === 2 && !ctx.stage4CampfireActive;
  const maidenActive =
    ctx.maxDoneStage >= 2 ||
    ctx.timeOfDay === 'afternoon' ||
    ctx.timeOfDay === 'evening';
  if (boats.length >= 2) {
    const bScholar = boats[0];
    const bMaiden = boats[1];
    bMaiden.g.visible = maidenActive;
    const p0 = bScholar.g.userData.passenger as THREE.Object3D | undefined;
    const p1 = bMaiden.g.userData.passenger as THREE.Object3D | undefined;
    if (p0) p0.visible = passengersVisible;
    if (p1) p1.visible = passengersVisible && maidenActive;
    if (!maidenActive || !passengersVisible) {
      bScholar.speedFactor = 1;
      bScholar.targetLookYaw = 0;
      bMaiden.speedFactor = 1;
      bMaiden.targetLookYaw = 0;
      ctx.poemState = 'cruising';
      ctx.poemTimer = 0;
      ctx.poemBubbles.scholar.visible = false;
      ctx.poemBubbles.maiden.visible = false;
      ctx.poemBubbles.scholar.root.style.opacity = '0';
      ctx.poemBubbles.maiden.root.style.opacity = '0';
    } else {
      const dTh = Math.atan2(
        Math.sin(bMaiden.th - bScholar.th),
        Math.cos(bMaiden.th - bScholar.th),
      );
      if (ctx.poemCooldown > 0) ctx.poemCooldown = Math.max(0, ctx.poemCooldown - dt);

      if (ctx.poemState === 'cruising') {
        if (ctx.poemCooldown <= 0 && dTh > 0.08 && dTh < 0.25) {
          ctx.poemState = 'slowing';
          ctx.poemTimer = 0;
          const idx = ctx.pickNextPoem();
          ctx.activePoemIdx = idx;
          ctx.lastPoemIdx = idx;
          bScholar.targetLookYaw = -0.45;
          bMaiden.targetLookYaw = -0.45;
          bScholar.interactBubbleUntil = 0;
          bMaiden.interactBubbleUntil = 0;
        }
      } else if (ctx.poemState === 'slowing') {
        ctx.poemTimer += dt;
        const k = Math.min(1, ctx.poemTimer / 1.55);
        const sf = 1 - k * k * (3 - 2 * k);
        bScholar.speedFactor = sf;
        bMaiden.speedFactor = sf;
        if (k >= 1) {
          bScholar.speedFactor = 0;
          bMaiden.speedFactor = 0;
          ctx.poemState = 'verse1';
          ctx.poemTimer = 0;
          const poem = ctx.getPoem(ctx.activePoemIdx);
          ctx.poemBubbles.scholar.text.textContent = poem.a;
          ctx.poemBubbles.scholar.visible = true;
          ctx.poemBubbles.maiden.visible = false;
          sndBoatPoemChime('scholar');
          ctx.spawnBoatBlossomBurst(0, 6);
          bScholar.interactRippleT = 0;
        }
      } else if (ctx.poemState === 'verse1') {
        ctx.poemTimer += dt;
        if (ctx.poemTimer >= 2.35) {
          ctx.poemState = 'verse2';
          ctx.poemTimer = 0;
          const poem = ctx.getPoem(ctx.activePoemIdx);
          ctx.poemBubbles.maiden.text.textContent = poem.b;
          ctx.poemBubbles.maiden.visible = true;
          sndBoatPoemChime('maiden');
          ctx.spawnBoatBlossomBurst(1, 6);
          bMaiden.interactRippleT = 0;
        }
      } else if (ctx.poemState === 'verse2') {
        ctx.poemTimer += dt;
        if (ctx.poemTimer >= 3.3) {
          ctx.poemBubbles.scholar.visible = false;
          ctx.poemBubbles.maiden.visible = false;
          bScholar.targetLookYaw = 0;
          bMaiden.targetLookYaw = 0;
          ctx.poemState = 'departing';
          ctx.poemTimer = 0;
        }
      } else if (ctx.poemState === 'departing') {
        ctx.poemTimer += dt;
        const k = Math.min(1, ctx.poemTimer / 2.0);
        const sf = k * k * (3 - 2 * k);
        bScholar.speedFactor = sf;
        bMaiden.speedFactor = sf;
        if (k >= 1) {
          bScholar.speedFactor = 1;
          bMaiden.speedFactor = 1;
          ctx.poemState = 'cruising';
          ctx.poemCooldown = 14;
        }
      }
    }
  }

  const eveningBoost =
    ctx.timeOfDay === 'evening' ? 1.0 : ctx.timeOfDay === 'afternoon' ? 0.65 : 0.25;
  for (let bi = 0; bi < boats.length; bi++) {
    const b = boats[bi];
    if (!b.g.visible) continue;
    const r = ctx.world.moatChannelR(b.th, b.rOff, 1.2);
    const px = Math.cos(b.th) * r;
    const pz = Math.sin(b.th) * r;
    const stepAngle = dt * b.speed * b.speedFactor;
    b.th += stepAngle;
    const r2 = ctx.world.moatChannelR(b.th, b.rOff, 1.2);
    const nx = Math.cos(b.th) * r2;
    const nz = Math.sin(b.th) * r2;
    const interacting = t < b.interactUntil;
    const boatBobExtra = interacting ? Math.sin(t * 7.5) * 0.012 : 0;
    const boatY = wy - 0.03 + Math.sin(t * 1.4 + b.bob) * 0.014 + boatBobExtra;
    b.g.position.set(nx, boatY, nz);
    if (Math.abs(stepAngle) > 1e-6) {
      b.g.rotation.y = Math.atan2(nx - px, nz - pz);
    }
    b.g.rotation.z = Math.sin(t * 1.1 + b.bob) * 0.025 + (interacting ? Math.sin(t * 6.2) * 0.03 : 0);

    // 划桨周期与船速同步；停船对诗时木桨温柔停歇
    b.rowPhase += dt * 2.1 * (0.15 + 0.85 * b.speedFactor);
    const rowAmp = THREE.MathUtils.lerp(0.06, 1.0, b.speedFactor);

    const oar = b.g.userData.oar as THREE.Object3D | undefined;
    if (oar) {
      oar.rotation.y = Math.sin(b.rowPhase) * 0.32 * rowAmp;
      oar.rotation.x = Math.cos(b.rowPhase) * 0.14 * rowAmp;
    }

    const manUpper = b.g.userData.manUpper as THREE.Object3D | undefined;
    if (manUpper) {
      manUpper.rotation.x = Math.cos(b.rowPhase) * 0.12 * rowAmp + Math.sin(t * 1.8 + b.bob) * 0.025;
      manUpper.rotation.y =
        Math.sin(b.rowPhase) * 0.14 * rowAmp +
        (ctx.poemState !== 'cruising' && passengersVisible ? 0.12 : 0);
    }

    // 实时将船夫双手对准木桨握柄双握点
    const handleTarget = b.g.userData.handleTarget as THREE.Object3D | undefined;
    const handleForeTarget = b.g.userData.handleForeTarget as THREE.Object3D | undefined;
    const manLeftArm = b.g.userData.manLeftArm as THREE.Object3D | undefined;
    const manRightArm = b.g.userData.manRightArm as THREE.Object3D | undefined;
    if (handleTarget && handleForeTarget && manLeftArm && manRightArm) {
      b.g.updateMatrixWorld(true);
      handleTarget.getWorldPosition(_scratchHandleRear);
      handleForeTarget.getWorldPosition(_scratchHandleFore);
      manLeftArm.lookAt(_scratchHandleRear);
      manRightArm.lookAt(_scratchHandleFore);
    }

    // 船头宫灯微摆与水波映灯光晕
    b.bowLanternGrp.rotation.z = Math.sin(t * 2.1 + b.bob) * 0.08 + b.speedFactor * 0.03;
    b.bowLanternGrp.rotation.x = -0.06 * b.speedFactor + Math.cos(t * 1.7 + b.bob) * 0.05;
    b.bowLightMat.emissiveIntensity =
      0.75 + eveningBoost * 0.75 + (b.hovered ? 0.55 : 0) + Math.sin(t * 3.4 + b.bob) * 0.08;
    const glowMat = b.lanternWaterGlow.material as THREE.MeshBasicMaterial;
    glowMat.opacity =
      (0.16 + eveningBoost * 0.36 + (b.hovered ? 0.22 : 0)) * (0.88 + 0.12 * Math.sin(t * 3.2 + b.bob));
    const glowScale = 0.92 + 0.14 * Math.sin(t * 2.5 + b.bob) + (b.hovered ? 0.2 : 0);
    b.lanternWaterGlow.scale.setScalar(glowScale);

    // 乌篷轻纱垂幔与流苏随风摇曳
    for (let ci = 0; ci < b.curtains.length; ci++) {
      const curt = b.curtains[ci];
      curt.rotation.z = Math.sin(t * 2.3 + b.bob + ci * 0.8) * 0.09;
      curt.rotation.x = -0.06 * b.speedFactor + Math.cos(t * 1.9 + ci) * 0.06;
    }

    // 船头案几茶烟袅袅上升
    for (let si = 0; si < b.teaSteam.length; si++) {
      const sm = b.teaSteam[si];
      const k = (t * 0.34 + si * 0.333 + b.bob * 0.1) % 1;
      sm.position.set(
        -0.025 + Math.sin(k * Math.PI * 2 + si) * 0.014,
        0.148 + k * 0.14,
        0.42 - k * 0.025 * b.speedFactor,
      );
      sm.scale.setScalar(0.65 + k * 0.95);
      (sm.material as THREE.MeshBasicMaterial).opacity =
        Math.sin(k * Math.PI) * (passengersVisible ? 0.34 : 0.18);
    }

    b.currentLookYaw = THREE.MathUtils.lerp(
      b.currentLookYaw,
      b.targetLookYaw,
      1 - Math.exp(-3.5 * dt),
    );
    const passenger = b.g.userData.passenger as THREE.Object3D | undefined;
    if (passenger) {
      passenger.rotation.y = -0.14 + b.currentLookYaw * 0.55 + Math.sin(t * 0.85 + b.bob) * 0.07;
    }
    const isScholarSpeaking = passengersVisible && b.role === 'scholar' && ctx.poemState === 'verse1';
    const isMaidenSpeaking = passengersVisible && b.role === 'maiden' && ctx.poemState === 'verse2';
    const isSpeaking = isScholarSpeaking || isMaidenSpeaking || (passengersVisible && interacting);

    if (b.passengerBody) {
      b.passengerBody.rotation.x = Math.sin(t * 1.6 + b.bob) * 0.03 + (isSpeaking ? 0.04 : 0);
      b.passengerBody.position.y = interacting ? Math.abs(Math.sin(t * 7.2)) * 0.022 : 0;
    }
    const passengerHead = b.g.userData.passengerHead as THREE.Object3D | undefined;
    if (passengerHead) {
      const idleScan =
        Math.abs(b.targetLookYaw) > 0.05 ? 0 : Math.sin(t * 0.72 + b.bob) * 0.22;
      passengerHead.rotation.y = b.currentLookYaw * 0.65 + idleScan;
      passengerHead.rotation.x =
        isSpeaking
          ? Math.sin(t * 3.4 + b.bob) * 0.06 + 0.03
          : Math.abs(b.targetLookYaw) > 0.05
            ? Math.sin(t * 2.0 + b.bob) * 0.04 + 0.03
            : Math.sin(t * 1.1 + b.bob) * 0.03;
      passengerHead.rotation.z =
        b.role === 'maiden' && (isMaidenSpeaking || interacting)
          ? 0.09 + Math.sin(t * 2.5) * 0.03
          : Math.sin(t * 0.9 + b.bob) * 0.025;
    }

    // 古风配饰动态：布布玉佩微摆 / 一二轻纱披帛飘带拂风 / 折扇团扇轻摇
    if (b.jadePendant) {
      b.jadePendant.rotation.z = Math.sin(t * 2.4 + b.bob) * 0.09 + (isScholarSpeaking ? 0.08 : 0);
      b.jadePendant.rotation.x = -0.05 * b.speedFactor + Math.cos(t * 2.0) * 0.05;
    }
    if (b.piboL && b.piboR) {
      const breeze = 0.08 + 0.1 * b.speedFactor;
      b.piboL.rotation.z = Math.sin(t * 2.8 + b.bob) * breeze;
      b.piboL.rotation.x = 0.06 + Math.cos(t * 2.2 + b.bob) * 0.08;
      b.piboR.rotation.z = -Math.sin(t * 2.8 + b.bob + 0.7) * breeze;
      b.piboR.rotation.x = 0.06 + Math.sin(t * 2.3 + b.bob) * 0.08;
    }
    if (b.fanArm) {
      if (isSpeaking) {
        b.fanArm.rotation.x = -0.78 - Math.sin(t * 4.4) * 0.14;
        b.fanArm.rotation.z =
          (b.role === 'scholar' ? 0.16 : -0.18) + Math.cos(t * 4.4) * 0.12;
      } else {
        b.fanArm.rotation.x = -0.44 - Math.sin(t * 1.7 + b.bob) * 0.08;
        b.fanArm.rotation.z =
          (b.role === 'scholar' ? 0.06 : -0.06) + Math.sin(t * 2.1 + b.bob) * 0.05;
      }
    }
    if (b.passengerMouthW && b.passengerMouthOpen) {
      const talkOpen = isSpeaking && Math.sin(t * 7.5 + b.bob) > -0.15;
      b.passengerMouthOpen.visible = talkOpen;
      b.passengerMouthW.visible = !talkOpen;
    }
    if (b.passengerBlush) {
      const blushBoost = isSpeaking || b.hovered ? 1.24 : 1.0;
      for (const bl of b.passengerBlush) {
        bl.scale.set(blushBoost, blushBoost, 0.3 * blushBoost);
      }
    }

    // 点击/相遇水波纹扩散环
    if (b.interactRippleT >= 0) {
      b.interactRippleT += dt * 0.85;
      if (b.interactRippleT >= 1) {
        b.interactRippleT = -1;
        b.interactRipple.visible = false;
      } else {
        const rk = b.interactRippleT;
        const easeR = 1 - Math.pow(1 - rk, 2);
        b.interactRipple.visible = true;
        b.interactRipple.scale.setScalar(0.65 + easeR * 2.2);
        (b.interactRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rk) * 0.62;
      }
    }

    // 船畔落英花瓣飘舞（阶段 2 常驻微量飘落 + 互动/对诗时成簇绽放）
    if (passengersVisible && Math.random() < dt * (ctx.poemState !== 'cruising' ? 4.2 : 1.35)) {
      ctx.spawnBoatBlossomBurst(bi, 1);
    }
    for (let pi = 0; pi < b.petals.length; pi++) {
      const pt = b.petals[pi];
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife || pt.y < 0.03) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.x += (pt.vx + Math.sin(t * 2.4 + pi) * 0.05) * dt;
      pt.y += pt.vy * dt;
      pt.z += (pt.vz + Math.cos(t * 2.0 + pi) * 0.04) * dt;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      pt.mesh.rotation.x += pt.rotSpd * dt;
      pt.mesh.rotation.z += pt.rotSpd * 0.7 * dt;
      const pk = pt.life / pt.maxLife;
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin(pk * Math.PI) * 0.85;
    }

    const wp = 0.5 + 0.5 * Math.sin(t * 3.8 + b.bob);
    const localWaterOffset = (wy + 0.008 - boatY) / (b.g.scale.y || 1);
    const hullFoam = b.g.userData.hullFoam as THREE.Mesh | undefined;
    if (hullFoam) {
      hullFoam.position.y = localWaterOffset;
      hullFoam.scale.set(0.98 + wp * 0.06 * b.speedFactor, 0.99 + wp * 0.04 * b.speedFactor, 1);
      (hullFoam.material as THREE.MeshBasicMaterial).opacity =
        0.28 + 0.27 * b.speedFactor + wp * 0.2 * b.speedFactor;
    }
    const wake = b.g.userData.wake as THREE.Mesh;
    wake.position.y = localWaterOffset;
    wake.scale.set(
      0.86 + wp * 0.16 * b.speedFactor,
      0.9 + wp * 0.22 * b.speedFactor,
      0.3 + 0.7 * b.speedFactor,
    );
    (wake.material as THREE.MeshBasicMaterial).opacity =
      (0.44 + wp * 0.24) * b.speedFactor;
  }
}
