import * as THREE from 'three';
import { LanternKind, Point2D } from '../constants';
import { PlaneData, PlaneParts } from '../pieces';
import { createNumberBadgeTexture } from '../textures';
import type { EngineCtx } from './types';

export function getBadgeTexture(
  ctx: EngineCtx,
  label: string,
  bgColor = '#1f9d55',
): THREE.CanvasTexture {
  const key = `${label}_${bgColor}`;
  let tex = ctx.badgeTexCache.get(key);
  if (!tex) {
    tex = createNumberBadgeTexture(label, ctx.anisotropy, bgColor);
    ctx.badgeTexCache.set(key, tex);
  }
  return tex;
}

export function spawnShieldBreak(ctx: EngineCtx, x: number, z: number): void {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.56, 32),
    new THREE.MeshBasicMaterial({
      color: 0x5be3ff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.34, z);
  ctx.scene.add(ring);

  const bubbleColors = [0xffc2e2, 0xa6f4ff, 0xd9c2ff, 0xffffff];
  const shards: { m: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const mat = new THREE.MeshBasicMaterial({
      color: bubbleColors[i % bubbleColors.length],
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.055 + (i % 3) * 0.015, 10, 8), mat);
    m.position.set(x + Math.cos(a) * 0.25, 0.42, z + Math.sin(a) * 0.25);
    ctx.scene.add(m);
    shards.push({
      m,
      vx: Math.cos(a) * (0.9 + Math.random() * 0.5),
      vy: 0.6 + Math.random() * 0.6,
      vz: Math.sin(a) * (0.9 + Math.random() * 0.5),
    });
  }
  void ctx
    .tween(580, (k) => {
      const e = 1 - Math.pow(1 - k, 2);
      ring.scale.setScalar(1 + e * 2.1);
      ring.material.opacity = 0.95 * (1 - k);
      for (const sh of shards) {
        sh.m.position.x = x + sh.vx * e;
        sh.m.position.y = 0.42 + sh.vy * Math.sin(k * Math.PI * 0.7);
        sh.m.position.z = z + sh.vz * e;
        sh.m.rotation.x += 0.25;
        sh.m.rotation.y += 0.25;
        (sh.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
        sh.m.scale.setScalar(1 - k * 0.5);
      }
    })
    .then(() => {
      ctx.scene.remove(ring);
      ring.geometry.dispose();
      ring.material.dispose();
      for (const sh of shards) {
        ctx.scene.remove(sh.m);
        sh.m.geometry.dispose();
        (sh.m.material as THREE.Material).dispose();
      }
    });
}

export function spawnMochaRecoilFx(ctx: EngineCtx, x: number, z: number): void {
  const ringOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.42, 32),
    new THREE.MeshBasicMaterial({
      color: 0x6ab82e,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ringOuter.rotation.x = -Math.PI / 2;
  ringOuter.position.set(x, 0.24, z);
  ctx.scene.add(ringOuter);

  const ringInner = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.28, 32),
    new THREE.MeshBasicMaterial({
      color: 0xd9f99d,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.set(x, 0.28, z);
  ctx.scene.add(ringInner);

  const leafColors = [0x4d7c0f, 0x6ab82e, 0xa3e635, 0xd9f99d];
  const leafGeo = new THREE.OctahedronGeometry(0.065, 0);
  const leaves: { m: THREE.Mesh; vx: number; vy: number; vz: number; spin: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.14;
    const mat = new THREE.MeshBasicMaterial({
      color: leafColors[i % leafColors.length],
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const m = new THREE.Mesh(leafGeo, mat);
    m.scale.set(1.5, 0.35, 0.72);
    m.position.set(x + Math.cos(a) * 0.2, 0.36, z + Math.sin(a) * 0.2);
    m.rotation.set(0.3, -a, 0.25);
    ctx.scene.add(m);
    leaves.push({
      m,
      vx: Math.cos(a) * (1.35 + (i % 3) * 0.25),
      vy: 0.55 + (i % 2) * 0.35,
      vz: Math.sin(a) * (1.35 + (i % 3) * 0.25),
      spin: (i % 2 === 0 ? 1 : -1) * (6 + (i % 3) * 2),
    });
  }

  void ctx
    .tween(520, (k) => {
      const ease = 1 - Math.pow(1 - k, 2.2);
      ringOuter.scale.setScalar(1 + ease * 3.1);
      (ringOuter.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.95;
      ringInner.scale.setScalar(1 + ease * 2.1);
      (ringInner.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.88;
      leaves.forEach((lf) => {
        lf.m.position.x = x + lf.vx * ease;
        lf.m.position.z = z + lf.vz * ease;
        lf.m.position.y = 0.36 + lf.vy * ease - 0.55 * k * k;
        lf.m.rotation.y += 0.14 * lf.spin * 0.1;
        lf.m.rotation.x += 0.09;
        (lf.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - k * 1.05);
      });
    })
    .then(() => {
      ctx.scene.remove(ringOuter);
      ctx.scene.remove(ringInner);
      ringOuter.geometry.dispose();
      (ringOuter.material as THREE.Material).dispose();
      ringInner.geometry.dispose();
      (ringInner.material as THREE.Material).dispose();
      leaves.forEach((lf) => {
        ctx.scene.remove(lf.m);
        (lf.m.material as THREE.Material).dispose();
      });
      leafGeo.dispose();
    });
}

export function spawnLanternBurst(
  ctx: EngineCtx,
  x: number,
  z: number,
  kind: LanternKind,
): void {
  const group = new THREE.Group();
  group.position.set(x, 0.48, z);
  const primaryHex = kind === 'good' ? 0xffcf48 : 0xb36bff;
  const secondaryHex = kind === 'good' ? 0xfff3b0 : 0x67e4ff;

  const ringMat = new THREE.MeshBasicMaterial({
    color: primaryHex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.28, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.32;
  group.add(ring);

  const particles: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  const pGeo = new THREE.OctahedronGeometry(0.055, 0);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.25;
    const spd = 1.15 + Math.random() * 1.15;
    const pMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? primaryHex : secondaryHex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pm = new THREE.Mesh(pGeo, pMat);
    pm.position.set(0, (Math.random() - 0.5) * 0.14, 0);
    group.add(pm);
    particles.push({
      mesh: pm,
      vx: Math.cos(ang) * spd,
      vy: 1.0 + Math.random() * 1.5,
      vz: Math.sin(ang) * spd,
    });
  }
  ctx.scene.add(group);
  ctx.lanternBurstFx.push({
    group,
    particles,
    ring,
    ringMat,
    startMs: ctx.timeMs,
    durMs: Math.round(1150 / ctx.getEventAnimSpeed()),
  });
}

export function pushEventFx(
  ctx: EngineCtx,
  group: THREE.Group,
  durMs: number,
  onUpdate: (k: number, dt: number) => void,
): void {
  ctx.scene.add(group);
  ctx.eventFxList.push({
    group,
    startMs: ctx.timeMs,
    durMs: Math.max(360, Math.round(durMs / ctx.getEventAnimSpeed())),
    onUpdate,
  });
}

export function spawnBeeSwarmFx(
  ctx: EngineCtx,
  x: number,
  z: number,
  blockedByShield: boolean,
): void {
  const group = new THREE.Group();
  group.position.set(x, 0.55, z);
  const bodyGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const wingGeo = new THREE.PlaneGeometry(0.09, 0.045);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffcc22, roughness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2a1d12, roughness: 0.5 });
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bees: { g: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; phase: number; dir: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.scale.set(1, 0.85, 1.35);
    bg.add(body);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 6, 12), stripeMat);
    bg.add(band);
    const lw = new THREE.Mesh(wingGeo, wingMat);
    lw.position.set(-0.055, 0.05, 0);
    bg.add(lw);
    const rw = new THREE.Mesh(wingGeo, wingMat);
    rw.position.set(0.055, 0.05, 0);
    bg.add(rw);
    group.add(bg);
    bees.push({ g: bg, lw, rw, phase: (i / 4) * Math.PI * 2, dir: i % 2 === 0 ? 1 : -1 });
  }
  pushEventFx(ctx, group, 1800, (k) => {
    const fade = k > 0.78 ? 1 - (k - 0.78) / 0.22 : 1;
    for (let i = 0; i < bees.length; i++) {
      const b = bees[i];
      const ang = b.phase + k * Math.PI * 5 * b.dir;
      const rad = blockedByShield
        ? 0.34 + k * 1.45
        : 0.28 + Math.sin(k * Math.PI * 3 + b.phase) * 0.14;
      b.g.position.set(
        Math.cos(ang) * rad,
        0.14 + Math.sin(k * Math.PI * 6 + b.phase) * 0.16 + (blockedByShield ? k * 0.6 : 0),
        Math.sin(ang) * rad,
      );
      b.g.rotation.y = -ang + (b.dir > 0 ? 0 : Math.PI);
      b.g.scale.setScalar(Math.max(0.01, fade));
      const flap = Math.sin(k * Math.PI * 32 + i) * 0.65;
      b.lw.rotation.z = flap;
      b.rw.rotation.z = -flap;
    }
  });
}

export function spawnBeeChaseFx(
  ctx: EngineCtx,
  pts: Point2D[],
  durMs = 1750,
): void {
  if (pts.length < 2) return;
  const group = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(0.072, 10, 8);
  const wingGeo = new THREE.PlaneGeometry(0.095, 0.048);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffcc22, roughness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2a1d12, roughness: 0.5 });
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bees: { g: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; phase: number; dir: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.scale.set(1, 0.85, 1.35);
    bg.add(body);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 6, 12), stripeMat);
    bg.add(band);
    const lw = new THREE.Mesh(wingGeo, wingMat);
    lw.position.set(-0.058, 0.052, 0);
    bg.add(lw);
    const rw = new THREE.Mesh(wingGeo, wingMat);
    rw.position.set(0.058, 0.052, 0);
    bg.add(rw);
    group.add(bg);
    bees.push({ g: bg, lw, rw, phase: (i / 4) * Math.PI * 2, dir: i % 2 === 0 ? 1 : -1 });
  }
  const totalSegs = pts.length - 1;
  pushEventFx(ctx, group, durMs, (k) => {
    const fade = k > 0.84 ? 1 - (k - 0.84) / 0.16 : 1;
    const moveU = THREE.MathUtils.clamp((k - 0.18) / 0.72, 0, 1);
    const segPos = moveU * totalSegs;
    const segIdx = Math.min(totalSegs - 1, Math.floor(segPos));
    const segT = segPos - segIdx;
    const a = pts[segIdx];
    const b = pts[segIdx + 1];
    const cx = THREE.MathUtils.lerp(a[0], b[0], segT);
    const cz = THREE.MathUtils.lerp(a[1], b[1], segT);
    const fleeDx = b[0] - a[0];
    const fleeDz = b[1] - a[1];
    const len = Math.hypot(fleeDx, fleeDz) || 1;
    const backX = -(fleeDx / len) * 0.34;
    const backZ = -(fleeDz / len) * 0.34;
    group.position.set(cx + backX, 0.58, cz + backZ);
    for (let i = 0; i < bees.length; i++) {
      const bee = bees[i];
      const ang = bee.phase + k * Math.PI * 6 * bee.dir;
      const rad = 0.24 + Math.sin(k * Math.PI * 4 + bee.phase) * 0.12;
      bee.g.position.set(
        Math.cos(ang) * rad,
        0.14 + Math.sin(k * Math.PI * 7 + bee.phase) * 0.15,
        Math.sin(ang) * rad,
      );
      bee.g.rotation.y = Math.atan2(fleeDx, fleeDz) + Math.sin(k * Math.PI * 5 + i) * 0.35;
      bee.g.scale.setScalar(Math.max(0.01, fade));
      const flap = Math.sin(k * Math.PI * 34 + i) * 0.68;
      bee.lw.rotation.z = flap;
      bee.rw.rotation.z = -flap;
    }
  });
}

