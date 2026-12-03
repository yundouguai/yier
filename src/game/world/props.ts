import * as THREE from 'three';
import { CHARS, PlayerConfig } from '../constants';
import { canvasFont } from '../fonts';
import { PlaneParts } from '../pieces';
import {
  HONEY_TREE_ANG,
  HONEY_TREE_X,
  HONEY_TREE_Z,
  WATER_Y,
  moatInnerR,
} from './contract';
import { buildToyRider, makeRockerBase, makeScenicBearMesh, mat } from './shared';
import type { WorldBuildContext, WorldRefs } from './types';

export function buildRideToy(
  ctx: WorldBuildContext,
  P: PlayerConfig,
  slotId: number,
): THREE.Group {
  const { rideToys } = ctx;
  const root = new THREE.Group();
  const rockerPivot = new THREE.Group();
  root.add(rockerPivot);
  const M = (c: number, r = 0.45) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const panda = P.species === 'panda';

  if (panda) {
    const skyBlue = 0x74c7db;
    const pink = 0xd9467a;
    const yellowRim = 0xefc22c;
    const cream = 0xf6f2e8;
    rockerPivot.add(makeRockerBase(skyBlue));
    const pinkM = M(pink, 0.45);
    const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.192, 24, 18), pinkM);
    saddle.scale.set(1.04, 0.9, 1.56);
    saddle.position.set(0, 0.185, -0.02);
    saddle.castShadow = true;
    saddle.receiveShadow = true;
    rockerPivot.add(saddle);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.184, 24, 20), pinkM);
    hood.scale.set(1.03, 1.0, 1.08);
    hood.position.set(0, 0.255, 0.155);
    hood.castShadow = true;
    rockerPivot.add(hood);

    const faceTilt = -0.32;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.134, 0.025, 14, 32),
      M(yellowRim, 0.4),
    );
    ring.scale.set(1.04, 0.96, 1.0);
    ring.position.set(0, 0.258, 0.265);
    ring.rotation.x = faceTilt;
    rockerPivot.add(ring);

    const creamFace = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 24, 20),
      M(cream, 0.55),
    );
    creamFace.scale.set(1.02, 0.94, 0.54);
    creamFace.position.set(0, 0.255, 0.275);
    creamFace.rotation.x = faceTilt;
    rockerPivot.add(creamFace);

    const smilePts = [
      new THREE.Vector3(-0.042, 0.248, 0.338),
      new THREE.Vector3(-0.005, 0.236, 0.344),
      new THREE.Vector3(0.032, 0.248, 0.338),
      new THREE.Vector3(0.042, 0.26, 0.332),
    ];
    rockerPivot.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smilePts), 14, 0.0065, 8, false),
        M(0x3a2820, 0.4),
      ),
    );

    const blueM = M(skyBlue, 0.42);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.48, 14), blueM);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.39, 0.12);
    bar.castShadow = true;
    rockerPivot.add(bar);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), blueM);
      cap.position.set(0.245 * s, 0.39, 0.12);
      rockerPivot.add(cap);
    }
  } else {
    const whiteCol = 0xf4f2ee;
    const duckYellow = 0xe6cb1e;
    const duckOrange = 0xf29a1d;
    rockerPivot.add(makeRockerBase(whiteCol));
    const duckM = M(duckYellow, 0.44);
    const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.192, 24, 18), duckM);
    duckBody.scale.set(1.06, 0.84, 1.56);
    duckBody.position.set(0, 0.175, -0.02);
    duckBody.castShadow = true;
    duckBody.receiveShadow = true;
    rockerPivot.add(duckBody);

    const duckTail = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), duckM);
    duckTail.scale.set(0.88, 0.75, 1.38);
    duckTail.position.set(0, 0.25, -0.31);
    duckTail.rotation.x = -0.42;
    rockerPivot.add(duckTail);

    const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.184, 24, 20), duckM);
    duckHead.scale.set(1.07, 0.96, 1.02);
    duckHead.position.set(0, 0.335, 0.175);
    duckHead.castShadow = true;
    rockerPivot.add(duckHead);

    const eyeM = M(0x2a1a14, 0.35);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 14, 10), eyeM);
      eye.scale.set(1, 1, 0.6);
      eye.position.set(0.074 * s, 0.358, 0.342);
      rockerPivot.add(eye);
    }
    const bill = new THREE.Mesh(new THREE.SphereGeometry(0.076, 20, 14), M(duckOrange, 0.42));
    bill.scale.set(1.26, 0.38, 1.05);
    bill.position.set(0, 0.295, 0.362);
    bill.rotation.x = 0.12;
    bill.castShadow = true;
    rockerPivot.add(bill);

    const whiteM = M(whiteCol, 0.4);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.5, 14), whiteM);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.42, 0.13);
    bar.castShadow = true;
    rockerPivot.add(bar);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), whiteM);
      cap.position.set(0.255 * s, 0.42, 0.13);
      rockerPivot.add(cap);
    }
  }

  const {
    riderPivot,
    headPivot,
    restArmGroup,
    eatArmPivot,
    cakeGroup,
    cakeSlice1,
    cakeSlice2,
    mouthClosed,
    mouthOpen,
    jawPivot,
    blushMeshes,
    normalEyes,
    happyEyes,
  } = buildToyRider(P);
  rockerPivot.add(riderPivot);
  root.scale.setScalar(1.06);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  rideToys.push({
    root,
    rockerPivot,
    riderPivot,
    headPivot,
    phase: slotId * 1.45,
    species: P.species,
    charKey: P.key,
    cakeEat:
      panda && restArmGroup && eatArmPivot && cakeGroup && cakeSlice1 && cakeSlice2 && mouthClosed && mouthOpen && jawPivot
        ? {
            restArmGroup,
            eatArmPivot,
            cakeGroup,
            cakeSlice1,
            cakeSlice2,
            mouthClosed,
            mouthOpen,
            jawPivot,
            blushMeshes,
            normalEyes,
            happyEyes,
            eatStart: -1,
            eatDur: 7.4,
          }
        : undefined,
  });
  return root;
}

