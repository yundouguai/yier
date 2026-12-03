import * as THREE from 'three';
import { HOME_END, TimeOfDay } from '../constants';
import type { EngineCtx } from './types';

const _todColA = new THREE.Color();
const _todColB = new THREE.Color();
const _todPosA = new THREE.Vector3();
const _todPosB = new THREE.Vector3();

export function onEnterTimeOfDay(ctx: EngineCtx, tod: TimeOfDay): void {
  if ((tod === 'noon' || tod === 'afternoon') && ctx.mapConfig.enableCritterSpawns) {
    ctx.after(3500, () => {
      if (ctx.disposed || (ctx.timeOfDay !== 'noon' && ctx.timeOfDay !== 'afternoon')) return;
      ctx.world.spawnCritter?.('bird', { species: 'seagull', perch: true });
    });
  }
  if (tod === 'evening') {
    const nowT = ctx.clock.elapsedTime;
    if (ctx.nextGlobalCakeEatAt - nowT > 18) {
      ctx.nextGlobalCakeEatAt = nowT + 6 + Math.random() * 8;
    }
  }
}

export function syncTimeOfDay(ctx: EngineCtx): void {
  const maxDone = Math.max(
    0,
    ...ctx.players.map((_, pid) => ctx.planesOf(pid).filter((p) => p.pos === HOME_END).length),
  );
  if (maxDone >= 4 && !ctx.stage4CampfireActive) {
    ctx.stage4CampfireActive = true;
    ctx.setMsg('🔥 有人全员完赛！中央骰台升起了温暖篝火~');
  }
  const stage = Math.min(3, maxDone);
  if (stage <= ctx.maxDoneStage) return;
  ctx.maxDoneStage = stage;
  if (stage === 2) {
    ctx.poemCooldown = 1.2;
    const boats = ctx.world.boats;
    if (boats.length >= 2) {
      const diff = Math.atan2(
        Math.sin(boats[1].th - boats[0].th),
        Math.cos(boats[1].th - boats[0].th),
      );
      if (Math.abs(diff) > 0.72) {
        boats[1].th = boats[0].th + 0.56;
      }
    }
  }
  const stageSpeedFloor = stage === 1 ? 1.1 : stage === 2 ? 1.2 : stage >= 3 ? 1.3 : 1.0;
  ctx.gameSpeed = Math.max(stageSpeedFloor, ctx.gameSpeed);
  const order: TimeOfDay[] = ['morning', 'noon', 'afternoon', 'evening'];
  const nextTod = order[stage];
  ctx.todFrom = ctx.mapConfig.timePresets[ctx.timeOfDay];
  ctx.todTo = ctx.mapConfig.timePresets[nextTod];
  ctx.timeOfDay = nextTod;
  ctx.todBlend = 0;
  onEnterTimeOfDay(ctx, nextTod);
  ctx.emitSnapshot();
}