export function spawnHoneySplashFx(ctx: EngineCtx, x: number, z: number): void {
  const group = new THREE.Group();
  group.position.set(x, 0.32, z);
  const dropGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const drops: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; vx: number; vy: number; vz: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
    const spd = 0.7 + Math.random() * 0.75;
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffb830 : 0xffdf7a,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const m = new THREE.Mesh(dropGeo, mat);
    group.add(m);
    drops.push({
      m,
      mat,
      vx: Math.cos(ang) * spd,
      vy: 1.15 + Math.random() * 0.9,
      vz: Math.sin(ang) * spd,
    });
  }
  const zRingMat = new THREE.MeshBasicMaterial({
    color: 0xf4a836,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zRing = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 24), zRingMat);
  zRing.rotation.x = -Math.PI / 2;
  zRing.position.y = -0.16;
  group.add(zRing);

  pushEventFx(ctx, group, 1700, (k, dt) => {
    zRing.scale.setScalar(1 + k * 1.4);
    zRingMat.opacity = Math.max(0, (1 - k) * 0.75);
    for (const d of drops) {
      d.m.position.x += d.vx * dt;
      d.m.position.y += d.vy * dt;
      d.m.position.z += d.vz * dt;
      d.vy -= 3.6 * dt;
      d.m.scale.setScalar(Math.max(0.01, 1 - k * 0.8));
      d.mat.opacity = Math.max(0, 1 - k);
    }
  });
}