export function buildStage0And1Eggs(ctx: WorldBuildContext): {
  stage0RunEgg: NonNullable<WorldRefs['stage0RunEgg']>;
  stage1FishEgg: NonNullable<WorldRefs['stage1FishEgg']>;
} {
  const { scene, anisotropy } = ctx;
  const htx = HONEY_TREE_X;
  const htz = HONEY_TREE_Z;
  const honeyTreeAng = HONEY_TREE_ANG;

  // 7) 阶段 0 专属彩蛋：护城河内岸「蓝色头巾布布」顺时针晨跑 + 河外高树「偷蜜一二」爬上爬下被蜜蜂追赶逆时针狂奔
  const stage0RunGroup = new THREE.Group();
  const makeStage0Bear = (charDef: typeof CHARS.yier) => makeScenicBearMesh(charDef, anisotropy, 0.58);

  // A) 护城河外高大蜂蜜树 + 树上黄金蜂窝（位于外岸空旷草地，不与其他树重叠）
  const honeyTree = new THREE.Group();
  honeyTree.position.set(htx, -0.66, htz);
  honeyTree.rotation.y = Math.atan2(-htx, -htz);

  const htBarkMat = mat(0x5b3b24, 0.9);
  const htTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.27, 2.85, 10), htBarkMat);
  htTrunk.position.y = 1.425;
  htTrunk.castShadow = true;
  htTrunk.receiveShadow = true;
  honeyTree.add(htTrunk);

  const htBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 0.44, 8), htBarkMat);
  htBranch.position.set(0, 1.98, 0.21);
  htBranch.rotation.x = 1.15;
  honeyTree.add(htBranch);

  const htLeafMat1 = mat(0x3a8238, 0.8);
  const htLeafMat2 = mat(0x4d9946, 0.78);
  for (const [lx, ly, lz, lr, lm] of [
    [0, 3.15, 0, 1.05, htLeafMat1],
    [-0.58, 2.85, 0.22, 0.72, htLeafMat2],
    [0.58, 2.88, -0.18, 0.72, htLeafMat2],
    [0.12, 2.95, 0.56, 0.65, htLeafMat1],
    [-0.1, 3.62, -0.08, 0.68, htLeafMat2],
  ] as [number, number, number, number, THREE.Material][]) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(lr, 1), lm);
    puff.position.set(lx, ly, lz);
    puff.castShadow = true;
    honeyTree.add(puff);
  }

  // 蜂窝（紧贴挂在伸向护城河的短树枝下方，不悬空）
  const hiveGroup = new THREE.Group();
  hiveGroup.position.set(0, 1.72, 0.36);
  const hiveMatA = mat(0xf59e0b, 0.52);
  const hiveMatB = mat(0xd97706, 0.58);
  for (const [hy, hr, hm] of [
    [0.11, 0.11, hiveMatB],
    [0.035, 0.15, hiveMatA],
    [-0.035, 0.14, hiveMatB],
    [-0.11, 0.1, hiveMatA],
  ] as [number, number, THREE.Material][]) {
    const ring = new THREE.Mesh(new THREE.SphereGeometry(hr, 12, 9), hm);
    ring.scale.set(1, 0.62, 1);
    ring.position.y = hy;
    hiveGroup.add(ring);
  }
  const hiveHole = new THREE.Mesh(new THREE.CircleGeometry(0.038, 10), mat(0x2d1a0b, 0.9));
  hiveHole.position.set(0, -0.02, 0.142);
  hiveGroup.add(hiveHole);
  honeyTree.add(hiveGroup);
  scene.add(honeyTree);

  honeyTree.updateMatrixWorld(true);
  const hiveWorldPos = new THREE.Vector3(0, 1.72, 0.36).applyMatrix4(honeyTree.matrixWorld);
  // 爬树起终点紧贴树干前侧（面朝树干爬行，杜绝悬空或背对树干）
  const treeClimbBase = new THREE.Vector3(0, 0, 0.31).applyMatrix4(honeyTree.matrixWorld);
  const treeClimbTop = new THREE.Vector3(0, 1.44, 0.25).applyMatrix4(honeyTree.matrixWorld);
  const treeTrunkWorld = new THREE.Vector3(0, 0, 0).applyMatrix4(honeyTree.matrixWorld);

  // B) 晨跑布布（头戴贴合额头的蓝色运动头巾，零穿模）
  const bubuRunner = makeStage0Bear(CHARS.bubu);
  const bubuParts = bubuRunner.userData.parts as PlaneParts;
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.42 });
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.244, 0.022, 8, 28), bandMat);
  headband.rotation.x = Math.PI / 2;
  headband.scale.set(1.03, 0.96, 1.0);
  headband.position.set(0, 0.245, 0);
  bubuParts.headPivot.add(headband);
  const bandKnot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), bandMat);
  bandKnot.position.set(0, 0.245, -0.248);
  bubuParts.headPivot.add(bandKnot);
  for (const sx of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.012), bandMat);
    tail.position.set(sx * 0.032, 0.21, -0.265);
    tail.rotation.set(0.42, sx * 0.2, sx * 0.28);
    bubuParts.headPivot.add(tail);
  }
  stage0RunGroup.add(bubuRunner);

  // C) 偷蜜一二（精致陶釉蜂蜜罐 + 金黄溢蜜 + 立体小汗滴）
  const yierRunner = makeStage0Bear(CHARS.yier);
  const yierParts = yierRunner.userData.parts as PlaneParts;
  const honeyPot = new THREE.Group();
  const jarPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.005),
    new THREE.Vector2(0.095, 0.055),
    new THREE.Vector2(0.092, 0.115),
    new THREE.Vector2(0.064, 0.148),
    new THREE.Vector2(0.074, 0.165),
  ];
  const jarGeo = new THREE.LatheGeometry(jarPts, 18);
  const potBody = new THREE.Mesh(jarGeo, mat(0xc26d27, 0.42));
  potBody.position.y = -0.08;
  honeyPot.add(potBody);
  const honeyGlazeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.22,
    roughness: 0.18,
  });
  const honeyTop = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 8), honeyGlazeMat);
  honeyTop.scale.set(1, 0.42, 1);
  honeyTop.position.y = 0.084;
  honeyPot.add(honeyTop);
  for (const [da, dl] of [[0.3, 0.048], [2.1, 0.038], [4.2, 0.044]] as [number, number][]) {
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), honeyGlazeMat);
    drip.scale.set(0.8, 1.5, 0.8);
    drip.position.set(Math.cos(da) * 0.072, 0.06 - dl * 0.4, Math.sin(da) * 0.072);
    honeyPot.add(drip);
  }
  honeyPot.position.set(0, 0.23, 0.255);
  honeyPot.visible = false;
  yierParts.animRoot.add(honeyPot);

  const sweatMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.9,
  });
  const sweatDrops: THREE.Mesh[] = [];
  const sweatBulbGeo = new THREE.SphereGeometry(0.024, 8, 6);
  const sweatTipGeo = new THREE.ConeGeometry(0.021, 0.052, 8);
  for (let si = 0; si < 3; si++) {
    const sd = new THREE.Mesh(sweatBulbGeo, sweatMat);
    const tip = new THREE.Mesh(sweatTipGeo, sweatMat);
    tip.position.y = 0.028;
    sd.add(tip);
    sd.position.set(si === 0 ? -0.275 : 0.275, 0.33 + (si % 2) * 0.065, 0.14);
    sd.rotation.z = si === 0 ? 0.55 : -0.55;
    sd.visible = false;
    yierParts.headPivot.add(sd);
    sweatDrops.push(sd);
  }
  stage0RunGroup.add(yierRunner);

  // D) 5 只亮黄萌系小蜜蜂（金黄占比 80% + 两条细棕黑纹 + 黄色小圆头与亮白半透双翅，远看一眼辨认不发黑）
  const bees: { g: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; phase: number }[] = [];
  const beeYellowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf2b,
    emissive: 0xeab308,
    emissiveIntensity: 0.28,
    roughness: 0.28,
  });
  const beeStripeMat = mat(0x3b2412, 0.55);
  const beeWingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  for (let bi = 0; bi < 5; bi++) {
    const bg = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), beeYellowMat);
    bBody.scale.set(0.92, 0.9, 1.28);
    bg.add(bBody);
    for (const sz of [-0.014, 0.012]) {
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0425, 0.0425, 0.0085, 10), beeStripeMat);
      stripe.rotation.x = Math.PI / 2;
      stripe.position.z = sz;
      bg.add(stripe);
    }
    const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), beeYellowMat);
    bHead.position.set(0, 0.006, 0.052);
    bg.add(bHead);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 6, 5), beeStripeMat);
      eye.position.set(sx * 0.014, 0.012, 0.075);
      bg.add(eye);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.024, 4), beeStripeMat);
      ant.position.set(sx * 0.011, 0.035, 0.058);
      ant.rotation.set(0.35, 0, -sx * 0.28);
      bg.add(ant);
    }
    const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.018, 6), beeStripeMat);
    stinger.rotation.x = -Math.PI / 2;
    stinger.position.set(0, 0, -0.062);
    bg.add(stinger);
    const lw = new THREE.Mesh(new THREE.CircleGeometry(0.04, 10), beeWingMat);
    lw.scale.set(1.3, 0.65, 1);
    lw.position.set(-0.048, 0.038, 0.006);
    lw.rotation.x = Math.PI / 2;
    bg.add(lw);
    const rw = new THREE.Mesh(new THREE.CircleGeometry(0.04, 10), beeWingMat);
    rw.scale.set(1.3, 0.65, 1);
    rw.position.set(0.048, 0.038, 0.006);
    rw.rotation.x = Math.PI / 2;
    bg.add(rw);
    stage0RunGroup.add(bg);
    bees.push({ g: bg, lw, rw, phase: bi * 0.92 });
  }

  scene.add(stage0RunGroup);

  const stage0RunEgg = {
    group: stage0RunGroup,
    bubu: bubuRunner,
    yier: yierRunner,
    honeyPot,
    sweatDrops,
    bees,
    hiveWorldPos,
    treeClimbBase,
    treeClimbTop,
    treeTrunkWorld,
    treeAng: honeyTreeAng,
  };

  // 8) 阶段 1 专属彩蛋：爱心树对面（南城门下）河边布布钓鱼 + 不远处一二抱蜂蜜罐坐河边玩水舔蜂蜜
  const stage1FishGroup = new THREE.Group();
  stage1FishGroup.visible = false;

  // 南城门（爱心树反向，+Z 侧）石桥右侧紧贴内河岸边
  const bubuAng = Math.PI / 2 - 0.20;
  const bubuR = moatInnerR(bubuAng) - 0.34;
  const bubuFishX = Math.cos(bubuAng) * bubuR;
  const bubuFishZ = Math.sin(bubuAng) * bubuR;
  const bubuFaceYaw = Math.atan2(bubuFishX, bubuFishZ);

  // 小木墩坐凳与装鱼木桶
  const stoolMat = mat(0x8c5a32, 0.78);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.16, 12), stoolMat);
  stool.position.set(bubuFishX, -0.58, bubuFishZ);
  stool.castShadow = true;
  stool.receiveShadow = true;
  stage1FishGroup.add(stool);

  const bucketPos = new THREE.Vector3(
    bubuFishX - Math.cos(bubuFaceYaw) * 0.42,
    -0.55,
    bubuFishZ + Math.sin(bubuFaceYaw) * 0.42,
  );
  // 精致中空编织竹鱼篓（开放口 + 编织纹路 + 双道竹箍 + 提手 + 内部清澈水波）
  const creelCanvas = document.createElement('canvas');
  creelCanvas.width = 128;
  creelCanvas.height = 128;
  const cc = creelCanvas.getContext('2d')!;
  cc.fillStyle = '#c89b54';
  cc.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    cc.fillStyle = y % 16 === 0 ? '#b27f3a' : '#d8ae66';
    cc.fillRect(0, y, 128, 6);
  }
  for (let x = 0; x < 128; x += 12) {
    cc.fillStyle = 'rgba(122, 78, 28, 0.42)';
    cc.fillRect(x, 0, 4, 128);
  }
  const creelTex = new THREE.CanvasTexture(creelCanvas);
  creelTex.wrapS = THREE.RepeatWrapping;
  creelTex.wrapT = THREE.RepeatWrapping;
  creelTex.repeat.set(3, 2);

  const fishBucket = new THREE.Group();
  const creelMat = new THREE.MeshStandardMaterial({
    map: creelTex,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  const creelPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.125, 0.005),
    new THREE.Vector2(0.168, 0.085),
    new THREE.Vector2(0.172, 0.165),
    new THREE.Vector2(0.142, 0.245),
    new THREE.Vector2(0.148, 0.275),
  ];
  const creelShell = new THREE.Mesh(new THREE.LatheGeometry(creelPts, 20), creelMat);
  creelShell.castShadow = true;
  creelShell.receiveShadow = true;
  fishBucket.add(creelShell);

  const bambooRimMat = mat(0x7c4d21, 0.65);
  const mouthRim = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.015, 8, 24), bambooRimMat);
  mouthRim.rotation.x = Math.PI / 2;
  mouthRim.position.y = 0.275;
  fishBucket.add(mouthRim);

  for (const [hy, hr] of [[0.09, 0.169], [0.18, 0.167]] as [number, number][]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.008, 6, 22), bambooRimMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    fishBucket.add(hoop);
  }

  const handleArc = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.01, 6, 18, Math.PI), bambooRimMat);
  handleArc.position.y = 0.27;
  handleArc.rotation.y = 0.4;
  fishBucket.add(handleArc);

  const innerDark = new THREE.Mesh(new THREE.CircleGeometry(0.142, 18), mat(0x3a2614, 0.92));
  innerDark.rotation.x = -Math.PI / 2;
  innerDark.position.y = 0.14;
  fishBucket.add(innerDark);

  // 鱼篓里清晰可见的清澈碧水与微光涟漪
  const bucketWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.14, 20),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
    }),
  );
  bucketWater.rotation.x = -Math.PI / 2;
  bucketWater.position.y = 0.225;
  fishBucket.add(bucketWater);

  const bucketWave = new THREE.Mesh(
    new THREE.RingGeometry(0.045, 0.068, 18),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
  );
  bucketWave.rotation.x = -Math.PI / 2;
  bucketWave.position.y = 0.228;
  fishBucket.add(bucketWave);

  fishBucket.position.set(bucketPos.x, -0.66, bucketPos.z);
  stage1FishGroup.add(fishBucket);

  const bubuFisher = makeStage0Bear(CHARS.bubu);
  bubuFisher.scale.setScalar(0.58 * 1.2);
  bubuFisher.position.set(bubuFishX, -0.51, bubuFishZ);
  bubuFisher.rotation.y = bubuFaceYaw;
  const bfParts = bubuFisher.userData.parts as PlaneParts;
  bfParts.leftFoot.rotation.x = -1.05;
  bfParts.rightFoot.rotation.x = -1.05;
  bfParts.leftArm.rotation.x = -0.88;
  bfParts.rightArm.rotation.x = -0.88;

  // 竹制钓鱼竿（挂在布布右前爪附近）
  const rodPivot = new THREE.Group();
  rodPivot.position.set(0.16, 0.24, 0.18);
  rodPivot.scale.setScalar(1 / 1.2);
  const bambooMat = mat(0xb59449, 0.58);
  const rodShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.022, 2.35, 8), bambooMat);
  rodShaft.rotation.x = Math.PI / 2 - 0.34;
  rodShaft.position.set(0, 0.42, 1.08);
  rodPivot.add(rodShaft);
  bfParts.animRoot.add(rodPivot);
  stage1FishGroup.add(bubuFisher);

  // 鱼漂落水点、鱼线、水波纹、活蹦乱跳小金鱼
  const waterSpot = new THREE.Vector3(
    bubuFishX + Math.sin(bubuFaceYaw) * 1.48,
    WATER_Y + 0.02,
    bubuFishZ + Math.cos(bubuFaceYaw) * 1.48,
  );
  const bobber = new THREE.Group();
  const bobTop = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), mat(0xef4444, 0.35));
  bobTop.position.y = 0.022;
  bobber.add(bobTop);
  const bobBot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mat(0xf8fafc, 0.4));
  bobBot.position.y = -0.018;
  bobber.add(bobBot);
  bobber.scale.setScalar(0.62);
  bobber.position.copy(waterSpot);
  stage1FishGroup.add(bobber);

  // 16 段立体柔性丝带钓线（突破 WebGL 1px 线宽限制，清晰展现悬链线垂弧、咬钩绷紧与抛竿甩鞭弧）
  const lineSegs = 16;
  const lineVerts = new Float32Array((lineSegs + 1) * 2 * 3);
  const lineIndices: number[] = [];
  for (let li = 0; li < lineSegs; li++) {
    const a = li * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    lineIndices.push(a, b, c, b, d, c);
  }
  const lineGeo = new THREE.BufferGeometry();
  const linePosAttr = new THREE.BufferAttribute(lineVerts, 3);
  lineGeo.setAttribute('position', linePosAttr);
  lineGeo.setIndex(lineIndices);
  const lineMesh = new THREE.Mesh(
    lineGeo,
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  lineMesh.frustumCulled = false;
  stage1FishGroup.add(lineMesh);

  const makeDetailedFish = (bodyColor: number, finColor: number, scale = 1.0) => {
    const fg = new THREE.Group();
    const fBodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.14 });
    const fBellyMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.38 });
    const fFinMat = new THREE.MeshStandardMaterial({ color: finColor, roughness: 0.35, side: THREE.DoubleSide });
    const fEyeWhite = mat(0xffffff, 0.2);
    const fPupil = mat(0x111827, 0.25);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), fBodyMat);
    body.scale.set(0.58, 0.88, 1.72);
    fg.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), fBellyMat);
    belly.scale.set(0.54, 0.56, 1.42);
    belly.position.set(0, -0.038, 0.015);
    fg.add(belly);

    // 背鳍
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 4), fFinMat);
    dorsal.scale.set(0.28, 1.0, 1.45);
    dorsal.position.set(0, 0.095, -0.01);
    dorsal.rotation.x = -0.35;
    fg.add(dorsal);

    // 双叉尾鳍
    for (const sy of [-1, 1]) {
      const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 4), fFinMat);
      lobe.scale.set(0.26, 1.0, 0.9);
      lobe.position.set(0, sy * 0.036, -0.175);
      lobe.rotation.x = Math.PI / 2 + sy * 0.42;
      fg.add(lobe);
    }

    // 胸鳍、大眼睛与小鲤鱼须
    for (const sx of [-1, 1]) {
      const pFin = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 4), fFinMat);
      pFin.scale.set(0.28, 1.0, 0.85);
      pFin.position.set(sx * 0.058, -0.025, 0.03);
      pFin.rotation.set(0.4, 0, sx * 1.05);
      fg.add(pFin);

      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), fEyeWhite);
      ew.position.set(sx * 0.042, 0.025, 0.098);
      fg.add(ew);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), fPupil);
      ep.position.set(sx * 0.052, 0.026, 0.112);
      fg.add(ep);

      const whisk = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, 0.065, 4), fFinMat);
      whisk.position.set(sx * 0.036, -0.012, 0.145);
      whisk.rotation.set(0.5, 0, sx * 0.85);
      fg.add(whisk);
    }
    fg.scale.setScalar(scale);
    return { group: fg, bodyMat: fBodyMat };
  };

  const normalFishBuilt = makeDetailedFish(0xf97316, 0xfbbf24, 0.735);
  const caughtFish = normalFishBuilt.group;
  const caughtFishBodyMat = normalFishBuilt.bodyMat;
  caughtFish.visible = false;
  stage1FishGroup.add(caughtFish);

  // 黄金锦鲤（参考纯金白鳞山吹黄金鲤：光滑香槟金头 + 立体金白渐变鱼鳞 + 优雅S型流线身姿 + 细腻放射纹半透金纱鱼鳍，缩小30%）
  const koiCanvas = document.createElement('canvas');
  koiCanvas.width = 512;
  koiCanvas.height = 256;
  const kc = koiCanvas.getContext('2d')!;
  // 从尾(y=0)到头(y=256)：LatheGeometry v=0 在尾部(-0.54), v=1 在吻端(+0.48)
  const kGrad = kc.createLinearGradient(0, 0, 0, 256);
  kGrad.addColorStop(0, '#f59e0b');
  kGrad.addColorStop(0.45, '#fbbf24');
  kGrad.addColorStop(0.76, '#fde68a');
  kGrad.addColorStop(1, '#fff3c4');
  kc.fillStyle = kGrad;
  kc.fillRect(0, 0, 512, 256);

  // 中后段躯干（y = 14..184）绘密集精致的金白双色立体鱼鳞，头部（y > 186）保持丝滑香槟金与珍珠白
  for (let row = 1; row < 15; row++) {
    const sy = row * 12;
    for (let col = 0; col < 24; col++) {
      const sx = col * 22 + (row % 2) * 11;
      const isPearl = ((row + col) % 3 === 0) || (col % 6 === 2);
      const sg = kc.createRadialGradient(sx, sy - 3, 1.5, sx, sy, 11);
      if (isPearl) {
        sg.addColorStop(0, '#fffdf5');
        sg.addColorStop(0.65, '#fef3c7');
        sg.addColorStop(1, '#d97706');
      } else {
        sg.addColorStop(0, '#fde047');
        sg.addColorStop(0.62, '#f59e0b');
        sg.addColorStop(1, '#b45309');
      }
      kc.fillStyle = sg;
      kc.beginPath();
      kc.arc(sx, sy, 10.5, 0, Math.PI, false);
      kc.closePath();
      kc.fill();
      kc.strokeStyle = 'rgba(146, 64, 14, 0.38)';
      kc.lineWidth = 1.2;
      kc.stroke();
    }
  }
  // 头部与腮盖：纯滑亮金脊线 + 珍珠白颊部过渡
  const headGrad = kc.createLinearGradient(0, 184, 0, 256);
  headGrad.addColorStop(0, '#facc15');
  headGrad.addColorStop(0.5, '#fde047');
  headGrad.addColorStop(1, '#f59e0b');
  kc.fillStyle = headGrad;
  kc.fillRect(0, 184, 512, 72);
  // 腮盖柔白高光带
  kc.fillStyle = 'rgba(255, 252, 240, 0.55)';
  kc.fillRect(0, 188, 512, 16);
  kc.strokeStyle = 'rgba(180, 83, 9, 0.55)';
  kc.lineWidth = 2.5;
  kc.beginPath();
  kc.moveTo(0, 185);
  kc.lineTo(512, 185);
  kc.stroke();

  const koiTex = new THREE.CanvasTexture(koiCanvas);
  koiTex.wrapS = THREE.RepeatWrapping;
  const koiBodyMat = new THREE.MeshStandardMaterial({
    map: koiTex,
    roughness: 0.22,
    metalness: 0.28,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.16,
  });

  // 鱼鳍专属细腻放射鳍条半透金纱贴图
  const finCanvas = document.createElement('canvas');
  finCanvas.width = 128;
  finCanvas.height = 128;
  const fcCtx = finCanvas.getContext('2d')!;
  const fGrad = fcCtx.createLinearGradient(0, 64, 128, 64);
  fGrad.addColorStop(0, 'rgba(245, 158, 11, 0.96)');
  fGrad.addColorStop(0.55, 'rgba(253, 224, 71, 0.88)');
  fGrad.addColorStop(1, 'rgba(255, 251, 235, 0.72)');
  fcCtx.fillStyle = fGrad;
  fcCtx.fillRect(0, 0, 128, 128);
  fcCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  fcCtx.lineWidth = 1.6;
  for (let r = 0; r < 14; r++) {
    const y = 8 + (r / 13) * 112;
    fcCtx.beginPath();
    fcCtx.moveTo(0, 64);
    fcCtx.quadraticCurveTo(64, (64 + y) * 0.5, 128, y);
    fcCtx.stroke();
  }
  const finTex = new THREE.CanvasTexture(finCanvas);
  const koiFinMat = new THREE.MeshStandardMaterial({
    map: finTex,
    roughness: 0.26,
    metalness: 0.18,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.2,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const giantFish = new THREE.Group();
  // 优雅 S 型游动身躯（LatheGeometry + 柔和水平 S 弯曲变形）
  const koiProfile = [
    new THREE.Vector2(0.0, -0.54),
    new THREE.Vector2(0.036, -0.45),
    new THREE.Vector2(0.068, -0.32),
    new THREE.Vector2(0.118, -0.14),
    new THREE.Vector2(0.158, 0.06),
    new THREE.Vector2(0.162, 0.22),
    new THREE.Vector2(0.132, 0.34),
    new THREE.Vector2(0.072, 0.43),
    new THREE.Vector2(0.022, 0.48),
    new THREE.Vector2(0.0, 0.49),
  ];
  const koiBodyGeo = new THREE.LatheGeometry(koiProfile, 26);
  koiBodyGeo.rotateX(Math.PI / 2);
  const kbPos = koiBodyGeo.attributes.position as THREE.BufferAttribute;
  for (let vi = 0; vi < kbPos.count; vi++) {
    const x = kbPos.getX(vi) * 0.82;
    const y = kbPos.getY(vi) * 0.96;
    const z = kbPos.getZ(vi);
    const u = (z + 0.54) / 1.03; // 0=尾, 1=头
    const sBend = Math.sin((u - 0.55) * Math.PI * 1.45) * 0.085;
    kbPos.setXYZ(vi, x + sBend, y, z);
  }
  koiBodyGeo.computeVertexNormals();
  const koiBody = new THREE.Mesh(koiBodyGeo, koiBodyMat);
  koiBody.castShadow = true;
  giantFish.add(koiBody);

  // 优雅弯曲的流金背鳍
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0.22, 0);
  dorsalShape.quadraticCurveTo(0.06, 0.17, -0.20, 0.14);
  dorsalShape.quadraticCurveTo(-0.32, 0.08, -0.26, 0);
  dorsalShape.closePath();
  const dorsalGeo = new THREE.ShapeGeometry(dorsalShape);
  dorsalGeo.rotateY(Math.PI / 2);
  const koiDorsal = new THREE.Mesh(dorsalGeo, koiFinMat);
  koiDorsal.position.set(0.02, 0.135, -0.02);
  koiDorsal.rotation.y = 0.14;
  giantFish.add(koiDorsal);

  // 宽大飘逸的折叠金纱蝴蝶双尾鳍
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.bezierCurveTo(0.16, 0.14, 0.38, 0.24, 0.48, 0.19);
  tailShape.bezierCurveTo(0.40, 0.06, 0.34, 0.02, 0.24, 0);
  tailShape.bezierCurveTo(0.34, -0.02, 0.40, -0.06, 0.48, -0.19);
  tailShape.bezierCurveTo(0.38, -0.24, 0.16, -0.14, 0, 0);
  const tailGeo = new THREE.ShapeGeometry(tailShape);
  tailGeo.rotateY(-Math.PI / 2);
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.075, 0, -0.52);
  tailPivot.rotation.y = -0.32;
  for (const sAng of [-0.26, 0, 0.26]) {
    const tailVeil = new THREE.Mesh(tailGeo, koiFinMat);
    tailVeil.rotation.y = sAng;
    tailVeil.rotation.z = sAng * 0.35;
    tailPivot.add(tailVeil);
  }
  giantFish.add(tailPivot);

  // 舒展圆润的扇形黄金胸鳍、腹鳍、金环大眼与上翘卷曲金须
  const pecShape = new THREE.Shape();
  pecShape.moveTo(0, 0);
  pecShape.bezierCurveTo(0.16, 0.08, 0.30, 0.02, 0.32, -0.10);
  pecShape.bezierCurveTo(0.24, -0.20, 0.08, -0.16, 0, -0.04);
  const pecGeo = new THREE.ShapeGeometry(pecShape);
  const koiGoldEye = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.18, metalness: 0.45 });
  const koiPupilMat = mat(0x1f160c, 0.15);
  for (const sx of [-1, 1]) {
    const pec = new THREE.Mesh(pecGeo, koiFinMat);
    pec.scale.x = sx;
    pec.position.set(sx * 0.12 + 0.04, -0.03, 0.16);
    pec.rotation.set(0.28, -sx * 0.42, sx * 0.22);
    giantFish.add(pec);

    const pelv = new THREE.Mesh(pecGeo, koiFinMat);
    pelv.scale.set(sx * 0.48, 0.48, 0.48);
    pelv.position.set(sx * 0.065 - 0.02, -0.095, -0.14);
    pelv.rotation.set(0.38, -sx * 0.3, sx * 0.38);
    giantFish.add(pelv);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), koiGoldEye);
    iris.position.set(sx * 0.092 + 0.058, 0.048, 0.33);
    giantFish.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), koiPupilMat);
    pupil.position.set(sx * 0.108 + 0.058, 0.05, 0.345);
    giantFish.add(pupil);

    // 上翘卷曲锦鲤金须（与参考图一致）
    const barbelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.038 + 0.072, -0.012, 0.45),
      new THREE.Vector3(sx * 0.082 + 0.072, 0.005, 0.485),
      new THREE.Vector3(sx * 0.105 + 0.072, 0.045, 0.465),
    ]);
    const barbel = new THREE.Mesh(
      new THREE.TubeGeometry(barbelCurve, 10, 0.006, 6, false),
      koiGoldEye,
    );
    giantFish.add(barbel);
  }
  // 相比此前 1.38 缩小 30% -> 0.96
  giantFish.scale.setScalar(0.96);
  giantFish.visible = false;
  stage1FishGroup.add(giantFish);

  // 低概率钓上来的旧皮靴（被布布嫌弃地扔回河里）
  const oldBoot = new THREE.Group();
  const bootLeatherMat = mat(0x5c3d28, 0.85);
  const bootSoleMat = mat(0x2b211a, 0.92);
  const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.16, 12), bootLeatherMat);
  bootShaft.position.set(0, 0.11, -0.02);
  bootShaft.rotation.x = -0.1;
  oldBoot.add(bootShaft);
  const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 6, 14), mat(0x462d1c, 0.88));
  bootCuff.rotation.x = Math.PI / 2;
  bootCuff.position.set(0, 0.19, -0.028);
  oldBoot.add(bootCuff);
  const bootVamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bootLeatherMat);
  bootVamp.scale.set(0.92, 0.68, 1.48);
  bootVamp.position.set(0, 0.04, 0.045);
  oldBoot.add(bootVamp);
  const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.024, 0.21), bootSoleMat);
  bootSole.position.set(0, 0.012, 0.028);
  oldBoot.add(bootSole);
  const bootHeel = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.032, 0.065), bootSoleMat);
  bootHeel.position.set(0, 0.004, -0.045);
  oldBoot.add(bootHeel);
  oldBoot.visible = false;
  stage1FishGroup.add(oldBoot);

  // 布布落水爬上岸后身上滴落的湿漉漉水珠
  const wetDropMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.85,
  });
  const wetDrops: THREE.Mesh[] = [];
  const wetGeo = new THREE.SphereGeometry(0.024, 8, 6);
  for (let wi = 0; wi < 6; wi++) {
    const wd = new THREE.Mesh(wetGeo, wetDropMat);
    wd.scale.set(0.75, 1.55, 0.75);
    wd.visible = false;
    bfParts.animRoot.add(wd);
    wetDrops.push(wd);
  }
  const bubuSeatPos = new THREE.Vector3(bubuFishX, -0.52, bubuFishZ);
  const bubuBankStandPos = new THREE.Vector3(
    bubuFishX + Math.cos(bubuFaceYaw) * 0.36 - Math.sin(bubuFaceYaw) * 0.22,
    -0.63,
    bubuFishZ - Math.sin(bubuFaceYaw) * 0.36 - Math.cos(bubuFaceYaw) * 0.22,
  );

  const rippleGeo = new THREE.RingGeometry(0.08, 0.14, 24);
  const bubuRippleMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bubuRipple = new THREE.Mesh(rippleGeo, bubuRippleMat);
  bubuRipple.rotation.x = -Math.PI / 2;
  bubuRipple.position.set(waterSpot.x, WATER_Y + 0.015, waterSpot.z);
  stage1FishGroup.add(bubuRipple);

  // 一二坐在布布不远处河边玩水 + 抱蜂蜜罐舔蜂蜜
  const yierAng = Math.PI / 2 - 0.31;
  const yierR = moatInnerR(yierAng) - 0.16;
  const yierSitX = Math.cos(yierAng) * yierR;
  const yierSitZ = Math.sin(yierAng) * yierR;
  const yierFaceYaw = Math.atan2(yierSitX, yierSitZ);

  const yierSitter = makeStage0Bear(CHARS.yier);
  yierSitter.scale.setScalar(0.58 * 1.2);
  yierSitter.position.set(yierSitX, -0.56, yierSitZ);
  yierSitter.rotation.y = yierFaceYaw;
  const ysParts = yierSitter.userData.parts as PlaneParts;

  // 一二怀里抱着的蜂蜜罐（复用陶釉与金黄蜂蜜材质）
  const s1HoneyPot = honeyPot.clone();
  s1HoneyPot.visible = true;
  s1HoneyPot.position.set(-0.06, 0.18, 0.25);
  s1HoneyPot.rotation.z = 0.12;
  ysParts.animRoot.add(s1HoneyPot);

  // 右爪尖粘出的一团亮金蜂蜜（贴在爪尖，吃蜂蜜时手臂自然凑到嘴边直接送入口中）
  const honeyGlob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), honeyGlazeMat);
  honeyGlob.position.set(0.0, -0.032, 0.048);
  honeyGlob.visible = false;
  ysParts.rightArm.add(honeyGlob);
  stage1FishGroup.add(yierSitter);

  const yierRippleMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const yierRipple = new THREE.Mesh(rippleGeo, yierRippleMat);
  yierRipple.rotation.x = -Math.PI / 2;
  yierRipple.position.set(
    yierSitX + Math.sin(yierFaceYaw) * 0.34,
    WATER_Y + 0.015,
    yierSitZ + Math.cos(yierFaceYaw) * 0.34,
  );
  stage1FishGroup.add(yierRipple);

  // 一二打水漂用的扁平鹅卵石与 6 个水面弹跳涟漪环
  const skipStone = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 7), mat(0x94a3b8, 0.72));
  skipStone.scale.set(1.25, 0.34, 1.05);
  skipStone.visible = false;
  stage1FishGroup.add(skipStone);

  const skipRipples: THREE.Mesh[] = [];
  for (let ri = 0; ri < 6; ri++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rm = new THREE.Mesh(rippleGeo, rMat);
    rm.rotation.x = -Math.PI / 2;
    rm.visible = false;
    stage1FishGroup.add(rm);
    skipRipples.push(rm);
  }
  const yierSitPos = new THREE.Vector3(yierSitX, -0.56, yierSitZ);

  scene.add(stage1FishGroup);

  const stage1FishEgg = {
    group: stage1FishGroup,
    bubu: bubuFisher,
    bubuSeatPos,
    bubuBankStandPos,
    bubuFaceYaw,
    rodPivot,
    bobber,
    line: lineMesh,
    linePosAttr,
    caughtFish,
    caughtFishBodyMat,
    giantFish,
    oldBoot,
    wetDrops,
    bubuRipple,
    bucketPos,
    waterSpot,
    yier: yierSitter,
    honeyGlob,
    yierRipple,
    yierAng,
    yierSitPos,
    yierFaceYaw,
    skipStone,
    skipRipples,
  };

  return { stage0RunEgg, stage1FishEgg };
}