export function applyTimeOfDayLerp(ctx: EngineCtx, k: number): void {
  const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const A = ctx.todFrom;
  const B = ctx.todTo;

  if (ctx.scene.background instanceof THREE.Color) {
    _todColA.setHex(A.skyBgHex);
    _todColB.setHex(B.skyBgHex);
    ctx.scene.background.copy(_todColA).lerp(_todColB, ease);
  }
  if (ctx.world.skyDomeMat) {
    _todColA.setHex(A.skyZenithHex);
    _todColB.setHex(B.skyZenithHex);
    ctx.world.skyDomeMat.uniforms.uZenith.value.copy(_todColA).lerp(_todColB, ease);
    _todColA.setHex(A.skyHorizonHex);
    _todColB.setHex(B.skyHorizonHex);
    ctx.world.skyDomeMat.uniforms.uHorizon.value.copy(_todColA).lerp(_todColB, ease);
  }
  if (ctx.scene.fog instanceof THREE.Fog) {
    _todColA.setHex(A.fogHex);
    _todColB.setHex(B.fogHex);
    ctx.scene.fog.color.copy(_todColA).lerp(_todColB, ease);
    ctx.scene.fog.near = THREE.MathUtils.lerp(A.fogNear, B.fogNear, ease);
    ctx.scene.fog.far = THREE.MathUtils.lerp(A.fogFar, B.fogFar, ease);
  }

  _todColA.setHex(A.hemiSkyHex);
  _todColB.setHex(B.hemiSkyHex);
  ctx.hemiLight.color.copy(_todColA).lerp(_todColB, ease);
  _todColA.setHex(A.hemiGroundHex);
  _todColB.setHex(B.hemiGroundHex);
  ctx.hemiLight.groundColor.copy(_todColA).lerp(_todColB, ease);
  ctx.hemiLight.intensity =
    THREE.MathUtils.lerp(A.hemiIntensity, B.hemiIntensity, ease) +
    (ctx.quality === 'low' ? 0.16 : 0);

  _todColA.setHex(A.sunColorHex);
  _todColB.setHex(B.sunColorHex);
  ctx.sunLight.color.copy(_todColA).lerp(_todColB, ease);
  ctx.sunLight.intensity = THREE.MathUtils.lerp(A.sunIntensity, B.sunIntensity, ease);
  _todPosA.set(...A.sunPosition);
  _todPosB.set(...B.sunPosition);
  ctx.sunLight.position.copy(_todPosA).lerp(_todPosB, ease);

  _todColA.setHex(A.fillColorHex);
  _todColB.setHex(B.fillColorHex);
  ctx.fillLight.color.copy(_todColA).lerp(_todColB, ease);
  ctx.fillLight.intensity = THREE.MathUtils.lerp(A.fillIntensity, B.fillIntensity, ease);

  ctx.scene.environmentIntensity =
    THREE.MathUtils.lerp(A.envIntensity, B.envIntensity, ease) *
    (ctx.quality === 'medium' ? 0.75 : 1);
  ctx.renderer.toneMappingExposure = THREE.MathUtils.lerp(A.exposure, B.exposure, ease);

  const lantVal = THREE.MathUtils.lerp(A.lanternEmissive, B.lanternEmissive, ease);
  ctx.world.lanternMats?.forEach((m) => {
    m.emissiveIntensity = lantVal;
  });

  const nightScale = THREE.MathUtils.lerp(A.lanternLightScale, B.lanternLightScale, ease);
  ctx.world.nightLights?.forEach((nl) => {
    nl.light.intensity = nl.baseIntensity * nightScale;
  });

  const ffOp = THREE.MathUtils.lerp(A.fireflyOpacity, B.fireflyOpacity, ease);
  if (ctx.world.fireflyMat && ctx.world.fireflyPoints) {
    ctx.world.fireflyMat.opacity = ffOp;
    ctx.world.fireflyPoints.visible = ffOp > 0.015;
  }

  const mistOp = THREE.MathUtils.lerp(A.mistOpacity, B.mistOpacity, ease);
  if (ctx.world.mistMat && ctx.world.mistGroup) {
    ctx.world.mistMat.opacity = mistOp;
    ctx.world.mistGroup.visible = ctx.quality !== 'low' && mistOp > 0.015;
  }

  const cloudOp = THREE.MathUtils.lerp(A.cloudOpacity, B.cloudOpacity, ease);
  if (ctx.world.cloudMat && ctx.world.cloudGroup) {
    ctx.world.cloudMat.opacity = cloudOp;
    ctx.world.cloudGroup.visible = ctx.quality !== 'low' && cloudOp > 0.015;
  }

  const leafOp = THREE.MathUtils.lerp(A.leafOpacity, B.leafOpacity, ease);
  if (ctx.world.leafMat && ctx.world.leafPoints) {
    ctx.world.leafMat.opacity = leafOp;
    ctx.world.leafPoints.visible = ctx.quality !== 'low' && leafOp > 0.015;
  }

  const starOp = THREE.MathUtils.lerp(A.starOpacity, B.starOpacity, ease);
  if (ctx.world.nightSkyGroup && ctx.world.starMat && ctx.world.moonMat) {
    ctx.world.starMat.opacity = starOp;
    ctx.world.moonMat.opacity = starOp * 0.92;
    ctx.world.nightSkyGroup.visible = starOp > 0.015;
  }

  const sunriseOp = THREE.MathUtils.clamp(mistOp / 0.45, 0, 1);
  if (ctx.world.sunriseGroup && ctx.world.sunriseDiscMat && ctx.world.sunriseHaloMat) {
    ctx.world.sunriseDiscMat.opacity = sunriseOp * 0.96;
    ctx.world.sunriseHaloMat.opacity = sunriseOp * 0.70;
    ctx.world.sunriseGroup.visible = sunriseOp > 0.015;
  }

  const htn = ctx.world.heartTreeNight;
  if (htn) {
    // 爱心树夜景秀、透明灯带与一二布布拍照小剧场仅在夜晚（evening）开启，下午不触发
    const treeNightScale = THREE.MathUtils.clamp((starOp - 0.25) / 0.71, 0, 1);
    const active = treeNightScale > 0.02;
    htn.heartMat.opacity = treeNightScale * 0.98;
    htn.heartPoints.visible = active;
    htn.groundHaloMat.opacity = treeNightScale * 0.85;
    htn.groundHalo.visible = active;
    htn.spotLight.intensity = treeNightScale * 14.5;
    htn.dioramaGroup.visible = treeNightScale > 0.15;
    htn.baseStripMesh.visible = active;
    htn.baseStripMat.opacity = treeNightScale * 0.88;
    htn.baseStripGlowMesh.visible = active;
    htn.baseStripGlowMat.opacity = treeNightScale * 0.65;
    htn.plaqueMat.emissiveIntensity = 0.2 + treeNightScale * 0.95;
    if (!active) {
      htn.waveHaloMats.forEach((wh) => {
        wh.opacity = 0;
      });
    }
  }

  const bns = ctx.world.boardNightStrips;
  if (bns) {
    const boardNightScale = THREE.MathUtils.clamp((starOp - 0.25) / 0.71, 0, 1);
    const bActive = boardNightScale > 0.02;
    bns.coreMesh.visible = bActive;
    bns.coreMat.opacity = boardNightScale * 0.94;
    bns.glowMesh.visible = bActive;
    bns.glowMat.opacity = boardNightScale * 0.78;
  }

  if (ctx.world.waterMesh && ctx.world.waterMesh.material instanceof THREE.MeshStandardMaterial) {
    _todColA.setHex(A.waterTintHex);
    _todColB.setHex(B.waterTintHex);
    ctx.world.waterMesh.material.color.copy(_todColA).lerp(_todColB, ease);
  }

  if (!ctx.isSoftwareGl && (ctx.todBlend >= 1 || ctx.frameCounter % 3 === 0)) {
    ctx.renderer.shadowMap.needsUpdate = true;
  }
}