export function spawnGardenBoxFx(
  ctx: EngineCtx,
  x: number,
  z: number,
  gotItem: boolean,
): void {
  const group = new THREE.Group();
  group.position.set(x, 0.25, z);
  const boxGroup = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: gotItem ? 0x9b5cff : 0x6b5b4f,
    emissive: gotItem ? 0x6d28d9 : 0x2a211b,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.32), boxMat);
  boxGroup.add(boxMesh);
  const ribbonMat = new THREE.MeshBasicMaterial({ color: gotItem ? 0xffd75e : 0xc2b29b });
  const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.27, 0.06), ribbonMat);
  const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.27, 0.34), ribbonMat);
  boxGroup.add(ribA, ribB);
  group.add(boxGroup);

  const puffs: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; vx: number; vy: number; vz: number }[] = [];
  const puffGeo = gotItem
    ? new THREE.OctahedronGeometry(0.065, 0)
    : new THREE.SphereGeometry(0.11, 10, 8);
  const count = gotItem ? 14 : 10;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const spd = (gotItem ? 1.35 : 0.8) + Math.random() * 0.7;
    const mat = new THREE.MeshBasicMaterial({
      color: gotItem ? (i % 2 === 0 ? 0xffe066 : 0xb388ff) : 0xd6d3d1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(puffGeo, mat);
    m.position.set(0, 0.55, 0);
    group.add(m);
    puffs.push({
      m,
      mat,
      vx: Math.cos(ang) * spd,
      vy: (gotItem ? 1.4 : 0.75) + Math.random() * 0.8,
      vz: Math.sin(ang) * spd,
    });
  }

  let burstStarted = false;
  pushEventFx(ctx, group, 1750, (k, dt) => {
    if (k < 0.42) {
      const bk = k / 0.42;
      boxGroup.visible = true;
      boxGroup.position.y = Math.sin(bk * Math.PI) * 0.65 + 0.12;
      boxGroup.rotation.y = bk * Math.PI * 2.2;
      const sc = 0.4 + Math.sin(bk * Math.PI * 0.5) * 0.75;
      boxGroup.scale.setScalar(sc);
    } else {
      boxGroup.visible = false;
      const pk = (k - 0.42) / 0.58;
      if (!burstStarted) {
        burstStarted = true;
        for (const p of puffs) p.mat.opacity = 0.92;
      }
      for (const p of puffs) {
        p.m.position.x += p.vx * dt;
        p.m.position.y += p.vy * dt;
        p.m.position.z += p.vz * dt;
        if (gotItem) {
          p.vy -= 2.4 * dt;
          p.m.rotation.y += dt * 7;
          p.m.scale.setScalar(Math.max(0.01, 1 - pk));
        } else {
          p.vy *= 0.96;
          p.m.scale.setScalar(0.8 + pk * 1.45);
        }
        p.mat.opacity = Math.max(0, (1 - pk) * 0.9);
      }
    }
  });
}

