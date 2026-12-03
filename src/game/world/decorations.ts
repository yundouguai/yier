import * as THREE from 'three';
import { CHARS } from '../constants';
import { canvasFont } from '../fonts';
import { hillH, moatOuterR, moatSafeInner, moatSafeOuter } from './contract';
import { batchStaticGroup, makeScenicBearMesh, mat, rnd } from './shared';
import type { PetalAnim, WillowAnim, WorldBuildContext, WorldRefs } from './types';

export function buildForestAndFlora(ctx: WorldBuildContext): {
  willowDrapeList: WillowAnim[];
  petals: PetalAnim[];
} {
  const { scene } = ctx;
  const willowDrapeList: WillowAnim[] = [];
  const petals: PetalAnim[] = [];

  /* ================= 2. 森林、垂柳、樱花、灌木、野花与小蘑菇 ================= */
  const barkMat = mat(0x6e4b35, 0.9);
  const darkBarkMat = mat(0x523626, 0.92);
  const crownGeo = new THREE.IcosahedronGeometry(1, 2);
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.22, 1.15, 10);
  const branchGeo = new THREE.CylinderGeometry(0.045, 0.085, 0.72, 7);
  const rootButtressGeo = new THREE.ConeGeometry(0.13, 0.38, 6);
  const pineTierGeo = new THREE.ConeGeometry(1, 1.15, 9);
  const pineTipGeo = new THREE.ConeGeometry(0.55, 0.95, 9);
  const bushPuffGeo = new THREE.IcosahedronGeometry(0.36, 1);
  const forestStoneGeo = new THREE.DodecahedronGeometry(0.34, 1);

  const greens = [
    mat(0x46883c, 0.82),
    mat(0x5aa048, 0.8),
    mat(0x3a7335, 0.84),
    mat(0x70b455, 0.78),
  ];
  const pineMats = [
    mat(0x2f683a, 0.84),
    mat(0x3b7843, 0.82),
    mat(0x4a894f, 0.8),
    mat(0x5d9d5b, 0.78),
  ];
  const sakuras = [mat(0xffb7cc, 0.76), mat(0xffcadb, 0.74), mat(0xff9ebb, 0.78)];
  const warms = [mat(0xd96b43, 0.8), mat(0xe3963e, 0.78), mat(0xe8c448, 0.76)];
  const bushMats = [mat(0x4b8f42, 0.84), mat(0x5fa44f, 0.82)];
  const mossStoneMat = mat(0x6d7c70, 0.88);
  const willowCrownMat = mat(0x6fb04e, 0.8);
  const willowLeafMat = new THREE.MeshStandardMaterial({
    color: 0x7ec05a,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const treeGroup = new THREE.Group();

  const addFluffyTree = (x: number, z: number, s: number, mats = greens, yBase?: number) => {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(trunkGeo, barkMat);
    tr.position.y = 0.56;
    tr.rotation.z = 0.04;
    tr.castShadow = true;
    tr.receiveShadow = true;
    g.add(tr);

    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + 0.4;
      const rt = new THREE.Mesh(rootButtressGeo, barkMat);
      rt.position.set(Math.cos(ba) * 0.14, 0.14, Math.sin(ba) * 0.14);
      rt.rotation.set(Math.sin(ba) * 0.42, 0, -Math.cos(ba) * 0.42);
      g.add(rt);

      const br = new THREE.Mesh(branchGeo, barkMat);
      br.position.set(Math.cos(ba) * 0.2, 1.05, Math.sin(ba) * 0.2);
      br.rotation.set(Math.sin(ba) * 0.55, 0, -Math.cos(ba) * 0.55);
      g.add(br);
    }

    const lobes: [number, number, number, number, number, number][] = [
      [0, 1.56, 0, 0.72, 0.58, 0.72],
      [0.44, 1.38, 0.18, 0.52, 0.44, 0.52],
      [-0.42, 1.4, -0.18, 0.54, 0.45, 0.54],
      [0.14, 1.36, -0.42, 0.5, 0.42, 0.5],
      [-0.16, 1.42, 0.42, 0.48, 0.42, 0.48],
      [0.2, 1.82, 0.14, 0.44, 0.38, 0.44],
      [-0.14, 1.9, -0.1, 0.48, 0.4, 0.48],
    ];
    lobes.forEach(([px, py, pz, sx, sy, sz], i) => {
      const m = new THREE.Mesh(crownGeo, mats[i % mats.length]);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      m.rotation.set(i * 0.5, i * 1.1, i * 0.3);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });

    g.position.set(x, yBase ?? hillH(x, z) - 0.04, z);
    g.scale.setScalar(s);
    g.rotation.y = rnd(0, 6.28);
    treeGroup.add(g);
  };

  const addPineTree = (x: number, z: number, s: number) => {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(trunkGeo, darkBarkMat);
    tr.position.y = 0.54;
    tr.castShadow = true;
    g.add(tr);
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2;
      const rt = new THREE.Mesh(rootButtressGeo, darkBarkMat);
      rt.position.set(Math.cos(ba) * 0.13, 0.13, Math.sin(ba) * 0.13);
      rt.rotation.set(Math.sin(ba) * 0.38, 0, -Math.cos(ba) * 0.38);
      g.add(rt);
    }

    const tiers = [
      { y: 1.05, r: 0.92, h: 0.95 },
      { y: 1.56, r: 0.76, h: 0.88 },
      { y: 2.04, r: 0.58, h: 0.82 },
      { y: 2.46, r: 0.4, h: 0.72 },
    ];
    tiers.forEach((tier, i) => {
      const c = new THREE.Mesh(
        i === tiers.length - 1 ? pineTipGeo : pineTierGeo,
        pineMats[i % pineMats.length],
      );
      c.position.y = tier.y;
      c.scale.set(
        i === tiers.length - 1 ? tier.r * 1.8 : tier.r,
        tier.h,
        i === tiers.length - 1 ? tier.r * 1.8 : tier.r,
      );
      c.rotation.set((i % 2 === 0 ? 1 : -1) * 0.03, i * 0.68, (i % 2 === 0 ? -1 : 1) * 0.025);
      c.castShadow = true;
      c.receiveShadow = true;
      g.add(c);
    });

    g.position.set(x, hillH(x, z) - 0.04, z);
    g.scale.setScalar(s);
    g.rotation.y = rnd(0, 6.28);
    treeGroup.add(g);
  };

  const addBush = (x: number, z: number, s: number) => {
    const g = new THREE.Group();
    const puffs: [number, number, number, number][] = [
      [0, 0.24, 0, 1.05],
      [0.24, 0.18, 0.14, 0.78],
      [-0.22, 0.2, -0.12, 0.82],
      [0.05, 0.22, -0.24, 0.72],
    ];
    puffs.forEach(([px, py, pz, ps], i) => {
      const m = new THREE.Mesh(bushPuffGeo, bushMats[i % bushMats.length]);
      m.position.set(px, py, pz);
      m.scale.set(ps, ps * 0.78, ps);
      m.rotation.y = i * 1.3;
      m.receiveShadow = true;
      g.add(m);
    });
    g.position.set(x, hillH(x, z) - 0.03, z);
    g.scale.setScalar(s);
    treeGroup.add(g);
  };

  // 垂柳全部移至护城河外岸草坡（不再长进水里），并采用双枝干 + 多簇树冠 + 细长垂柳丝
  const drapeGeo = new THREE.CylinderGeometry(0.022, 0.006, 0.94, 5);
  const willowAngles = [0.44, 1.14, 1.98, 2.72, 3.58, 4.3, 5.14, 5.86];
  willowAngles.forEach((ang, idx) => {
    const r = moatOuterR(ang) + 1.55;
    const wx = Math.cos(ang) * r;
    const wz = Math.sin(ang) * r;
    const g = new THREE.Group();

    const tr = new THREE.Mesh(trunkGeo, barkMat);
    tr.position.set(0.06, 0.64, 0);
    tr.scale.set(1.1, 1.25, 1.1);
    tr.rotation.z = 0.16;
    tr.castShadow = true;
    g.add(tr);

    const tr2 = new THREE.Mesh(branchGeo, barkMat);
    tr2.position.set(-0.14, 1.08, 0.08);
    tr2.rotation.set(0.18, 0, 0.45);
    g.add(tr2);

    const crownLobes: [number, number, number, number, number][] = [
      [-0.08, 1.56, 0, 0.76, 0.56],
      [0.28, 1.44, 0.22, 0.56, 0.44],
      [-0.36, 1.46, -0.18, 0.58, 0.46],
      [0.05, 1.76, -0.1, 0.5, 0.4],
    ];
    crownLobes.forEach(([px, py, pz, rx, ry], cIdx) => {
      const cr = new THREE.Mesh(crownGeo, willowCrownMat);
      cr.position.set(px, py, pz);
      cr.scale.set(rx, ry, rx);
      cr.rotation.y = cIdx * 0.9;
      cr.castShadow = true;
      g.add(cr);
    });

    const drapes = new THREE.Group();
    drapes.position.set(-0.08, 1.44, 0);
    for (let k = 0; k < 20; k++) {
      const ka = (k / 20) * Math.PI * 2;
      const ringR = k % 2 === 0 ? 0.68 : 0.46;
      const lenScale = 0.8 + (k % 3) * 0.16;
      const strip = new THREE.Mesh(drapeGeo, willowLeafMat);
      strip.scale.set(1, lenScale, 1);
      strip.position.set(
        Math.cos(ka) * ringR,
        -0.44 * lenScale,
        Math.sin(ka) * ringR,
      );
      drapes.add(strip);
    }
    g.add(drapes);
    g.position.set(wx, hillH(wx, wz) - 0.04, wz);
    g.scale.setScalar(0.95);
    // 树枝朝护城河方向微倾
    g.rotation.y = -ang + Math.PI;
    treeGroup.add(g);
    drapes.userData.dynamic = true;
    willowDrapeList.push({ g: drapes, phase: idx * 1.3 });
  });

  // 外围郁郁葱葱的森林（严格远离护城河与四条通路）
  for (let i = 0; i < 145; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = rnd(22.1, 42.0);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!moatSafeOuter(x, z, 1.55) || Math.min(Math.abs(x), Math.abs(z)) < 2.05) {
      i--;
      continue;
    }
    const pick = Math.random();
    if (pick < 0.46) addFluffyTree(x, z, rnd(0.9, 1.55), greens);
    else if (pick < 0.78) addPineTree(x, z, rnd(0.9, 1.55));
    else if (pick < 0.9) addFluffyTree(x, z, rnd(0.85, 1.35), sakuras);
    else addFluffyTree(x, z, rnd(0.85, 1.35), warms);
  }

  // 外林低矮灌木与林间苔石
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = rnd(22.0, 37.5);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!moatSafeOuter(x, z, 1.35) || Math.min(Math.abs(x), Math.abs(z)) < 1.65) continue;
    if (i % 3 === 0) {
      const st = new THREE.Mesh(forestStoneGeo, mossStoneMat);
      st.scale.set(rnd(0.75, 1.35), rnd(0.45, 0.75), rnd(0.75, 1.3));
      st.position.set(x, hillH(x, z) + 0.04, z);
      st.rotation.set(rnd(-0.2, 0.2), rnd(0, 6), rnd(-0.2, 0.2));
      st.receiveShadow = true;
      treeGroup.add(st);
    } else {
      addBush(x, z, rnd(0.8, 1.35));
    }
  }

  // 护城河与城墙之间的内岸点缀樱花、秋叶与翠绿小树（均匀分布于四边八段内岸，严格不落入水中）
  const innerTreePts: [number, number][] = [];
  for (let q = 0; q < 4; q++) {
    const ca = Math.cos((q * Math.PI) / 2);
    const sa = Math.sin((q * Math.PI) / 2);
    for (const side of [-1, 1]) {
      let placed = 0;
      for (let attempt = 0; attempt < 40 && placed < 3; attempt++) {
        const along = side * rnd(2.2, 7.2);
        const out = rnd(10.45, 12.1);
        const x = along * ca - out * sa;
        const z = along * sa + out * ca;
        if (!moatSafeInner(x, z, 0.85)) continue;
        if (innerTreePts.some(([px, pz]) => Math.hypot(x - px, z - pz) < 1.35)) continue;
        innerTreePts.push([x, z]);
        const palette =
          (q + placed) % 3 === 0 ? sakuras : (q + placed) % 3 === 1 ? warms : greens;
        addFluffyTree(x, z, rnd(0.58, 0.8), palette, -0.63);
        placed++;
      }
    }
  }
  batchStaticGroup(treeGroup, 14.5);
  scene.add(treeGroup);

  const petalDropGeo = new THREE.CircleGeometry(0.055, 6);
  const petalDropMat = new THREE.MeshBasicMaterial({
    color: 0xffc2d6,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  for (let i = 0; i < 28; i++) {
    const m = new THREE.Mesh(petalDropGeo, petalDropMat);
    const a = rnd(0, 6.28);
    const r = rnd(11.5, 27.5);
    m.position.set(Math.cos(a) * r, rnd(0.5, 4.2), Math.sin(a) * r);
    scene.add(m);
    petals.push({ m, speed: rnd(0.35, 0.65), sway: rnd(0, 6), baseR: r, ang: a });
  }

  const bladeGeo = new THREE.ConeGeometry(0.04, 1, 4);
  const tuftMats = [mat(0x4b8f42, 0.85), mat(0x63aa53, 0.85), mat(0x3d7b38, 0.85)];
  const pGeo = new THREE.SphereGeometry(0.09, 10, 8);
  const cGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const stGeo = new THREE.CylinderGeometry(0.016, 0.024, 0.38, 6);
  const stMat = mat(0x4b8a3f, 0.8);
  const cMats = [mat(0xf5cf47, 0.6), mat(0xebae34, 0.6)];
  const pMats = [
    mat(0xff8eb3, 0.65),
    mat(0xffe066, 0.65),
    mat(0xfffaf0, 0.65),
    mat(0xb8a4ff, 0.65),
    mat(0xff9f7a, 0.65),
  ];

  for (let i = 0; i < 95; i++) {
    const a = rnd(0, 6.28);
    const r = rnd(21.7, 39.0);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!moatSafeOuter(x, z, 0.9) || Math.min(Math.abs(x), Math.abs(z)) < 1.2) continue;
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const b = new THREE.Mesh(bladeGeo, tuftMats[(i + k) % 3]);
      const h = rnd(0.42, 0.8);
      const ba = (k / 6) * Math.PI * 2 + rnd(-0.3, 0.3);
      const br = rnd(0, 0.14);
      b.scale.set(1, h, 1);
      b.position.set(Math.cos(ba) * br, 0.45 * h, Math.sin(ba) * br);
      b.rotation.set(rnd(-0.35, 0.35), 0, rnd(-0.35, 0.35));
      g.add(b);
    }
    g.position.set(x, hillH(x, z) - 0.02, z);
    g.scale.setScalar(rnd(0.8, 1.3));
    scene.add(g);
  }

  for (let i = 0; i < 68; i++) {
    const a = rnd(0, 6.28);
    const r = rnd(21.7, 37.5);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!moatSafeOuter(x, z, 0.9) || Math.min(Math.abs(x), Math.abs(z)) < 1.2) continue;
    const f = new THREE.Group();
    const st = new THREE.Mesh(stGeo, stMat);
    st.position.y = 0.19;
    f.add(st);
    const pm = pMats[i % pMats.length];
    for (let k = 0; k < 5; k++) {
      const pa = (k / 5) * Math.PI * 2;
      const p = new THREE.Mesh(pGeo, pm);
      p.scale.set(1, 0.35, 0.72);
      p.position.set(Math.cos(pa) * 0.1, 0.39, Math.sin(pa) * 0.1);
      p.rotation.set(0, -pa, 0.35);
      f.add(p);
    }
    const core = new THREE.Mesh(cGeo, cMats[i % 2]);
    core.position.y = 0.41;
    f.add(core);
    f.position.set(x, hillH(x, z) - 0.02, z);
    f.scale.setScalar(rnd(0.72, 1.12));
    scene.add(f);
  }

  const mushCapMat = mat(0xe04f47, 0.55);
  const mushStemMat = mat(0xf7efe4, 0.75);
  const mushDotMat = mat(0xffffff, 0.6);
  for (let i = 0; i < 24; i++) {
    const a = rnd(0, 6.28);
    const r = rnd(22.1, 35.5);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!moatSafeOuter(x, z, 1.1) || Math.min(Math.abs(x), Math.abs(z)) < 1.5) continue;
    const mg = new THREE.Group();
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.055, 0.18, 10), mushStemMat);
    st.position.y = 0.09;
    mg.add(st);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      mushCapMat,
    );
    cap.position.y = 0.16;
    mg.add(cap);
    for (let d = 0; d < 4; d++) {
      const da = d * 1.57;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), mushDotMat);
      dot.position.set(Math.cos(da) * 0.07, 0.22, Math.sin(da) * 0.07);
      mg.add(dot);
    }
    mg.position.set(x, hillH(x, z) - 0.02, z);
    mg.scale.setScalar(rnd(0.8, 1.35));
    scene.add(mg);
  }

  return { willowDrapeList, petals };
}

