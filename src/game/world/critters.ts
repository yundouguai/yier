import * as THREE from 'three';
import { WATER_Y, hillH, moatChannelR, moatOuterR } from './contract';
import { mat, rnd } from './shared';
import type {
  BirdFlightMode,
  BirdSpecies,
  CritterAnim,
  FishSwimStyle,
  MoatDuckAnim,
  SpawnBirdOptions,
  SwimKoiAnim,
  WorldBuildContext,
} from './types';

export function buildCrittersAndAquatic(ctx: WorldBuildContext): {
  critters: CritterAnim[];
  moatDucks: MoatDuckAnim[];
  swimKois: SwimKoiAnim[];
  spawnCritter: (kind: 'rabbit' | 'bird' | 'fly' | 'fish', opts?: SpawnBirdOptions) => void;
} {
  const { scene, rideToys } = ctx;

  /* ================= 6. 护城河与草地生态动物 ================= */
  const critters: CritterAnim[] = [];
  const moatDucks: MoatDuckAnim[] = [];
  const swimKois: SwimKoiAnim[] = [];

  const furWhite = mat(0xfaf6ef, 0.8);
  const furCream = mat(0xf2e2cb, 0.8);
  const furCocoa = mat(0xd2b393, 0.8);
  const earPink = mat(0xffb6c8, 0.75);
  const nosePink = mat(0xff8fab, 0.55);
  const eyeDark = mat(0x1f1916, 0.25);

  const eyeShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bunnyShadowMat = new THREE.MeshBasicMaterial({
    color: 0x2a5228,
    transparent: true,
    opacity: 0.29,
    depthWrite: false,
  });

  const carrotOrangeMat = mat(0xff7a24, 0.58);
  const carrotLeafMat = mat(0x4ea844, 0.72);
  const tuftBladeMat = mat(0x56ab48, 0.78);
  const burrowHoleMat = mat(0x23170e, 0.96);
  const burrowSoilMat = mat(0x7c5939, 0.92);

  const makeCuteBunny = () => {
    const palette = [
      { main: furWhite, belly: furWhite },
      { main: furCream, belly: furWhite },
      { main: furCocoa, belly: furCream },
    ][(Math.random() * 3) | 0];
    const g = new THREE.Group();

    // 地面柔影（跳跃时留在草地上并随高度缩放淡出）
    const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.19, 16), bunnyShadowMat.clone());
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.012;
    g.add(shadowDisc);

    // 地面小草丛（吃草动作时显现于嘴前草地）
    const grassGrp = new THREE.Group();
    grassGrp.position.set(0, 0.01, 0.25);
    for (let k = 0; k < 5; k++) {
      const ba = (k / 5) * Math.PI * 2 + 0.3;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.12, 4), tuftBladeMat);
      blade.position.set(Math.cos(ba) * 0.036, 0.05, Math.sin(ba) * 0.036);
      blade.rotation.set(Math.sin(ba) * 0.28, 0, -Math.cos(ba) * 0.28);
      grassGrp.add(blade);
    }
    grassGrp.visible = false;
    g.add(grassGrp);

    // 地洞土堆与飞溅土块（打洞钻洞动作时显现）
    const burrowGrp = new THREE.Group();
    burrowGrp.position.set(0, 0.014, 0.27);
    const holeDisc = new THREE.Mesh(new THREE.CircleGeometry(0.165, 16), burrowHoleMat);
    holeDisc.rotation.x = -Math.PI / 2;
    holeDisc.position.y = 0.004;
    burrowGrp.add(holeDisc);

    const soilRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.048, 7, 16), burrowSoilMat);
    soilRim.rotation.x = Math.PI / 2;
    soilRim.scale.set(1.06, 1.0, 0.72);
    soilRim.position.y = 0.008;
    burrowGrp.add(soilRim);

    const dirtChips: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025, 0), burrowSoilMat);
      chip.visible = false;
      burrowGrp.add(chip);
      dirtChips.push(chip);
    }
    burrowGrp.visible = false;
    g.add(burrowGrp);

    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, 0.02, 0);
    g.add(bodyPivot);

    // 梨形圆润臀背 + 蓬松白肚兜
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), palette.main);
    rump.scale.set(1.02, 0.94, 1.18);
    rump.position.set(0, 0.145, -0.045);
    bodyPivot.add(rump);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), palette.main);
    chest.scale.set(0.95, 0.96, 1.05);
    chest.position.set(0, 0.155, 0.075);
    bodyPivot.add(chest);

    const bib = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), palette.belly);
    bib.scale.set(0.9, 0.95, 0.68);
    bib.position.set(0, 0.148, 0.145);
    bodyPivot.add(bib);

    // 饱满后腿枢轴（跳跃向后蹬腿）
    const hindPivot = new THREE.Group();
    hindPivot.position.set(0, 0.09, -0.055);
    bodyPivot.add(hindPivot);
    for (const sx of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), palette.main);
      thigh.scale.set(0.72, 1.02, 1.18);
      thigh.position.set(0.105 * sx, 0.01, -0.01);
      hindPivot.add(thigh);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), palette.belly);
      foot.scale.set(0.85, 0.52, 1.68);
      foot.position.set(0.1 * sx, -0.062, 0.06);
      hindPivot.add(foot);
    }

    // 小前爪枢轴（支持捧胡萝卜、刨土打洞）
    const pawPivots: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const pawPivot = new THREE.Group();
      pawPivot.position.set(0.068 * sx, 0.095, 0.135);
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), palette.belly);
      arm.scale.set(0.82, 1.32, 0.96);
      arm.position.set(0, -0.04, 0.025);
      arm.rotation.x = 0.25;
      pawPivot.add(arm);
      bodyPivot.add(pawPivot);
      pawPivots.push(pawPivot);
    }

    // 捧在双爪间的胡萝卜（吃萝卜动作时显现）
    const carrotGrp = new THREE.Group();
    carrotGrp.position.set(0, 0.165, 0.228);
    const carrotBody = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.145, 8), carrotOrangeMat);
    carrotBody.rotation.x = -Math.PI * 0.62;
    carrotGrp.add(carrotBody);
    for (let k = -1; k <= 1; k++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.055, 5), carrotLeafMat);
      leaf.position.set(k * 0.013, 0.036, 0.062);
      leaf.rotation.set(0.65, 0, -k * 0.32);
      carrotGrp.add(leaf);
    }
    carrotGrp.visible = false;
    bodyPivot.add(carrotGrp);

    // 圆滚棉花糖尾巴
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.135, -0.2);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), furWhite);
    tail.scale.set(1, 0.95, 0.95);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    // 灵动小脑袋（可独立歪头、嗅闻）
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.25, 0.14);
    bodyPivot.add(headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), palette.main);
    head.scale.set(1.06, 0.94, 1.02);
    head.position.set(0, 0.045, 0.03);
    headPivot.add(head);

    for (const sx of [-1, 1]) {
      const cheekPuff = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), palette.main);
      cheekPuff.scale.set(1.08, 0.85, 0.92);
      cheekPuff.position.set(0.064 * sx, 0.02, 0.095);
      headPivot.add(cheekPuff);

      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), earPink);
      blush.scale.set(1.1, 0.62, 0.32);
      blush.position.set(0.094 * sx, 0.024, 0.112);
      headPivot.add(blush);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 10), eyeDark);
      eye.position.set(0.068 * sx, 0.065, 0.132);
      headPivot.add(eye);

      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), eyeShineMat);
      shine.position.set(0.072 * sx + 0.004, 0.073, 0.149);
      headPivot.add(shine);
    }

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), palette.belly);
    muzzle.scale.set(1.15, 0.82, 0.85);
    muzzle.position.set(0, 0.024, 0.142);
    headPivot.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), nosePink);
    nose.scale.set(1.25, 0.85, 0.9);
    nose.position.set(0, 0.036, 0.168);
    headPivot.add(nose);

    // 双耳独立枢轴（可分别颤动、微垂、扑风向后掠）
    const earPivots: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(0.055 * sx, 0.135, 0.015);
      earPivot.rotation.set(-0.12, 0, -0.18 * sx);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), palette.main);
      ear.scale.set(0.76, 2.55, 0.5);
      ear.position.set(0, 0.085, 0);
      earPivot.add(ear);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 8), earPink);
      inner.scale.set(0.65, 2.05, 0.32);
      inner.position.set(0, 0.082, 0.014);
      earPivot.add(inner);
      headPivot.add(earPivot);
      earPivots.push(earPivot);
    }

    g.userData.bodyPivot = bodyPivot;
    g.userData.headPivot = headPivot;
    g.userData.earL = earPivots[0];
    g.userData.earR = earPivots[1];
    g.userData.pawL = pawPivots[0];
    g.userData.pawR = pawPivots[1];
    g.userData.hindPivot = hindPivot;
    g.userData.tailPivot = tailPivot;
    g.userData.shadowDisc = shadowDisc;
    g.userData.carrotGrp = carrotGrp;
    g.userData.grassGrp = grassGrp;
    g.userData.burrowGrp = burrowGrp;
    g.userData.dirtChips = dirtChips;
    g.rotation.y = rnd(0, 6.28);
    return g;
  };

  const makeSeagull = (): {
    g: THREE.Group;
    mode: BirdFlightMode;
    scale: number;
    dur: number;
    species: BirdSpecies;
  } => {
    const whiteMat = mat(0xfbf9f3, 0.56);
    const greyMat = mat(0x666a70, 0.58);
    const tipMat = mat(0x2e231e, 0.56);
    const beakYellowMat = mat(0xf1b632, 0.42);
    const legYellowMat = mat(0xe8a928, 0.45);

    const g = new THREE.Group();
    const bodyRoot = new THREE.Group();
    g.add(bodyRoot);

    // 圆润饱满的白色海鸥躯干与挺拔胸颈曲线
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), whiteMat);
    torso.scale.set(0.86, 0.84, 1.32);
    torso.rotation.x = -0.18;
    torso.castShadow = true;
    bodyRoot.add(torso);

    const chestBridge = new THREE.Mesh(new THREE.SphereGeometry(0.086, 14, 12), whiteMat);
    chestBridge.scale.set(0.84, 0.96, 0.94);
    chestBridge.position.set(0, 0.048, 0.082);
    chestBridge.castShadow = true;
    bodyRoot.add(chestBridge);

    // 灰羽背鞍（衔接双翼）
    const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.094, 14, 12), greyMat);
    mantle.scale.set(0.84, 0.48, 1.12);
    mantle.position.set(0, 0.044, -0.022);
    mantle.rotation.x = -0.18;
    bodyRoot.add(mantle);

    // 可独立扭头张望的 Q 版圆白小脑袋 + 小豆眼 + 短圆黄喙
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.11, 0.11);
    bodyRoot.add(headPivot);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 14), whiteMat);
    head.scale.set(0.97, 0.97, 1.02);
    head.position.set(0, 0.026, 0.008);
    head.castShadow = true;
    headPivot.add(head);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 8, 8), eyeDark);
      eye.position.set(0.052 * sx, 0.036, 0.056);
      headPivot.add(eye);
    }

    const upperBill = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), beakYellowMat);
    upperBill.scale.set(0.68, 0.56, 1.36);
    upperBill.position.set(0, 0.018, 0.092);
    upperBill.rotation.x = 0.14;
    headPivot.add(upperBill);

    const lowerBill = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), beakYellowMat);
    lowerBill.scale.set(0.62, 0.36, 1.15);
    lowerBill.position.set(0, 0.005, 0.086);
    lowerBill.rotation.x = 0.05;
    headPivot.add(lowerBill);

    // 站立停歇时收拢的杏仁形灰翼 + 黑棕飞羽尾尖（还原参考图侧影）
    const foldedWings = new THREE.Group();
    for (const sx of [-1, 1]) {
      const fWing = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), greyMat);
      fWing.scale.set(0.56, 0.78, 1.65);
      fWing.position.set(0.082 * sx, 0.028, -0.042);
      fWing.rotation.set(-0.18, sx * -0.16, sx * 0.18);
      fWing.castShadow = true;
      foldedWings.add(fWing);

      const fTip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.145, 8), tipMat);
      fTip.scale.set(0.62, 1, 0.88);
      fTip.position.set(0.034 * sx, -0.004, -0.178);
      fTip.rotation.set(-Math.PI / 2 - 0.18, 0, sx * 0.1);
      foldedWings.add(fTip);
    }
    const foldedTail = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.13), tipMat);
    foldedTail.position.set(0, -0.008, -0.18);
    foldedTail.rotation.x = -0.18;
    foldedWings.add(foldedTail);
    foldedWings.visible = false;
    bodyRoot.add(foldedWings);

    // 飞行展开双翼（灰色主翼 + 深棕黑翼梢）
    const lw = new THREE.Group();
    lw.position.set(-0.066, 0.035, 0.02);
    const rw = new THREE.Group();
    rw.position.set(0.066, 0.035, 0.02);
    const wingSpan = 0.31;
    const wingChord = 0.135;
    for (const [wg, sx] of [
      [lw, -1],
      [rw, 1],
    ] as const) {
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), greyMat);
      inner.scale.set(wingSpan, 0.032, wingChord);
      inner.position.set(sx * wingSpan * 0.45, 0, -0.01);
      wg.add(inner);

      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(wingChord * 0.42, wingSpan * 0.56, 5),
        tipMat,
      );
      tip.scale.set(1, 1, 0.25);
      tip.rotation.z = (sx * -Math.PI) / 2;
      tip.rotation.y = sx * -0.28;
      tip.position.set(sx * wingSpan * 0.92, 0, -0.035);
      wg.add(tip);
      bodyRoot.add(wg);
    }

    const flyTail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.016, 0.13), tipMat);
    flyTail.position.set(0, 0.012, -0.175);
    flyTail.rotation.x = 0.14;
    bodyRoot.add(flyTail);

    // 细黄脚丫（停落时从腹下伸出，脚底恰好位于 local y = 0 贴合布布头顶）
    const legsGrp = new THREE.Group();
    legsGrp.position.set(0, -0.05, 0.006);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0075, 0.095, 7), legYellowMat);
      leg.position.set(0.034 * sx, -0.045, 0);
      legsGrp.add(leg);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.009, 0.044), legYellowMat);
      foot.position.set(0.034 * sx, -0.0905, 0.012);
      legsGrp.add(foot);
    }
    legsGrp.visible = false;
    bodyRoot.add(legsGrp);

    g.userData.bodyRoot = bodyRoot;
    g.userData.headPivot = headPivot;
    g.userData.foldedWings = foldedWings;
    g.userData.flyTail = flyTail;
    g.userData.legsGrp = legsGrp;
    g.userData.lw = lw;
    g.userData.rw = rw;

    const scale = 0.94;
    g.scale.setScalar(scale);
    return {
      g,
      mode: Math.random() < 0.6 ? 'soar' : 'circle',
      scale,
      dur: rnd(10.5, 14.5),
      species: 'seagull',
    };
  };

  const makeCuteBird = (
    forcedSpecies?: BirdSpecies,
  ): {
    g: THREE.Group;
    mode: BirdFlightMode;
    scale: number;
    dur: number;
    species: BirdSpecies;
  } => {
    const speciesRoll = Math.random();
    const species: BirdSpecies =
      forcedSpecies ??
      (speciesRoll < 0.2
        ? 'seagull'
        : speciesRoll < 0.4
          ? 'egret'
          : speciesRoll < 0.6
            ? 'swallow'
            : speciesRoll < 0.8
              ? 'kingfisher'
              : speciesRoll < 0.92
                ? 'oriole'
                : 'robin');

    if (species === 'seagull') {
      return makeSeagull();
    }

    const palette = {
      egret: {
        back: mat(0xfbf9f4, 0.62),
        belly: mat(0xf5f2ea, 0.65),
        wingTip: mat(0xe8e4da, 0.65),
        beak: mat(0xeba128, 0.45),
        accent: mat(0xdfdbd0, 0.65),
        mode: (Math.random() < 0.65 ? 'soar' : 'circle') as BirdFlightMode,
        scale: rnd(1.12, 1.38),
        dur: rnd(11, 16),
      },
      swallow: {
        back: mat(0x28364c, 0.52),
        belly: mat(0xf6f0e4, 0.65),
        wingTip: mat(0x1f2838, 0.52),
        beak: mat(0x3a3532, 0.5),
        accent: mat(0xd86b4a, 0.65),
        mode: (Math.random() < 0.7 ? 'swoop' : 'bound') as BirdFlightMode,
        scale: rnd(0.86, 1.05),
        dur: rnd(7.5, 10.5),
      },
      kingfisher: {
        back: mat(0x1e8fa6, 0.5),
        belly: mat(0xe6843c, 0.62),
        wingTip: mat(0x16687c, 0.52),
        beak: mat(0x2e2a28, 0.45),
        accent: mat(0x4fc3d9, 0.5),
        mode: (Math.random() < 0.6 ? 'swoop' : 'bound') as BirdFlightMode,
        scale: rnd(0.84, 1.02),
        dur: rnd(8, 11.5),
      },
      oriole: {
        back: mat(0xf2be35, 0.58),
        belly: mat(0xf9d866, 0.62),
        wingTip: mat(0x262426, 0.58),
        beak: mat(0xd96e52, 0.5),
        accent: mat(0x262426, 0.58),
        mode: (Math.random() < 0.65 ? 'circle' : 'soar') as BirdFlightMode,
        scale: rnd(0.95, 1.15),
        dur: rnd(10, 14),
      },
      robin: {
        back: mat(0x7c5a42, 0.66),
        belly: mat(0xf08458, 0.68),
        wingTip: mat(0x5b4230, 0.66),
        beak: mat(0xf2b942, 0.5),
        accent: mat(0xefe6d8, 0.68),
        mode: 'bound' as BirdFlightMode,
        scale: rnd(0.82, 1.05),
        dur: rnd(8.5, 12),
      },
    }[species];

    const g = new THREE.Group();
    const isEgret = species === 'egret';
    const isSwallow = species === 'swallow';

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), palette.back);
    body.scale.set(isEgret ? 0.72 : 0.92, isEgret ? 0.7 : 0.86, isEgret ? 1.52 : 1.3);
    g.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), palette.belly);
    belly.scale.set(0.86, 0.78, 1.12);
    belly.position.set(0, -0.022, 0.032);
    g.add(belly);

    if (species === 'swallow') {
      const throat = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), palette.accent);
      throat.position.set(0, 0.02, 0.115);
      g.add(throat);
    } else if (species === 'oriole') {
      const mask = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), palette.accent);
      mask.scale.set(1.12, 0.75, 0.85);
      mask.position.set(0, 0.082, 0.145);
      g.add(mask);
    } else if (species === 'kingfisher') {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.085, 6), palette.accent);
      crest.rotation.x = -0.65;
      crest.position.set(0, 0.135, 0.075);
      g.add(crest);
    }

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(isEgret ? 0.062 : 0.08, 12, 10),
      palette.back,
    );
    head.position.set(0, isEgret ? 0.115 : 0.08, isEgret ? 0.195 : 0.118);
    g.add(head);

    if (isEgret) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.15, 8), palette.back);
      neck.rotation.x = 0.88;
      neck.position.set(0, 0.065, 0.145);
      g.add(neck);
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.11, 5), palette.accent);
      plume.rotation.x = -1.25;
      plume.position.set(0, 0.13, 0.135);
      g.add(plume);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.28, 5), palette.beak);
        leg.rotation.x = Math.PI / 2 - 0.06;
        leg.position.set(0.026 * sx, -0.02, -0.22);
        g.add(leg);
      }
    }

    const beakLen = isEgret ? 0.16 : species === 'kingfisher' ? 0.11 : 0.068;
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(isEgret ? 0.02 : 0.024, beakLen, 6),
      palette.beak,
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(
      0,
      isEgret ? 0.108 : 0.072,
      (isEgret ? 0.195 : 0.118) + beakLen * 0.5 + 0.045,
    );
    g.add(beak);

    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeDark);
      e.position.set(
        (isEgret ? 0.038 : 0.048) * sx,
        isEgret ? 0.128 : 0.096,
        isEgret ? 0.225 : 0.172,
      );
      g.add(e);
    }

    // 肩关节铰链双翼（主翼 + 翼梢飞羽）
    const wingSpan = isEgret ? 0.34 : isSwallow ? 0.29 : 0.24;
    const wingChord = isEgret ? 0.15 : isSwallow ? 0.11 : 0.13;
    const lw = new THREE.Group();
    lw.position.set(-0.075, 0.025, 0.02);
    const rw = new THREE.Group();
    rw.position.set(0.075, 0.025, 0.02);
    for (const [wg, sx] of [
      [lw, -1],
      [rw, 1],
    ] as const) {
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), palette.back);
      inner.scale.set(wingSpan, 0.032, wingChord);
      inner.position.set(sx * wingSpan * 0.45, 0, -0.01);
      wg.add(inner);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(wingChord * 0.42, wingSpan * 0.58, 5), palette.wingTip);
      tip.scale.set(1, 1, 0.25);
      tip.rotation.z = sx * -Math.PI / 2;
      tip.rotation.y = sx * -0.28;
      tip.position.set(sx * wingSpan * 0.92, 0, -0.035);
      wg.add(tip);
      g.add(wg);
    }

    // 尾羽（燕子使用标志性剪刀叉尾，其它鸟类为扇形尾羽）
    if (isSwallow) {
      for (const sx of [-1, 1]) {
        const fork = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.2, 4), palette.wingTip);
        fork.scale.set(0.9, 1, 0.22);
        fork.rotation.x = -Math.PI / 2 + 0.12;
        fork.rotation.z = sx * 0.24;
        fork.position.set(0.035 * sx, 0.022, -0.22);
        g.add(fork);
      }
    } else {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(isEgret ? 0.11 : 0.09, 0.016, 0.14), palette.wingTip);
      tail.position.set(0, 0.025, -0.18);
      tail.rotation.x = 0.18;
      g.add(tail);
    }

    g.userData.lw = lw;
    g.userData.rw = rw;
    g.scale.setScalar(palette.scale);
    return { g, mode: palette.mode, scale: palette.scale, dur: palette.dur, species };
  };

  const fMats = [0xff8ab8, 0x67b8e3, 0xffcf56, 0xb896ff].map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.5,
        side: THREE.DoubleSide,
      }),
  );
  const makeButterfly = () => {
    const m = fMats[(Math.random() * 4) | 0];
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6), eyeDark);
    b.rotation.x = Math.PI / 2;
    g.add(b);
    const lw = new THREE.Group();
    const rw = new THREE.Group();
    const wTop = new THREE.CircleGeometry(0.095, 12);
    const wBot = new THREE.CircleGeometry(0.07, 10);
    for (const [grp, sign] of [
      [lw, -1],
      [rw, 1],
    ] as const) {
      const t = new THREE.Mesh(wTop, m);
      t.position.set(0.08 * sign, 0, 0.04);
      t.rotation.x = -Math.PI / 2;
      grp.add(t);
      const bt = new THREE.Mesh(wBot, m);
      bt.position.set(0.065 * sign, 0, -0.05);
      bt.rotation.x = -Math.PI / 2;
      grp.add(bt);
      g.add(grp);
    }
    g.userData.lw = lw;
    g.userData.rw = rw;
    return g;
  };

  const koiRed = mat(0xe6643a, 0.48);
  const koiWhite = mat(0xf4efe4, 0.52);
  const koiGold = mat(0xe7ac38, 0.48);
  const koiJade = mat(0x527d78, 0.52);
  const koiSilver = mat(0xd7e1db, 0.54);
  const koiInk = mat(0x2d3238, 0.55);
  const koiFinGold = new THREE.MeshStandardMaterial({
    color: 0xf4c76b,
    roughness: 0.55,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const koiFinWhite = new THREE.MeshStandardMaterial({
    color: 0xf6f3ea,
    roughness: 0.55,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });

  const makeKoi = (variantIdx?: number) => {
    const kindIdx = variantIdx ?? ((Math.random() * 4) | 0);
    const fishKind = (['kohaku', 'tricolor', 'goldfish', 'jadeCarp'] as const)[kindIdx % 4];
    const isGoldfish = fishKind === 'goldfish';
    const baseM =
      fishKind === 'goldfish'
        ? koiGold
        : fishKind === 'jadeCarp'
          ? koiJade
          : koiWhite;
    const patchM =
      fishKind === 'jadeCarp' ? koiSilver : fishKind === 'goldfish' ? koiRed : koiRed;
    const finM = fishKind === 'goldfish' ? koiFinGold : koiFinWhite;

    const g = new THREE.Group();

    // 头部微摆枢轴（流线鼻吻 + 双眼）
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0, 0.075);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), baseM);
    head.scale.set(isGoldfish ? 0.92 : 0.76, isGoldfish ? 0.88 : 0.74, 1.08);
    head.position.set(0, 0, 0.03);
    headPivot.add(head);
    if (fishKind === 'kohaku' || fishKind === 'tricolor') {
      const crownSpot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), patchM);
      crownSpot.scale.set(0.88, 0.62, 1.05);
      crownSpot.position.set(0, 0.03, 0.035);
      headPivot.add(crownSpot);
    }
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeDark);
      eye.position.set((isGoldfish ? 0.048 : 0.039) * sx, 0.018, 0.072);
      headPivot.add(eye);
    }
    g.add(headPivot);

    // 主躯干 + 斑纹 + 背鳍 + 双侧胸鳍
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), baseM);
    body.scale.set(isGoldfish ? 0.84 : 0.68, isGoldfish ? 0.92 : 0.72, isGoldfish ? 1.35 : 1.55);
    body.position.set(0, 0, 0.01);
    g.add(body);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.078, 12, 10),
      fishKind === 'jadeCarp' ? koiSilver : koiWhite,
    );
    belly.scale.set(isGoldfish ? 0.82 : 0.64, 0.62, 1.25);
    belly.position.set(0, -0.025, 0.015);
    g.add(belly);

    const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), patchM);
    saddle.scale.set(0.76, 0.56, 1.18);
    saddle.position.set(0, isGoldfish ? 0.045 : 0.032, 0.02);
    g.add(saddle);

    if (fishKind === 'tricolor') {
      const inkSpot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), koiInk);
      inkSpot.scale.set(0.85, 0.6, 0.95);
      inkSpot.position.set(0.016, 0.035, -0.045);
      g.add(inkSpot);
    }

    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.045, isGoldfish ? 0.12 : 0.09, 4), finM);
    dorsal.scale.set(0.2, 1, 1.65);
    dorsal.rotation.x = -0.35;
    dorsal.position.set(0, isGoldfish ? 0.09 : 0.07, -0.02);
    g.add(dorsal);

    const finGeo = new THREE.CircleGeometry(isGoldfish ? 0.058 : 0.046, 8);
    const finL = new THREE.Group();
    finL.position.set(isGoldfish ? -0.068 : -0.054, -0.016, 0.05);
    const finR = new THREE.Group();
    finR.position.set(isGoldfish ? 0.068 : 0.054, -0.016, 0.05);
    for (const [fg, sx] of [
      [finL, -1],
      [finR, 1],
    ] as const) {
      const fm = new THREE.Mesh(finGeo, finM);
      fm.rotation.x = -Math.PI / 2;
      fm.scale.set(1.25, 0.72, 1);
      fm.position.set(sx * 0.04, 0, -0.015);
      fg.add(fm);
      g.add(fg);
    }

    // 中段尾柄枢轴 + 尾鳍枢轴（实现真正游动的S型波浪传导）
    const midPivot = new THREE.Group();
    midPivot.position.set(0, 0, -0.085);
    const midBody = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), baseM);
    midBody.scale.set(0.56, 0.66, 1.32);
    midBody.position.set(0, 0, -0.045);
    midPivot.add(midBody);
    g.add(midPivot);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.1);
    if (isGoldfish) {
      for (const sx of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.2, 5), finM);
        lobe.scale.set(0.24, 1, 0.95);
        lobe.rotation.x = Math.PI / 2;
        lobe.rotation.z = sx * 0.28;
        lobe.position.set(0.025 * sx, -0.008, -0.095);
        tailPivot.add(lobe);
      }
    } else {
      for (const sy of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.145, 4), finM);
        lobe.scale.set(0.22, 1, 0.85);
        lobe.rotation.x = Math.PI / 2 - sy * 0.36;
        lobe.position.set(0, 0.024 * sy, -0.068);
        tailPivot.add(lobe);
      }
    }
    midPivot.add(tailPivot);

    g.userData.headPivot = headPivot;
    g.userData.midPivot = midPivot;
    g.userData.tail = tailPivot;
    g.userData.finL = finL;
    g.userData.finR = finR;
    g.scale.setScalar(isGoldfish ? 0.88 : rnd(0.92, 1.12));
    return g;
  };

  const duckYellow = mat(0xf7d038, 0.55);
  const duckWhite = mat(0xfbf8f0, 0.55);
  const duckBill = mat(0xf08c24, 0.45);
  const makeMoatDuck = (isYellow: boolean) => {
    const m = isYellow ? duckYellow : duckWhite;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), m);
    body.scale.set(0.85, 0.72, 1.28);
    body.position.y = 0.04;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), m);
    head.position.set(0, 0.17, 0.12);
    g.add(head);
    const bill = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), duckBill);
    bill.scale.set(1.15, 0.42, 1.25);
    bill.position.set(0, 0.145, 0.22);
    g.add(bill);
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeDark);
      e.position.set(0.058 * sx, 0.19, 0.185);
      g.add(e);
    }
    return g;
  };

  [true, false].forEach((isY, idx) => {
    const d = makeMoatDuck(isY);
    scene.add(d);
    moatDucks.push({
      g: d,
      th: idx * 3.14 + 0.8,
      speed: 0.042 * (idx === 0 ? 1 : -1),
      rOff: idx === 0 ? 0.72 : -0.72,
      bob: idx * 2,
    });
  });

  const swimStyles: FishSwimStyle[] = ['cruise', 'burst', 'dart', 'cruise', 'burst', 'hover'];
  for (let i = 0; i < 6; i++) {
    const k = makeKoi(i);
    scene.add(k);
    const baseROff = rnd(-1.05, 1.05);
    swimKois.push({
      g: k,
      th: i * 1.05,
      speed: (i % 2 ? 1 : -1) * rnd(0.022, 0.036),
      rOff: baseROff,
      baseROff,
      phase: i * 1.7,
      swimPhase: i * 1.3,
      style: swimStyles[i],
    });
  }

  const spawnCritter = (
    kind: 'rabbit' | 'bird' | 'fly' | 'fish',
    opts?: SpawnBirdOptions,
  ) => {
    if (kind === 'rabbit') {
      const g = makeCuteBunny();
      let x = 25.0;
      let z = 6;
      for (let tTry = 0; tTry < 24; tTry++) {
        const a = rnd(0, 6.28);
        const r = rnd(22.1, 30.0);
        const cx = Math.cos(a) * r;
        const cz = Math.sin(a) * r;
        if (r >= moatOuterR(a) + 1.55 && Math.min(Math.abs(cx), Math.abs(cz)) >= 1.85) {
          x = cx;
          z = cz;
          break;
        }
      }
      const baseScale = rnd(0.65, 0.77);
      g.scale.setScalar(baseScale);
      g.position.set(x, hillH(x, z), z);
      const dir = rnd(0, 6.28);
      g.rotation.y = -dir + Math.PI / 2;
      scene.add(g);
      critters.push({
        kind: 'rabbit',
        g,
        ttl: rnd(18, 30),
        state: 'rest',
        rest: rnd(0.32, 0.95),
        stateT: 0,
        stateDur: 0,
        hopT: 0,
        hopDur: rnd(0.34, 0.45),
        dir,
        phase: rnd(0, 6.28),
        hopH: rnd(0.26, 0.36),
        baseScale,
      });
    } else if (kind === 'bird') {
      const { g, mode, dur, species } = makeCuteBird(opts?.species);
      const hasActivePerch = critters.some((c) => c.kind === 'bird' && c.perchTarget);
      const wantPerch =
        species === 'seagull' &&
        !hasActivePerch &&
        rideToys.length > 0 &&
        (opts?.perch === true || (opts?.perch !== false && Math.random() < 0.72));

      if (wantPerch) {
        const bubuToys = rideToys.filter((rt) => rt.species === 'bear');
        const pool = bubuToys.length > 0 ? bubuToys : rideToys;
        const targetToy = pool[(Math.random() * pool.length) | 0];
        targetToy.headPivot.updateWorldMatrix(true, false);
        const headCrown = new THREE.Vector3(0, 0.514, 0);
        targetToy.headPivot.localToWorld(headCrown);

        const approachAngle =
          Math.atan2(headCrown.x, headCrown.z) + rnd(-0.85, 0.85);
        const R = rnd(21.0, 26.5);
        const from = new THREE.Vector3(
          Math.sin(approachAngle) * R,
          rnd(6.4, 8.6),
          Math.cos(approachAngle) * R,
        );
        const midPt = from.clone().lerp(headCrown, 0.52);
        const perpX = -Math.cos(approachAngle);
        const perpZ = Math.sin(approachAngle);
        const sideSwing = (Math.random() < 0.5 ? 1 : -1) * rnd(2.2, 4.4);
        const ctrl = new THREE.Vector3(
          midPt.x + perpX * sideSwing,
          headCrown.y + rnd(3.2, 4.6),
          midPt.z + perpZ * sideSwing,
        );
        g.position.copy(from);
        g.lookAt(ctrl);
        scene.add(g);
        critters.push({
          kind: 'bird',
          g,
          ttl: 40,
          from,
          to: headCrown.clone(),
          ctrl,
          prog: 0,
          dur: 3.4,
          flap: rnd(0, 6),
          mode: 'soar',
          phase: rnd(0, 6.28),
          circleR: 15,
          circleSpeed: 5,
          species,
          perchTarget: targetToy,
          perchPhase: 'approach',
          perchT: 0,
          perchDur: rnd(3.1, 3.8),
          perchYaw: (Math.random() < 0.5 ? -1 : 1) * Math.PI * 0.42,
        });
        return;
      }

      const a = rnd(0, 6.28);
      const R = rnd(24.5, 30.5);
      const h =
        mode === 'soar' || mode === 'circle'
          ? rnd(7.2, 10.6)
          : mode === 'swoop'
            ? rnd(6.8, 9.2)
            : rnd(4.5, 7.2);
      const from = new THREE.Vector3(Math.cos(a) * R, h, Math.sin(a) * R);
      const to = new THREE.Vector3(
        -from.x + rnd(-9, 9),
        h + rnd(-1.4, 1.8),
        -from.z + rnd(-9, 9),
      );
      const midAngle = a + (Math.random() < 0.5 ? 1 : -1) * rnd(0.9, 1.5);
      const ctrlR = mode === 'swoop' ? rnd(15.0, 19.0) : rnd(10.0, 16.5);
      const ctrlY =
        mode === 'swoop'
          ? rnd(2.5, 3.8)
          : mode === 'soar'
            ? h + rnd(1.0, 2.2)
            : (from.y + to.y) * 0.5 + rnd(-0.6, 1.2);
      const ctrl = new THREE.Vector3(Math.cos(midAngle) * ctrlR, ctrlY, Math.sin(midAngle) * ctrlR);
      g.position.copy(from);
      g.lookAt(ctrl);
      scene.add(g);
      critters.push({
        kind: 'bird',
        g,
        ttl: 40,
        from,
        to,
        ctrl,
        prog: 0,
        dur,
        flap: rnd(0, 6),
        mode,
        phase: rnd(0, 6.28),
        circleR: rnd(13.5, 19.0),
        circleSpeed: (Math.random() < 0.5 ? 1 : -1) * rnd(4.5, 6.5),
        species,
      });
    } else if (kind === 'fly') {
      const g = makeButterfly();
      const a = rnd(0, 6.28);
      const r = rnd(21.5, 36.0);
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      g.position.set(cx, -0.2, cz);
      scene.add(g);
      critters.push({
        kind: 'fly',
        g,
        ttl: rnd(9, 16),
        seed: rnd(0, 100),
        flap: rnd(0, 6),
        cx,
        cz,
      });
    } else {
      let a = rnd(0, 6.28);
      let rr = moatChannelR(a, rnd(-0.8, 0.8), 1.05);
      for (let tTry = 0; tTry < 8; tTry++) {
        if (Math.min(Math.abs(Math.cos(a) * rr), Math.abs(Math.sin(a) * rr)) >= 1.5) break;
        a = rnd(0, 6.28);
        rr = moatChannelR(a, rnd(-0.8, 0.8), 1.05);
      }
      const g = makeKoi();
      g.position.set(Math.cos(a) * rr, WATER_Y - 0.08, Math.sin(a) * rr);
      g.rotation.y = a + Math.PI / 2;
      scene.add(g);
      critters.push({
        kind: 'fish',
        g,
        ttl: 2,
        prog: 0,
        h: rnd(0.5, 0.78),
      });
    }
  };

  spawnCritter('rabbit');
  spawnCritter('rabbit');
  spawnCritter('rabbit');
  spawnCritter('bird');
  spawnCritter('bird');

  return { critters, moatDucks, swimKois, spawnCritter };
}
