import * as THREE from 'three';
import type { HeadFaceParts, PlaneParts } from '../../pieces';
import type { EngineCtx } from '../types';

export function updateStage0RunStory(ctx: EngineCtx, dt: number, t: number): void {
  // 阶段 0 专属彩蛋：内岸蓝头巾布布顺时针晨跑 + 外岸高树偷蜜一二爬上爬下被蜜蜂追着逆时针狂奔（自动绕开桥墩与树木）
  const s0 = ctx.world.stage0RunEgg;
  if (!s0) return;
  if (ctx.maxDoneStage >= 1) {
    s0.group.visible = false;
    ctx.stage0Bubbles.bubu.visible = false;
    ctx.stage0Bubbles.yier.visible = false;
    ctx.stage0Bubbles.bubu.root.style.opacity = '0';
    ctx.stage0Bubbles.yier.root.style.opacity = '0';
    return;
  }
  s0.group.visible = true;
  const st = ctx.stage0RunState;

  const bridgeProximity = (th: number) => {
    let best = 0;
    for (let q = 0; q < 4; q++) {
      const ba = (q * Math.PI) / 2;
      let da = ((th - ba + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (da < -Math.PI) da += Math.PI * 2;
      const w = Math.exp(-Math.pow(da / 0.12, 2));
      if (w > best) best = w;
    }
    return best;
  };

  const bubuTrackXZ = (th: number): [number, number] => {
    // 内岸沿 moatInnerR - 0.68 跑，遇四座石桥墩平滑向内绕行至 r≈13.55（同时高于爱心树 13.30 外沿）
    const baseR = ctx.world.moatInnerR(th) - 0.68;
    const detour = bridgeProximity(th) * 1.15;
    const r = baseR - detour;
    return [Math.cos(th) * r, Math.sin(th) * r];
  };

  const yierTrackXZ = (th: number): [number, number] => {
    // 外岸紧贴草坪内沿 moatOuterR + 0.85 跑（避开 +1.35 灌木与 +1.55 树林），遇桥墩绕到桥外空道 r≈22.9
    const baseR = ctx.world.moatOuterR(th) + 0.85;
    const detour = bridgeProximity(th) * 2.15;
    const r = baseR + detour;
    return [Math.cos(th) * r, Math.sin(th) * r];
  };

  // A) 布布沿护城河内岸顺时针晨跑（约 90 秒一圈，加入前倾、摆肩扭腰、抬腿蹬地与腾空弹跳增强跑动感）
  st.bubuTh = (st.bubuTh + dt * 0.070) % (Math.PI * 2);
  const [bx, bz] = bubuTrackXZ(st.bubuTh);
  const [bxNext, bzNext] = bubuTrackXZ(st.bubuTh + 0.015);
  const bStride = t * 8.6;
  const bSwing = Math.sin(bStride);
  const bBounce = Math.abs(bSwing);
  s0.bubu.position.set(bx, -0.63 + bBounce * 0.105, bz);
  s0.bubu.rotation.y = Math.atan2(bxNext - bx, bzNext - bz);
  const bPt = s0.bubu.userData.parts as PlaneParts | undefined;
  if (bPt) {
    bPt.animRoot.rotation.x = 0.24 + bBounce * 0.08;
    bPt.animRoot.rotation.y = bSwing * 0.24;
    bPt.animRoot.rotation.z = bSwing * 0.14;
    const bSy = 0.94 + bBounce * 0.11;
    const bSx = 1 / Math.sqrt(bSy);
    bPt.animRoot.scale.set(bSx, bSy, bSx);
    bPt.leftArm.rotation.x = bSwing * 1.28 - 0.18;
    bPt.rightArm.rotation.x = -bSwing * 1.28 - 0.18;
    bPt.leftArm.rotation.z = 0.18;
    bPt.rightArm.rotation.z = -0.18;
    bPt.leftFoot.rotation.x = -bSwing * 1.35;
    bPt.rightFoot.rotation.x = bSwing * 1.35;
    bPt.headPivot.rotation.x = -0.08 + bBounce * 0.07;
    bPt.headPivot.rotation.y =
      t < st.bubuChatUntil && st.bubuChatUntil - t > 1.4 && ctx.stage0Bubbles.bubu.text.textContent?.includes('晨练')
        ? 0.48
        : -bSwing * 0.12;
  }
  if (t >= st.nextBubuShoutAt && t > st.bubuChatUntil) {
    st.nextBubuShoutAt = t + 9.0;
    ctx.stage0Bubbles.bubu.text.textContent = '一二一~';
    st.bubuChatUntil = t + 2.4;
  }

  // B) 一二空手走到树下 -> 面朝树干爬上树 -> 偷蜂蜜 -> 爬下树 -> 被 5 只蜜蜂追赶沿外岸逆时针跑（约 90 秒一圈）
  st.yierPhaseT += dt;
  const yPt = s0.yier.userData.parts as PlaneParts | undefined;
  const yFp = yPt?.headMesh.userData.faceParts as HeadFaceParts | undefined;

  if (st.yierPhase === 'climb') {
    const p = Math.min(1, st.yierPhaseT / 4.2);
    const climbFrac = p < 0.16 ? 0 : (p - 0.16) / 0.84;
    s0.honeyPot.visible = false;
    s0.sweatDrops.forEach((sd) => { sd.visible = false; });
    const cy = THREE.MathUtils.lerp(-0.66, s0.treeClimbTop.y, climbFrac);
    s0.yier.position.set(
      THREE.MathUtils.lerp(s0.treeClimbBase.x, s0.treeClimbTop.x, climbFrac),
      cy,
      THREE.MathUtils.lerp(s0.treeClimbBase.z, s0.treeClimbTop.z, climbFrac),
    );
    s0.yier.lookAt(s0.treeTrunkWorld.x, cy, s0.treeTrunkWorld.z);
    if (yPt) {
      if (p < 0.16) {
        yPt.animRoot.rotation.set(0, 0, 0);
        yPt.animRoot.scale.set(1, 1, 1);
        yPt.leftArm.rotation.x = 0;
        yPt.rightArm.rotation.x = 0;
        yPt.leftFoot.rotation.x = 0;
        yPt.rightFoot.rotation.x = 0;
        yPt.headPivot.rotation.x = -0.35;
        yPt.headPivot.rotation.y = 0;
      } else {
        const cl = Math.sin(t * 7.0);
        yPt.animRoot.rotation.x = 0.04;
        yPt.leftArm.rotation.x = -1.1 + cl * 0.42;
        yPt.rightArm.rotation.x = -1.1 - cl * 0.42;
        yPt.leftFoot.rotation.x = -cl * 0.45;
        yPt.rightFoot.rotation.x = cl * 0.45;
        yPt.headPivot.rotation.x = -0.28;
        yPt.headPivot.rotation.y = 0;
      }
    }
    if (yFp) { yFp.mouthW.visible = true; yFp.mouthOpen.visible = false; }
    s0.bees.forEach((bee, bi) => {
      bee.g.visible = true;
      bee.g.scale.setScalar(1);
      const ba = t * 3.0 + bee.phase;
      bee.g.position.set(
        s0.hiveWorldPos.x + Math.cos(ba) * 0.24,
        s0.hiveWorldPos.y + Math.sin(ba * 1.4 + bi) * 0.12,
        s0.hiveWorldPos.z + Math.sin(ba) * 0.24,
      );
      bee.g.rotation.y = -ba;
      bee.lw.rotation.z = Math.sin(t * 34 + bi) * 0.55;
      bee.rw.rotation.z = -Math.sin(t * 34 + bi) * 0.55;
    });
    if (p >= 1) {
      st.yierPhase = 'steal';
      st.yierPhaseT = 0;
    }
  } else if (st.yierPhase === 'steal') {
    s0.honeyPot.visible = true;
    s0.sweatDrops.forEach((sd) => { sd.visible = false; });
    s0.yier.position.copy(s0.treeClimbTop);
    s0.yier.lookAt(s0.treeTrunkWorld.x, s0.treeClimbTop.y, s0.treeTrunkWorld.z);
    if (yPt) {
      yPt.animRoot.rotation.x = 0;
      yPt.leftArm.rotation.x = -0.82;
      yPt.rightArm.rotation.x = -0.82;
      yPt.leftFoot.rotation.x = 0;
      yPt.rightFoot.rotation.x = 0;
      yPt.headPivot.rotation.x = 0.08 * Math.sin(t * 7);
    }
    if (yFp) { yFp.mouthW.visible = false; yFp.mouthOpen.visible = true; }
    s0.bees.forEach((bee, bi) => {
      bee.g.visible = true;
      bee.g.scale.setScalar(1);
      const ba = t * 6.0 + bee.phase;
      bee.g.position.set(
        s0.yier.position.x + Math.cos(ba) * 0.30,
        s0.yier.position.y + 0.26 + Math.sin(ba * 2.0) * 0.14,
        s0.yier.position.z + Math.sin(ba) * 0.30,
      );
      bee.g.rotation.y = -ba;
      bee.lw.rotation.z = Math.sin(t * 40 + bi) * 0.65;
      bee.rw.rotation.z = -Math.sin(t * 40 + bi) * 0.65;
    });
    if (st.yierPhaseT >= 1.5) {
      st.yierPhase = 'climbDown';
      st.yierPhaseT = 0;
    }
  } else if (st.yierPhase === 'climbDown') {
    const p = Math.min(1, st.yierPhaseT / 2.3);
    const [runStartX, runStartZ] = yierTrackXZ(s0.treeAng);
    const curX = p < 0.72
      ? THREE.MathUtils.lerp(s0.treeClimbTop.x, s0.treeClimbBase.x, p / 0.72)
      : THREE.MathUtils.lerp(s0.treeClimbBase.x, runStartX, (p - 0.72) / 0.28);
    const curZ = p < 0.72
      ? THREE.MathUtils.lerp(s0.treeClimbTop.z, s0.treeClimbBase.z, p / 0.72)
      : THREE.MathUtils.lerp(s0.treeClimbBase.z, runStartZ, (p - 0.72) / 0.28);
    const curY = p < 0.72
      ? THREE.MathUtils.lerp(s0.treeClimbTop.y, -0.66, p / 0.72)
      : -0.66 + Math.abs(Math.sin(t * 8.5)) * 0.045;
    s0.honeyPot.visible = true;
    s0.yier.position.set(curX, curY, curZ);
    if (p < 0.72) {
      s0.yier.lookAt(s0.treeTrunkWorld.x, curY, s0.treeTrunkWorld.z);
    } else {
      const [nx, nz] = yierTrackXZ(s0.treeAng - 0.02);
      s0.yier.rotation.y = Math.atan2(nx - runStartX, nz - runStartZ);
    }
    if (yPt) {
      const dn = Math.sin(t * 8.5);
      yPt.animRoot.rotation.x = p < 0.72 ? -0.04 : 0.12;
      yPt.leftArm.rotation.x = -0.82;
      yPt.rightArm.rotation.x = -0.82;
      yPt.leftFoot.rotation.x = dn * 0.65;
      yPt.rightFoot.rotation.x = -dn * 0.65;
      yPt.headPivot.rotation.x = p < 0.72 ? -0.2 : 0;
    }
    if (yFp) { yFp.mouthW.visible = false; yFp.mouthOpen.visible = true; }
    s0.sweatDrops.forEach((sd, si) => {
      sd.visible = true;
      const pulse = (t * 2.5 + si * 0.35) % 1;
      sd.scale.setScalar(0.65 + Math.sin(pulse * Math.PI) * 0.6);
    });
    s0.bees.forEach((bee, bi) => {
      bee.g.visible = true;
      bee.g.scale.setScalar(1);
      const ba = t * 6.5 + bee.phase;
      bee.g.position.set(
        curX + Math.cos(ba) * 0.32,
        curY + 0.42 + Math.sin(ba * 2.0 + bi) * 0.15,
        curZ + Math.sin(ba) * 0.32,
      );
      bee.g.rotation.y = -ba;
      bee.lw.rotation.z = Math.sin(t * 44 + bi) * 0.7;
      bee.rw.rotation.z = -Math.sin(t * 44 + bi) * 0.7;
    });
    if (p >= 1) {
      st.yierPhase = 'run';
      st.yierPhaseT = 0;
      st.yierTh = s0.treeAng;
      st.yierRunSpan = 0;
    }
  } else {
    const dTh = dt * 0.0766;
    st.yierTh -= dTh;
    st.yierRunSpan += dTh;
    const runFrac = st.yierRunSpan / (Math.PI * 2);
    const beeDropFracs = [0.42, 0.56, 0.68, 0.78, 0.86];
    const chased = runFrac < 0.88;
    const [yx, yz] = yierTrackXZ(st.yierTh);
    const [yxNext, yzNext] = yierTrackXZ(st.yierTh - 0.015);
    const ydx = yxNext - yx;
    const ydz = yzNext - yz;
    const yLen = Math.hypot(ydx, ydz) || 1;
    const ynx = ydx / yLen;
    const ynz = ydz / yLen;
    const yStride = t * (chased ? 12.2 : 8.2);
    const ySwing = Math.sin(yStride);
    const yBounce = Math.abs(ySwing);
    s0.honeyPot.visible = chased;
    if (chased) {
      s0.honeyPot.position.set(ySwing * 0.018, 0.23 + yBounce * 0.025, 0.255);
      s0.honeyPot.rotation.z = ySwing * 0.16;
    } else {
      s0.honeyPot.position.set(0, 0.23, 0.255);
      s0.honeyPot.rotation.z = 0;
    }
    s0.yier.position.set(yx, -0.66 + yBounce * (chased ? 0.125 : 0.085), yz);
    s0.yier.rotation.y = Math.atan2(ynx, ynz);
    if (yPt) {
      yPt.animRoot.rotation.x = chased ? 0.28 + yBounce * 0.09 : 0.20 + yBounce * 0.06;
      yPt.animRoot.rotation.y = ySwing * (chased ? 0.22 : 0.20);
      yPt.animRoot.rotation.z = ySwing * (chased ? 0.19 : 0.13);
      const ySy = 0.92 + yBounce * 0.14;
      const ySx = 1 / Math.sqrt(ySy);
      yPt.animRoot.scale.set(ySx, ySy, ySx);
      if (chased) {
        yPt.leftArm.rotation.x = -0.96 + yBounce * 0.16;
        yPt.rightArm.rotation.x = -0.96 + yBounce * 0.16;
        yPt.leftArm.rotation.z = -0.22;
        yPt.rightArm.rotation.z = 0.22;
      } else {
        yPt.leftArm.rotation.x = ySwing * 1.18 - 0.14;
        yPt.rightArm.rotation.x = -ySwing * 1.18 - 0.14;
        yPt.leftArm.rotation.z = 0.16;
        yPt.rightArm.rotation.z = -0.16;
      }
      yPt.leftFoot.rotation.x = -ySwing * (chased ? 1.55 : 1.22);
      yPt.rightFoot.rotation.x = ySwing * (chased ? 1.55 : 1.22);
      const glanceCycle = (t * 0.42) % 1;
      const glanceDir = Math.floor(t * 0.42) % 2 === 0 ? 1 : -1;
      const glanceAmt = glanceCycle > 0.65 && glanceCycle < 0.90
        ? Math.sin(((glanceCycle - 0.65) / 0.25) * Math.PI) * 0.78 * glanceDir
        : Math.sin(t * 3.8) * 0.16;
      yPt.headPivot.rotation.x = chased ? 0.06 + yBounce * 0.07 : -0.06 + yBounce * 0.06;
      yPt.headPivot.rotation.y = chased ? glanceAmt : -ySwing * 0.10;
    }
    if (yFp) {
      yFp.mouthW.visible = !chased;
      yFp.mouthOpen.visible = chased;
    }
    s0.sweatDrops.forEach((sd, si) => {
      sd.visible = chased;
      if (chased) {
        const pulse = (t * 2.5 + si * 0.35) % 1;
        sd.scale.setScalar(0.65 + Math.sin(pulse * Math.PI) * 0.6);
      }
    });
    s0.bees.forEach((bee, bi) => {
      const dropStart = beeDropFracs[bi] ?? 0.86;
      const peelDur = 0.055;
      if (runFrac >= dropStart + peelDur) {
        bee.g.visible = false;
        return;
      }
      bee.g.visible = true;
      const peelT = runFrac > dropStart ? (runFrac - dropStart) / peelDur : 0;
      const lag = 0.42 + (bi % 3) * 0.16 + peelT * 1.65;
      const side = (bi - 2) * 0.09 + peelT * (bi % 2 === 0 ? 0.65 : -0.65);
      const liftY = peelT * 1.25;
      bee.g.scale.setScalar(Math.max(0.05, 1 - peelT * 0.95));
      bee.g.position.set(
        yx - ynx * lag + -ynz * side + Math.sin(t * 7 + bi) * 0.07,
        -0.14 + liftY + Math.sin(t * 9 + bi * 1.3) * 0.14,
        yz - ynz * lag + ynx * side + Math.cos(t * 6.5 + bi) * 0.07,
      );
      bee.g.rotation.y = Math.atan2(ynx, ynz) + peelT * 1.4;
      bee.lw.rotation.z = Math.sin(t * 44 + bi) * 0.72;
      bee.rw.rotation.z = -Math.sin(t * 44 + bi) * 0.72;
    });

    let dAng = ((st.bubuTh - st.yierTh + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (dAng < -Math.PI) dAng += Math.PI * 2;
    if (Math.abs(dAng) < 0.26 && t - st.lastEncounterAt > 25) {
      st.lastEncounterAt = t;
      ctx.stage0Bubbles.bubu.text.textContent = '一二宝，你也在晨练啊~';
      st.bubuChatUntil = t + 3.8;
      st.yierChatDelayAt = t + 0.55;
    }
    if (st.yierChatDelayAt > 0 && t >= st.yierChatDelayAt) {
      st.yierChatDelayAt = -1;
      ctx.stage0Bubbles.yier.text.textContent = '蜂蜜好好吃~';
      st.yierChatUntil = t + 3.6;
    }
    if (st.yierRunSpan >= Math.PI * 2) {
      st.yierPhase = 'climb';
      st.yierPhaseT = 0;
    }
  }

  ctx.stage0Bubbles.bubu.visible = t < st.bubuChatUntil;
  ctx.stage0Bubbles.yier.visible = t < st.yierChatUntil;
}

export function updateStage1FishStory(ctx: EngineCtx, dt: number, t: number): void {
  const s1 = ctx.world.stage1FishEgg;
  if (!s1) return;
  const showS1 = ctx.maxDoneStage === 1;
  s1.group.visible = showS1;
  if (!showS1 && ctx.stage1YierBubble) {
    ctx.stage1YierBubble.visible = false;
  }
  if (!showS1 || ctx.paused) return;

  // A) 布布河边钓鱼（约 40 秒一次咬钩：普通彩鱼拉进木桶；35% 概率出现超大河王鱼直接把布布拉进河里，湿漉漉爬上岸站立 7.5 秒抖水后再坐下继续钓）
  const fSt = ctx.stage1FishState;
  fSt.cycleT += dt;
  const cycleDur = fSt.catchKind === 'giant' ? 43.5 : 40.0;
  if (fSt.cycleT >= cycleDur) {
    fSt.cycleT = 0;
    const rr = Math.random();
    fSt.catchKind = rr < 0.10 ? 'boot' : rr < 0.40 ? 'giant' : 'normal';
    const palette = [0xf97316, 0xfacc15, 0x0ea5e9, 0xec4899];
    fSt.fishColorHex = palette[Math.floor(Math.random() * palette.length)];
    s1.caughtFishBodyMat.color.setHex(fSt.fishColorHex);
  }
  const fc = fSt.cycleT;
  const bfPt = s1.bubu.userData.parts as PlaneParts | undefined;
  const bfFp = bfPt?.headMesh.userData.faceParts as HeadFaceParts | undefined;
  let rodPitch = Math.sin(t * 1.4) * 0.035;
  let showLine = true;
  const tipWorld = new THREE.Vector3(0, 0.78, 2.22);
  const lineTarget = s1.waterSpot.clone();
  const resetSeatedBubu = () => {
    s1.bubu.position.copy(s1.bubuSeatPos);
    s1.bubu.rotation.set(0, s1.bubuFaceYaw, 0);
    s1.rodPivot.visible = true;
    s1.wetDrops.forEach((wd) => { wd.visible = false; });
    if (bfPt) {
      bfPt.animRoot.rotation.set(0.05, 0, 0);
      bfPt.leftFoot.rotation.x = -1.05;
      bfPt.rightFoot.rotation.x = -1.05;
      bfPt.leftArm.rotation.set(-0.88, 0, 0);
      bfPt.rightArm.rotation.set(-0.88, 0, 0);
    }
    if (bfFp) { bfFp.mouthW.visible = true; bfFp.mouthOpen.visible = false; }
  };

  if (fc < 26.5) {
    resetSeatedBubu();
    s1.bobber.visible = true;
    s1.caughtFish.visible = false;
    s1.giantFish.visible = false;
    s1.oldBoot.visible = false;
    s1.bobber.position.set(
      s1.waterSpot.x,
      s1.waterSpot.y + Math.sin(t * 2.6) * 0.018,
      s1.waterSpot.z,
    );
    lineTarget.copy(s1.bobber.position);
    const rp = (t * 0.5) % 1;
    s1.bubuRipple.scale.setScalar(0.7 + rp * 1.8);
    (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.42;
    if (bfPt) {
      bfPt.animRoot.rotation.x = 0.05 + Math.sin(t * 1.1) * 0.025;
      bfPt.headPivot.rotation.x = 0.12;
      bfPt.headPivot.rotation.y = Math.sin(t * 0.55) * 0.16;
    }
  } else if (fc < 29.0) {
    resetSeatedBubu();
    const nibble = Math.sin((fc - 26.5) * ((fSt.catchKind === 'giant') ? 24 : 18));
    rodPitch = (fSt.catchKind === 'giant') ? 0.18 + nibble * 0.14 : -0.06 + nibble * 0.08;
    s1.bobber.visible = true;
    s1.caughtFish.visible = false;
    s1.giantFish.visible = false;
    s1.oldBoot.visible = false;
    s1.bobber.position.set(
      s1.waterSpot.x + Math.sin(t * 16) * ((fSt.catchKind === 'giant') ? 0.11 : 0.05),
      s1.waterSpot.y - ((fSt.catchKind === 'giant') ? 0.065 : 0.035) + Math.abs(nibble) * 0.04,
      s1.waterSpot.z + Math.cos(t * 14) * ((fSt.catchKind === 'giant') ? 0.11 : 0.05),
    );
    lineTarget.copy(s1.bobber.position);
    const rp = ((fc - 26.5) * 2.4) % 1;
    s1.bubuRipple.scale.setScalar(0.9 + rp * ((fSt.catchKind === 'giant') ? 4.4 : 3.0));
    (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.85;
    if (bfPt) {
      bfPt.animRoot.rotation.x = (fSt.catchKind === 'giant') ? 0.22 + nibble * 0.1 : -0.06 + nibble * 0.06;
      bfPt.headPivot.rotation.x = 0.06;
    }
  } else if (fSt.catchKind === 'boot') {
    resetSeatedBubu();
    s1.caughtFish.visible = false;
    s1.giantFish.visible = false;
    const handSpot = new THREE.Vector3(
      s1.bubuSeatPos.x + Math.sin(s1.bubuFaceYaw) * 0.44,
      s1.bubuSeatPos.y + 0.34,
      s1.bubuSeatPos.z + Math.cos(s1.bubuFaceYaw) * 0.44,
    );
    if (fc < 30.8) {
      const p = (fc - 29.0) / 1.8;
      const ease = 1 - Math.pow(1 - p, 2);
      rodPitch = -0.52 * Math.sin(Math.min(1, p * 1.25) * Math.PI * 0.5);
      s1.bobber.visible = false;
      s1.oldBoot.visible = true;
      const bx = THREE.MathUtils.lerp(s1.waterSpot.x, handSpot.x, ease);
      const bz = THREE.MathUtils.lerp(s1.waterSpot.z, handSpot.z, ease);
      const by = THREE.MathUtils.lerp(s1.waterSpot.y, handSpot.y, ease) + Math.sin(p * Math.PI) * 0.95;
      s1.oldBoot.position.set(bx, by, bz);
      s1.oldBoot.rotation.set(p * 4.2, s1.bubuFaceYaw + p * 2.5, Math.sin(p * Math.PI) * 0.6);
      lineTarget.set(bx, by + 0.08, bz);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 * (1 - p * 1.5));
    } else if (fc < 32.8) {
      const p = (fc - 30.8) / 2.0;
      showLine = false;
      s1.bobber.visible = false;
      s1.oldBoot.visible = true;
      s1.oldBoot.position.copy(handSpot);
      s1.oldBoot.rotation.set(0.25, s1.bubuFaceYaw + 0.6, 0.15);
      rodPitch = -0.32;
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = 0;
      if (bfPt) {
        bfPt.headPivot.rotation.x = 0.22;
        bfPt.headPivot.rotation.y = Math.sin(p * Math.PI * 4) * 0.34;
      }
    } else if (fc < 34.4) {
      const p = (fc - 32.8) / 1.6;
      showLine = false;
      s1.bobber.visible = false;
      s1.oldBoot.visible = p < 0.94;
      const bx = THREE.MathUtils.lerp(handSpot.x, s1.waterSpot.x + 0.35, p);
      const bz = THREE.MathUtils.lerp(handSpot.z, s1.waterSpot.z + 0.35, p);
      const by = THREE.MathUtils.lerp(handSpot.y, s1.waterSpot.y - 0.12, p) + Math.sin(p * Math.PI) * 0.85;
      s1.oldBoot.position.set(bx, by, bz);
      s1.oldBoot.rotation.set(p * 6.5, s1.bubuFaceYaw, p * 4.0);
      if (bfPt) {
        bfPt.leftArm.rotation.x = -1.6 + p * 1.2;
        bfPt.animRoot.rotation.x = 0.16 * Math.sin(p * Math.PI);
      }
      if (p > 0.75) {
        const sp = (p - 0.75) / 0.25;
        s1.bubuRipple.scale.setScalar(0.9 + sp * 3.8);
        (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - sp) * 0.85;
      } else {
        (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = 0;
      }
    } else if (fc < 36.2) {
      const p = (fc - 34.4) / 1.8;
      rodPitch = THREE.MathUtils.lerp(-0.3, 0.0, p);
      s1.oldBoot.visible = false;
      s1.bobber.visible = true;
      s1.bobber.position.set(
        THREE.MathUtils.lerp(handSpot.x, s1.waterSpot.x, p),
        THREE.MathUtils.lerp(handSpot.y, s1.waterSpot.y, p) + Math.sin(p * Math.PI) * 0.5,
        THREE.MathUtils.lerp(handSpot.z, s1.waterSpot.z, p),
      );
      lineTarget.copy(s1.bobber.position);
    } else {
      s1.oldBoot.visible = false;
      s1.bobber.visible = true;
      s1.bobber.position.set(s1.waterSpot.x, s1.waterSpot.y + Math.sin(t * 2.6) * 0.018, s1.waterSpot.z);
      lineTarget.copy(s1.bobber.position);
      const rp = (t * 0.5) % 1;
      s1.bubuRipple.scale.setScalar(0.7 + rp * 1.8);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.42;
    }
  } else if (fSt.catchKind === 'normal') {
    resetSeatedBubu();
    s1.giantFish.visible = false;
    s1.oldBoot.visible = false;
    if (fc < 31.2) {
      const p = (fc - 29.0) / 2.2;
      const ease = 1 - Math.pow(1 - p, 2);
      rodPitch = -0.58 * Math.sin(Math.min(1, p * 1.3) * Math.PI * 0.5);
      s1.bobber.visible = false;
      s1.caughtFish.visible = true;
      const fx = THREE.MathUtils.lerp(s1.waterSpot.x, s1.bucketPos.x, ease);
      const fz = THREE.MathUtils.lerp(s1.waterSpot.z, s1.bucketPos.z, ease);
      const fy = THREE.MathUtils.lerp(s1.waterSpot.y, s1.bucketPos.y + 0.14, ease) + Math.sin(p * Math.PI) * 1.35;
      s1.caughtFish.position.set(fx, fy, fz);
      s1.caughtFish.rotation.set(Math.sin(t * 22) * 0.5, t * 4.5, Math.cos(t * 20) * 0.45);
      lineTarget.set(fx, fy, fz);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 * (1 - p * 1.5));
      s1.bubuRipple.scale.setScalar(1.2 + p * 3.6);
      if (bfPt) {
        bfPt.animRoot.rotation.x = -0.18 * Math.sin(p * Math.PI);
        bfPt.headPivot.rotation.x = -0.15 * Math.sin(p * Math.PI);
      }
    } else if (fc < 33.4) {
      const p = (fc - 31.2) / 2.2;
      rodPitch = THREE.MathUtils.lerp(-0.55, -0.2, p);
      s1.bobber.visible = false;
      s1.caughtFish.visible = false;
      lineTarget.copy(s1.bucketPos).setY(s1.bucketPos.y + 0.12);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = 0;
      if (bfPt) {
        bfPt.headPivot.rotation.x = Math.sin(p * Math.PI * 2) * 0.14;
      }
    } else if (fc < 35.6) {
      const p = (fc - 33.4) / 2.2;
      s1.bobber.visible = true;
      s1.caughtFish.visible = false;
      if (p < 0.28) {
        const w = p / 0.28;
        rodPitch = THREE.MathUtils.lerp(-0.2, -0.82, w);
        s1.bobber.position.set(
          THREE.MathUtils.lerp(s1.bucketPos.x, s1.bubuSeatPos.x, w),
          s1.bubuSeatPos.y + 0.55 + w * 0.45,
          THREE.MathUtils.lerp(s1.bucketPos.z, s1.bubuSeatPos.z - 0.18, w),
        );
      } else {
        const f = (p - 0.28) / 0.72;
        const easeF = 1 - Math.pow(1 - f, 2.1);
        rodPitch = f < 0.35
          ? THREE.MathUtils.lerp(-0.82, 0.16, f / 0.35)
          : THREE.MathUtils.lerp(0.16, 0.0, (f - 0.35) / 0.65);
        s1.bobber.position.set(
          THREE.MathUtils.lerp(s1.bubuSeatPos.x, s1.waterSpot.x, easeF),
          THREE.MathUtils.lerp(s1.bubuSeatPos.y + 0.95, s1.waterSpot.y, easeF) + Math.sin(f * Math.PI) * 0.92,
          THREE.MathUtils.lerp(s1.bubuSeatPos.z - 0.18, s1.waterSpot.z, easeF),
        );
        if (f > 0.85) {
          const sp = (f - 0.85) / 0.15;
          s1.bubuRipple.scale.setScalar(0.6 + sp * 2.2);
          (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - sp) * 0.75;
        }
      }
      lineTarget.copy(s1.bobber.position);
    } else {
      s1.bobber.visible = true;
      s1.caughtFish.visible = false;
      s1.bobber.position.set(s1.waterSpot.x, s1.waterSpot.y + Math.sin(t * 2.6) * 0.018, s1.waterSpot.z);
      lineTarget.copy(s1.bobber.position);
      const rp = (t * 0.5) % 1;
      s1.bubuRipple.scale.setScalar(0.7 + rp * 1.8);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.42;
    }
  } else {
    s1.caughtFish.visible = false;
    s1.oldBoot.visible = false;
    s1.bobber.visible = false;
    if (fc < 30.8) {
      const p = (fc - 29.0) / 1.8;
      resetSeatedBubu();
      s1.giantFish.visible = true;
      s1.giantFish.position.set(
        s1.waterSpot.x + Math.sin(t * 14) * 0.14,
        s1.waterSpot.y + 0.18 + Math.sin(p * Math.PI) * 0.35,
        s1.waterSpot.z + 0.25 + p * 0.35,
      );
      s1.giantFish.rotation.set(-0.35, s1.bubuFaceYaw + Math.sin(t * 16) * 0.4, Math.sin(t * 18) * 0.25);
      rodPitch = 0.48 + Math.sin(t * 18) * 0.12;
      lineTarget.copy(s1.giantFish.position);
      const rp = (t * 2.6) % 1;
      s1.bubuRipple.scale.setScalar(1.4 + rp * 5.2);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.9;
      if (bfPt) {
        bfPt.animRoot.rotation.x = 0.38 + p * 0.22;
        bfPt.headPivot.rotation.x = -0.1;
      }
      if (bfFp) { bfFp.mouthW.visible = false; bfFp.mouthOpen.visible = true; }
    } else if (fc < 32.0) {
      const p = (fc - 30.8) / 1.2;
      showLine = false;
      s1.rodPivot.visible = false;
      s1.giantFish.visible = p < 0.7;
      s1.giantFish.position.set(
        s1.waterSpot.x + 0.25 * p,
        s1.waterSpot.y + 0.2 * (1 - p) - 0.35 * p,
        s1.waterSpot.z + 0.65 + p * 0.9,
      );
      s1.bubu.position.set(
        THREE.MathUtils.lerp(s1.bubuSeatPos.x, s1.waterSpot.x, p),
        THREE.MathUtils.lerp(s1.bubuSeatPos.y, s1.waterSpot.y - 0.18, p) + Math.sin(p * Math.PI) * 0.65,
        THREE.MathUtils.lerp(s1.bubuSeatPos.z, s1.waterSpot.z, p),
      );
      s1.bubu.rotation.set(p * 0.7, s1.bubuFaceYaw, Math.sin(p * Math.PI) * 0.3);
      s1.bubuRipple.scale.setScalar(1.8 + p * 5.8);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - p * 0.6) * 0.92;
      if (bfPt) {
        bfPt.leftArm.rotation.x = -2.1 + Math.sin(t * 22) * 0.5;
        bfPt.rightArm.rotation.x = -2.1 - Math.sin(t * 22) * 0.5;
        bfPt.leftFoot.rotation.x = Math.sin(t * 22) * 0.7;
        bfPt.rightFoot.rotation.x = -Math.sin(t * 22) * 0.7;
      }
      if (bfFp) { bfFp.mouthW.visible = false; bfFp.mouthOpen.visible = true; }
    } else if (fc < 33.4) {
      showLine = false;
      s1.rodPivot.visible = false;
      s1.giantFish.visible = false;
      s1.bubu.position.set(
        s1.waterSpot.x + Math.sin(t * 9) * 0.08,
        s1.waterSpot.y - 0.16 + Math.sin(t * 14) * 0.05,
        s1.waterSpot.z + Math.cos(t * 8) * 0.08,
      );
      s1.bubu.rotation.set(0, s1.bubuFaceYaw + Math.PI, Math.sin(t * 14) * 0.18);
      const rp = (t * 2.2) % 1;
      s1.bubuRipple.scale.setScalar(1.5 + rp * 4.5);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.85;
      if (bfPt) {
        bfPt.animRoot.rotation.set(0, 0, 0);
        bfPt.leftArm.rotation.x = -1.6 + Math.sin(t * 20) * 0.85;
        bfPt.rightArm.rotation.x = -1.6 - Math.sin(t * 20) * 0.85;
        bfPt.leftFoot.rotation.x = Math.sin(t * 20) * 0.9;
        bfPt.rightFoot.rotation.x = -Math.sin(t * 20) * 0.9;
      }
      if (bfFp) { bfFp.mouthW.visible = false; bfFp.mouthOpen.visible = true; }
    } else if (fc < 35.0) {
      const p = (fc - 33.4) / 1.6;
      showLine = false;
      s1.rodPivot.visible = false;
      s1.giantFish.visible = false;
      s1.bubu.position.set(
        THREE.MathUtils.lerp(s1.waterSpot.x, s1.bubuBankStandPos.x, p),
        THREE.MathUtils.lerp(s1.waterSpot.y - 0.15, s1.bubuBankStandPos.y, p) + Math.sin(p * Math.PI) * 0.25,
        THREE.MathUtils.lerp(s1.waterSpot.z, s1.bubuBankStandPos.z, p),
      );
      s1.bubu.rotation.set(0, s1.bubuFaceYaw + Math.PI * (1 - p), 0);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 * (1 - p));
      if (bfPt) {
        bfPt.animRoot.rotation.set(0.15, 0, 0);
        bfPt.leftArm.rotation.x = Math.sin(t * 12) * 0.7;
        bfPt.rightArm.rotation.x = -Math.sin(t * 12) * 0.7;
        bfPt.leftFoot.rotation.x = -Math.sin(t * 12) * 0.7;
        bfPt.rightFoot.rotation.x = Math.sin(t * 12) * 0.7;
      }
      s1.wetDrops.forEach((wd, wi) => {
        wd.visible = true;
        const dp = (t * 2.4 + wi * 0.19) % 1;
        const ang = wi * 1.05;
        wd.position.set(Math.cos(ang) * 0.24, 0.42 - dp * 0.42, Math.sin(ang) * 0.24);
      });
    } else if (fc < 42.5) {
      const standT = fc - 35.0;
      showLine = false;
      s1.rodPivot.visible = false;
      s1.giantFish.visible = false;
      s1.bubu.position.copy(s1.bubuBankStandPos);
      s1.bubu.rotation.set(0, s1.bubuFaceYaw, 0);
      (s1.bubuRipple.material as THREE.MeshBasicMaterial).opacity = 0;
      const shakeBurst = (standT > 1.2 && standT < 2.2) || (standT > 4.4 && standT < 5.4);
      if (bfPt) {
        bfPt.animRoot.rotation.set(
          0.06,
          shakeBurst ? Math.sin(t * 34) * 0.38 : 0,
          shakeBurst ? Math.sin(t * 34) * 0.16 : 0,
        );
        bfPt.leftArm.rotation.set(0.08, 0, shakeBurst ? 0.55 : 0.22);
        bfPt.rightArm.rotation.set(0.08, 0, shakeBurst ? -0.55 : -0.22);
        bfPt.leftFoot.rotation.x = 0;
        bfPt.rightFoot.rotation.x = 0;
        bfPt.headPivot.rotation.x = shakeBurst ? 0 : 0.14;
        bfPt.headPivot.rotation.y = shakeBurst ? Math.sin(t * 38) * 0.45 : Math.sin(t * 1.2) * 0.22;
      }
      if (bfFp) { bfFp.mouthW.visible = true; bfFp.mouthOpen.visible = false; }
      s1.wetDrops.forEach((wd, wi) => {
        wd.visible = standT < 6.6;
        const dp = (t * (shakeBurst ? 3.8 : 1.9) + wi * 0.18) % 1;
        const ang = wi * 1.05 + (shakeBurst ? t * 4 : 0);
        const rad = shakeBurst ? 0.24 + dp * 0.32 : 0.24;
        wd.position.set(Math.cos(ang) * rad, 0.44 - dp * 0.44, Math.sin(ang) * rad);
      });
    } else {
      const p = (fc - 42.5) / 1.0;
      s1.giantFish.visible = false;
      s1.wetDrops.forEach((wd) => { wd.visible = false; });
      s1.bubu.position.lerpVectors(s1.bubuBankStandPos, s1.bubuSeatPos, p);
      s1.bubu.rotation.set(0, s1.bubuFaceYaw, 0);
      s1.rodPivot.visible = p > 0.35;
      showLine = p > 0.35;
      rodPitch = THREE.MathUtils.lerp(-0.35, 0.0, p);
      lineTarget.copy(s1.waterSpot);
      if (bfPt) {
        bfPt.animRoot.rotation.set(0.05, 0, 0);
        bfPt.leftFoot.rotation.x = THREE.MathUtils.lerp(0, -1.05, p);
        bfPt.rightFoot.rotation.x = THREE.MathUtils.lerp(0, -1.05, p);
        bfPt.leftArm.rotation.set(THREE.MathUtils.lerp(0, -0.88, p), 0, 0);
        bfPt.rightArm.rotation.set(THREE.MathUtils.lerp(0, -0.88, p), 0, 0);
      }
    }
  }
  s1.line.visible = showLine;
  if (showLine) {
    s1.rodPivot.rotation.x = rodPitch;
    s1.rodPivot.updateMatrixWorld(true);
    tipWorld.applyMatrix4(s1.rodPivot.matrixWorld);
    const isTaut = fc >= 26.5 && fc < 31.2;
    const isCasting =
      (fSt.catchKind === 'normal' && fc >= 33.4 && fc < 35.6) ||
      (fSt.catchKind === 'boot' && fc >= 34.4 && fc < 36.2);
    const sag = isTaut ? 0.01 : isCasting ? -0.34 : 0.28 + Math.sin(t * 2.1) * 0.03;
    const sway = isTaut ? Math.sin(t * 55) * 0.018 : Math.sin(t * 1.9) * 0.045;
    const posAttr = s1.linePosAttr;
    const segs = 16;
    const halfW = 0.0085;
    const dx = lineTarget.x - tipWorld.x;
    const dz = lineTarget.z - tipWorld.z;
    const dLen = Math.hypot(dx, dz) || 1;
    const px = (-dz / dLen) * halfW;
    const pz = (dx / dLen) * halfW;
    for (let li = 0; li <= segs; li++) {
      const u = li / segs;
      const arch = 4 * u * (1 - u);
      const whip = isCasting ? Math.sin(u * Math.PI * 2) * 0.14 : 0;
      const lx = THREE.MathUtils.lerp(tipWorld.x, lineTarget.x, u) + (sway + whip) * arch;
      const ly = THREE.MathUtils.lerp(tipWorld.y, lineTarget.y, u) - sag * arch;
      const lz = THREE.MathUtils.lerp(tipWorld.z, lineTarget.z, u) + sway * 0.4 * arch;
      posAttr.setXYZ(li * 2, lx - px, ly, lz - pz);
      posAttr.setXYZ(li * 2 + 1, lx + px, ly, lz + pz);
    }
    posAttr.needsUpdate = true;
  }

  // B) 一二河边晃脚玩水 + 伸手沾蜂蜜送到嘴里吃 + 每 40 秒打一次水漂（河面弹跳 3~6 次不飞出河）；大锦鲤现身时欢呼
  const yCyc = t % 9.2;
  const skSt = ctx.stage1SkipState;
  skSt.cycleT += dt;
  if (skSt.cycleT >= 40.0) {
    skSt.cycleT = 0;
    skSt.bounces = 3 + Math.floor(Math.random() * 4);
    skSt.angSpan = -(0.18 + Math.random() * 0.08);
    skSt.rFrac = 0.34 + Math.random() * 0.28;
  }
  const skT = skSt.cycleT;
  const ysPt = s1.yier.userData.parts as PlaneParts | undefined;
  const ysFp = ysPt?.headMesh.userData.faceParts as HeadFaceParts | undefined;
  const amazedByKoi = fSt.catchKind === 'giant' && fc >= 29.0 && fc < 33.4;
  const skippingNow = !amazedByKoi && skT >= 34.0;
  if (ctx.stage1YierBubble) {
    ctx.stage1YierBubble.visible = amazedByKoi;
  }

  if (!skippingNow) {
    s1.yier.rotation.y = s1.yierFaceYaw;
  }
  if (ysPt) {
    ysPt.rightArm.position.set(0.165, 0.275, 0.02);
    ysPt.animRoot.rotation.set(0, 0, 0);
  }
  if (!skippingNow) {
    s1.skipStone.visible = false;
    s1.skipRipples.forEach((rm) => { rm.visible = false; });
  }

  if (ysPt && amazedByKoi) {
    const hop = Math.abs(Math.sin(t * 10));
    ysPt.leftFoot.rotation.x = -1.05 + Math.sin(t * 11) * 0.45;
    ysPt.rightFoot.rotation.x = -1.05 - Math.sin(t * 11) * 0.45;
    ysPt.leftArm.rotation.x = -1.45 - hop * 0.35;
    ysPt.leftArm.rotation.z = -0.32;
    ysPt.rightArm.rotation.x = -1.75 - hop * 0.45;
    ysPt.rightArm.rotation.z = 0.45;
    ysPt.animRoot.rotation.z = Math.sin(t * 9) * 0.08;
    ysPt.headPivot.rotation.x = -0.14;
    ysPt.headPivot.rotation.y = 0.62;
    s1.honeyGlob.visible = false;
    if (ysFp) { ysFp.mouthW.visible = false; ysFp.mouthOpen.visible = true; }
  } else if (ysPt && skippingNow) {
    const kick = Math.sin(t * 4.5);
    ysPt.leftFoot.rotation.x = -1.05 + kick * 0.18;
    ysPt.rightFoot.rotation.x = -1.05 - kick * 0.18;
    ysPt.leftArm.rotation.x = -0.82;
    ysPt.leftArm.rotation.z = -0.24;
    s1.honeyGlob.visible = false;

    const nB = skSt.bounces;
    const stoneWaterAtU = (u: number): [number, number] => {
      const ang = s1.yierAng + skSt.angSpan * u;
      const inner = ctx.world.moatInnerR(ang) + 0.82;
      const outer = ctx.world.moatOuterR(ang) - 0.95;
      const rTarget = THREE.MathUtils.lerp(inner, outer, skSt.rFrac);
      const r = THREE.MathUtils.lerp(inner, rTarget, Math.min(1, u));
      return [Math.cos(ang) * r, Math.sin(ang) * r];
    };
    const [firstX, firstZ] = stoneWaterAtU(1 / nB);
    const throwYaw = Math.atan2(firstX - s1.yierSitPos.x, firstZ - s1.yierSitPos.z);
    s1.yier.rotation.y = throwYaw;

    const launchOrigin = new THREE.Vector3(
      s1.yierSitPos.x + Math.sin(throwYaw) * 0.24,
      s1.yierSitPos.y + 0.26,
      s1.yierSitPos.z + Math.cos(throwYaw) * 0.24,
    );
    const stoneAtU = (u: number): [number, number] => {
      if (u <= 0) return [launchOrigin.x, launchOrigin.z];
      const [wx, wz] = stoneWaterAtU(u);
      const firstFrac = 1 / nB;
      if (u < firstFrac) {
        const p0 = u / firstFrac;
        const [fx, fz] = stoneWaterAtU(firstFrac);
        return [
          THREE.MathUtils.lerp(launchOrigin.x, fx, p0),
          THREE.MathUtils.lerp(launchOrigin.z, fz, p0),
        ];
      }
      return [wx, wz];
    };

    if (skT < 35.0) {
      const p = (skT - 34.0) / 1.0;
      ysPt.animRoot.rotation.y = -0.45 * p;
      ysPt.rightArm.rotation.x = THREE.MathUtils.lerp(-0.4, 0.65, p);
      ysPt.rightArm.rotation.z = THREE.MathUtils.lerp(0.12, -0.55, p);
      ysPt.headPivot.rotation.x = 0.06;
      ysPt.headPivot.rotation.y = 0.2 * p;
      s1.skipStone.visible = p > 0.25;
      s1.skipStone.position.copy(launchOrigin);
      s1.skipRipples.forEach((rm) => { rm.visible = false; });
      if (ysFp) { ysFp.mouthW.visible = true; ysFp.mouthOpen.visible = false; }
    } else if (skT < 35.4) {
      const p = (skT - 35.0) / 0.4;
      ysPt.animRoot.rotation.y = THREE.MathUtils.lerp(-0.45, 0.35, p);
      ysPt.rightArm.rotation.x = THREE.MathUtils.lerp(0.65, -1.35, p);
      ysPt.rightArm.rotation.z = THREE.MathUtils.lerp(-0.55, 0.28, p);
      ysPt.headPivot.rotation.y = 0;
      s1.skipStone.visible = true;
      s1.skipStone.position.copy(launchOrigin);
      if (ysFp) { ysFp.mouthW.visible = false; ysFp.mouthOpen.visible = true; }
    } else {
      const flyT = skT - 35.4;
      const totalFlyDur = 2.6;
      const bDur = totalFlyDur / nB;

      if (flyT < totalFlyDur) {
        const u = flyT / totalFlyDur;
        const bIdx = Math.min(nB - 1, Math.floor(flyT / bDur));
        const localP = (flyT - bIdx * bDur) / bDur;
        const [sx, sz] = stoneAtU(u);
        const startH = bIdx === 0 ? launchOrigin.y : ctx.world.waterY + 0.025;
        const peakH = bIdx === 0 ? 0.14 : 0.26 * Math.pow(0.66, bIdx);
        const sy =
          THREE.MathUtils.lerp(startH, ctx.world.waterY + 0.025, localP) +
          Math.sin(localP * Math.PI) * peakH;
        s1.skipStone.visible = true;
        s1.skipStone.position.set(sx, sy, sz);
        s1.skipStone.rotation.set(0.12, t * 24, 0.08);
      } else if (flyT < totalFlyDur + 0.35) {
        const sinkP = (flyT - totalFlyDur) / 0.35;
        const [sx, sz] = stoneAtU(1);
        s1.skipStone.visible = sinkP < 0.85;
        s1.skipStone.position.set(sx, ctx.world.waterY + 0.01 - sinkP * 0.14, sz);
      } else {
        s1.skipStone.visible = false;
      }

      s1.skipRipples.forEach((rm, ri) => {
        if (ri >= nB) {
          rm.visible = false;
          return;
        }
        const hitTime = (ri + 1) * bDur;
        const age = flyT - hitTime;
        if (age < 0 || age > 1.25) {
          rm.visible = false;
          return;
        }
        const [rx, rz] = stoneAtU((ri + 1) / nB);
        rm.visible = true;
        rm.position.set(rx, ctx.world.waterY + 0.016, rz);
        const rp = age / 1.25;
        rm.scale.setScalar(0.55 + rp * (2.6 - ri * 0.25));
        (rm.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.82;
      });

      if (skT < 38.2) {
        ysPt.animRoot.rotation.y = 0.25;
        ysPt.rightArm.rotation.x = -0.85;
        ysPt.rightArm.rotation.z = 0.18;
        ysPt.headPivot.rotation.x = 0.04;
        ysPt.headPivot.rotation.y = 0.32;
        if (ysFp) { ysFp.mouthW.visible = false; ysFp.mouthOpen.visible = true; }
      } else {
        const cheer = Math.abs(Math.sin(t * 10));
        ysPt.animRoot.rotation.y = 0.1;
        ysPt.leftArm.rotation.x = -1.35 - cheer * 0.3;
        ysPt.rightArm.rotation.x = -1.35 - cheer * 0.3;
        ysPt.rightArm.rotation.z = 0.35;
        ysPt.headPivot.rotation.x = -0.08;
        ysPt.headPivot.rotation.y = Math.sin(t * 6) * 0.16;
        if (ysFp) { ysFp.mouthW.visible = false; ysFp.mouthOpen.visible = true; }
      }
    }
  } else if (ysPt) {
    const kick = Math.sin(t * 5.2);
    ysPt.leftFoot.rotation.x = -1.05 + kick * 0.36;
    ysPt.rightFoot.rotation.x = -1.05 - kick * 0.36;
    ysPt.leftArm.rotation.x = -0.85;
    ysPt.leftArm.rotation.z = -0.26;
    ysPt.animRoot.rotation.z = Math.sin(t * 2.2) * 0.05;

    const yrp = (t * 0.95) % 1;
    s1.yierRipple.scale.setScalar(0.75 + yrp * 2.1);
    (s1.yierRipple.material as THREE.MeshBasicMaterial).opacity = (1 - yrp) * 0.55;

    if (yCyc < 4.8) {
      ysPt.rightArm.rotation.x = -0.62 + Math.sin(t * 2.6) * 0.08;
      ysPt.rightArm.rotation.z = 0.12;
      ysPt.headPivot.rotation.x = 0.08;
      ysPt.headPivot.rotation.y = Math.sin(t * 0.9) * 0.25;
      s1.honeyGlob.visible = false;
      if (ysFp) { ysFp.mouthW.visible = true; ysFp.mouthOpen.visible = false; }
    } else if (yCyc < 6.0) {
      const p = (yCyc - 4.8) / 1.2;
      const dip = Math.sin(p * Math.PI);
      ysPt.rightArm.position.set(
        THREE.MathUtils.lerp(0.165, 0.06, dip),
        THREE.MathUtils.lerp(0.275, 0.23, dip),
        THREE.MathUtils.lerp(0.02, 0.18, dip),
      );
      ysPt.rightArm.rotation.x = THREE.MathUtils.lerp(-0.62, -0.95, dip);
      ysPt.rightArm.rotation.z = THREE.MathUtils.lerp(0.12, 0.42, dip);
      ysPt.headPivot.rotation.x = 0.18 * dip;
      ysPt.headPivot.rotation.y = -0.08 * dip;
      s1.honeyGlob.visible = p > 0.52;
      s1.honeyGlob.scale.setScalar(1);
      if (ysFp) { ysFp.mouthW.visible = true; ysFp.mouthOpen.visible = false; }
    } else if (yCyc < 7.8) {
      const p = (yCyc - 6.0) / 1.8;
      const reach = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5);
      ysPt.rightArm.position.set(
        THREE.MathUtils.lerp(0.165, 0.0, reach),
        THREE.MathUtils.lerp(0.275, 0.338, reach),
        THREE.MathUtils.lerp(0.02, 0.215, reach),
      );
      ysPt.rightArm.rotation.x = THREE.MathUtils.lerp(-0.72, -0.58, reach) + Math.sin(t * 14) * 0.04;
      ysPt.rightArm.rotation.z = THREE.MathUtils.lerp(0.22, 0.32, reach);
      ysPt.headPivot.rotation.x = 0.14 * reach + Math.sin(t * 12) * 0.04;
      ysPt.headPivot.rotation.y = -0.06 * reach;
      s1.honeyGlob.visible = p < 0.72;
      s1.honeyGlob.scale.setScalar(Math.max(0.12, 1 - Math.max(0, p - 0.30) * 2.1));
      if (ysFp) {
        const munch = p > 0.22 && p < 0.88;
        ysFp.mouthW.visible = !munch;
        ysFp.mouthOpen.visible = munch;
      }
    } else {
      const p = (yCyc - 7.8) / 1.4;
      ysPt.rightArm.position.set(
        THREE.MathUtils.lerp(0.0, 0.165, p),
        THREE.MathUtils.lerp(0.338, 0.275, p),
        THREE.MathUtils.lerp(0.215, 0.02, p),
      );
      ysPt.rightArm.rotation.x = THREE.MathUtils.lerp(-0.58, -0.62, p);
      ysPt.rightArm.rotation.z = THREE.MathUtils.lerp(0.32, 0.12, p);
      ysPt.headPivot.rotation.x = THREE.MathUtils.lerp(0.12, 0.08, p);
      ysPt.headPivot.rotation.y = Math.sin(p * Math.PI * 2) * 0.16;
      s1.honeyGlob.visible = false;
      if (ysFp) { ysFp.mouthW.visible = true; ysFp.mouthOpen.visible = false; }
    }
  }
}

export function updateStage0AndStage1Stories(ctx: EngineCtx, dt: number, t: number): void {
  updateStage0RunStory(ctx, dt, t);
  updateStage1FishStory(ctx, dt, t);
}
