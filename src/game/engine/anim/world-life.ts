import * as THREE from 'three';
import { DICE_REST_Y, type HeadFaceParts, type PlaneParts } from '../../pieces';
import type { EngineCtx } from '../types';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function updateWorldEnvironmentAndTrees(ctx: EngineCtx, dt: number, t: number): void {
  if (ctx.world.fireflyPoints?.visible && ctx.world.fireflyBase) {
    const posAttr = ctx.world.fireflyPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const base = ctx.world.fireflyBase;
    for (let i = 0; i < base.length; i++) {
      const b = base[i];
      const ph = t * b.speed + b.phase;
      arr[i * 3] = b.x + Math.cos(ph) * b.radius;
      arr[i * 3 + 1] = b.y + Math.sin(ph * 1.35) * 0.28;
      arr[i * 3 + 2] = b.z + Math.sin(ph * 0.9) * b.radius;
    }
    posAttr.needsUpdate = true;
  }

  if (ctx.world.mistGroup?.visible && ctx.world.mistData) {
    for (const md of ctx.world.mistData) {
      md.ang += dt * md.speed;
      md.mesh.position.x = Math.cos(md.ang) * md.rad;
      md.mesh.position.z = Math.sin(md.ang) * md.rad;
      md.mesh.position.y = md.yBase + Math.sin(t * 0.65 + md.phase) * 0.04;
      md.mesh.rotation.z = md.ang;
    }
  }

  if (ctx.world.cloudGroup?.visible && ctx.world.cloudData) {
    for (const cd of ctx.world.cloudData) {
      const span = 56;
      const x = (((cd.xBase + t * cd.speed + 28) % span) + span) % span - 28;
      cd.g.position.x = x;
      cd.g.position.y = cd.yBase + Math.sin(t * 0.4 + cd.phase) * 0.16;
    }
  }

  if (ctx.world.leafPoints?.visible && ctx.world.leafData) {
    const posAttr = ctx.world.leafPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const ld = ctx.world.leafData;
    for (let i = 0; i < ld.length; i++) {
      const p = ld[i];
      p.x += (p.vx + Math.sin(t * 1.6 + p.phase) * 0.35) * dt;
      p.z += (p.vz + Math.cos(t * 1.3 + p.phase) * 0.25) * dt;
      p.y -= p.vy * dt;
      if (p.y < 0.15) {
        p.y = 6.8 + Math.random() * 1.2;
        p.x = (Math.random() - 0.5) * 28;
        p.z = (Math.random() - 0.5) * 28;
      }
      if (p.x > 16) p.x = -16;
      if (p.z > 16) p.z = -16;
      arr[i * 3] = p.x;
      arr[i * 3 + 1] = p.y;
      arr[i * 3 + 2] = p.z;
    }
    posAttr.needsUpdate = true;
  }

  if (ctx.world.nightSkyGroup?.visible) {
    ctx.world.nightSkyGroup.rotation.y = t * 0.006;
  }
  if (ctx.world.sunriseGroup?.visible && ctx.world.sunriseHaloMesh) {
    ctx.world.sunriseHaloMesh.quaternion.copy(ctx.camera.quaternion);
    const ss = 1 + Math.sin(t * 1.4) * 0.045;
    ctx.world.sunriseHaloMesh.scale.set(ss, ss, 1);
  }

  const inFireworksGame = ctx.phase === 'fireworksGame';
  if (ctx.stage4CampfireActive) {
    ctx.campfireRig.group.visible = !inFireworksGame;
    if (!inFireworksGame && ctx.campfireBlend < 1) {
      ctx.campfireBlend = Math.min(1, ctx.campfireBlend + dt / 2.6);
      const ease = 1 - Math.pow(1 - ctx.campfireBlend, 2.2);
      const diceScale = 0.52 * (1 - ease);
      if (diceScale <= 0.015) {
        ctx.diceRig.dice.visible = false;
        ctx.diceRig.diceShadow.visible = false;
        ctx.diceRig.diceHint.visible = false;
      } else {
        ctx.diceRig.dice.scale.setScalar(diceScale);
        ctx.diceRig.dice.position.y = DICE_REST_Y + ease * 0.35;
        ctx.diceRig.dice.rotation.y += dt * 2.4;
        ctx.diceRig.diceShadow.scale.setScalar(1 - ease);
        ctx.diceRig.diceHint.scale.setScalar(1 - ease);
      }
      ctx.campfireRig.group.position.y = 0.05 + 0.20 * ease;
      ctx.campfireRig.group.scale.setScalar(0.05 + 0.95 * ease);
    }
    // 篝火火焰与火星跳动动画
    ctx.campfireRig.light.intensity =
      (2.6 + Math.sin(t * 9.5) * 0.35 + Math.cos(t * 15.2) * 0.2) * ctx.campfireBlend;
    ctx.campfireRig.flames.forEach((fm, fi) => {
      const sy = 0.86 + Math.sin(t * (7.5 + fi * 2.1) + fi * 1.4) * 0.22;
      const sx = 0.92 + Math.cos(t * (6.2 + fi * 1.7) + fi) * 0.12;
      fm.scale.set(sx, sy, sx);
      fm.rotation.z = Math.sin(t * 5.2 + fi * 1.7) * 0.14;
    });
    const spAttr = ctx.campfireRig.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    const spArr = spAttr.array as Float32Array;
    for (let i = 0; i < ctx.campfireRig.sparkBase.length; i++) {
      const sb = ctx.campfireRig.sparkBase[i];
      const life = (t * sb.speed + sb.phase) % 1;
      const ang = sb.angle + life * 1.4;
      const rad = sb.radius * (1 - life * 0.35);
      spArr[i * 3] = Math.cos(ang) * rad;
      spArr[i * 3 + 1] = 0.22 + life * 0.92;
      spArr[i * 3 + 2] = Math.sin(ang) * rad;
    }
    spAttr.needsUpdate = true;
  }

  const htn = ctx.world.heartTreeNight;
  if (htn) {
    // 许愿牌全天随风轻摆
    for (let i = 0; i < htn.wishingPlaques.length; i++) {
      const wp = htn.wishingPlaques[i];
      wp.group.rotation.z = wp.baseRotZ + Math.sin(t * 1.7 + wp.phase) * 0.065;
      wp.group.rotation.x = Math.cos(t * 1.3 + wp.phase) * 0.04;
    }
  }
  if (htn && htn.heartPoints.visible) {
    // 1) 4 组树冠红灯笼波浪流光呼吸 + 外圈光晕
    const baseLant = ctx.mapConfig.timePresets[ctx.timeOfDay].lanternEmissive;
    const nightFactor = THREE.MathUtils.clamp(htn.heartMat.opacity / 0.98, 0, 1);
    htn.waveMats.forEach((wm, wi) => {
      const wave = 0.5 + 0.5 * Math.sin(t * 2.9 - wi * 1.45);
      wm.emissiveIntensity = baseLant * (0.45 + 1.15 * wave);
      if (htn.waveHaloMats[wi]) {
        htn.waveHaloMats[wi].opacity = nightFactor * (0.08 + 0.36 * wave);
      }
    });

    // 2) 沿树冠爱心边缘环绕的粉金小爱心微光律动
    const hAttr = htn.heartPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const hArr = hAttr.array as Float32Array;
    for (let i = 0; i < htn.heartBase.length; i++) {
      const hb = htn.heartBase[i];
      const ph = t * hb.speed + hb.phase;
      hArr[i * 3] = hb.x + Math.cos(ph) * 0.075;
      hArr[i * 3 + 1] = hb.y + Math.sin(ph * 1.15) * 0.095;
      hArr[i * 3 + 2] = hb.z + Math.sin(ph * 0.85) * 0.075;
    }
    hAttr.needsUpdate = true;

    // 3) 树池地面光环旋转呼吸
    htn.groundHalo.rotation.z = t * 0.28;
    const gs = 1 + Math.sin(t * 2.1) * 0.05;
    htn.groundHalo.scale.set(gs, gs, 1);

    // 4) 树冠投影秀（并排一二 & 布布手指比耶动画，15fps 刷新 512x512 SpotLight.map）
    const projStep = ctx.quality === 'high' ? 0.066 : ctx.quality === 'medium' ? 0.10 : 0.166;
    if (t - htn.lastProjDraw >= projStep) {
      htn.lastProjDraw = t;
      const pg = htn.projCanvas.getContext('2d');
      if (pg) {
        pg.fillStyle = '#000000';
        pg.fillRect(0, 0, 512, 512);

        const drawPeaceBear = (
          cx: number,
          cy: number,
          isPanda: boolean,
          phaseOffset: number,
        ) => {
          const bob = Math.sin(t * 3.4 + phaseOffset) * 5;
          const tilt = Math.sin(t * 2.4 + phaseOffset) * 0.045;
          const pawBob = Math.sin(t * 5.6 + phaseOffset) * 5.5;
          const pawRot = Math.sin(t * 5.2 + phaseOffset) * 0.16;
          const blinkCycle = (t + phaseOffset * 0.7) % 4.2;
          const isBlinking = blinkCycle > 4.02;

          const outline = '#3b251c';
          const bodyCol = isPanda ? '#ffffff' : '#cc9978';
          const blushCol = isPanda ? '#fab8bf' : '#f4cc86';

          pg.save();
          pg.translate(cx, cy + bob);
          pg.rotate(tilt);

          // 柔和白色外发光轮廓，模拟投影灯亮边
          pg.shadowColor = 'rgba(255, 246, 240, 0.92)';
          pg.shadowBlur = 18;

          // 1) 圆耳（熊猫实心深棕；布布外棕内深棕）
          for (const sx of [-1, 1]) {
            pg.fillStyle = isPanda ? outline : bodyCol;
            pg.strokeStyle = '#ffffff';
            pg.lineWidth = 10;
            pg.beginPath();
            pg.arc(sx * 70, -68, 25, 0, Math.PI * 2);
            pg.stroke();
            pg.fill();

            pg.strokeStyle = outline;
            pg.lineWidth = 6;
            pg.beginPath();
            pg.arc(sx * 70, -68, 24, 0, Math.PI * 2);
            pg.fill();
            pg.stroke();

            if (!isPanda) {
              pg.fillStyle = outline;
              pg.beginPath();
              pg.arc(sx * 70, -68, 13, 0, Math.PI * 2);
              pg.fill();
            }
          }

          // 2) 奶白一二胸前深棕小领结
          if (isPanda) {
            pg.fillStyle = outline;
            pg.strokeStyle = '#ffffff';
            pg.lineWidth = 8;
            pg.beginPath();
            pg.ellipse(-10, 84, 15, 11, -0.35, 0, Math.PI * 2);
            pg.ellipse(10, 84, 15, 11, 0.35, 0, Math.PI * 2);
            pg.stroke();
            pg.fill();
          }

          // 3) 软萌麻糬大脸轮廓（上圆下微鼓腮帮）
          const traceHead = () => {
            pg.beginPath();
            pg.moveTo(0, -82);
            pg.bezierCurveTo(64, -82, 92, -46, 94, -2);
            pg.bezierCurveTo(96, 44, 80, 74, 0, 74);
            pg.bezierCurveTo(-80, 74, -96, 44, -94, -2);
            pg.bezierCurveTo(-92, -46, -64, -82, 0, -82);
            pg.closePath();
          };

          // 白色贴纸外描边
          traceHead();
          pg.strokeStyle = '#ffffff';
          pg.lineWidth = 12;
          pg.stroke();

          // 脸部底色 + 深棕描边
          pg.shadowBlur = 0;
          traceHead();
          pg.fillStyle = bodyCol;
          pg.fill();
          pg.strokeStyle = outline;
          pg.lineWidth = 6.5;
          pg.stroke();

          // 4) 大圆腮红
          pg.fillStyle = blushCol;
          for (const sx of [-1, 1]) {
            pg.beginPath();
            pg.ellipse(sx * 64, 30, 21, 18, 0, 0, Math.PI * 2);
            pg.fill();
          }

          // 5) 低位圆眼睛（带偶尔眨眼）
          pg.fillStyle = outline;
          pg.strokeStyle = outline;
          pg.lineWidth = 4.5;
          pg.lineCap = 'round';
          for (const sx of [-1, 1]) {
            if (isBlinking) {
              pg.beginPath();
              pg.moveTo(sx * 45 - 8, 8);
              pg.quadraticCurveTo(sx * 45, 2, sx * 45 + 8, 8);
              pg.stroke();
            } else {
              pg.beginPath();
              pg.arc(sx * 45, 8, 10, 0, Math.PI * 2);
              pg.fill();
            }
          }

          // 6) 经典 w 嘴 + 开心小舌头
          pg.fillStyle = '#f4848c';
          pg.beginPath();
          pg.ellipse(0, 23, 8.5, 13, 0, 0, Math.PI * 2);
          pg.fill();
          pg.strokeStyle = outline;
          pg.lineWidth = 4;
          pg.stroke();

          pg.fillStyle = bodyCol;
          pg.beginPath();
          pg.rect(-18, 0, 36, 15);
          pg.fill();

          pg.strokeStyle = outline;
          pg.lineWidth = 4.2;
          pg.lineCap = 'round';
          pg.beginPath();
          pg.moveTo(-12, 7);
          pg.quadraticCurveTo(-6, 18, 0, 9);
          pg.quadraticCurveTo(6, 18, 12, 7);
          pg.stroke();

          // 7) 招牌「手指比耶 ✌️」小爪子（带上下摆动动画）
          pg.save();
          pg.translate(-44, 54 + pawBob);
          pg.rotate(-0.18 + pawRot);

          // 两根比耶手指 + 圆润手掌
          pg.fillStyle = bodyCol;
          pg.strokeStyle = outline;
          pg.lineWidth = 5.5;
          pg.lineJoin = 'round';

          // 手指 1（竖起）
          pg.beginPath();
          pg.ellipse(-6, -24, 9.5, 16, -0.22, 0, Math.PI * 2);
          pg.fill();
          pg.stroke();
          // 手指 2（斜起成 V）
          pg.beginPath();
          pg.ellipse(12, -20, 9.5, 15.5, 0.36, 0, Math.PI * 2);
          pg.fill();
          pg.stroke();
          // 圆润手掌底座
          pg.beginPath();
          pg.ellipse(2, 2, 24, 21, 0, 0, Math.PI * 2);
          pg.fill();
          pg.stroke();
          // 弯曲拇指小弧线
          pg.lineWidth = 4.2;
          pg.beginPath();
          pg.arc(4, 3, 9.5, -0.4, Math.PI * 0.95);
          pg.stroke();
          pg.restore();

          pg.restore();
        };

        // 左：奶白一二，右：焦糖布布（并排投影，整体上移至树冠中上部宽阔区）
        drawPeaceBear(148, 236, true, 0);
        drawPeaceBear(364, 236, false, 1.35);

        // 上方点缀缓缓闪烁的爱心
        const spAlpha = 0.72 + 0.28 * Math.sin(t * 3.8);
        pg.fillStyle = `rgba(255, 188, 212, ${spAlpha})`;
        pg.beginPath();
        pg.moveTo(256, 126);
        pg.bezierCurveTo(234, 110, 232, 88, 246, 86);
        pg.bezierCurveTo(254, 84, 256, 94, 256, 94);
        pg.bezierCurveTo(256, 94, 258, 84, 266, 86);
        pg.bezierCurveTo(280, 88, 278, 110, 256, 126);
        pg.fill();

        htn.projTex.needsUpdate = true;
      }
    }

    // 5) 树下「一二 & 布布」10 秒许愿拍照小剧场
    if (htn.dioramaGroup.visible) {
      // 28 秒完整夜景小剧场：0-8s 许愿赏树 -> 8-13s 转身商量动作 -> 13-18s 4 套轮换 Pose + 3 秒红灯倒计时 + 16.2s 闪光 -> 18-23.2s 凑到相机后看成片冒气泡 -> 23.2-28s 欢呼回位
      const cyc = t % 28.0;
      const poseIdx = Math.floor(t / 28.0) % 4;
      const yPt = htn.yierMesh.userData.parts as PlaneParts | undefined;
      const bPt = htn.bubuMesh.userData.parts as PlaneParts | undefined;
      const lerpYaw = (cur: number, target: number) => {
        let diff = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        return cur + diff * Math.min(1, dt * 8);
      };

      const setActor = (
        mesh: THREE.Group,
        pt: PlaneParts | undefined,
        sideSign: number, // -1 = 一二(左), +1 = 布布(右)
      ) => {
        if (!pt) return;
        const fp = pt.headMesh.userData.faceParts as HeadFaceParts | undefined;
        let tx = sideSign * 0.31;
        let tz = -1.36;
        let targetYaw = -sideSign * 0.18;
        pt.animRoot.rotation.set(0, 0, 0);
        pt.leftFoot.rotation.x = 0;
        pt.rightFoot.rotation.x = 0;
        pt.headPivot.rotation.set(0, 0, 0);

        if (cyc < 8.0) {
          // 1) 面向爱心树（+Z）仰望许愿，偶尔转头对视点头
          targetYaw = -sideSign * 0.18;
          pt.animRoot.position.y = Math.sin(t * 2.0 + sideSign) * 0.015;
          const glance = cyc > 3.6 && cyc < 5.6 ? Math.sin(((cyc - 3.6) / 2.0) * Math.PI) : 0;
          pt.headPivot.rotation.x = -0.32 * (1 - glance * 0.65);
          pt.headPivot.rotation.y = -sideSign * 0.55 * glance;
          pt.headPivot.rotation.z = sideSign * 0.06;
          pt.leftArm.rotation.set(-1.02, 0, 0.44);
          pt.rightArm.rotation.set(-1.02, 0, -0.44);
          if (fp) { fp.mouthW.visible = true; fp.mouthOpen.visible = false; }
        } else if (cyc < 13.0) {
          // 2) 转身面向相机并稍微靠拢商量摆拍姿势
          const p = Math.min(1, (cyc - 8.0) / 1.4);
          tx = sideSign * THREE.MathUtils.lerp(0.31, 0.25, p);
          tz = THREE.MathUtils.lerp(-1.36, -1.42, p);
          targetYaw = Math.PI + sideSign * 0.16;
          const talk = Math.sin(t * 6.5 + sideSign);
          pt.animRoot.position.y = Math.abs(talk) * 0.02;
          pt.headPivot.rotation.y = -sideSign * 0.32 * Math.abs(Math.sin((cyc - 8.0) * 1.1));
          pt.headPivot.rotation.z = sideSign * 0.1;
          pt.leftArm.rotation.set(-0.35 + talk * 0.2, 0, 0.35);
          pt.rightArm.rotation.set(-0.35 - talk * 0.2, 0, -0.35);
          if (fp) { fp.mouthW.visible = true; fp.mouthOpen.visible = false; }
        } else if (cyc < 18.0) {
          // 3) 4 套轮换双人摆拍 Pose（16.2s 闪光定格）
          tz = -1.42;
          if (poseIdx === 0) {
            // Pose 0：经典贴贴比心
            tx = sideSign * 0.22;
            targetYaw = Math.PI + sideSign * 0.14;
            pt.animRoot.position.y = 0;
            pt.animRoot.rotation.z = sideSign * 0.11;
            pt.headPivot.rotation.z = sideSign * 0.16;
            if (sideSign < 0) {
              pt.rightArm.rotation.set(-0.25, 0, -2.25);
              pt.leftArm.rotation.set(-0.2, 0, 0.45);
            } else {
              pt.leftArm.rotation.set(-0.25, 0, 2.25);
              pt.rightArm.rotation.set(-0.2, 0, -0.45);
            }
          } else if (poseIdx === 1) {
            // Pose 1：一二抢镜高高跳拍，布布稳稳比耶
            tx = sideSign * 0.27;
            targetYaw = Math.PI + sideSign * 0.12;
            if (sideSign < 0) {
              const jumpP = cyc >= 15.65 && cyc <= 16.85 ? Math.sin(((cyc - 15.65) / 1.2) * Math.PI) : 0;
              pt.animRoot.position.y = jumpP * 0.28;
              pt.leftArm.rotation.set(-0.2, 0, 1.55 + jumpP * 0.65);
              pt.rightArm.rotation.set(-0.2, 0, -1.55 - jumpP * 0.65);
              pt.leftFoot.rotation.x = jumpP * 0.55;
              pt.rightFoot.rotation.x = -jumpP * 0.55;
            } else {
              pt.animRoot.position.y = 0;
              pt.rightArm.rotation.set(-0.45, 0, -1.45);
              pt.leftArm.rotation.set(-0.2, 0, 0.35);
            }
          } else if (poseIdx === 2) {
            // Pose 2：俏皮大幅歪头杀 + 双手托腮
            tx = sideSign * 0.24;
            targetYaw = Math.PI + sideSign * 0.1;
            pt.animRoot.position.y = 0;
            pt.headPivot.rotation.z = -sideSign * 0.34 + Math.sin(t * 4) * 0.05;
            pt.leftArm.rotation.set(-1.35, 0, 0.55);
            pt.rightArm.rotation.set(-1.35, 0, -0.55);
          } else {
            // Pose 3：背靠背酷拍，闪光前齐刷刷回头看镜头
            tx = sideSign * 0.19;
            targetYaw = Math.PI - sideSign * 1.15;
            pt.animRoot.position.y = 0;
            pt.headPivot.rotation.y = sideSign * 0.92;
            pt.headPivot.rotation.x = -0.06;
            pt.leftArm.rotation.set(-0.15, 0, 0.48);
            pt.rightArm.rotation.set(-0.15, 0, -0.48);
          }
          if (fp) { fp.mouthW.visible = false; fp.mouthOpen.visible = true; }
        } else if (cyc < 23.2) {
          // 4) 绕到三脚架相机背面凑在一起低头看成片
          const walkP = Math.min(1, (cyc - 18.0) / 1.4);
          const arcOut = Math.sin(walkP * Math.PI) * 0.42;
          tx = THREE.MathUtils.lerp(sideSign * 0.25, sideSign * 0.19, walkP) + sideSign * arcOut;
          tz = THREE.MathUtils.lerp(-1.42, -2.54, walkP);
          if (walkP < 1) {
            targetYaw = Math.PI - sideSign * 0.35;
            const wStep = Math.sin(t * 11);
            pt.animRoot.position.y = Math.abs(wStep) * 0.04;
            pt.leftFoot.rotation.x = wStep * 0.75;
            pt.rightFoot.rotation.x = -wStep * 0.75;
            pt.leftArm.rotation.set(-wStep * 0.65, 0, 0.15);
            pt.rightArm.rotation.set(wStep * 0.65, 0, -0.15);
          } else {
            // 面对相机背面（+Z）凑头看照片并点头
            targetYaw = -sideSign * 0.24;
            pt.animRoot.position.y = 0;
            pt.animRoot.rotation.x = 0.16;
            pt.headPivot.rotation.x = 0.14 + Math.sin(t * 4.5 + sideSign) * 0.08;
            pt.headPivot.rotation.z = sideSign * 0.08;
            pt.leftArm.rotation.set(-0.45, 0, 0.22);
            pt.rightArm.rotation.set(-0.45, 0, -0.22);
          }
          if (fp) { fp.mouthW.visible = false; fp.mouthOpen.visible = true; }
        } else {
          // 5) 看完照片开心欢呼小跳，再悠闲走回树池边
          if (cyc < 25.0) {
            tx = sideSign * 0.22;
            tz = -2.54;
            targetYaw = -sideSign * 0.65;
            const jump = Math.abs(Math.sin((cyc - 23.2) * Math.PI * 2.2));
            pt.animRoot.position.y = jump * 0.11;
            pt.leftArm.rotation.set(0, 0, 1.25 + jump * 0.35);
            pt.rightArm.rotation.set(0, 0, -1.25 - jump * 0.35);
            if (fp) { fp.mouthW.visible = false; fp.mouthOpen.visible = true; }
          } else {
            const backP = Math.min(1, (cyc - 25.0) / 2.6);
            const arcOut = Math.sin(backP * Math.PI) * 0.44;
            tx = THREE.MathUtils.lerp(sideSign * 0.22, sideSign * 0.31, backP) + sideSign * arcOut;
            tz = THREE.MathUtils.lerp(-2.54, -1.36, backP);
            targetYaw = backP < 0.85 ? -sideSign * 0.25 : -sideSign * 0.18;
            const wStep = backP < 1 ? Math.sin(t * 9.5) : 0;
            pt.animRoot.position.y = Math.abs(wStep) * 0.035;
            pt.leftFoot.rotation.x = wStep * 0.65;
            pt.rightFoot.rotation.x = -wStep * 0.65;
            pt.leftArm.rotation.set(-wStep * 0.55, 0, 0.12);
            pt.rightArm.rotation.set(wStep * 0.55, 0, -0.12);
            if (fp) { fp.mouthW.visible = true; fp.mouthOpen.visible = false; }
          }
        }

        mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, tx, Math.min(1, dt * 8));
        mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, tz, Math.min(1, dt * 8));
        mesh.rotation.y = lerpYaw(mesh.rotation.y, targetYaw);
      };

      setActor(htn.yierMesh, yPt, -1);
      setActor(htn.bubuMesh, bPt, 1);

      // 3 秒自拍红灯倒计时（13.2s - 16.2s 由慢到快闪 3 下）
      const redBlink =
        (cyc >= 13.2 && cyc < 13.7) ||
        (cyc >= 14.3 && cyc < 14.7) ||
        (cyc >= 15.25 && cyc < 15.5) ||
        (cyc >= 15.75 && cyc < 16.0);
      htn.timerLedMat.opacity = redBlink ? 0.98 : 0;

      // 相机背面小取景屏在看照片阶段亮起暖白微光
      htn.camScreenMat.opacity = cyc >= 18.8 && cyc < 23.4 ? 0.88 : 0;

      // 看成片气泡（按 4 套 Pose 切换专属台词）
      if (ctx.photoReviewBubble) {
        const reviewLines = [
          '这张把爱心树也拍进去啦！',
          '哈哈一二宝刚才跳得好高~',
          '布布歪头好可爱呀~',
          '背靠背这张太酷啦！',
        ];
        const showReview = cyc >= 19.4 && cyc < 23.0;
        ctx.photoReviewBubble.visible = showReview;
        if (showReview) {
          ctx.photoReviewBubble.text.textContent = reviewLines[poseIdx];
        }
      }

      // 相机闪光灯每 28 秒在 cyc = 16.2s 触发一次脉冲
      if (cyc >= 16.2 && cyc < 16.75) {
        const fp = 1 - (cyc - 16.2) / 0.55;
        htn.flashLight.intensity = ctx.quality === 'low' ? 0 : fp * fp * 4.5;
        htn.flashHaloMat.opacity = fp * 0.95;
        htn.flashHalo.scale.setScalar(0.6 + (1 - fp) * 1.4);
      } else {
        htn.flashLight.intensity = 0;
        htn.flashHaloMat.opacity = 0;
      }
    } else if (ctx.photoReviewBubble) {
      ctx.photoReviewBubble.visible = false;
    }
  }
}