export function buildHeartBanyanTree(
  ctx: WorldBuildContext,
  skipStairGate: number,
  trimGold: THREE.MeshStandardMaterial,
): NonNullable<WorldRefs['heartTreeNight']> {
  const { scene, anisotropy, lanternMats } = ctx;

  // 唯一无台阶的城门外：福州古风爱心榕树（短粗古干 + 低矮繁茂立体心形树冠 + 垂须气根 + 54 盏小巧红灯笼 + 防闪烁抬升树池）
  const ha = (skipStairGate * Math.PI) / 2;
  const heartTree = new THREE.Group();

  // 1. 抬升青石树池围边 + 实心隆起培土（严格高于 -0.63 地面，杜绝共面闪烁）
  const curbMat = mat(0xaeb7bd, 0.8);
  const soilMat = mat(0x5c3e26, 0.94);
  const soilRimMat = mat(0x4c321d, 0.95);
  const banyanBarkMat = mat(0x5b3b24, 0.9);
  const aerialRootMat = mat(0x6b4e34, 0.88);

  const planterCurb = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.115, 14, 36), curbMat);
  planterCurb.rotation.x = Math.PI / 2;
  planterCurb.position.y = 0.055;
  planterCurb.castShadow = true;
  planterCurb.receiveShadow = true;
  heartTree.add(planterCurb);

  // 实心土壤圆台底面沉入 -0.02、顶面抬升至 +0.10，彻底脱离地面 y=0 平面
  const soilCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.96, 0.99, 0.12, 28),
    soilRimMat,
  );
  soilCollar.position.y = 0.04;
  soilCollar.receiveShadow = true;
  heartTree.add(soilCollar);

  const soilMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.96, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.46),
    soilMat,
  );
  soilMound.scale.set(1, 0.16, 1);
  soilMound.position.y = 0.085;
  soilMound.receiveShadow = true;
  heartTree.add(soilMound);

  // 2. 短粗稳健古榕主干与板根（衬托上方高挺饱满的心形树冠）
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.45, 1.42, 16),
    banyanBarkMat,
  );
  trunk.position.y = 0.81;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  heartTree.add(trunk);

  for (let i = 0; i < 7; i++) {
    const ra = (i / 7) * Math.PI * 2 + 0.18;
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.44, 7), banyanBarkMat);
    root.position.set(Math.cos(ra) * 0.38, 0.27, Math.sin(ra) * 0.38);
    root.rotation.set(Math.sin(ra) * 0.58, 0, -Math.cos(ra) * 0.58);
    root.castShadow = true;
    heartTree.add(root);
  }

  for (const sx of [-1, 1]) {
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.2, 0.92, 10),
      banyanBarkMat,
    );
    limb.position.set(0.32 * sx, 1.56, 0);
    limb.rotation.z = -0.58 * sx;
    limb.castShadow = true;
    heartTree.add(limb);
  }
  for (const sz of [-1, 1]) {
    const subLimb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.15, 0.72, 8),
      banyanBarkMat,
    );
    subLimb.position.set(0, 1.52, 0.2 * sz);
    subLimb.rotation.x = 0.54 * sz;
    subLimb.castShadow = true;
    heartTree.add(subLimb);
  }

  // 12 缕榕树垂须气根（随高挑心形下缘自然垂落）
  const aerialPts: [number, number, number, number][] = [
    [-1.08, 1.92, 0.2, 0.68],
    [-0.82, 1.66, -0.24, 0.68],
    [-0.54, 1.44, 0.26, 0.54],
    [0.54, 1.46, -0.22, 0.56],
    [0.84, 1.68, 0.22, 0.66],
    [1.1, 1.94, -0.18, 0.66],
    [-1.32, 2.24, -0.12, 0.62],
    [1.32, 2.26, 0.12, 0.62],
    [-0.86, 1.82, 0.42, 0.54],
    [0.86, 1.82, -0.42, 0.54],
    [-0.5, 1.54, -0.44, 0.48],
    [0.5, 1.54, 0.44, 0.48],
  ];
  aerialPts.forEach(([ax, ay, az, len]) => {
    const rootStrand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.007, len, 5),
      aerialRootMat,
    );
    rootStrand.position.set(ax, ay - len * 0.5, az);
    heartTree.add(rootStrand);
  });

  // 3. 密密麻麻又平整蓬松的立体大爱心树冠（饱满弧度 + 细密小叶簇铺满正反面与边缘）
  let rngSeed = 73856093;
  const nextRand = () => {
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };

  const heartCenterY = 2.94;
  const heartScaleX = 1.98;
  const heartScaleY = 1.90;
  const heartPos = (t: number, s: number): [number, number, number] => {
    const rawX = heartScaleX * s * Math.pow(Math.sin(t), 3);
    const hy =
      heartCenterY +
      heartScaleY *
        s *
        ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) /
          16);
    const lowFrac = THREE.MathUtils.clamp((heartCenterY + 0.14 - hy) / (heartScaleY * 1.18), 0, 1);
    const sideTuck = 1 - 0.28 * Math.sin(lowFrac * Math.PI * 0.85);
    return [rawX * sideTuck, hy, lowFrac];
  };

  // 细密蓬松的榕叶簇 InstancedMesh（550+ 枚小叶簇沿饱满弧面密铺，既有丰富叶感又平整柔和）
  interface LeafTuft {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rx: number;
    ry: number;
    rz: number;
    colHex: number;
  }
  const tufts: LeafTuft[] = [];
  const leafPalette = [0x1f5623, 0x286729, 0x32772f, 0x3d8836, 0x48963e];

  const pushTuft = (
    x: number,
    y: number,
    z: number,
    sizeBias = 1,
    zFlat = 0.62,
  ) => {
    const heightNorm = THREE.MathUtils.clamp((y - (heartCenterY - 1.85)) / 3.4, 0, 1);
    const shadeIdx = Math.min(
      leafPalette.length - 1,
      Math.max(0, Math.floor(heightNorm * 3.7 + nextRand() * 1.15)),
    );
    const baseR = (0.155 + nextRand() * 0.045) * sizeBias;
    tufts.push({
      x,
      y,
      z,
      sx: baseR * (1.02 + nextRand() * 0.16),
      sy: baseR * (0.94 + nextRand() * 0.14),
      sz: baseR * zFlat,
      rx: (nextRand() - 0.5) * 0.35,
      ry: (nextRand() - 0.5) * 0.45,
      rz: (nextRand() - 0.5) * 0.45,
      colHex: leafPalette[shadeIdx],
    });
  };

  // 1) 外缘一圈蓬松轮廓层（中线 z = 0 与前后肩线）
  for (let i = 0; i < 64; i++) {
    const t = ((i + (nextRand() - 0.5) * 0.18) / 64) * Math.PI * 2;
    const [hx, hy, lowFrac] = heartPos(t, 0.98);
    const isTip = hy < heartCenterY - 1.5;
    const zSpan = (isTip ? 0.14 : 0.28) * (1 - 0.30 * lowFrac);
    for (const zr of [-zSpan, 0, zSpan]) {
      pushTuft(
        hx + (nextRand() - 0.5) * 0.04,
        hy + (nextRand() - 0.5) * 0.04,
        zr,
        (isTip ? 0.78 : 1.02) * (1 - 0.22 * lowFrac),
        0.78,
      );
    }
  }

  // 2) 正反两面密密麻麻、沿饱满弧面整齐修平的蓬松小叶簇
  const cushionRings: { s: number; tCount: number }[] = [
    { s: 0.88, tCount: 54 },
    { s: 0.75, tCount: 44 },
    { s: 0.61, tCount: 36 },
    { s: 0.46, tCount: 26 },
    { s: 0.30, tCount: 16 },
    { s: 0.14, tCount: 8 },
  ];
  for (const ring of cushionRings) {
    for (let i = 0; i < ring.tCount; i++) {
      const t = ((i + (nextRand() - 0.5) * 0.22) / ring.tCount) * Math.PI * 2;
      const [hx, hy, lowFrac] = heartPos(t, ring.s);
      const inCleft = Math.abs(hx) < 0.34 && hy > heartCenterY + 0.28;
      if (inCleft && ring.s > 0.72) continue;
      const isTip = hy < heartCenterY - 1.52;
      const zDome =
        0.84 *
        Math.sqrt(Math.max(0.08, 1 - ring.s * ring.s * 0.86)) *
        (1 - 0.32 * lowFrac);
      const sizeScale = (isTip ? 0.76 : 0.96) * (1 - 0.18 * lowFrac);
      for (const side of [-1, 1]) {
        pushTuft(
          hx + (nextRand() - 0.5) * 0.05,
          hy + (nextRand() - 0.5) * 0.05,
          side * (zDome + (nextRand() - 0.5) * 0.025),
          sizeScale,
          0.56,
        );
      }
      // 内层实体叶芯防透光
      if (ring.s <= 0.78 && i % 2 === 0) {
        pushTuft(hx, hy, 0, sizeScale * 1.35, 1.8);
      }
    }
  }

  const leafGeo = new THREE.IcosahedronGeometry(1, 1);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.80,
    flatShading: false,
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, tufts.length);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  tufts.forEach((tf, idx) => {
    dummy.position.set(tf.x, tf.y, tf.z);
    dummy.rotation.set(tf.rx, tf.ry, tf.rz);
    dummy.scale.set(tf.sx, tf.sy, tf.sz);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(idx, dummy.matrix);
    tmpCol.setHex(tf.colHex);
    leafMesh.setColorAt(idx, tmpCol);
  });
  leafMesh.instanceMatrix.needsUpdate = true;
  if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
  heartTree.add(leafMesh);

  // 4. 沿心形下缘挂满 64 盏呼吸流光灯笼（4 组错峰呼吸 + 外圈暖光晕）
  const treeWaveMats = [0, 1, 2, 3].map(() => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xff4626,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.0,
      roughness: 0.32,
    });
    lanternMats.push(m);
    return m;
  });
  const waveHaloMats = [0, 1, 2, 3].map(() =>
    new THREE.MeshBasicMaterial({
      color: 0xff8547,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const cordMat = mat(0x52341c, 0.7);
  const lanternBodyGeo = new THREE.SphereGeometry(0.082, 12, 9);
  const lanternHaloGeo = new THREE.SphereGeometry(0.135, 10, 8);
  const lanternCapGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.015, 8);
  const lanternTasselGeo = new THREE.CylinderGeometry(0.012, 0.02, 0.068, 7);

  const lanternSpecs: [number, number, number, number][] = [];
  const zBandBase = [-0.56, -0.34, -0.14, 0.14, 0.34, 0.56];
  for (let i = 0; i < 44; i++) {
    const isLeft = i < 22;
    const idxInSide = isLeft ? i : i - 22;
    const frac = idxInSide / 21;
    const t = isLeft
      ? THREE.MathUtils.lerp(0.64 * Math.PI, 0.88 * Math.PI, frac)
      : THREE.MathUtils.lerp(1.12 * Math.PI, 1.36 * Math.PI, frac);
    const widthRatio = Math.max(0.42, Math.abs(Math.sin(t)));
    let zBand = zBandBase[(i * 5 + (isLeft ? 0 : 3)) % zBandBase.length] * widthRatio;
    const radialScale = THREE.MathUtils.clamp(1.03 - Math.abs(zBand) * 0.28, 0.8, 1.0);
    const [lx, canopyY, lowFrac] = heartPos(t, radialScale);
    zBand *= 1 - 0.32 * lowFrac;
    const radialXZ = Math.hypot(lx, zBand);
    if (radialXZ < 0.56) {
      const minZ = Math.sqrt(Math.max(0, 0.56 * 0.56 - lx * lx));
      zBand = (zBand >= 0 ? 1 : -1) * Math.max(Math.abs(zBand), minZ);
    }
    const dropTier = (i % 3) * 0.075;
    const cordLen = 0.28 + dropTier;
    const ly = canopyY - 0.26 - dropTier;
    lanternSpecs.push([lx, ly, zBand, cordLen]);
  }

  const lanternsGroup = new THREE.Group();
  lanternSpecs.forEach(([lx, ly, lz, cordLen], lIdx) => {
    const lg = new THREE.Group();
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, cordLen, 5),
      cordMat,
    );
    cord.position.y = cordLen * 0.5;
    lg.add(cord);

    const body = new THREE.Mesh(lanternBodyGeo, treeWaveMats[lIdx % 4]);
    body.scale.set(1, 0.84, 1);
    body.position.y = -0.052;
    lg.add(body);

    const halo = new THREE.Mesh(lanternHaloGeo, waveHaloMats[lIdx % 4]);
    halo.position.y = -0.052;
    lg.add(halo);

    for (const cy of [-0.002, -0.104]) {
      const cap = new THREE.Mesh(lanternCapGeo, trimGold);
      cap.position.y = cy;
      lg.add(cap);
    }

    const tassel = new THREE.Mesh(lanternTasselGeo, trimGold);
    tassel.position.y = -0.142;
    lg.add(tassel);

    lg.position.set(lx, ly, lz);
    lanternsGroup.add(lg);
  });
  batchStaticGroup(lanternsGroup);
  heartTree.add(lanternsGroup);

  // 4b. 树上悬挂 18 枚红色许愿牌（夜晚泛暖红微光，随风轻摆）
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 128;
  plaqueCanvas.height = 160;
  const pqg = plaqueCanvas.getContext('2d')!;
  pqg.fillStyle = '#c81e1e';
  pqg.fillRect(0, 0, 128, 160);
  pqg.strokeStyle = '#ffd166';
  pqg.lineWidth = 8;
  pqg.strokeRect(10, 10, 108, 140);
  pqg.fillStyle = '#ffd166';
  pqg.font = canvasFont('calligraphy', 54, 700);
  pqg.textAlign = 'center';
  pqg.textBaseline = 'middle';
  pqg.fillText('愿', 64, 72);
  pqg.beginPath();
  pqg.moveTo(64, 128);
  pqg.bezierCurveTo(48, 118, 48, 104, 57, 103);
  pqg.bezierCurveTo(62, 102, 64, 108, 64, 108);
  pqg.bezierCurveTo(64, 108, 66, 102, 71, 103);
  pqg.bezierCurveTo(80, 104, 80, 118, 64, 128);
  pqg.fill();
  const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: plaqueTex,
    emissive: 0xa81c1c,
    emissiveMap: plaqueTex,
    emissiveIntensity: 0.2,
    roughness: 0.45,
  });
  const plaqueGeo = new THREE.BoxGeometry(0.115, 0.15, 0.018);
  const wishingPlaques: { group: THREE.Group; phase: number; baseRotZ: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const frac = Math.floor(i / 2) / 6;
    const t = side < 0
      ? THREE.MathUtils.lerp(0.66 * Math.PI, 0.86 * Math.PI, frac)
      : THREE.MathUtils.lerp(1.14 * Math.PI, 1.34 * Math.PI, frac);
    const [px, py, lowFrac] = heartPos(t, 0.96);
    const pz = (i % 3 === 0 ? -0.52 : i % 3 === 1 ? 0.52 : -0.34) * (1 - 0.3 * lowFrac);
    const pg = new THREE.Group();
    const cordLen = 0.22 + (i % 3) * 0.05;
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, cordLen, 4),
      trimGold,
    );
    cord.position.y = cordLen * 0.5;
    pg.add(cord);

    const board = new THREE.Mesh(plaqueGeo, plaqueMat);
    board.position.y = -0.075;
    pg.add(board);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.022, 0.024), trimGold);
    cap.position.y = -0.004;
    pg.add(cap);

    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.06, 6), trimGold);
    tassel.position.y = -0.18;
    pg.add(tassel);

    pg.position.set(px, py - cordLen * 0.65, pz);
    const baseRotZ = (nextRand() - 0.5) * 0.12;
    pg.rotation.z = baseRotZ;
    heartTree.add(pg);
    wishingPlaques.push({ group: pg, phase: nextRand() * Math.PI * 2, baseRotZ });
  }

  // 4c. 树池底座透明隐藏式暖金灯带（白天完全隐形透明，仅夜晚亮起柔光）
  const baseStripMat = new THREE.MeshBasicMaterial({
    color: 0xffc12e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const baseStripMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.155, 0.024, 12, 64),
    baseStripMat,
  );
  baseStripMesh.rotation.x = Math.PI / 2;
  baseStripMesh.position.y = 0.026;
  baseStripMesh.visible = false;
  heartTree.add(baseStripMesh);

  const sgCanvas = document.createElement('canvas');
  sgCanvas.width = sgCanvas.height = 128;
  const sgg = sgCanvas.getContext('2d')!;
  const sgGrad = sgg.createRadialGradient(64, 64, 40, 64, 64, 63);
  sgGrad.addColorStop(0, 'rgba(255, 184, 36, 0)');
  sgGrad.addColorStop(0.45, 'rgba(255, 196, 48, 0.88)');
  sgGrad.addColorStop(0.72, 'rgba(255, 165, 24, 0.48)');
  sgGrad.addColorStop(1, 'rgba(255, 165, 24, 0)');
  sgg.fillStyle = sgGrad;
  sgg.fillRect(0, 0, 128, 128);
  const sgTex = new THREE.CanvasTexture(sgCanvas);
  const baseStripGlowMat = new THREE.MeshBasicMaterial({
    map: sgTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const baseStripGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.85), baseStripGlowMat);
  baseStripGlowMesh.rotation.x = -Math.PI / 2;
  baseStripGlowMesh.position.y = 0.022;
  baseStripGlowMesh.visible = false;
  heartTree.add(baseStripGlowMesh);

  // 5. 沿爱心树边缘围成一圈的粉金小爱心萤火粒子（64 颗，清晰勾勒树冠爱心轮廓）
  const hCount = 64;
  const hPos = new Float32Array(hCount * 3);
  const hBase: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
  for (let i = 0; i < hCount; i++) {
    const t = (i / hCount) * Math.PI * 2;
    const edgeScale = 1.07 + (i % 3) * 0.045;
    const [hx, hy, lowFrac] = heartPos(t, edgeScale);
    const zLayer = ((i % 5) - 2) * 0.18 * (1 - 0.35 * lowFrac);
    hBase.push({
      x: hx,
      y: hy,
      z: zLayer,
      phase: (i / hCount) * Math.PI * 4,
      speed: 0.9 + (i % 4) * 0.22,
    });
    hPos[i * 3] = hx;
    hPos[i * 3 + 1] = hy;
    hPos[i * 3 + 2] = zLayer;
  }
  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  const hCanvas = document.createElement('canvas');
  hCanvas.width = hCanvas.height = 128;
  const hg = hCanvas.getContext('2d')!;
  const hGrad = hg.createRadialGradient(64, 58, 6, 64, 58, 44);
  hGrad.addColorStop(0, '#fff2b2');
  hGrad.addColorStop(0.45, '#ff99c8');
  hGrad.addColorStop(1, '#ff5c9e');
  hg.fillStyle = hGrad;
  hg.shadowColor = '#ffd166';
  hg.shadowBlur = 18;
  hg.beginPath();
  hg.moveTo(64, 96);
  hg.bezierCurveTo(26, 72, 22, 34, 48, 30);
  hg.bezierCurveTo(60, 28, 64, 42, 64, 42);
  hg.bezierCurveTo(64, 42, 68, 28, 80, 30);
  hg.bezierCurveTo(106, 34, 102, 72, 64, 96);
  hg.fill();
  const hTex = new THREE.CanvasTexture(hCanvas);
  const heartMat = new THREE.PointsMaterial({
    map: hTex,
    size: 0.38,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const heartPoints = new THREE.Points(hGeo, heartMat);
  heartPoints.visible = false;
  heartTree.add(heartPoints);

  // 6. 树池地面暖粉星心魔法光环投影
  const ghCanvas = document.createElement('canvas');
  ghCanvas.width = ghCanvas.height = 256;
  const ghg = ghCanvas.getContext('2d')!;
  const ghGrad = ghg.createRadialGradient(128, 128, 30, 128, 128, 124);
  ghGrad.addColorStop(0, 'rgba(232, 64, 52, 0.26)');
  ghGrad.addColorStop(0.6, 'rgba(224, 52, 42, 0.18)');
  ghGrad.addColorStop(1, 'rgba(224, 52, 42, 0)');
  ghg.fillStyle = ghGrad;
  ghg.fillRect(0, 0, 256, 256);
  ghg.strokeStyle = 'rgba(232, 58, 48, 0.82)';
  ghg.lineWidth = 5;
  ghg.setLineDash([16, 10]);
  ghg.beginPath();
  ghg.arc(128, 128, 104, 0, Math.PI * 2);
  ghg.stroke();
  ghg.setLineDash([]);
  ghg.strokeStyle = 'rgba(236, 76, 64, 0.68)';
  ghg.lineWidth = 3.5;
  ghg.beginPath();
  ghg.arc(128, 128, 86, 0, Math.PI * 2);
  ghg.stroke();
  const ghTex = new THREE.CanvasTexture(ghCanvas);
  const groundHaloMat = new THREE.MeshBasicMaterial({
    map: ghTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const groundHalo = new THREE.Mesh(new THREE.CircleGeometry(1.75, 40), groundHaloMat);
  groundHalo.rotation.x = -Math.PI / 2;
  groundHalo.position.set(0, 0.03, 0);
  groundHalo.visible = false;
  heartTree.add(groundHalo);

  // 7. 树冠动态光影投影秀（上移至树冠中上部平整区，投影更清晰）
  const projCanvas = document.createElement('canvas');
  projCanvas.width = projCanvas.height = 512;
  const projTex = new THREE.CanvasTexture(projCanvas);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, 3.24, 0.0);
  heartTree.add(spotTarget);
  const spotLight = new THREE.SpotLight(0xfff2f8, 0, 9.5, 0.48, 0.34, 0.72);
  spotLight.castShadow = false;
  spotLight.map = projTex;
  spotLight.position.set(0, 3.18, -3.7);
  spotLight.target = spotTarget;
  heartTree.add(spotLight);

  // 8. 树下「奶白一二 & 焦糖布布」夜晚许愿拍照小剧场
  const dioramaGroup = new THREE.Group();
  const yierMesh = makeScenicBearMesh(CHARS.yier, anisotropy, 0.62);
  yierMesh.position.set(-0.31, 0.02, -1.36);
  dioramaGroup.add(yierMesh);

  const bubuMesh = makeScenicBearMesh(CHARS.bubu, anisotropy, 0.62);
  bubuMesh.position.set(0.31, 0.02, -1.36);
  dioramaGroup.add(bubuMesh);

  // 迷你复古三脚架相机
  const camGrp = new THREE.Group();
  camGrp.position.set(0, 0.02, -2.18);
  const legMat = mat(0x4a382c, 0.65);
  for (const ang of [0, 2.1, -2.1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.38, 6), legMat);
    leg.position.set(Math.sin(ang) * 0.075, 0.17, Math.cos(ang) * 0.075);
    leg.rotation.z = -Math.sin(ang) * 0.34;
    leg.rotation.x = Math.cos(ang) * 0.34;
    camGrp.add(leg);
  }
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.09), mat(0x2d343e, 0.4));
  camBody.position.set(0, 0.37, 0);
  camGrp.add(camBody);
  const camLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.04, 0.055, 12),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.6 }),
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, 0.37, 0.06);
  camGrp.add(camLens);
  const flashLight = new THREE.PointLight(0xfff4dc, 0, 4.2, 1.6);
  flashLight.position.set(0, 0.47, -2.04);
  heartTree.add(flashLight);
  const flashHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flashHalo = new THREE.Mesh(new THREE.CircleGeometry(0.18, 20), flashHaloMat);
  flashHalo.position.set(0, 0.44, 0.08);
  camGrp.add(flashHalo);

  // 3 秒倒计时红色自拍提示灯 + 背面发光取景屏
  const timerLedMat = new THREE.MeshBasicMaterial({
    color: 0xff2a3c,
    transparent: true,
    opacity: 0,
  });
  const timerLed = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), timerLedMat);
  timerLed.position.set(0.056, 0.402, 0.052);
  camGrp.add(timerLed);

  const camScreenMat = new THREE.MeshBasicMaterial({
    color: 0xffe8f0,
    transparent: true,
    opacity: 0,
  });
  const camScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.072), camScreenMat);
  camScreen.rotation.y = Math.PI;
  camScreen.position.set(0, 0.37, -0.048);
  camGrp.add(camScreen);

  dioramaGroup.add(camGrp);

  dioramaGroup.visible = false;
  heartTree.add(dioramaGroup);

  heartTree.position.set(Math.sin(ha) * 12.15, -0.63, Math.cos(ha) * 12.15);
  heartTree.rotation.y = ha;
  scene.add(heartTree);

  return {
    waveMats: treeWaveMats,
    waveHaloMats,
    baseStripMesh,
    baseStripMat,
    baseStripGlowMesh,
    baseStripGlowMat,
    plaqueMat,
    wishingPlaques,
    heartPoints,
    heartMat,
    heartBase: hBase,
    groundHalo,
    groundHaloMat,
    spotLight,
    projCanvas,
    projTex,
    lastProjDraw: -1,
    dioramaGroup,
    yierMesh,
    bubuMesh,
    flashLight,
    flashHalo,
    flashHaloMat,
    timerLedMat,
    camScreenMat,
  };
}
