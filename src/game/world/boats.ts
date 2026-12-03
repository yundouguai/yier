import * as THREE from 'three';
import { CHARS } from '../constants';
import { canvasFont } from '../fonts';
import { buildPlaneMesh, HeadFaceParts, PlaneParts } from '../pieces';
import { createHullFoamTexture, createWakeTexture } from '../textures';
import { mat } from './shared';
import type { BoatAnim, BoatPetalParticle, WorldBuildContext } from './types';

export function buildMoatBoats(ctx: WorldBuildContext): BoatAnim[] {
  const { scene, anisotropy, lanternMats } = ctx;
  const boats: BoatAnim[] = [];

  // 乌篷画舫小木船与船夫、古风一二布布游船彩蛋
  const hullW = 0.5;
  const hullH = 0.165;
  const hullL = 1.94;
  const hullGeo = new THREE.BoxGeometry(hullW, hullH, hullL, 10, 4, 28);
  const hPos = hullGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    const z = hPos.getZ(i);
    const t = z / (hullL / 2); // -1 stern .. +1 bow
    const at = Math.min(1, Math.abs(t));
    const widthTaper = Math.pow(Math.max(0.05, 1 - Math.pow(at, 2.1)), 0.56);
    const flare = y > 0 ? 1.1 : 0.72;
    const rocker = 0.155 * Math.pow(at, 2.35);
    const depthTaper = 1 - 0.38 * Math.pow(at, 2.2);
    x *= widthTaper * flare;
    y = y * depthTaper + rocker;
    hPos.setXYZ(i, x, y, z);
  }
  hullGeo.computeVertexNormals();

  const makeBoatPlaqueTex = (label: string, accent: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const cctx = c.getContext('2d')!;
    cctx.fillStyle = '#3b2416';
    cctx.fillRect(0, 0, 256, 96);
    cctx.strokeStyle = '#e5bd67';
    cctx.lineWidth = 6;
    cctx.strokeRect(8, 8, 240, 80);
    cctx.strokeStyle = accent;
    cctx.lineWidth = 2;
    cctx.strokeRect(14, 14, 228, 68);
    cctx.fillStyle = '#fdf3d7';
    cctx.font = canvasFont('calligraphy', 42, 700);
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillText(label, 128, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    return tex;
  };

  const makeLanternGlowTex = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const cctx = c.getContext('2d')!;
    const grad = cctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 228, 150, 0.92)');
    grad.addColorStop(0.45, 'rgba(255, 178, 88, 0.42)');
    grad.addColorStop(1, 'rgba(255, 140, 60, 0)');
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    return tex;
  };

  const makeFanPatternTex = (isMaiden: boolean) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const cctx = c.getContext('2d')!;
    cctx.fillStyle = isMaiden ? '#fff5f7' : '#f7f0dc';
    cctx.fillRect(0, 0, 128, 128);
    if (isMaiden) {
      // 桃花绣纹团扇面
      cctx.strokeStyle = '#734a3c';
      cctx.lineWidth = 3;
      cctx.beginPath();
      cctx.moveTo(24, 96);
      cctx.quadraticCurveTo(60, 68, 96, 36);
      cctx.stroke();
      const dots: [number, number, number][] = [
        [56, 62, 10],
        [78, 46, 11],
        [88, 66, 8],
        [42, 78, 8],
      ];
      dots.forEach(([px, py, r]) => {
        cctx.fillStyle = '#f38da3';
        cctx.beginPath();
        cctx.arc(px, py, r, 0, Math.PI * 2);
        cctx.fill();
        cctx.fillStyle = '#fde68a';
        cctx.beginPath();
        cctx.arc(px, py, r * 0.35, 0, Math.PI * 2);
        cctx.fill();
      });
    } else {
      // 水墨远山青竹扇面
      cctx.fillStyle = 'rgba(59, 122, 120, 0.25)';
      cctx.beginPath();
      cctx.moveTo(10, 105);
      cctx.quadraticCurveTo(50, 48, 88, 90);
      cctx.quadraticCurveTo(108, 65, 124, 105);
      cctx.closePath();
      cctx.fill();
      cctx.strokeStyle = '#2d5c5a';
      cctx.lineWidth = 3;
      cctx.beginPath();
      cctx.moveTo(42, 110);
      cctx.lineTo(54, 34);
      cctx.moveTo(50, 65);
      cctx.lineTo(74, 48);
      cctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    return tex;
  };

  const woodMat2 = mat(0x9a6f44, 0.72);
  const woodDeckMat = mat(0xb88b5a, 0.76);
  const woodDark = mat(0x523620, 0.78);
  const bambooMat = mat(0xc8a464, 0.72);
  const canopyOuterMat = new THREE.MeshStandardMaterial({
    color: 0x352e29,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const canopyInnerMat = new THREE.MeshStandardMaterial({
    color: 0xa47c50,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const bodyMat = mat(0x465e73, 0.72);
  const strawCapeMat = mat(0xb49052, 0.88);
  const pantsMat = mat(0x2d3843, 0.78);
  const sashRedMat = mat(0xc84d3b, 0.65);
  const hatMat = mat(0xd8c38a, 0.78);
  const hatRimMat = mat(0x8e7242, 0.8);
  const oarMat = mat(0x7c5b37, 0.74);
  const oarPaddleMat = mat(0x634527, 0.76);
  const skinMat = mat(0xf6dcc2, 0.58);
  const blushMat = mat(0xf39ca3, 0.68);
  const eyeDark = mat(0x1f1916, 0.22);
  const lipMat = mat(0xde7a82, 0.55);
  const hairMat = mat(0x1f1b22, 0.45);
  const goldAccent = new THREE.MeshStandardMaterial({
    color: 0xe2bc58,
    roughness: 0.3,
    metalness: 0.48,
  });
  const jadeMat = new THREE.MeshStandardMaterial({
    color: 0x67c7a9,
    roughness: 0.26,
    metalness: 0.08,
  });
  const ivoryTrimMat = mat(0xf8f3e8, 0.58);
  const pinkSilkMat = new THREE.MeshStandardMaterial({
    color: 0xf7c2cc,
    roughness: 0.52,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const pinkSkirtMat = mat(0xf4b2c2, 0.62);
  const scholarRobeMat = mat(0x3a7c79, 0.64);
  const deepTealTrimMat = mat(0x234f4e, 0.66);
  const scholarSilkMat = new THREE.MeshStandardMaterial({
    color: 0xbfe3dc,
    roughness: 0.54,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const peachBlossomMat = mat(0xf9a8be, 0.55);
  const porcelainVaseMat = new THREE.MeshStandardMaterial({
    color: 0xd9efe8,
    roughness: 0.22,
    metalness: 0.06,
  });
  const teaPotMat = new THREE.MeshStandardMaterial({
    color: 0x82c0af,
    roughness: 0.26,
    metalness: 0.06,
  });
  const lanternGlowTex = makeLanternGlowTex();
  const scholarPlaqueMat = new THREE.MeshBasicMaterial({
    map: makeBoatPlaqueTex('清风舫', '#67c7a9'),
  });
  const maidenPlaqueMat = new THREE.MeshBasicMaterial({
    map: makeBoatPlaqueTex('映月舫', '#f4a3b5'),
  });
  const scholarFanMat = new THREE.MeshStandardMaterial({
    map: makeFanPatternTex(false),
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const maidenFanMat = new THREE.MeshStandardMaterial({
    map: makeFanPatternTex(true),
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const wakeTex = createWakeTexture(anisotropy);
  const hullFoamTex = createHullFoamTexture(anisotropy);
  const wakeMat = new THREE.MeshBasicMaterial({
    map: wakeTex,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const hullFoamMat = new THREE.MeshBasicMaterial({
    map: hullFoamTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const baseLantMat = new THREE.MeshStandardMaterial({
    color: 0xffc65c,
    emissive: 0xef8d1e,
    emissiveIntensity: 0.95,
    roughness: 0.32,
  });
  lanternMats.push(baseLantMat);

  const addCuteFace = (parent: THREE.Group, headY: number, zOff: number, refined = false) => {
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(refined ? 0.0068 : 0.0082, 8, 6), eyeDark);
      eye.position.set((refined ? 0.016 : 0.02) * sx, headY + 0.004, zOff);
      parent.add(eye);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(refined ? 0.0085 : 0.0105, 8, 6), blushMat);
      cheek.scale.set(1.1, 0.62, 0.42);
      cheek.position.set((refined ? 0.024 : 0.03) * sx, headY - 0.009, zOff - 0.005);
      parent.add(cheek);
    }
    if (refined) {
      const lip = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 6, 6), lipMat);
      lip.scale.set(1.3, 0.55, 0.5);
      lip.position.set(0, headY - 0.017, zOff + 0.001);
      parent.add(lip);
    }
  };

  const makeBoat = (
    dir: number,
    initTh: number,
    rOff: number,
    passenger: { cloth: number; variant: 'scholar' | 'maiden' },
  ) => {
    const g = new THREE.Group();
    const isMaiden = passenger.variant === 'maiden';
    const bowLightMat = baseLantMat.clone();
    lanternMats.push(bowLightMat);

    // 简化隐形点击碰撞体（快速射线拾取画舫互动）
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.72, 2.05),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.set(0, 0.3, 0);
    g.add(hitMesh);

    // 流畅弯翘木船身 + 船舷压条 + 绣花锦缎舱垫
    const hull = new THREE.Mesh(hullGeo, woodMat2);
    hull.castShadow = false;
    hull.receiveShadow = true;
    g.add(hull);

    const deckPlank = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.024, 1.16), woodDeckMat);
    deckPlank.position.set(0, 0.082, 0);
    deckPlank.receiveShadow = true;
    g.add(deckPlank);

    const cabinMatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.014, 0.48),
      isMaiden ? pinkSkirtMat : deepTealTrimMat,
    );
    cabinMatMesh.position.set(0, 0.098, 0.08);
    g.add(cabinMatMesh);

    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 1.1), woodDark);
      rail.position.set(0.215 * sx, 0.098, 0);
      g.add(rail);
      const giltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.96), goldAccent);
      giltTrim.position.set(0.228 * sx, 0.112, 0);
      g.add(giltTrim);
    }
    for (const bz of [-0.58, 0.14]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.14), woodDark);
      bench.position.set(0, 0.102, bz);
      g.add(bench);
    }

    // 雕花乌篷拱顶 + 飞檐匾额 + 轻纱垂幔
    const canopyGrp = new THREE.Group();
    canopyGrp.position.set(0, 0.092, -0.15);
    const canopyOuterGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.52, 16, 1, true, 0, Math.PI);
    canopyOuterGeo.rotateZ(Math.PI / 2);
    canopyOuterGeo.rotateY(Math.PI / 2);
    const canopyOuter = new THREE.Mesh(canopyOuterGeo, canopyOuterMat);
    canopyOuter.scale.set(1.02, 1.34, 1);
    canopyOuter.castShadow = true;
    canopyGrp.add(canopyOuter);

    const canopyInnerGeo = new THREE.CylinderGeometry(0.212, 0.212, 0.5, 14, 1, true, 0, Math.PI);
    canopyInnerGeo.rotateZ(Math.PI / 2);
    canopyInnerGeo.rotateY(Math.PI / 2);
    const canopyInner = new THREE.Mesh(canopyInnerGeo, canopyInnerMat);
    canopyInner.scale.set(1.01, 1.32, 1);
    canopyGrp.add(canopyInner);

    for (const rz of [-0.24, 0, 0.24]) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.233, 0.011, 6, 18, Math.PI),
        Math.abs(rz) > 0.18 ? woodDark : hatRimMat,
      );
      rib.scale.set(1.02, 1.34, 1);
      rib.position.z = rz;
      canopyGrp.add(rib);
    }

    // 前檐书法匾额（「清风舫」/「映月舫」）与卷起竹帘
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.068, 0.02), woodDark);
    plaqueFrame.position.set(0, 0.295, 0.255);
    canopyGrp.add(plaqueFrame);
    const plaqueFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.056),
      isMaiden ? maidenPlaqueMat : scholarPlaqueMat,
    );
    plaqueFace.position.set(0, 0.295, 0.267);
    canopyGrp.add(plaqueFace);

    const bambooRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10), bambooMat);
    bambooRoll.rotation.z = Math.PI / 2;
    bambooRoll.position.set(0, 0.245, 0.245);
    canopyGrp.add(bambooRoll);

    const curtains: THREE.Object3D[] = [];
    for (const sx of [-1, 1]) {
      // 轻纱垂幔（船风吹拂微摆）
      const curtainPivot = new THREE.Group();
      curtainPivot.position.set(0.195 * sx, 0.2, 0.235);
      const veil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.034, 0.145, 8),
        isMaiden ? pinkSilkMat : scholarSilkMat,
      );
      veil.position.y = -0.072;
      curtainPivot.add(veil);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), goldAccent);
      bead.position.y = -0.148;
      curtainPivot.add(bead);
      canopyGrp.add(curtainPivot);
      curtains.push(curtainPivot);

      // 垂挂朱红金穗流苏
      const tasselPivot = new THREE.Group();
      tasselPivot.position.set(0.16 * sx, 0.22, 0.25);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 6), goldAccent);
      cord.position.y = -0.02;
      tasselPivot.add(cord);
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 0.068, 6), sashRedMat);
      tassel.position.y = -0.07;
      tasselPivot.add(tassel);
      canopyGrp.add(tasselPivot);
      curtains.push(tasselPivot);
    }
    g.add(canopyGrp);

    // 船头弯杆鹤颈六角暖灯 + 水面映灯微光
    const pole1 = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.28, 6), woodDark);
    pole1.position.set(0.06, 0.21, 0.72);
    pole1.rotation.x = 0.22;
    g.add(pole1);
    const poleArm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6), woodDark);
    poleArm.position.set(0.03, 0.33, 0.78);
    poleArm.rotation.set(0.25, 0, 0.45);
    g.add(poleArm);

    const bowLanternGrp = new THREE.Group();
    bowLanternGrp.position.set(0, 0.34, 0.83);
    const lantCord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.045, 6), goldAccent);
    lantCord.position.y = -0.022;
    bowLanternGrp.add(lantCord);
    const bowLight = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.092, 6), bowLightMat);
    bowLight.position.y = -0.082;
    bowLanternGrp.add(bowLight);
    for (const ly of [-0.034, -0.13]) {
      const lCap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.013, 6), goldAccent);
      lCap.position.y = ly;
      bowLanternGrp.add(lCap);
    }
    const lantTassel = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.013, 0.048, 6), sashRedMat);
    lantTassel.position.y = -0.156;
    bowLanternGrp.add(lantTassel);
    g.add(bowLanternGrp);

    const lanternWaterGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.56),
      new THREE.MeshBasicMaterial({
        map: lanternGlowTex,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    lanternWaterGlow.rotation.x = -Math.PI / 2;
    lanternWaterGlow.position.set(0, 0.03, 0.84);
    lanternWaterGlow.renderOrder = 3;
    g.add(lanternWaterGlow);

    // 船头雅致茶席 + 青瓷花瓶折梅 + 诗卷 / 香炉 + 袅袅茶烟
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.018, 0.16), woodDark);
    tray.position.set(0, 0.105, 0.43);
    g.add(tray);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), teaPotMat);
    pot.scale.set(1.06, 0.86, 1.06);
    pot.position.set(-0.025, 0.13, 0.42);
    g.add(pot);
    for (const cx of [-0.058, 0.015]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 0.016, 8), ivoryTrimMat);
      cup.position.set(cx, 0.122, 0.455);
      g.add(cup);
    }

    // 案头青瓷梅枝花瓶
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.018, 0.048, 10),
      porcelainVaseMat,
    );
    vase.position.set(0.068, 0.136, 0.405);
    g.add(vase);
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.068, 6), woodDark);
    twig.position.set(0.074, 0.175, 0.405);
    twig.rotation.z = -0.28;
    g.add(twig);
    for (const [bx, by, bz] of [
      [0.082, 0.194, 0.412],
      [0.066, 0.184, 0.398],
      [0.088, 0.208, 0.402],
    ]) {
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.011, 7, 6), peachBlossomMat);
      bl.position.set(bx, by, bz);
      g.add(bl);
    }

    // 书卷 / 莲瓣香炉摆件
    if (isMaiden) {
      const incenseBase = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.02, 10), goldAccent);
      incenseBase.position.set(-0.065, 0.124, 0.395);
      g.add(incenseBase);
    } else {
      const scrollRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.082, 8), hatMat);
      scrollRoll.rotation.z = Math.PI / 2;
      scrollRoll.rotation.y = 0.32;
      scrollRoll.position.set(-0.065, 0.124, 0.395);
      g.add(scrollRoll);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.003, 6, 10), jadeMat);
      tie.rotation.y = Math.PI / 2 + 0.32;
      tie.position.copy(scrollRoll.position);
      g.add(tie);
    }

    // 飘渺茶烟微粒（3 缕）
    const teaSteam: THREE.Mesh[] = [];
    for (let si = 0; si < 3; si++) {
      const sm = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 7, 6),
        new THREE.MeshBasicMaterial({
          color: 0xfffaf0,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        }),
      );
      sm.position.set(-0.025, 0.155 + si * 0.032, 0.42);
      g.add(sm);
      teaSteam.push(sm);
    }

    // 船尾古风船夫（斗笠、蓑衣披肩、酒葫芦、双臂实时握住木桨）
    const man = new THREE.Group();
    const baseLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.072, 10), pantsMat);
    baseLeg.position.y = 0.038;
    man.add(baseLeg);

    const manUpper = new THREE.Group();
    manUpper.position.y = 0.075;
    man.add(manUpper);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.07, 0.15, 10), bodyMat);
    torso.position.y = 0.072;
    torso.castShadow = true;
    manUpper.add(torso);
    // 蓑衣披肩
    const rainCape = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.078, 12, 1, true), strawCapeMat);
    rainCape.position.y = 0.108;
    manUpper.add(rainCape);
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.071, 0.024, 10), sashRedMat);
    sash.position.y = 0.02;
    manUpper.add(sash);
    // 腰间小酒葫芦
    const gourd = new THREE.Group();
    gourd.position.set(-0.066, 0.016, 0.024);
    gourd.rotation.z = 0.35;
    const gourdBot = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), bambooMat);
    const gourdTop = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), bambooMat);
    gourdTop.position.y = 0.021;
    gourd.add(gourdBot, gourdTop);
    manUpper.add(gourd);

    const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), skinMat);
    mHead.position.y = 0.186;
    mHead.castShadow = true;
    manUpper.add(mHead);
    addCuteFace(manUpper, 0.184, 0.044);

    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.138, 0.066, 18), hatMat);
    hat.position.y = 0.238;
    hat.castShadow = true;
    manUpper.add(hat);
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.007, 6, 20), hatRimMat);
    hatRim.rotation.x = Math.PI / 2;
    hatRim.position.y = 0.207;
    manUpper.add(hatRim);
    const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), hatRimMat);
    hatTop.position.y = 0.27;
    manUpper.add(hatTop);

    const makeBoatmanArm = (sx: number) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(0.058 * sx, 0.126, 0.012);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.021, 0.135, 8), bodyMat);
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.z = 0.068;
      armPivot.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), skinMat);
      hand.position.z = 0.14;
      armPivot.add(hand);
      manUpper.add(armPivot);
      return armPivot;
    };
    const manLeftArm = makeBoatmanArm(1);
    const manRightArm = makeBoatmanArm(-1);

    man.position.set(-0.04, 0.114, -0.58);
    man.rotation.y = 1.1;
    man.scale.setScalar(1.08);
    g.add(man);

    // 船舷木橹枢轴
    const oarLock = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.052, 8), woodDark);
    oarLock.position.set(0.205, 0.125, -0.5);
    g.add(oarLock);
    const oarLockRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), woodDark);
    oarLockRing.rotation.y = Math.PI / 2;
    oarLockRing.position.set(0.205, 0.15, -0.5);
    g.add(oarLockRing);

    const oarPivot = new THREE.Group();
    oarPivot.position.set(0.205, 0.15, -0.5);

    const oarRod = new THREE.Group();
    const handleTarget = new THREE.Object3D();
    handleTarget.position.set(0, 0, -0.185);
    oarRod.add(handleTarget);

    const handleForeTarget = new THREE.Object3D();
    handleForeTarget.position.set(0, 0, -0.125);
    oarRod.add(handleForeTarget);

    const handlePommel = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), woodDark);
    handlePommel.position.set(0, 0, -0.215);
    oarRod.add(handlePommel);

    const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.62, 8), oarMat);
    oarShaft.rotation.x = Math.PI / 2;
    oarShaft.position.set(0, 0, 0.095);
    oarRod.add(oarShaft);

    const oarBladeNeck = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.055), oarPaddleMat);
    oarBladeNeck.position.set(0, 0, 0.385);
    oarRod.add(oarBladeNeck);

    const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.19), oarPaddleMat);
    oarBlade.position.set(0, 0, 0.485);
    oarBlade.rotation.z = 0.22;
    oarRod.add(oarBlade);

    oarRod.rotation.order = 'YXZ';
    oarRod.rotation.y = 1.36;
    oarRod.rotation.x = 0.56;
    oarPivot.add(oarRod);
    g.add(oarPivot);

    // 船舱前端赏景乘客（阶段 2 古风盛装青衣布布 / 白衣一二）
    const p = new THREE.Group();
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.104, 0.114, 0.028, 14),
      isMaiden ? pinkSkirtMat : deepTealTrimMat,
    );
    cushion.position.y = 0.014;
    p.add(cushion);
    const cushionTrim = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.008, 6, 16), goldAccent);
    cushionTrim.rotation.x = Math.PI / 2;
    cushionTrim.position.y = 0.026;
    p.add(cushionTrim);

    const bearChar = isMaiden ? CHARS.yier : CHARS.bubu;
    const bearFakeSlot = {
      ...bearChar,
      slotId: 0,
      start: 0,
      court: [0, 0] as [number, number],
      launch: [0, 0] as [number, number],
      gate: [0, 0] as [number, number],
      gateAxis: 'z' as const,
      home: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]] as [number, number][],
      final: [0, 0] as [number, number],
      base: [[0, 0], [0, 0], [0, 0], [0, 0]] as [number, number][],
      toy: [0, 0] as [number, number],
      finalYaw: 0,
      type: 'human' as const,
    };
    const bearPassenger = buildPlaneMesh(bearFakeSlot, anisotropy);
    bearPassenger.scale.setScalar(0.36);
    bearPassenger.position.set(0, 0.026, 0.01);
    const bp = bearPassenger.userData.parts as PlaneParts;
    const fp = bp.headMesh.userData.faceParts as HeadFaceParts | undefined;
    const pHeadGrp = bp.headPivot;
    // 坐姿膝脚微前收
    bp.leftFoot.rotation.x = -0.82;
    bp.rightFoot.rotation.x = -0.82;
    bp.leftArm.rotation.x = -0.4;
    bp.rightArm.rotation.x = -0.4;

    let jadePendant: THREE.Object3D | undefined;
    let piboL: THREE.Object3D | undefined;
    let piboR: THREE.Object3D | undefined;
    let fanArm: THREE.Object3D;

    if (isMaiden) {
      // 白衣一二：月白交领短襦 + 粉樱齐胸襦裙 + 轻纱飘带披帛 + 步摇双髻 + 绣花团扇
      const upperBlouse = new THREE.Mesh(
        new THREE.CylinderGeometry(0.156, 0.172, 0.125, 18),
        ivoryTrimMat,
      );
      upperBlouse.position.set(0, 0.255, 0.002);
      bp.animRoot.add(upperBlouse);

      // 交领粉边
      for (const sx of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.022), pinkSkirtMat);
        lapel.position.set(0.042 * sx, 0.268, 0.148);
        lapel.rotation.z = sx * 0.42;
        lapel.rotation.x = -0.25;
        bp.animRoot.add(lapel);
      }

      // 齐胸褶裙
      const ruqunSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.174, 0.235, 0.205, 20),
        pinkSkirtMat,
      );
      ruqunSkirt.position.set(0, 0.138, 0.006);
      bp.animRoot.add(ruqunSkirt);

      const chestBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.168, 0.174, 0.042, 18),
        sashRedMat,
      );
      chestBand.position.set(0, 0.228, 0.004);
      bp.animRoot.add(chestBand);

      // 垂挂蝴蝶裙带
      for (const sx of [-1, 1]) {
        const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.16, 0.012), ivoryTrimMat);
        sashTail.position.set(0.035 * sx, 0.145, 0.188);
        sashTail.rotation.z = sx * 0.18;
        sashTail.rotation.x = -0.18;
        bp.animRoot.add(sashTail);
      }

      // 宽袖
      for (const [arm, sx] of [
        [bp.leftArm, -1],
        [bp.rightArm, 1],
      ] as [THREE.Group, number][]) {
        const wideSleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.046, 0.072, 0.12, 12),
          ivoryTrimMat,
        );
        wideSleeve.position.set(0.02 * sx, -0.04, 0.01);
        wideSleeve.rotation.z = -sx * 0.25;
        arm.add(wideSleeve);
      }

      // 轻纱披帛 + 左右微风飘带
      const shawlArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.195, 0.022, 6, 18, Math.PI * 1.18),
        pinkSilkMat,
      );
      shawlArc.rotation.set(Math.PI / 2 + 0.22, 0, Math.PI * 0.91);
      shawlArc.position.set(0, 0.255, 0.01);
      bp.animRoot.add(shawlArc);

      const makePiboTail = (sx: number) => {
        const pv = new THREE.Group();
        pv.position.set(0.175 * sx, 0.245, 0.04);
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.19, 0.008), pinkSilkMat);
        ribbon.position.set(0.02 * sx, -0.09, -0.03);
        ribbon.rotation.z = sx * 0.28;
        ribbon.rotation.x = 0.22;
        pv.add(ribbon);
        bp.animRoot.add(pv);
        return pv;
      };
      piboL = makePiboTail(-1);
      piboR = makePiboTail(1);

      // 古风发髻 + 珠花步摇
      for (const sx of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), hairMat);
        bun.position.set(0.128 * sx, 0.375, -0.02);
        pHeadGrp.add(bun);
        const pearlFlower = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), peachBlossomMat);
        pearlFlower.position.set(0.155 * sx, 0.375, 0.025);
        pHeadGrp.add(pearlFlower);
        const buyao = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.045, 6), goldAccent);
        buyao.position.set(0.165 * sx, 0.34, 0.028);
        pHeadGrp.add(buyao);
      }

      // 左手持绣花团扇（随左臂动作轻摇）
      const fanGrp = new THREE.Group();
      fanGrp.position.set(-0.04, -0.075, 0.075);
      fanGrp.rotation.set(-0.18, 0.28, 0.2);
      const fanHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), woodDark);
      fanHandle.position.y = 0.02;
      fanGrp.add(fanHandle);
      const fanRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.009, 6, 18), woodDark);
      fanRim.position.y = 0.145;
      fanGrp.add(fanRim);
      const roundFan = new THREE.Mesh(new THREE.CircleGeometry(0.106, 18), maidenFanMat);
      roundFan.position.y = 0.145;
      fanGrp.add(roundFan);
      const fanTassel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.013, 0.05, 6), sashRedMat);
      fanTassel.position.y = -0.068;
      fanGrp.add(fanTassel);
      bp.leftArm.add(fanGrp);
      fanArm = bp.leftArm;
    } else {
      // 青衣布布：竹青交领长衫 + 月白中衣领 + 云纹腰封玉佩 + 玉冠发簪 + 水墨折扇
      const robeTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.165, 0.186, 0.145, 18),
        scholarRobeMat,
      );
      robeTop.position.set(0, 0.235, 0.002);
      bp.animRoot.add(robeTop);

      const robeSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.184, 0.228, 0.16, 18),
        scholarRobeMat,
      );
      robeSkirt.position.set(0, 0.115, 0.006);
      bp.animRoot.add(robeSkirt);

      // 交领中衣白领 + 深青外襟
      for (const sx of [-1, 1]) {
        const innerCollar = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.11, 0.02), ivoryTrimMat);
        innerCollar.position.set(0.036 * sx, 0.272, 0.148);
        innerCollar.rotation.z = sx * 0.48;
        innerCollar.rotation.x = -0.22;
        bp.animRoot.add(innerCollar);
      }

      // 云纹金边腰封 + 垂摆玉佩
      const waistBelt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.184, 0.19, 0.046, 18),
        deepTealTrimMat,
      );
      waistBelt.position.set(0, 0.172, 0.004);
      bp.animRoot.add(waistBelt);
      const beltGold = new THREE.Mesh(new THREE.TorusGeometry(0.187, 0.006, 6, 18), goldAccent);
      beltGold.rotation.x = Math.PI / 2;
      beltGold.position.set(0, 0.19, 0.004);
      bp.animRoot.add(beltGold);

      const pendantPivot = new THREE.Group();
      pendantPivot.position.set(-0.08, 0.162, 0.172);
      const jadeDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 12), jadeMat);
      jadeDisc.rotation.x = Math.PI / 2;
      jadeDisc.position.y = -0.028;
      pendantPivot.add(jadeDisc);
      const jadeTassel = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 0.048, 6), sashRedMat);
      jadeTassel.position.y = -0.068;
      pendantPivot.add(jadeTassel);
      bp.animRoot.add(pendantPivot);
      jadePendant = pendantPivot;

      // 广袖
      for (const [arm, sx] of [
        [bp.leftArm, -1],
        [bp.rightArm, 1],
      ] as [THREE.Group, number][]) {
        const wideSleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.076, 0.125, 12),
          scholarRobeMat,
        );
        wideSleeve.position.set(0.02 * sx, -0.042, 0.012);
        wideSleeve.rotation.z = -sx * 0.25;
        arm.add(wideSleeve);
      }

      // 墨发发髻 + 玉冠发簪
      const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), hairMat);
      topBun.position.set(0, 0.378, -0.01);
      pHeadGrp.add(topBun);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.048, 8), ivoryTrimMat);
      crown.position.set(0, 0.376, -0.01);
      pHeadGrp.add(crown);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.185, 6), jadeMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, 0.382, -0.01);
      pHeadGrp.add(pin);

      // 右手持水墨折扇（随右臂动作摇扇吟诗）
      const fanGrp = new THREE.Group();
      fanGrp.position.set(0.04, -0.075, 0.075);
      fanGrp.rotation.set(0.18, -0.35, -0.25);
      const fanLeaf = new THREE.Mesh(
        new THREE.CircleGeometry(0.115, 12, 0.38, Math.PI * 0.68),
        scholarFanMat,
      );
      fanLeaf.position.y = 0.03;
      fanGrp.add(fanLeaf);
      for (const ra of [0.38, Math.PI * 0.38 + 0.68]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.009, 0.008), woodDark);
        rib.position.set(Math.cos(ra) * 0.058, 0.03 + Math.sin(ra) * 0.058, 0.002);
        rib.rotation.z = ra;
        fanGrp.add(rib);
      }
      bp.rightArm.add(fanGrp);
      fanArm = bp.rightArm;
    }

    p.add(bearPassenger);
    p.position.set(0, 0.112, 0.13);
    p.rotation.y = -0.14;
    p.scale.setScalar(1.08);
    p.visible = false;
    g.add(p);

    // 船体吃水线白沫环 + 船尾 V 形水波纹 + 点击互动涟漪环
    const hullFoam = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 2.04), hullFoamMat.clone());
    hullFoam.rotation.x = -Math.PI / 2;
    hullFoam.position.set(0, 0.028, 0);
    hullFoam.renderOrder = 2;
    g.add(hullFoam);

    const wake = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.12), wakeMat.clone());
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.028, -1.36);
    wake.renderOrder = 2;
    g.add(wake);

    const interactRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.4, 28),
      new THREE.MeshBasicMaterial({
        color: isMaiden ? 0xffd1dc : 0xbef6e4,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    interactRipple.rotation.x = -Math.PI / 2;
    interactRipple.position.set(0, 0.034, 0.12);
    interactRipple.visible = false;
    g.add(interactRipple);

    // 船畔飘舞桃花瓣粒子池（复用零 GC）
    const petalGeo = new THREE.CircleGeometry(0.024, 6);
    petalGeo.scale(1.2, 0.72, 1);
    const petals: BoatPetalParticle[] = [];
    for (let pi = 0; pi < 10; pi++) {
      const pm = new THREE.Mesh(
        petalGeo,
        new THREE.MeshBasicMaterial({
          color: pi % 3 === 0 ? 0xfff5f7 : 0xffb3c6,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      pm.visible = false;
      g.add(pm);
      petals.push({
        mesh: pm,
        active: false,
        x: 0,
        y: 0.4,
        z: 0.2,
        vx: 0,
        vy: -0.08,
        vz: 0,
        rotSpd: 1.5,
        life: 0,
        maxLife: 2.5,
      });
    }

    g.scale.setScalar(1.38);
    g.userData.man = man;
    g.userData.manUpper = manUpper;
    g.userData.manLeftArm = manLeftArm;
    g.userData.manRightArm = manRightArm;
    g.userData.oar = oarPivot;
    g.userData.oarRod = oarRod;
    g.userData.handleTarget = handleTarget;
    g.userData.handleForeTarget = handleForeTarget;
    g.userData.passenger = p;
    g.userData.passengerHead = pHeadGrp;
    g.userData.hullFoam = hullFoam;
    g.userData.wake = wake;
    boats.push({
      g,
      th: initTh,
      rOff,
      speed: dir * 0.044,
      speedFactor: 1,
      bob: Math.random() * 6,
      role: passenger.variant,
      targetLookYaw: 0,
      currentLookYaw: 0,
      rowPhase: Math.random() * 6,
      hitMesh,
      bowLanternGrp,
      bowLightMat,
      lanternWaterGlow,
      curtains,
      teaSteam,
      jadePendant,
      piboL,
      piboR,
      fanArm,
      passengerBody: bp.animRoot,
      passengerBlush: fp ? [fp.leftBlush, fp.rightBlush] : undefined,
      passengerMouthW: fp?.mouthW,
      passengerMouthOpen: fp?.mouthOpen,
      interactRipple,
      interactRippleT: -1,
      petals,
      hovered: false,
      interactUntil: 0,
      interactBubbleUntil: 0,
      interactText: '',
    });
    scene.add(g);
  };

  // 青衣男子顺时针行船（外侧水道），白衣女子逆时针行船（内侧水道），错道相逢互不对撞
  makeBoat(1, 0.35, 0.68, { cloth: 0x3b7a78, variant: 'scholar' });
  makeBoat(-1, 1.72, -0.68, { cloth: 0xfaf7f0, variant: 'maiden' });

  return boats;
}