export function updateRideToysAndBoardProps(ctx: EngineCtx, dt: number, t: number): void {
  const smooth01 = (v: number) => {
    const c = Math.max(0, Math.min(1, v));
    return c * c * (3 - 2 * c);
  };
  if (t >= ctx.nextGlobalCakeEatAt) {
    const cakePool = ctx.world.rideToys.filter((r) => r.cakeEat && r.cakeEat.eatStart < 0);
    if (cakePool.length > 0) {
      const picked = cakePool[(Math.random() * cakePool.length) | 0];
      picked.cakeEat!.eatStart = t;
    }
    const baseGap = ctx.timeOfDay === 'evening' ? 25 + Math.random() * 10 : 50 + Math.random() * 20;
    ctx.nextGlobalCakeEatAt = t + baseGap;
  }

  for (const rt of ctx.world.rideToys) {
    const w = t * 1.45 + rt.phase;
    const rock = Math.sin(w);
    rt.rockerPivot.rotation.x = rock * 0.095;
    rt.rockerPivot.position.y = Math.abs(rock) * 0.012;
    rt.riderPivot.rotation.x = Math.sin(w - 0.55) * 0.085;
    let headRotX = Math.sin(w - 0.95) * 0.07;
    const headRotY = 0;
    let headRotZ = Math.sin(t * 0.7 + rt.phase) * 0.045;

    const ce = rt.cakeEat;
    if (ce) {
      if (ce.eatStart >= 0) {
        const p = (t - ce.eatStart) / ce.eatDur;
        if (p >= 1) {
          ce.eatStart = -1;
          ce.restArmGroup.visible = true;
          ce.eatArmPivot.visible = false;
          ce.eatArmPivot.rotation.set(0, 0, 0);
          ce.cakeGroup.visible = true;
          ce.cakeGroup.position.set(0.145, 0.128, 0.28);
          ce.cakeGroup.scale.setScalar(1.45);
          ce.cakeSlice1.visible = true;
          ce.cakeSlice1.scale.setScalar(1);
          ce.cakeSlice2.visible = true;
          ce.cakeSlice2.scale.setScalar(1);
          ce.mouthClosed.visible = true;
          ce.mouthOpen.visible = false;
          ce.mouthOpen.scale.set(1, 1, 1);
          ce.jawPivot.rotation.x = 0;
          ce.blushMeshes.forEach((bm) => bm.scale.set(1.04, 1.0, 0.24));
          ce.normalEyes.forEach((em) => (em.visible = true));
          ce.happyEyes.forEach((em) => (em.visible = false));
        } else {
          ce.restArmGroup.visible = false;
          ce.eatArmPivot.visible = true;

          // 3口吃掉草莓小蛋糕：0 = 脸侧举着展示, 1 = 准确塞入嘴口中心
          let feed = 0;
          if (p < 0.12) {
            feed = 0;
          } else if (p < 0.22) {
            feed = smooth01((p - 0.12) / 0.10); // 第1口送入嘴中
          } else if (p < 0.30) {
            feed = 1 - smooth01((p - 0.22) / 0.08);
          } else if (p < 0.40) {
            feed = 0; // 咀嚼第1口
          } else if (p < 0.50) {
            feed = smooth01((p - 0.40) / 0.10); // 第2口送入嘴中
          } else if (p < 0.58) {
            feed = 1 - smooth01((p - 0.50) / 0.08);
          } else if (p < 0.68) {
            feed = 0; // 咀嚼第2口
          } else if (p < 0.78) {
            feed = smooth01((p - 0.68) / 0.10); // 第3口连草莓一起塞入嘴中
          } else if (p < 0.86) {
            feed = 1 - smooth01((p - 0.78) / 0.08);
          } else {
            feed = 0;
          }

          // 负 Y 旋转向内摆动，让蛋糕精确进入嘴巴中心 (x≈0, y≈0.40, z≈0.245)
          ce.eatArmPivot.rotation.set(-0.12 * feed, -0.92 * feed, 0.16 * feed);

          // 第1口(0.22)吃掉第1瓣，第2口(0.50)吃掉第2瓣，第3口(0.78)整块吃光
          const popIn = p < 0.07 ? smooth01(p / 0.07) : 1;
          ce.cakeSlice1.visible = p < 0.22;
          if (p >= 0.18 && p < 0.22) {
            ce.cakeSlice1.scale.setScalar(1 - smooth01((p - 0.18) / 0.04) * 0.7);
          } else {
            ce.cakeSlice1.scale.setScalar(1);
          }

          ce.cakeSlice2.visible = p < 0.50;
          if (p >= 0.46 && p < 0.50) {
            ce.cakeSlice2.scale.setScalar(1 - smooth01((p - 0.46) / 0.04) * 0.7);
          } else {
            ce.cakeSlice2.scale.setScalar(1);
          }

          let stuff3Scale = 1;
          if (p >= 0.73 && p < 0.78) {
            stuff3Scale = 1 - smooth01((p - 0.73) / 0.05) * 0.85;
          }
          ce.cakeGroup.visible = p < 0.78;
          ce.cakeGroup.position.set(0.145, 0.128, 0.28);
          ce.cakeGroup.scale.setScalar(1.45 * Math.max(0.05, popIn * stuff3Scale));

          // 3D 张嘴接住蛋糕 + 舒缓自然的咀嚼频率
          const bite1Open = p >= 0.14 && p <= 0.24;
          const bite2Open = p >= 0.42 && p <= 0.52;
          const bite3Open = p >= 0.70 && p <= 0.80;
          const isChewing =
            (p > 0.24 && p < 0.41) || (p > 0.52 && p < 0.69) || (p > 0.80 && p < 0.95);

          if (bite1Open || bite2Open || bite3Open) {
            ce.mouthClosed.visible = false;
            ce.mouthOpen.visible = true;
            const dur = 0.10;
            const start = bite1Open ? 0.14 : bite2Open ? 0.42 : 0.70;
            const openPeak = Math.sin(smooth01((p - start) / dur) * Math.PI);
            ce.mouthOpen.scale.set(1.0 + openPeak * 0.24, 0.9 + openPeak * 0.42, 1.0 + openPeak * 0.35);
            ce.jawPivot.rotation.x = 0.2 + openPeak * 0.45;
          } else if (isChewing) {
            // 舒缓可爱的慢速咀嚼（约 1.2 次/秒）
            const chewWave = 0.5 + 0.5 * Math.sin(t * 7.5);
            ce.mouthClosed.visible = false;
            ce.mouthOpen.visible = true;
            ce.mouthOpen.scale.set(0.95, 0.45 + chewWave * 0.38, 0.9);
            ce.jawPivot.rotation.x = 0.06 + chewWave * 0.28;
          } else {
            ce.mouthClosed.visible = true;
            ce.mouthOpen.visible = false;
            ce.jawPivot.rotation.x = 0;
          }

          const cheekPuff = isChewing ? 1 + (0.5 + 0.5 * Math.sin(t * 7.5)) * 0.16 : 1;
          ce.blushMeshes.forEach((bm) =>
            bm.scale.set(1.04 * cheekPuff, 1.0 * cheekPuff, 0.24 * (1 + (cheekPuff - 1) * 1.4)),
          );

          const isHappy = p >= 0.22 && p < 0.95;
          ce.normalEyes.forEach((em) => (em.visible = !isHappy));
          ce.happyEyes.forEach((em) => (em.visible = isHappy));

          headRotX += feed * 0.1 + (isChewing ? Math.abs(Math.sin(t * 7.5)) * 0.04 : 0);
          if (isChewing) {
            headRotZ += Math.sin(t * 5.2) * 0.055;
          }
        }
      }
    }

    rt.headPivot.rotation.set(headRotX, headRotY, headRotZ);
  }
}

