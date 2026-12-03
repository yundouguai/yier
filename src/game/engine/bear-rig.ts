import * as THREE from 'three';
import { HeadFaceParts, PlaneData, PlaneParts } from '../pieces';

export function setBearFace(
  plane: PlaneData,
  opts: { squint?: boolean; mouthOpen?: boolean },
): void {
  const pt = plane.mesh.userData.parts as PlaneParts | undefined;
  const fp = pt?.headMesh.userData.faceParts as HeadFaceParts | undefined;
  if (!fp) return;
  const sq = Boolean(opts.squint);
  const mo = Boolean(opts.mouthOpen);
  fp.leftEye.visible = !sq;
  fp.rightEye.visible = !sq;
  fp.leftSquint.visible = sq;
  fp.rightSquint.visible = sq;
  fp.mouthW.visible = !mo;
  fp.mouthOpen.visible = mo;
}

export function resetBearRig(plane: PlaneData, yaw?: number): void {
  const m = plane.mesh;
  const pt = m.userData.parts as PlaneParts;
  if (yaw !== undefined) m.rotation.set(0, yaw, 0);
  pt.animRoot.position.set(0, 0, 0);
  pt.animRoot.rotation.set(0, 0, 0);
  pt.animRoot.scale.set(1, 1, 1);
  pt.headPivot.rotation.set(0, 0, 0);
  pt.leftArm.rotation.set(0, 0, 0);
  pt.rightArm.rotation.set(0, 0, 0);
  pt.leftFoot.rotation.set(0, 0, 0);
  pt.rightFoot.rotation.set(0, 0, 0);
  setBearFace(plane, { squint: false, mouthOpen: false });
  plane.animating = false;
}

