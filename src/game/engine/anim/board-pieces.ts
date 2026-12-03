import * as THREE from 'three';
import { HOME_END } from '../../constants';
import type { HeadFaceParts, PlaneParts } from '../../pieces';
import type { EngineCtx } from '../types';

const STACK_STEP_Y = 0.625;

export function updateBoardPieces(ctx: EngineCtx, t: number): void {
  const movableSet =
    ctx.phase === 'awaitMove'
      ? new Set(ctx.movable.map((m) => m.plane))
      : ctx.phase === 'awaitRoll' && ctx.pendingItemTarget !== null
        ? new Set(ctx.targetChoices.map((c) => c.plane))
        : null;

  ctx.planes.forEach((p) => {
    if (p.shieldMesh && p.shieldMesh.visible) {
      const eqRing = p.shieldMesh.userData.eqRing as THREE.Mesh | undefined;
      if (eqRing) {
        eqRing.rotation.z = t * 1.45 + p.phase;
        eqRing.position.y = 0.34 + Math.sin(t * 3.1 + p.phase) * 0.02;
      }
      let sTotal = 1;
      let sIdx = 0;
      if (p.pos >= 1 && p.pos < HOME_END) {
        // 仅把物理上已同格叠在一起且同处静止/飞行状态的小熊计入叠叠乐，防止 A 起跳前泡泡罩就提前变大
        const liveStack = ctx.planes
          .filter(
            (q) =>
              q.pid === p.pid &&
              q.pos === p.pos &&
              q.animating === p.animating &&
              Math.hypot(q.mesh.position.x - p.mesh.position.x, q.mesh.position.z - p.mesh.position.z) < 0.28,
          )
          .sort((a, b) => ctx.compareArrivalOrder(a, b));
        sTotal = Math.max(1, liveStack.length);
        const foundIdx = liveStack.indexOf(p);
        sIdx = foundIdx >= 0 ? foundIdx : 0;
      }
      const pulse = 1 + Math.sin(t * 2.6 + p.phase) * 0.02;
      const fusionU = p.shieldMesh.userData.bubbleFusionUniforms as
        | { uOtherCount: { value: number }; uOtherBubbles: { value: THREE.Vector4[] } }
        | undefined;
      if (p.pos === 0) {
        const others = ctx.planes.filter(
          (q) =>
            q !== p &&
            q.pid === p.pid &&
            q.pos === 0 &&
            q.shielded &&
            q.shieldMesh?.visible,
        );
        // 多只带盾小熊在起点紧贴时略微收紧单泡半径（0.94），让 3 只带盾时紧贴包裹且不侵占第 4 只无盾熊
        const startBubbleScale = (others.length > 0 && !p.animating ? 0.94 : 1.0) * pulse;
        p.shieldMesh.position.set(0, 0, 0);
        p.shieldMesh.scale.setScalar(startBubbleScale);
        if (eqRing) {
          // 融合集群时仅最先编号的小熊保留外围飘浮迷你泡，避免 12~16 颗小泡过于杂乱
          eqRing.visible = others.length === 0 || others.every((q) => p.idx < q.idx);
        }
        if (fusionU) {
          const count = Math.min(3, others.length);
          fusionU.uOtherCount.value = count;
          for (let oi = 0; oi < count; oi++) {
            const q = others[oi];
            const qPulse = 1 + Math.sin(t * 2.6 + q.phase) * 0.02;
            const qStartScale = (!q.animating ? 0.94 : 1.0) * qPulse;
            const qMeshScale = q.mesh.scale.x || 0.92;
            const qWorldR = 0.46 * qMeshScale * qStartScale;
            const qWorldY = q.mesh.position.y + 0.35 * qMeshScale * qStartScale;
            fusionU.uOtherBubbles.value[oi].set(
              q.mesh.position.x,
              qWorldY,
              q.mesh.position.z,
              qWorldR,
            );
          }
        }
      } else {
        if (eqRing) eqRing.visible = true;
        if (fusionU) fusionU.uOtherCount.value = 0;
        if (sTotal >= 2) {
          const centerOffsetY = ((sTotal - 1) * 0.5 - sIdx) * (STACK_STEP_Y / 0.92);
          const sx = (1 + (sTotal - 1) * 0.14) * pulse;
          const sy = (1 + (sTotal - 1) * 0.72) * pulse;
          p.shieldMesh.position.set(0, centerOffsetY - 0.34 * (sy - 1), 0);
          p.shieldMesh.scale.set(sx, sy, sx);
        } else {
          p.shieldMesh.position.set(0, 0, 0);
          p.shieldMesh.scale.setScalar(pulse);
        }
      }
    }

    const baseScale = ctx.getPlaneBoardScale(p);
    const pt = p.mesh.userData.parts as PlaneParts;

    let zzzGrp = p.mesh.userData.zzzGroup as THREE.Group | undefined;
    const stackTotalCheck = (p.mesh.userData.stackTotal as number) || 1;
    const stackIdxCheck = (p.mesh.userData.stackIdx as number) || 0;
    const isTopOfSleepStack =
      p.pos === 0 || stackTotalCheck <= 1 || stackIdxCheck === stackTotalCheck - 1;
    const showZzz =
      Boolean(p.honeySleep) &&
      !p.animating &&
      p.pos >= 0 &&
      p.pos < HOME_END &&
      isTopOfSleepStack;
    if (showZzz) {
      if (!zzzGrp) {
        zzzGrp = new THREE.Group();
        const tex = ctx.getZzzTexture();
        for (let k = 0; k < 3; k++) {
          const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
            opacity: 0.9,
          });
          const sp = new THREE.Sprite(mat);
          sp.userData.seed = k / 3;
          zzzGrp.add(sp);
        }
        p.mesh.add(zzzGrp);
        p.mesh.userData.zzzGroup = zzzGrp;
      }
      zzzGrp.visible = true;
      zzzGrp.children.forEach((child, idx) => {
        const sp = child as THREE.Sprite;
        const cy = ((t * 0.62 + (sp.userData.seed as number)) % 1 + 1) % 1;
        sp.position.set(
          Math.sin(cy * Math.PI * 2 + idx) * 0.09 + cy * 0.1,
          0.76 + cy * 0.44,
          0.08 + cy * 0.04,
        );
        const sz = 0.14 + cy * 0.13;
        sp.scale.set(sz, sz, 1);
        sp.material.opacity = cy < 0.18 ? cy / 0.18 : (1 - cy) * 0.95;
      });
    } else if (zzzGrp) {
      zzzGrp.visible = false;
    }

    if (p.animating) return;

    const stackTotal = stackTotalCheck;
    const stackIdx = stackIdxCheck;
    const baseX = p.mesh.userData.stackBaseX as number | undefined;
    const baseY = p.mesh.userData.stackBaseY as number | undefined;
    const baseZ = p.mesh.userData.stackBaseZ as number | undefined;
    const baseYaw = p.mesh.userData.stackBaseYaw as number | undefined;
    const isStackedOnBoard =
      stackTotal >= 2 &&
      p.pos >= 1 &&
      baseX !== undefined &&
      baseY !== undefined &&
      baseZ !== undefined &&
      baseYaw !== undefined;

    const smokeUntil = (p.mesh.userData.smokeUntil as number) || 0;
    let smokeGrp = p.mesh.userData.smokeGroup as THREE.Group | undefined;
    if (ctx.timeMs < smokeUntil && p.pos >= 1) {
      if (!smokeGrp) {
        smokeGrp = new THREE.Group();
        const puffGeo = new THREE.SphereGeometry(0.055, 10, 8);
        for (let k = 0; k < 5; k++) {
          const mat = new THREE.MeshStandardMaterial({
            color: k % 2 === 0 ? 0x6b7280 : 0x9ca3af,
            transparent: true,
            opacity: 0.72,
            roughness: 0.92,
            depthWrite: false,
          });
          const puff = new THREE.Mesh(puffGeo, mat);
          puff.userData.seed = k / 5;
          smokeGrp.add(puff);
        }
        p.mesh.add(smokeGrp);
        p.mesh.userData.smokeGroup = smokeGrp;
      }
      smokeGrp.visible = true;
      smokeGrp.children.forEach((child, idx) => {
        const puff = child as THREE.Mesh;
        const phase = ((t * 0.95 + (puff.userData.seed as number)) % 1 + 1) % 1;
        const ang = idx * 1.3 + phase * 3.2;
        const rad = 0.04 + phase * 0.11;
        puff.position.set(
          Math.cos(ang) * rad,
          0.74 + phase * 0.56,
          Math.sin(ang) * rad,
        );
        const sc = 0.55 + phase * 1.05;
        puff.scale.setScalar(sc);
        (puff.material as THREE.MeshStandardMaterial).opacity = (1 - phase) * 0.75;
      });
    } else if (smokeGrp) {
      smokeGrp.visible = false;
    }

    const showRibbon = p.pos === HOME_END && ctx.stage4CampfireActive;
    if (pt.redScarf) pt.redScarf.visible = showRibbon;
    if (pt.leftRibbonPivot) pt.leftRibbonPivot.visible = showRibbon;
    if (pt.rightRibbonPivot) pt.rightRibbonPivot.visible = showRibbon;

    if (isStackedOnBoard) {
      const faceParts = pt.headMesh.userData.faceParts as HeadFaceParts | undefined;
      if (faceParts && !p.mesh.userData.cheeksSquished) {
        const asleep = Boolean(p.honeySleep);
        faceParts.leftEye.visible = !asleep;
        faceParts.rightEye.visible = !asleep;
        faceParts.leftSquint.visible = asleep;
        faceParts.rightSquint.visible = asleep;
        faceParts.mouthW.visible = true;
        faceParts.mouthOpen.visible = false;
      }
      p.mesh.rotation.order = 'YXZ';

      const towerSeed = p.pid * 1.37 + p.pos * 0.41;
      const sharedBreath = Math.sin(t * 2.0 + towerSeed);
      const sleepingTower = Boolean(p.honeySleep);

      let maxPitch = sleepingTower ? 0.012 : 0.018;
      let freq = sleepingTower ? 1.45 : 1.75;
      let armBase = sleepingTower ? 0.12 : 0.24;
      let armWaveAmp = sleepingTower ? 0.015 : 0.04;

      if (!sleepingTower) {
        if (stackTotal === 3) {
          maxPitch = 0.078;
          freq = 2.45;
          armBase = 0.55;
          armWaveAmp = 0.18;
        } else if (stackTotal >= 4) {
          maxPitch = 0.175;
          freq = 3.25;
          armBase = 0.96;
          armWaveAmp = 0.45;
        }
      }

      const pitchAtLevel = (lvl: number): number => {
        const phaseLag = lvl * 0.26;
        const mainWave = Math.sin(t * freq - phaseLag + towerSeed);
        const jitter = !sleepingTower && stackTotal >= 4 ? Math.sin(t * 9.2 + lvl * 1.1) * 0.18 : 0;
        const heightGain = 0.35 + lvl * 0.38;
        return (mainWave + jitter) * maxPitch * heightGain;
      };

      const baseStepH = ctx.getStackStepY(baseScale);
      let localY = 0.12;
      let localZ = 0;
      for (let k = 0; k < stackIdx; k++) {
        const pk = pitchAtLevel(k);
        const stepH = baseStepH + sharedBreath * 0.008;
        localY += stepH * Math.cos(pk);
        localZ += stepH * Math.sin(pk);
      }

      const curPitch = pitchAtLevel(stackIdx);
      const worldX = baseX! + Math.sin(baseYaw!) * localZ;
      const worldZ = baseZ! + Math.cos(baseYaw!) * localZ;

      p.mesh.position.set(worldX, localY, worldZ);
      p.mesh.rotation.set(curPitch, baseYaw!, 0);
      p.mesh.scale.setScalar(baseScale);

      const squat = sharedBreath * 0.015;
      pt.animRoot.position.y = sleepingTower ? -0.095 : 0;
      pt.animRoot.scale.set(1 - squat * 0.5, 1 + squat, 1 - squat * 0.5);
      pt.animRoot.rotation.set(0, 0, 0);

      if (sleepingTower) {
        pt.leftFoot.rotation.x = -1.42;
        pt.rightFoot.rotation.x = -1.42;
        pt.leftArm.rotation.set(0.32, 0, 0.14);
        pt.rightArm.rotation.set(0.32, 0, -0.14);
        pt.headPivot.rotation.set(0.24 + sharedBreath * 0.06, 0, Math.sin(t * 0.9 + p.phase) * 0.04);
      } else {
        pt.leftFoot.rotation.x = 0;
        pt.rightFoot.rotation.x = 0;
        const armWave = Math.sin(t * (freq * 1.45) + stackIdx * 0.65) * armWaveAmp;
        const curArm = stackIdx === 0 ? 0.14 + armBase * 0.22 : armBase + armWave;
        pt.leftArm.rotation.set(0, 0, curArm);
        pt.rightArm.rotation.set(0, 0, -curArm);
        pt.headPivot.rotation.set(curPitch * 0.22, 0, 0);
      }
      return;
    }

    // 非棋盘叠叠乐状态（单个棋子、START 区域并排站立或护盾挡踩挤脸）
    if (baseX !== undefined && baseY !== undefined && baseZ !== undefined && baseYaw !== undefined) {
      p.mesh.position.set(baseX, baseY, baseZ);
      p.mesh.rotation.set(0, baseYaw, 0);
    }

    if (p.pos === HOME_END) {
      const faceParts = pt.headMesh.userData.faceParts as HeadFaceParts | undefined;
      if (faceParts) {
        faceParts.mouthW.visible = false;
        faceParts.mouthOpen.visible = true;
      }
      if (!ctx.stage4CampfireActive) {
        // 默认无飘带举手欢呼待机动作（直到任意玩家全员完赛）
        ctx.applyGoalCheerIdle(p, pt, t, baseScale);
      } else {
        // 有玩家全员完赛后：所有终点小熊切换为红绸飘带庆祝舞
        const v = t * 3.75 + p.pid * 0.65;
        const sway = Math.sin(v);
        const bounce = Math.abs(Math.sin(v));
        p.mesh.scale.setScalar(baseScale);
        pt.animRoot.position.y = bounce * 0.095;
        pt.animRoot.rotation.z = sway * 0.16;
        pt.animRoot.rotation.y = sway * 0.16;
        pt.animRoot.scale.set(1 + (1 - bounce) * 0.03, 1 + bounce * 0.055, 1 + (1 - bounce) * 0.03);
        pt.leftArm.rotation.x = -0.92;
        pt.leftArm.rotation.y = sway * 0.36;
        pt.leftArm.rotation.z = 0.22 + sway * 0.32;
        pt.rightArm.rotation.x = -0.92;
        pt.rightArm.rotation.y = sway * 0.36;
        pt.rightArm.rotation.z = -0.22 + sway * 0.32;
        pt.leftFoot.rotation.x = sway * 0.34;
        pt.rightFoot.rotation.x = -sway * 0.34;
        pt.headPivot.rotation.z = -sway * 0.14;
        pt.headPivot.rotation.y = sway * 0.16;
        pt.headPivot.rotation.x = bounce * 0.06;
        ctx.animateSilkRibbon(pt.leftRibbonPivot, v, -1);
        ctx.animateSilkRibbon(pt.rightRibbonPivot, v + 0.35, 1);
      }
    } else if (movableSet && movableSet.has(p)) {
      const syncPhase = p.pos === 0 || stackTotal >= 2 ? p.pid * 1.37 : p.phase;
      const ex = t * 5.5 + syncPhase;
      p.mesh.scale.setScalar(baseScale * (1 + 0.06 * Math.sin(ex)));
      pt.animRoot.position.y = Math.abs(Math.sin(ex)) * 0.07;
      pt.leftArm.rotation.z = 0.85 + Math.sin(ex * 1.5) * 0.35;
      pt.rightArm.rotation.z = -0.85 - Math.sin(ex * 1.5) * 0.35;
      pt.headPivot.rotation.x = Math.sin(ex) * 0.08;
      pt.headPivot.rotation.z = Math.sin(ex * 0.5) * 0.07;
    } else {
      const dizzyUntil = (p.mesh.userData.dizzyUntil as number) || 0;
      let halo = p.mesh.userData.dizzyHalo as THREE.Group | undefined;

      if (p.pos === -1 && ctx.timeMs < dizzyUntil) {
        if (!halo) {
          halo = new THREE.Group();
          const starMat = new THREE.MeshStandardMaterial({
            color: 0xffd633,
            emissive: 0xffa800,
            emissiveIntensity: 0.75,
            roughness: 0.28,
          });
          const starGeo = new THREE.OctahedronGeometry(0.048, 0);
          for (let s = 0; s < 3; s++) {
            const ang = (s / 3) * Math.PI * 2;
            const st = new THREE.Mesh(starGeo, starMat);
            st.scale.set(1, 0.45, 1);
            st.position.set(Math.cos(ang) * 0.24, 0, Math.sin(ang) * 0.24);
            halo.add(st);
          }
          halo.position.set(0, 0.72, 0);
          p.mesh.add(halo);
          p.mesh.userData.dizzyHalo = halo;
        }
        halo.visible = true;
        halo.rotation.y = t * 5.2 + p.phase;
        halo.position.y = 0.72 + Math.sin(t * 6.0) * 0.025;
        halo.children.forEach((st, idx) => {
          st.rotation.y = t * 4 + idx;
        });

        p.mesh.scale.setScalar(baseScale);
        pt.animRoot.position.y = 0;
        pt.animRoot.scale.set(1, 1, 1);
        pt.animRoot.rotation.z = Math.sin(t * 5.2 + p.phase) * 0.11;
        pt.animRoot.rotation.x = Math.cos(t * 5.2 + p.phase) * 0.08;
        pt.headPivot.rotation.z = Math.sin(t * 7.5 + p.phase) * 0.24;
        pt.headPivot.rotation.x = Math.cos(t * 7.5 + p.phase) * 0.16;
        pt.headPivot.rotation.y = Math.sin(t * 3.8 + p.phase) * 0.22;
        pt.leftArm.rotation.z = 0.55 + Math.sin(t * 6.5) * 0.25;
        pt.rightArm.rotation.z = -0.55 - Math.cos(t * 6.5) * 0.25;
      } else {
        if (halo) halo.visible = false;
        const huddleTotal = (p.mesh.userData.huddleTotal as number) || 1;
        const hRoll = (p.mesh.userData.huddleRoll as number) || 0;
        const hPitch = (p.mesh.userData.huddlePitch as number) || 0;

        if (p.honeySleep && p.pos >= 0 && p.pos < HOME_END) {
          const sleepBreath = Math.sin(t * 1.85 + p.phase);
          ctx.setBearFace(p, { squint: true, mouthOpen: false });
          p.mesh.scale.setScalar(baseScale);
          pt.animRoot.position.y = -0.105;
          pt.animRoot.rotation.set(0.06, 0, 0);
          pt.animRoot.scale.set(1 - sleepBreath * 0.015, 1 + sleepBreath * 0.025, 1 - sleepBreath * 0.015);
          pt.leftFoot.rotation.set(-1.42, 0, 0.18);
          pt.rightFoot.rotation.set(-1.42, 0, -0.18);
          pt.leftArm.rotation.set(0.32, 0, 0.14);
          pt.rightArm.rotation.set(0.32, 0, -0.14);
          pt.headPivot.scale.set(1, 1, 1);
          pt.headPivot.rotation.set(0.26 + sleepBreath * 0.06, 0, Math.sin(t * 0.8 + p.phase) * 0.05);
        } else if ((p.pos === 0 || (p.pos >= 1 && stackTotal <= 1)) && huddleTotal >= 2) {
          const huddleSeed = p.pid * 2.1;
          const nuzzle = Math.sin(t * 2.2 + huddleSeed);
          p.mesh.scale.setScalar(baseScale);
          pt.animRoot.position.y = 0;
          pt.animRoot.rotation.set(hPitch, 0, hRoll * 0.5);
          pt.animRoot.scale.set(1, 1.02 + nuzzle * 0.012, 1.025);
          pt.leftFoot.rotation.set(0, 0, 0);
          pt.rightFoot.rotation.set(0, 0, 0);
          pt.headPivot.rotation.set(
            hPitch * 0.4 + nuzzle * 0.02,
            0,
            hRoll + Math.sin(t * 1.6 + huddleSeed) * 0.018,
          );
          pt.headPivot.scale.set(1, 1, 1);
          pt.leftArm.rotation.set(0, 0, 0.14 + nuzzle * 0.04);
          pt.rightArm.rotation.set(0, 0, -0.14 - nuzzle * 0.04);
        } else {
          const idle = t * 2.0 + p.phase;
          const br = Math.sin(idle);
          p.mesh.scale.setScalar(baseScale);
          pt.animRoot.position.y = 0;
          pt.animRoot.rotation.set(0, 0, 0);
          pt.animRoot.scale.set(1 - br * 0.015, 1 + br * 0.025, 1 - br * 0.015);
          pt.leftFoot.rotation.set(0, 0, 0);
          pt.rightFoot.rotation.set(0, 0, 0);
          pt.headPivot.scale.set(1, 1, 1);
          pt.headPivot.rotation.z = Math.sin(t * 0.9 + p.phase) * 0.065;
          pt.headPivot.rotation.y = p.pos >= 0 ? Math.sin(t * 0.65 + p.phase) * 0.16 : 0;
          pt.headPivot.rotation.x = br * 0.025;
          pt.leftArm.rotation.set(0, 0, 0.05 + br * 0.06);
          pt.rightArm.rotation.set(0, 0, -0.05 - br * 0.06);
        }
      }
    }
  });
}