export function updateWaterLotusWillowAndPetals(ctx: EngineCtx, dt: number, t: number): void {
  const wy = ctx.world.waterY;
  if (ctx.world.moatTex) {
    ctx.world.moatTex.offset.x -= dt * 0.068;
    ctx.world.moatTex.offset.y += Math.sin(t * 0.6) * dt * 0.008;
  }
  if (ctx.world.waterNormalTex) {
    ctx.world.waterNormalTex.offset.x -= dt * 0.078;
    ctx.world.waterNormalTex.offset.y -= dt * 0.018;
  }
  if (ctx.world.waterUniforms) {
    ctx.world.waterUniforms.uTime.value = t;
  }
  ctx.world.onUpdate?.(t, dt);

  for (const l of ctx.world.lotusList) {
    l.g.position.y = wy + 0.008 + Math.sin(t * 1.6 + l.phase) * 0.012;
  }
  for (const w of ctx.world.willowDrapeList) {
    w.g.rotation.z = Math.sin(t * 1.2 + w.phase) * 0.06;
    w.g.rotation.x = Math.cos(t * 0.9 + w.phase) * 0.04;
  }
  for (let pi = 0; pi < ctx.world.petals.length; pi++) {
    const p = ctx.world.petals[pi];
    if (ctx.quality === 'low' && pi % 2 === 1) {
      p.m.visible = false;
      continue;
    }
    p.m.visible = true;
    p.m.position.y -= p.speed * dt;
    p.m.position.x += Math.sin(t * 1.5 + p.sway) * 0.35 * dt;
    p.m.rotation.x += dt * 1.8;
    p.m.rotation.z += dt * 1.3;
    if (p.m.position.y < wy) {
      p.m.position.y = rnd(2.8, 4.6);
      p.m.position.x = Math.cos(p.ang) * p.baseR;
      p.m.position.z = Math.sin(p.ang) * p.baseR;
    }
  }
}