export function spawnSwapArcFx(
  ctx: EngineCtx,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): void {
  const group = new THREE.Group();
  const p0 = new THREE.Vector3(x1, 0.35, z1);
  const p2 = new THREE.Vector3(x2, 0.35, z2);
  const mid = p0.clone().lerp(p2, 0.5);
  mid.y = 2.45;
  const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
  const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
  const arcMat = new THREE.LineBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });
  const arcLine = new THREE.Line(arcGeo, arcMat);
  group.add(arcLine);

  const orbGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const orbAMat = new THREE.MeshBasicMaterial({
    color: 0xffe066,
    transparent: true,
    opacity: 0.95,
  });
  const orbBMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.95,
  });
  const orbA = new THREE.Mesh(orbGeo, orbAMat);
  const orbB = new THREE.Mesh(orbGeo, orbBMat);
  group.add(orbA, orbB);

  pushEventFx(ctx, group, 2000, (k) => {
    curve.getPoint(Math.min(1, k), orbA.position);
    curve.getPoint(Math.max(0, 1 - k), orbB.position);
    const fade = k > 0.78 ? 1 - (k - 0.78) / 0.22 : 1;
    arcMat.opacity = fade * 0.9;
    orbAMat.opacity = fade;
    orbBMat.opacity = fade;
    const sc = 0.75 + Math.sin(k * Math.PI) * 0.55;
    orbA.scale.setScalar(sc);
    orbB.scale.setScalar(sc);
  });
}