export function applyCheekSquishDeform(
  plane: PlaneData,
  contactPlanesLocal: { nx: number; nz: number; maxProj: number }[],
  mouthVariant: 'w' | 'open' = 'w',
): void {
  const pt = plane.mesh.userData.parts as PlaneParts | undefined;
  if (!pt || !pt.headMesh) return;
  const geo = pt.headMesh.geometry;
  const basePos = geo.userData.basePos as Float32Array | undefined;
  if (!basePos) return;

  const faceParts = pt.headMesh.userData.faceParts as HeadFaceParts | undefined;
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;

  if (contactPlanesLocal.length === 0) {
    if (geo.userData.squished) {
      arr.set(basePos);
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
      geo.userData.squished = false;
      geo.userData.squashSig = '';
    }
    if (faceParts) {
      const isAsleep = Boolean(plane.honeySleep);
      faceParts.leftEye.visible = !isAsleep;
      faceParts.rightEye.visible = !isAsleep;
      faceParts.leftSquint.visible = isAsleep;
      faceParts.rightSquint.visible = isAsleep;
      const lbPos = faceParts.leftBlush.userData.basePos as THREE.Vector3 | undefined;
      const lbScale = faceParts.leftBlush.userData.baseScale as THREE.Vector3 | undefined;
      if (lbPos) faceParts.leftBlush.position.copy(lbPos);
      if (lbScale) faceParts.leftBlush.scale.copy(lbScale);
      const rbPos = faceParts.rightBlush.userData.basePos as THREE.Vector3 | undefined;
      const rbScale = faceParts.rightBlush.userData.baseScale as THREE.Vector3 | undefined;
      if (rbPos) faceParts.rightBlush.position.copy(rbPos);
      if (rbScale) faceParts.rightBlush.scale.copy(rbScale);
      faceParts.mouthW.visible = true;
      faceParts.mouthOpen.visible = false;
    }
    return;
  }

  const squashSig = contactPlanesLocal
    .map((cp) => `${cp.nx.toFixed(2)},${cp.nz.toFixed(2)},${cp.maxProj.toFixed(3)}`)
    .join('|');
  if (geo.userData.squashSig !== squashSig) {
    geo.userData.squashSig = squashSig;
    for (let i = 0; i < basePos.length; i += 3) {
      let x = basePos[i];
      let y = basePos[i + 1];
      let z = basePos[i + 2];

      for (const cp of contactPlanesLocal) {
        const proj = x * cp.nx + z * cp.nz;
        if (proj > cp.maxProj) {
          const excess = proj - cp.maxProj;
          // 接触面顶点 100% 压平到碰撞中线平面，实现零缝隙贴紧
          x -= cp.nx * excess;
          z -= cp.nz * excess;
          // 挤压侧脸颊向前/两侧软糯鼓出
          if (y >= 0.20 && y <= 0.45) {
            if (z > 0) z += excess * 0.48;
            y += excess * 0.14;
          }
        } else if (proj > cp.maxProj * 0.68 && y >= 0.20 && y <= 0.42) {
          const near = (proj - cp.maxProj * 0.68) / (cp.maxProj * 0.32);
          if (z > 0) z += near * 0.013;
        }
      }
      arr[i] = x;
      arr[i + 1] = y;
      arr[i + 2] = z;
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.userData.squished = true;
  }

  if (faceParts) {
    const squishLeft = contactPlanesLocal.some((cp) => cp.nx < -0.35);
    const squishRight = contactPlanesLocal.some((cp) => cp.nx > 0.35);
    faceParts.leftEye.visible = !squishLeft;
    faceParts.leftSquint.visible = squishLeft;
    faceParts.rightEye.visible = !squishRight;
    faceParts.rightSquint.visible = squishRight;

    const lbPos = faceParts.leftBlush.userData.basePos as THREE.Vector3 | undefined;
    const lbScale = faceParts.leftBlush.userData.baseScale as THREE.Vector3 | undefined;
    if (lbPos && lbScale) {
      if (squishLeft) {
        faceParts.leftBlush.position.set(lbPos.x + 0.014, lbPos.y + 0.008, lbPos.z + 0.024);
        faceParts.leftBlush.scale.set(1.24, 1.18, 0.48);
      } else {
        faceParts.leftBlush.position.copy(lbPos);
        faceParts.leftBlush.scale.copy(lbScale);
      }
    }

    const rbPos = faceParts.rightBlush.userData.basePos as THREE.Vector3 | undefined;
    const rbScale = faceParts.rightBlush.userData.baseScale as THREE.Vector3 | undefined;
    if (rbPos && rbScale) {
      if (squishRight) {
        faceParts.rightBlush.position.set(rbPos.x - 0.014, rbPos.y + 0.008, rbPos.z + 0.024);
        faceParts.rightBlush.scale.set(1.24, 1.18, 0.48);
      } else {
        faceParts.rightBlush.position.copy(rbPos);
        faceParts.rightBlush.scale.copy(rbScale);
      }
    }

    faceParts.mouthW.visible = mouthVariant === 'w';
    faceParts.mouthOpen.visible = mouthVariant === 'open';
  }
}

/** 保留原版终点举手欢呼待机姿势（备用） */
export function applyGoalCheerIdle(
  p: PlaneData,
  pt: PlaneParts,
  t: number,
  baseScale: number,
): void {
  const v = t * 4.2 + p.phase;
  p.mesh.scale.setScalar(baseScale);
  pt.animRoot.position.y = Math.abs(Math.sin(v)) * 0.09;
  pt.animRoot.rotation.z = Math.sin(v * 0.5) * 0.08;
  pt.leftArm.rotation.z = 1.35 + Math.sin(v * 1.5) * 0.28;
  pt.rightArm.rotation.z = -1.35 - Math.sin(v * 1.5) * 0.28;
  pt.headPivot.rotation.z = Math.sin(v) * 0.12;
  pt.headPivot.rotation.y = Math.sin(v * 0.5) * 0.18;
}

/** 终点到达庆祝：舒缓节奏双手执红绸左右挥甩跳舞动作 */
export function animateSilkRibbon(
  pivot: THREE.Group | undefined,
  phase: number,
  sideSign: number,
): void {
  if (!pivot) return;
  // 向正面（+Z）大弧度挥甩，同时上下轻扬
  pivot.rotation.y = -sideSign * (0.56 + Math.sin(phase - 0.35) * 0.48);
  pivot.rotation.z = sideSign * (-0.1 + Math.cos(phase - 0.5) * 0.28);
  const strip = pivot.userData.ribbonMesh as THREE.Mesh | undefined;
  if (!strip) return;
  const geo = strip.geometry as THREE.BufferGeometry;
  const rest = geo.userData.restPos as Float32Array | undefined;
  if (!rest) return;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  for (let i = 0; i < pos.count; i++) {
    const ix = i * 3;
    const rx = rest[ix];
    const ry = rest[ix + 1];
    const rz = rest[ix + 2];
    const u = Math.min(1, Math.abs(rx) / 0.414);
    const env = Math.pow(u, 1.15);
    arr[ix + 1] = ry + Math.cos(u * 3.8 - phase * 1.3) * env * 0.065;
    arr[ix + 2] = rz + Math.sin(u * 4.4 - phase * 1.5) * env * 0.095;
  }
  pos.needsUpdate = true;
}