export function updateBoardVisualMarkers(ctx: EngineCtx, dt: number, t: number): void {
  const h = ctx.turnArrow.userData.home as { x: number; z: number };
  ctx.turnArrow.position.set(h.x, 2.05 + Math.sin(t * 2.6) * 0.16, h.z);
  ctx.turnArrow.rotation.y += dt * 1.4;
  if (ctx.world.shopSignSways) {
    for (const sw of ctx.world.shopSignSways) {
      sw.pivot.rotation.z = Math.sin(t * 1.85 + sw.phase) * 0.085;
    }
  }
  if (ctx.world.flightHoverPlanes) {
    const flightResting = ctx.hasGlobalEvent('flightRest');
    for (const fh of ctx.world.flightHoverPlanes) {
      const occupied = ctx.planes.some(
        (q) => q.pos >= 1 && q.pos <= 50 && ctx.ringIndexOf(q) === fh.ringIdx,
      );
      const targetSc = occupied ? 0 : flightResting ? 0.84 : 1;
      fh.curScale = THREE.MathUtils.lerp(fh.curScale, targetSc, Math.min(1, dt * 10));
      const vis = fh.curScale > 0.02;
      fh.group.visible = vis;
      fh.ringMat.opacity = vis
        ? fh.curScale * (flightResting ? 0.12 : 0.28 + Math.sin(t * 3.0 + fh.phase) * 0.12)
        : 0;
      if (vis) {
        const bob = flightResting
          ? Math.sin(t * 1.1 + fh.phase) * 0.015 - 0.14
          : Math.sin(t * 2.8 + fh.phase) * 0.06;
        fh.group.position.y = fh.baseY + bob + (1 - fh.curScale) * 0.25;
        fh.group.scale.setScalar(fh.curScale);
        fh.model.rotation.z = flightResting
          ? Math.sin(t * 0.9 + fh.phase) * 0.03
          : Math.sin(t * 2.1 + fh.phase) * 0.14;
        const prop = fh.model.userData.prop as THREE.Object3D | undefined;
        if (prop) prop.rotation.z += dt * (flightResting ? 1.2 : 15);
      }
    }
  }

  if (ctx.world.mysteryLanterns) {
    for (const ml of ctx.world.mysteryLanterns) {
      if (!ml.group.visible) continue;
      const age = Math.max(0, (ctx.timeMs - ml.spawnAtMs) / 380);
      if (age < 1) {
        const easeOut = 1 - Math.pow(1 - age, 3);
        const popScale = easeOut + Math.sin(age * Math.PI) * 0.16;
        ml.group.scale.setScalar(Math.max(0.01, popScale));
      } else {
        ml.group.scale.setScalar(1);
      }
      const isGood = ml.kind === 'good';
      ml.lanternBody.position.y = 0.48 + Math.sin(t * (isGood ? 2.2 : 2.7) + ml.phase) * 0.055;
      ml.lanternBody.rotation.y = t * (isGood ? 0.78 : 1.02) + ml.phase;
      ml.lanternBody.rotation.z = Math.sin(t * (isGood ? 1.5 : 2.1) + ml.phase) * (isGood ? 0.045 : 0.085);
      if (isGood) {
        ml.haloRing.rotation.z = t * 1.45 + ml.phase;
      } else {
        ml.haloRing.rotation.z = -t * 1.9 + ml.phase;
        ml.haloRing.rotation.x = Math.PI / 2.6 + Math.sin(t * 2.1 + ml.phase) * 0.16;
      }
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.1 + ml.phase);
      ml.ringMat.opacity = 0.38 + pulse * 0.28;
      ml.outerRingMat.opacity = 0.2 + pulse * 0.22;
      ml.haloRingMat.opacity = 0.52 + pulse * 0.28;
      ml.groundRing.scale.setScalar(0.94 + pulse * 0.14);
    }
  }
  for (const hm of ctx.honeyPotMeshes) {
    if (!hm.group.visible) continue;
    const age = Math.max(0, (ctx.timeMs - hm.spawnAtMs) / 360);
    if (age < 1) {
      const easeOut = 1 - Math.pow(1 - age, 3);
      const popScale = easeOut + Math.sin(age * Math.PI) * 0.16;
      hm.group.scale.setScalar(Math.max(0.01, popScale));
    } else {
      hm.group.scale.setScalar(1);
    }
    hm.potBody.position.y = 0.14 + Math.sin(t * 2.4 + hm.phase) * 0.02;
    hm.potBody.rotation.y = Math.sin(t * 1.1 + hm.phase) * 0.18;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + hm.phase);
    hm.ringMat.opacity = 0.45 + pulse * 0.35;
    hm.badgeSprite.position.y = 0.78 + Math.sin(t * 2.4 + hm.phase) * 0.03;
  }
  if (ctx.phase === 'honeyPotPlace') {
    const hpPulse = 0.5 + 0.5 * Math.sin(t * 4.5);
    for (const hmh of ctx.honeyPotHintMeshes) {
      if (!hmh.group.visible) continue;
      const isHov = hmh.ringIdx === ctx.hoveredHoneyPotRingIdx;
      hmh.fillMat.color.setHex(isHov ? 0x10b981 : 0xfbbf24);
      hmh.ringMat.color.setHex(isHov ? 0x059669 : 0xf59e0b);
      hmh.fillMat.opacity = isHov ? 0.46 : 0.16 + hpPulse * 0.16;
      hmh.ringMat.opacity = isHov ? 0.96 : 0.55 + hpPulse * 0.32;
      hmh.group.scale.setScalar(isHov ? 1.14 : 0.96 + hpPulse * 0.06);
    }
  }
}

export function updateCourtFencesPulse(ctx: EngineCtx, t: number): void {
  const fencePulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  ctx.world.courtFences.forEach((cf) => {
    if (cf.active) {
      if (cf.pulse) {
        cf.woodMat.emissiveIntensity = 0.08 + fencePulse * 0.92;
        cf.trimMat.emissiveIntensity = 0.15 + fencePulse * 1.35;
        cf.capMat.emissiveIntensity = 0.35 + fencePulse * 2.15;
      } else {
        cf.woodMat.emissiveIntensity = 0.42;
        cf.trimMat.emissiveIntensity = 0.65;
        cf.capMat.emissiveIntensity = 1.05;
      }
    }
  });
}