export function spawnWindVortexFx(
  ctx: EngineCtx,
  x: number,
  z: number,
  hexColor: number,
  isBoardWide = false,
): void {
  const group = new THREE.Group();
  group.position.set(x, 0.25, z);
  const torusMat = new THREE.MeshBasicMaterial({
    color: hexColor,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(isBoardWide ? 1.4 : 0.35, isBoardWide ? 0.045 : 0.025, 8, 32),
    torusMat,
  );
  torus.rotation.x = Math.PI / 2;
  group.add(torus);

  const motes: {
    m: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    ang: number;
    rad: number;
    yOff: number;
  }[] = [];
  const mGeo = new THREE.BoxGeometry(isBoardWide ? 0.28 : 0.14, 0.02, 0.06);
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? hexColor : 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const m = new THREE.Mesh(mGeo, mat);
    group.add(m);
    motes.push({
      m,
      mat,
      ang: (i / 12) * Math.PI * 2,
      rad: isBoardWide ? 1.6 + Math.random() * 4.5 : 0.25 + Math.random() * 0.45,
      yOff: 0.1 + Math.random() * (isBoardWide ? 1.1 : 0.55),
    });
  }

  pushEventFx(ctx, group, isBoardWide ? 1950 : 1600, (k) => {
    torus.rotation.z = k * Math.PI * 4;
    torus.scale.setScalar(1 + k * (isBoardWide ? 3.2 : 1.6));
    torus.position.y = k * (isBoardWide ? 0.9 : 0.75);
    torusMat.opacity = Math.max(0, (1 - k) * 0.78);
    for (const mt of motes) {
      const a = mt.ang + k * Math.PI * 3.5;
      const r = mt.rad * (1 + k * 0.45);
      mt.m.position.set(Math.cos(a) * r, mt.yOff + k * 0.7, Math.sin(a) * r);
      mt.m.rotation.y = -a;
      mt.mat.opacity = Math.max(0, (1 - k) * 0.85);
    }
  });
}

export function spawnLuckyStarFx(ctx: EngineCtx, x: number, z: number): void {
  const group = new THREE.Group();
  group.position.set(x, 0.2, z);
  const stars: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; ang: number; spd: number }[] = [];
  const sGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffd54f : 0xfff59d,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(sGeo, mat);
    group.add(m);
    stars.push({ m, mat, ang: (i / 8) * Math.PI * 2, spd: 1.2 + (i % 3) * 0.3 });
  }
  pushEventFx(ctx, group, 1650, (k) => {
    for (const st of stars) {
      const a = st.ang + k * Math.PI * 2.5;
      const r = 0.28 + Math.sin(k * Math.PI) * 0.32;
      st.m.position.set(Math.cos(a) * r, k * 1.45 * st.spd, Math.sin(a) * r);
      st.m.rotation.y = k * 8;
      st.m.scale.setScalar(Math.max(0.01, 1 - k * 0.65));
      st.mat.opacity = Math.max(0, 1 - k);
    }
  });
}

export function spawnBoardBlessingWaveFx(ctx: EngineCtx, hexColor: number): void {
  const group = new THREE.Group();
  group.position.set(0, 0.22, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: hexColor,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.95, 48), mat);
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);
  pushEventFx(ctx, group, 1850, (k) => {
    const ease = 1 - Math.pow(1 - k, 2.2);
    ring.scale.setScalar(1 + ease * 9.5);
    mat.opacity = Math.max(0, (1 - k) * 0.72);
  });
}