export function buildMysteryLanterns(
  ctx: WorldBuildContext,
): NonNullable<WorldRefs['mysteryLanterns']> {
  const { scene } = ctx;

  // 半透明悬浮「？」奇遇灯笼池（4 盏复用：金色问号=好事件，紫青问号=纯随机盲盒，零额外点光源）
  const createQuestionMarkTex = (kind: 'good' | 'random'): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 256;
    const cctx = cv.getContext('2d')!;
    cctx.clearRect(0, 0, 256, 256);
    // 中心柔光晕
    const rad = cctx.createRadialGradient(128, 128, 12, 128, 128, 108);
    if (kind === 'good') {
      rad.addColorStop(0, 'rgba(255, 240, 170, 0.72)');
      rad.addColorStop(0.55, 'rgba(255, 196, 66, 0.28)');
      rad.addColorStop(1, 'rgba(255, 196, 66, 0)');
    } else {
      rad.addColorStop(0, 'rgba(218, 175, 255, 0.72)');
      rad.addColorStop(0.55, 'rgba(120, 224, 255, 0.28)');
      rad.addColorStop(1, 'rgba(130, 120, 255, 0)');
    }
    cctx.fillStyle = rad;
    cctx.beginPath();
    cctx.arc(128, 128, 108, 0, Math.PI * 2);
    cctx.fill();

    // 立体发光问号
    cctx.font = canvasFont('display', 168, 400);
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.lineJoin = 'round';
    cctx.shadowColor = kind === 'good' ? 'rgba(255, 210, 64, 0.95)' : 'rgba(176, 118, 255, 0.95)';
    cctx.shadowBlur = 22;
    cctx.lineWidth = 14;
    cctx.strokeStyle = kind === 'good' ? '#b86200' : '#4a2388';
    cctx.strokeText('?', 128, 136);
    const grad = cctx.createLinearGradient(128, 42, 128, 216);
    if (kind === 'good') {
      grad.addColorStop(0, '#fffbe0');
      grad.addColorStop(0.45, '#ffd447');
      grad.addColorStop(1, '#ff9818');
    } else {
      grad.addColorStop(0, '#f5e8ff');
      grad.addColorStop(0.45, '#c88cff');
      grad.addColorStop(1, '#58d8ff');
    }
    cctx.fillStyle = grad;
    cctx.fillText('?', 128, 136);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  const qTexGood = createQuestionMarkTex('good');
  const qTexRandom = createQuestionMarkTex('random');

  // 经典圆润古风灯笼瓜棱轮廓 LatheGeometry
  const lanternProfile = [
    new THREE.Vector2(0.01, -0.22),
    new THREE.Vector2(0.11, -0.21),
    new THREE.Vector2(0.19, -0.15),
    new THREE.Vector2(0.245, -0.05),
    new THREE.Vector2(0.255, 0.03),
    new THREE.Vector2(0.225, 0.13),
    new THREE.Vector2(0.155, 0.20),
    new THREE.Vector2(0.10, 0.22),
    new THREE.Vector2(0.01, 0.22),
  ];
  const lanternShellGeo = new THREE.LatheGeometry(lanternProfile, 24);
  const lanternCapGeo = new THREE.CylinderGeometry(0.112, 0.125, 0.045, 18);
  const lanternRimGeo = new THREE.TorusGeometry(0.118, 0.013, 8, 22);
  const lanternWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3620,
    roughness: 0.55,
    metalness: 0.08,
  });
  const lanternGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c553,
    emissive: 0xd98a1e,
    emissiveIntensity: 0.35,
    roughness: 0.26,
    metalness: 0.48,
  });

  const mysteryLanterns: NonNullable<WorldRefs['mysteryLanterns']> = [];
  for (let li = 0; li < 8; li++) {
    const group = new THREE.Group();
    group.visible = false;

    const lanternBody = new THREE.Group();
    lanternBody.position.y = 0.48;
    group.add(lanternBody);

    // 偏透明柔光灯笼外壳
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffb830,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shell = new THREE.Mesh(lanternShellGeo, shellMat);
    shell.renderOrder = 6;
    lanternBody.add(shell);

    // 灯笼上下木盖 + 金箍 + 顶环 + 底部流苏
    const topCap = new THREE.Mesh(lanternCapGeo, lanternWoodMat);
    topCap.position.y = 0.23;
    lanternBody.add(topCap);
    const botCap = new THREE.Mesh(lanternCapGeo, lanternWoodMat);
    botCap.position.y = -0.23;
    botCap.rotation.x = Math.PI;
    lanternBody.add(botCap);

    const topRim = new THREE.Mesh(lanternRimGeo, lanternGoldMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.21;
    lanternBody.add(topRim);
    const botRim = new THREE.Mesh(lanternRimGeo, lanternGoldMat);
    botRim.rotation.x = Math.PI / 2;
    botRim.position.y = -0.21;
    lanternBody.add(botRim);

    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 8, 16), lanternGoldMat);
    bail.position.y = 0.285;
    lanternBody.add(bail);

    const tassel = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.125, 10),
      new THREE.MeshStandardMaterial({ color: 0xe64942, roughness: 0.65 }),
    );
    tassel.position.y = -0.31;
    lanternBody.add(tassel);

    // 灯笼内部柔光核
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffdf7a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), coreMat);
    coreOrb.renderOrder = 5;
    lanternBody.add(coreOrb);

    // 灯笼正中心交叉双面发光「？」问号（任意视角旋转都清晰立体！）
    const qMat = new THREE.MeshBasicMaterial({
      map: qTexGood,
      transparent: true,
      opacity: 0.98,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const qGeo = new THREE.PlaneGeometry(0.30, 0.30);
    const qPlaneA = new THREE.Mesh(qGeo, qMat);
    qPlaneA.renderOrder = 7;
    lanternBody.add(qPlaneA);
    const qPlaneB = new THREE.Mesh(qGeo, qMat);
    qPlaneB.rotation.y = Math.PI / 2;
    qPlaneB.renderOrder = 7;
    lanternBody.add(qPlaneB);

    // 格面双圈投影柔光环
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffc84a,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.21, 0.30, 28), ringMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.128;
    group.add(groundRing);

    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe49c,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.37, 28), outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.126;
    group.add(outerRing);

    // 环绕灯身的差异化星环（金灯水平鎏金星环，紫灯斜倾双色魔幻星环）
    const haloRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe17d,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.011, 8, 28), haloRingMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.renderOrder = 6;
    lanternBody.add(haloRing);

    scene.add(group);

    const lanternEntry: NonNullable<WorldRefs['mysteryLanterns']>[number] = {
      group,
      lanternBody,
      shellMat,
      coreMat,
      qMat,
      ringMat,
      outerRingMat,
      haloRing,
      haloRingMat,
      groundRing,
      kind: 'good',
      spawnAtMs: 0,
      setKind: (kind: 'good' | 'random') => {
        lanternEntry.kind = kind;
        if (kind === 'good') {
          shellMat.color.setHex(0xffe6ab);
          shellMat.emissive.setHex(0xffb52e);
          shellMat.emissiveIntensity = 0.65;
          coreMat.color.setHex(0xffe27a);
          qMat.map = qTexGood;
          ringMat.color.setHex(0xffc947);
          outerRingMat.color.setHex(0xffe7a8);
          haloRingMat.color.setHex(0xffe17d);
          haloRing.rotation.set(Math.PI / 2, 0, 0);
        } else {
          shellMat.color.setHex(0xdac4ff);
          shellMat.emissive.setHex(0x9b5cff);
          shellMat.emissiveIntensity = 0.62;
          coreMat.color.setHex(0x8ae6ff);
          qMat.map = qTexRandom;
          ringMat.color.setHex(0xa86bff);
          outerRingMat.color.setHex(0x7be0ff);
          haloRingMat.color.setHex(0x7ee3ff);
          haloRing.rotation.set(Math.PI / 2.6, 0.35, 0);
        }
        qMat.needsUpdate = true;
      },
      phase: li * 1.57,
    };

    mysteryLanterns.push(lanternEntry);
  }

  return mysteryLanterns;
}