export function spawnFireworksVolleyFx(ctx: EngineCtx): void {
  const spots: [number, number, number, number][] = [
    [-2.8, 3.2, -2.6, 0xff5a67],
    [2.9, 3.8, -2.4, 0xffd24a],
    [-2.4, 3.5, 2.8, 0x67e8f9],
    [2.6, 3.0, 2.9, 0xc084fc],
  ];
  const pGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let sIdx = 0; sIdx < spots.length; sIdx++) {
    const [sx, sy, sz, col] = spots[sIdx];
    const group = new THREE.Group();
    group.position.set(sx, sy, sz);
    const pts: {
      m: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      vx: number;
      vy: number;
      vz: number;
    }[] = [];
    for (let i = 0; i < 18; i++) {
      const theta = (i / 18) * Math.PI * 2;
      const phi = ((i % 5) - 2) * 0.42;
      const spd = 2.0 + Math.random() * 1.3;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfff3b0 : col,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(pGeo, mat);
      group.add(m);
      pts.push({
        m,
        mat,
        vx: Math.cos(theta) * Math.cos(phi) * spd,
        vy: Math.sin(phi) * spd + 0.9,
        vz: Math.sin(theta) * Math.cos(phi) * spd,
      });
    }
    pushEventFx(ctx, group, 2100 + sIdx * 200, (k, dt) => {
      for (const pt of pts) {
        pt.m.position.x += pt.vx * dt;
        pt.m.position.y += pt.vy * dt;
        pt.m.position.z += pt.vz * dt;
        pt.vy -= 2.4 * dt;
        pt.m.scale.setScalar(Math.max(0.01, (1 - k) * 1.1));
        pt.mat.opacity = Math.max(0, 1 - k * 1.05);
      }
    });
  }
}

export function attachCreamSplat(
  ctx: EngineCtx,
  plane: PlaneData,
  durationMs = 3000,
): void {
  const pt = plane.mesh.userData.parts as PlaneParts | undefined;
  if (!pt) return;
  const prev = pt.headPivot.userData.creamSplat as THREE.Group | undefined;
  if (prev) {
    pt.headPivot.remove(prev);
    ctx.disposeGeometryOnly(prev);
  }

  const splat = new THREE.Group();
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfffcf5,
    emissive: 0xfff0d4,
    emissiveIntensity: 0.16,
    roughness: 0.32,
    metalness: 0.0,
  });
  const cherryMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.18,
    roughness: 0.18,
  });

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 22, 16), creamMat);
  cap.scale.set(1.18, 0.72, 1.15);
  cap.position.set(0, 0.255, 0.01);
  splat.add(cap);

  const swirl = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.145, 18), creamMat);
  swirl.position.set(-0.01, 0.435, 0.01);
  swirl.rotation.z = 0.12;
  splat.add(swirl);

  const blobSpecs: [number, number, number, number, number][] = [
    [0.0, 0.19, 0.225, 0.088, 1.4],
    [-0.145, 0.205, 0.175, 0.085, 1.38],
    [0.145, 0.2, 0.175, 0.088, 1.35],
    [-0.225, 0.215, 0.03, 0.086, 1.3],
    [0.225, 0.215, 0.03, 0.086, 1.3],
    [-0.19, 0.22, -0.13, 0.084, 1.28],
    [0.19, 0.22, -0.13, 0.084, 1.28],
    [-0.075, 0.225, -0.22, 0.088, 1.25],
    [0.075, 0.225, -0.22, 0.088, 1.25],
    [0.0, 0.28, -0.14, 0.092, 1.15],
  ];
  for (const [bx, by, bz, r, sy] of blobSpecs) {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), creamMat);
    blob.scale.set(1.04, sy, 0.96);
    blob.position.set(bx, by, bz);
    splat.add(blob);
  }

  const dripSpecs: [number, number, number, number][] = [
    [-0.085, 0.085, 0.235, 0.044],
    [0.105, 0.095, 0.225, 0.04],
    [-0.235, 0.11, 0.06, 0.038],
    [0.235, 0.115, -0.04, 0.038],
  ];
  for (const [dx, dy, dz, dr] of dripSpecs) {
    const drip = new THREE.Mesh(new THREE.SphereGeometry(dr, 12, 10), creamMat);
    drip.scale.set(0.85, 1.65, 0.85);
    drip.position.set(dx, dy, dz);
    splat.add(drip);
  }

  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), cherryMat);
  cherry.position.set(0.055, 0.485, 0.035);
  splat.add(cherry);

  splat.scale.setScalar(0.01);
  pt.headPivot.add(splat);
  pt.headPivot.userData.creamSplat = splat;

  void ctx
    .tween(180, (k) => {
      const sc = 0.01 + Math.sin(k * Math.PI * 0.65) * 1.12;
      splat.scale.setScalar(Math.min(1.08, sc));
    })
    .then(() => {
      if (!ctx.disposed) splat.scale.setScalar(1);
    });

  ctx.after(durationMs, () => {
    if (ctx.disposed) return;
    if (pt.headPivot.userData.creamSplat !== splat) return;
    void ctx
      .tween(320, (k) => {
        const sc = Math.max(0.01, 1 - k * k);
        splat.scale.setScalar(sc);
      })
      .then(() => {
        if (pt.headPivot.userData.creamSplat === splat) {
          pt.headPivot.userData.creamSplat = undefined;
        }
        pt.headPivot.remove(splat);
        ctx.disposeObject3D(splat);
      });
  });
}

export function spawnImpact(ctx: EngineCtx, x: number, z: number): void {
  if (!ctx.impactRingGeo) ctx.impactRingGeo = new THREE.RingGeometry(0.28, 0.58, 32);
  if (!ctx.impactOuterRingGeo) ctx.impactOuterRingGeo = new THREE.RingGeometry(0.22, 0.42, 32);
  if (!ctx.impactSparkGeo) ctx.impactSparkGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const ring = new THREE.Mesh(
    ctx.impactRingGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffd54a,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.18, z);
  ctx.scene.add(ring);

  const outerRing = new THREE.Mesh(
    ctx.impactOuterRingGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff7b54,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.set(x, 0.19, z);
  ctx.scene.add(outerRing);

  const sparks: { m: THREE.Mesh; a: number; sp: number; h: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffe08a : 0xff8a65,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const s = new THREE.Mesh(ctx.impactSparkGeo, m);
    s.position.set(x, 0.24, z);
    ctx.scene.add(s);
    sparks.push({
      m: s,
      a: (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.2,
      sp: 0.8 + Math.random() * 0.85,
      h: 0.65 + Math.random() * 0.65,
    });
  }
  void ctx
    .tween(680, (k) => {
      const e = 1 - Math.pow(1 - k, 2.2);
      ring.scale.setScalar(1 + e * 2.8);
      ring.material.opacity = 0.95 * (1 - k);
      outerRing.scale.setScalar(1 + e * 3.6);
      outerRing.material.opacity = 0.85 * Math.pow(1 - k, 1.3);
      for (const sp of sparks) {
        sp.m.position.set(
          x + Math.cos(sp.a) * sp.sp * e * 1.65,
          0.24 + Math.sin(e * Math.PI) * sp.h,
          z + Math.sin(sp.a) * sp.sp * e * 1.65,
        );
        (sp.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
        sp.m.scale.setScalar(1.1 - k * 0.75);
      }
    })
    .then(() => {
      ctx.scene.remove(ring);
      ring.material.dispose();
      ctx.scene.remove(outerRing);
      outerRing.material.dispose();
      sparks.forEach((sp) => {
        ctx.scene.remove(sp.m);
        (sp.m.material as THREE.Material).dispose();
      });
    });
}

export function spawnBoatBlossomBurst(
  ctx: EngineCtx,
  boatIdx: number,
  count: number,
): void {
  const b = ctx.world.boats[boatIdx];
  if (!b) return;
  let spawned = 0;
  for (let i = 0; i < b.petals.length && spawned < count; i++) {
    const pt = b.petals[i];
    if (pt.active) continue;
    pt.active = true;
    pt.life = 0;
    pt.maxLife = 1.9 + Math.random() * 1.1;
    pt.x = (Math.random() - 0.5) * 0.42;
    pt.y = 0.42 + Math.random() * 0.28;
    pt.z = -0.1 + Math.random() * 0.55;
    pt.vx = (Math.random() - 0.5) * 0.16;
    pt.vy = -0.11 - Math.random() * 0.08;
    pt.vz = -0.06 - Math.random() * 0.08;
    pt.rotSpd = (Math.random() - 0.5) * 3.8;
    pt.mesh.position.set(pt.x, pt.y, pt.z);
    pt.mesh.visible = true;
    spawned++;
  }
}
