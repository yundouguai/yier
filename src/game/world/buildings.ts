import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PlayerConfig, Point2D, RING, SLOTS, lineOf } from '../constants';
import {
  createCourtyardGrassTexture,
  createDiceAltarTexture,
  createGatePlaqueTexture,
  createGoalTriangleTexture,
  createStartPadTexture,
  createStoneDeckTexture,
  createWallBrickTexture,
} from '../textures';
import { addBox, batchStaticGroup, mat } from './shared';
import type { BoardTileKit, WorldBuildContext, WorldRefs } from './types';
import {tagPlayerBoardMaterial} from './player-board-skins';

export function buildCastleAndGates(ctx: WorldBuildContext): {
  skipStairGate: number;
  trimGold: THREE.MeshStandardMaterial;
} {
  const { scene, anisotropy, slotPlayer, lanternMats } = ctx;

  /* ================= 3. 古城石台、城墙、四向城门楼 & 角楼 ================= */
  const castleGroup = new THREE.Group();
  const stoneDeckTex = createStoneDeckTexture(anisotropy);
  const brickMat = (rx = 1, ry = 1) => {
    const t = createWallBrickTexture(anisotropy);
    t.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 });
  };
  const addBrickBox = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    y: number,
    rx: number,
    ry: number,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brickMat(rx, ry));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = true;
    castleGroup.add(m);
    return m;
  };

  // 扩大内城台面与双层城台基座，使四角角楼与城墙完全稳落石台之内、杜绝悬空
  addBrickBox(0, 0, 19.28, 0.6, 19.28, -0.78, 7.6, 0.3);
  addBrickBox(0, 0, 18.76, 0.56, 18.76, -0.26, 6.6, 0.3);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(18.6, 0.06, 18.6),
    new THREE.MeshStandardMaterial({ map: stoneDeckTex, roughness: 0.82 }),
  );
  deck.position.y = 0.05;
  deck.receiveShadow = true;
  castleGroup.add(deck);

  const wallMat = brickMat(4.5, 0.3);
  const merlonGeo = new THREE.BoxGeometry(0.62, 0.15, 0.3);
  const merlonMat = mat(0x8d969c, 0.72);
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const wh = new THREE.Mesh(new THREE.BoxGeometry(6.88, 0.26, 0.38), wallMat);
      wh.position.set(sx * 4.365, 0.21, sz * 8.38);
      wh.castShadow = true;
      wh.receiveShadow = true;
      castleGroup.add(wh);

      const wv = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 6.88), wallMat);
      wv.position.set(sz * 8.38, 0.21, sx * 4.365);
      wv.castShadow = true;
      wv.receiveShadow = true;
      castleGroup.add(wv);

      for (let i = 0; i < 6; i++) {
        const mh = new THREE.Mesh(merlonGeo, merlonMat);
        mh.position.set(sx * (1.45 + i * 1.2), 0.415, sz * 8.38);
        mh.castShadow = true;
        castleGroup.add(mh);

        const mv = new THREE.Mesh(merlonGeo, merlonMat);
        mv.rotation.y = Math.PI / 2;
        mv.position.set(sz * 8.38, 0.415, sx * (1.45 + i * 1.2));
        mv.castShadow = true;
        castleGroup.add(mv);
      }
    }
  }

  const trimGold = new THREE.MeshStandardMaterial({
    color: 0xd1a836,
    roughness: 0.35,
    metalness: 0.55,
  });
  let skipStairGate = 0;
  {
    const pillarMat = mat(0x9a362c, 0.58);
    const bracketMat = mat(0xb85838, 0.62);
    const roofTileMat = mat(0x444f59, 0.52);
    const eaveTrimMat = mat(0x5a6773, 0.58);
    const stoneDrumMat = mat(0xa3acb2, 0.68);
    const plaqueSideMat = mat(0x1e2a35, 0.44);
    const plaqueTex = createGatePlaqueTexture('熊熊坊', anisotropy);
    const plaqueFaceMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      emissive: 0xffffff,
      emissiveMap: plaqueTex,
      emissiveIntensity: 0.32,
      roughness: 0.3,
      metalness: 0.12,
    });
    const plaqueMaterials = [
      plaqueSideMat,
      plaqueSideMat,
      plaqueSideMat,
      plaqueSideMat,
      plaqueFaceMat,
      plaqueFaceMat,
    ];
    const lantMat = new THREE.MeshStandardMaterial({
      color: 0xe5442b,
      emissive: 0xb83018,
      emissiveIntensity: 0.78,
      roughness: 0.4,
    });
    lanternMats.push(lantMat);
    // 预先旋转四棱锥使其底边严格平行于 X/Z 轴，避免缩放后旋转产生倾斜菱形畸变
    const hipRoofGeo = new THREE.ConeGeometry(1, 1, 4);
    hipRoofGeo.rotateY(Math.PI / 4);
    const makeHippedRoof = (w: number, h: number, d: number) => {
      const m = new THREE.Mesh(hipRoofGeo, roofTileMat);
      m.scale.set(w / Math.SQRT2, h, d / Math.SQRT2);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    for (let q = 0; q < 4; q++) {
      const gate = new THREE.Group();
      for (const sx of [-1, 1]) {
        // 阶梯柱础 + 八角抱鼓石
        const baseStone = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.34), merlonMat);
        baseStone.position.set(0.82 * sx, 0.045, 0);
        baseStone.receiveShadow = true;
        gate.add(baseStone);

        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.115, 0.14, 0.08, 8),
          stoneDrumMat,
        );
        drum.position.set(0.82 * sx, 0.13, 0);
        gate.add(drum);

        // 朱红主立柱 + 金色柱箍（加高形成开阔牌坊造型）
        const pil = new THREE.Mesh(
          new THREE.CylinderGeometry(0.084, 0.096, 1.38, 14),
          pillarMat,
        );
        pil.position.set(0.82 * sx, 0.86, 0);
        pil.castShadow = true;
        gate.add(pil);

        for (const cy of [0.19, 1.50]) {
          const collar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.104, 0.104, 0.04, 14),
            trimGold,
          );
          collar.position.set(0.82 * sx, cy, 0);
          gate.add(collar);
        }

        // 挑檐灯笼（外侧挂臂，不挡中央牌匾）
        const hook = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.032), pillarMat);
        hook.position.set(0.95 * sx, 1.06, 0);
        gate.add(hook);

        const l = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), lantMat);
        l.scale.set(1, 0.88, 1);
        l.position.set(1.03 * sx, 0.94, 0);
        gate.add(l);

        for (const ly of [1.02, 0.86]) {
          const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.036, 0.022, 10),
            trimGold,
          );
          cap.position.set(1.03 * sx, ly, 0);
          gate.add(cap);
        }
        const tassel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.022, 0.055, 6),
          trimGold,
        );
        tassel.position.set(1.03 * sx, 0.82, 0);
        gate.add(tassel);
      }

      // 牌坊下额枋与顶枋：中间留出充裕空间嵌入大号无遮挡牌匾
      const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.1, 0.16), pillarMat);
      lowerBeam.position.set(0, 0.98, 0);
      lowerBeam.castShadow = true;
      gate.add(lowerBeam);

      const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.11, 0.18), pillarMat);
      upperBeam.position.set(0, 1.54, 0);
      upperBeam.castShadow = true;
      gate.add(upperBeam);

      for (const bx of [-0.62, 0, 0.62]) {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.24), bracketMat);
        b1.position.set(bx, 1.61, 0);
        gate.add(b1);
      }

      // 大号醒目金边牌匾（加宽加高，且上方无深挑檐遮挡）
      const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.44, 0.24), trimGold);
      plaqueFrame.position.set(0, 1.26, 0);
      gate.add(plaqueFrame);
      const plaqueCore = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.36, 0.27), plaqueMaterials);
      plaqueCore.position.set(0, 1.26, 0);
      gate.add(plaqueCore);

      // 轻薄牌坊挑檐顶盖（进深收窄至 0.48，俯视视角也绝不遮挡牌匾）
      const lowerSoffit = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.045, 0.44), eaveTrimMat);
      lowerSoffit.position.set(0, 1.66, 0);
      gate.add(lowerSoffit);

      const lowerRoof = makeHippedRoof(2.22, 0.26, 0.50);
      lowerRoof.position.set(0, 1.81, 0);
      gate.add(lowerRoof);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.08), trimGold);
          tip.position.set(1.09 * sx, 1.69, 0.22 * sz);
          tip.rotation.z = 0.28 * sx;
          gate.add(tip);
        }
      }

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.065, 0.08), trimGold);
      ridge.position.set(0, 1.95, 0);
      gate.add(ridge);

      for (const sx of [-1, 1]) {
        const chiwen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.09), trimGold);
        chiwen.position.set(0.71 * sx, 2.0, 0);
        chiwen.rotation.z = -0.25 * sx;
        gate.add(chiwen);
      }

      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), trimGold);
      pearl.position.set(0, 2.02, 0);
      gate.add(pearl);

      const a = (q * Math.PI) / 2;
      gate.position.set(Math.sin(a) * 8.38, 0.08, Math.cos(a) * 8.38);
      gate.rotation.y = a;
      castleGroup.add(gate);
    }

    // 为其中三座城门修筑青石台阶与垂带石扶手（随机挑一门暂不放台阶，供后续处理）
    skipStairGate = (Math.random() * 4) | 0;
    const stairRiserMat = brickMat(1.2, 0.35);
    const stairTreadMat = mat(0xabb5bb, 0.72);
    const stairSideMat = mat(0x889399, 0.78);
    const stairRailMat = mat(0x9ca7ad, 0.72);

    for (let q = 0; q < 4; q++) {
      if (q === skipStairGate) continue;
      const stairGrp = new THREE.Group();
      const baseLocalY = -0.73; // 略低于内岸青砖地面 (-0.71)，严丝合缝接地
      const stepCount = 6; // 顶部齐平踏台 + 5 级下阶
      const totalDrop = 0.71;
      const stepDepth = 0.32;
      const zStart = 0.90; // 紧贴扩大后内城台面外沿 (9.30 - 8.38 = 0.92)

      for (let k = 0; k < stepCount; k++) {
        const yTop = -(k / stepCount) * totalDrop;
        const h = yTop - baseLocalY;
        const zCenter = zStart + (k + 0.5) * stepDepth;

        const riser = new THREE.Mesh(new THREE.BoxGeometry(1.66, h, stepDepth + 0.01), stairRiserMat);
        riser.position.set(0, baseLocalY + h / 2, zCenter);
        riser.castShadow = true;
        riser.receiveShadow = true;
        stairGrp.add(riser);

        const tread = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 0.032, stepDepth + 0.03),
          stairTreadMat,
        );
        tread.position.set(0, yTop - 0.014, zCenter + 0.01);
        tread.castShadow = true;
        tread.receiveShadow = true;
        stairGrp.add(tread);
      }

      // 两侧垂带石挡墙与望柱圆雕柱头
      const topZ = zStart + stepDepth * 0.5;
      const botZ = zStart + (stepCount - 0.5) * stepDepth;
      const topWallY = 0.14;
      const botWallY = -((stepCount - 1) / stepCount) * totalDrop + 0.14;
      const slopeLen = Math.hypot(botZ - topZ, topWallY - botWallY);
      const slopeAng = Math.atan2(topWallY - botWallY, botZ - topZ);

      for (const sx of [-1, 1]) {
        const cheekX = 0.91 * sx;
        for (let k = 0; k < stepCount; k++) {
          const yTop = -(k / stepCount) * totalDrop + 0.14;
          const h = yTop - baseLocalY;
          const zCenter = zStart + (k + 0.5) * stepDepth;
          const wallSeg = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, h, stepDepth + 0.02),
            stairSideMat,
          );
          wallSeg.position.set(cheekX, baseLocalY + h / 2, zCenter);
          wallSeg.castShadow = true;
          wallSeg.receiveShadow = true;
          stairGrp.add(wallSeg);
        }

        const railCap = new THREE.Mesh(
          new THREE.BoxGeometry(0.19, 0.055, slopeLen + 0.22),
          stairRailMat,
        );
        railCap.position.set(cheekX, (topWallY + botWallY) * 0.5 + 0.02, (topZ + botZ) * 0.5);
        railCap.rotation.x = slopeAng;
        railCap.castShadow = true;
        stairGrp.add(railCap);

        // 上下端望柱与小石球柱头
        for (const [pz, pyTop] of [
          [topZ - 0.04, 0.24],
          [botZ + 0.06, -totalDrop + 0.3],
        ] as const) {
          const ph = pyTop - baseLocalY;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, ph, 0.2), stairRailMat);
          post.position.set(cheekX, baseLocalY + ph / 2, pz);
          post.castShadow = true;
          post.receiveShadow = true;
          stairGrp.add(post);

          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), trimGold);
          knob.position.set(cheekX, pyTop + 0.06, pz);
          stairGrp.add(knob);
        }
      }

      const a = (q * Math.PI) / 2;
      stairGrp.position.set(Math.sin(a) * 8.38, 0.08, Math.cos(a) * 8.38);
      stairGrp.rotation.y = a;
      castleGroup.add(stairGrp);
    }

    // 唯一无台阶的城门外：福州古风爱心榕树（短粗古干 + 低矮繁茂立体心形树冠 + 垂须气根 + 54 盏小巧红灯笼 + 防闪烁抬升树池）
    batchStaticGroup(castleGroup);
    scene.add(castleGroup);
  }

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xb48f3e,
    roughness: 0.36,
    metalness: 0.55,
  });

  // 四角角楼（紧贴石台顶面 y=0.08，无悬空）
  for (let j = 0; j < 4; j++) {
    const P = slotPlayer(j);
    const sx = j === 0 || j === 3 ? -1 : 1;
    const sz = j === 0 || j === 1 ? -1 : 1;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.04, 1.15), brickMat(1.1, 0.8));
    body.position.y = 0.52;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 1.36), merlonMat);
    band.position.y = 1.1;
    g.add(band);
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(1.12, 0.45, 4), mat(0x46515c, 0.5));
    roof1.position.y = 1.36;
    roof1.rotation.y = Math.PI / 4;
    g.add(roof1);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.42, 4), mat(0x3b454f, 0.5));
    roof2.position.y = 1.66;
    roof2.rotation.y = Math.PI / 4;
    g.add(roof2);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), trimMat);
    bead.position.y = 1.92;
    g.add(bead);
    const lantMat = new THREE.MeshStandardMaterial({
      color: 0xe5442b,
      emissive: 0xb83018,
      emissiveIntensity: 0.75,
      roughness: 0.4,
    });
    lanternMats.push(lantMat);
    for (const lx of [-1, 1]) {
      for (const lz of [-1, 1]) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), lantMat);
        l.scale.y = 0.85;
        l.position.set(0.74 * lx, 1.0, 0.74 * lz);
        g.add(l);
      }
    }
    const banMat = mat(P ? P.color : 0xb5aea0);
    tagPlayerBoardMaterial(banMat,P,'body-color');
    (
      [
        [-sx * 0.61, 0, 0],
        [0, -sz * 0.61, Math.PI / 2],
      ] as [number, number, number][]
    ).forEach(([bx, bz, ry]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.48), banMat);
      b.position.set(bx, 0.55, bz);
      b.rotation.y = ry;
      g.add(b);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.08, 0.52), trimMat);
      t2.position.set(bx * 0.99, 0.94, bz * 0.99);
      t2.rotation.y = ry;
      g.add(t2);
    });
    g.position.set(sx * 8.38, 0.08, sz * 8.38);
    scene.add(g);
  }

  return { skipStairGate, trimGold };
}

export function buildCourtyardsAndStartPads(
  ctx: WorldBuildContext,
  kit: BoardTileKit,
  buildRideToy: (P: PlayerConfig, slotId: number) => THREE.Group,
): void {
  const { scene, anisotropy, slotPlayer, courtFences } = ctx;
  const { tileCurbMat, slateTrimMat, darkenToWoodHex, getTileTopMat } = kit;

  const fenceStoneBaseMat = mat(0xa6aeb5, 0.88);
  const fenceStonePlinthMat = mat(0xb6bec4, 0.84);
  const courtyardGrassTop = new THREE.MeshStandardMaterial({
    map: createCourtyardGrassTexture(anisotropy),
    roughness: 1,
  });
  const courtyardGrassSide = mat(0x7a5a3a);

  for (let j = 0; j < 4; j++) {
    const slot = SLOTS[j];
    const P = slotPlayer(j);
    const cx = slot.court[0];
    const cz = slot.court[1];
    const fenceWoodMat = mat(0xbdb9b1, 0.78);
    const fenceTrimWoodMat = mat(0xa29f98, 0.72);
    const fenceCapMat = mat(0xd4d0c8, 0.58);
    courtFences.push({
      woodMat: fenceWoodMat,
      trimMat: fenceTrimWoodMat,
      capMat: fenceCapMat,
      active: false,
      pulse: false,
      accentHex: 0x56c48c,
    });
    const grass = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.16, 3.92), [
      courtyardGrassSide,
      courtyardGrassSide,
      courtyardGrassTop,
      courtyardGrassSide,
      courtyardGrassSide,
      courtyardGrassSide,
    ]);
    grass.position.set(cx, 0.02, cz);
    grass.receiveShadow = true;
    grass.castShadow = true;
    scene.add(grass);

    const H = 3.82;
    const R = H / 2;
    const gx = slot.gate[0];
    const gz = slot.gate[1];
    const gateOpenSide =
      slot.gateAxis === 'z' ? (gz > cz ? 'bottom' : 'top') : gx > cx ? 'right' : 'left';

    const sides = [
      { name: 'top', ex: 0, ez: -R, nx: 0, nz: -1, horiz: true },
      { name: 'bottom', ex: 0, ez: R, nx: 0, nz: 1, horiz: true },
      { name: 'left', ex: -R, ez: 0, nx: -1, nz: 0, horiz: false },
      { name: 'right', ex: R, ez: 0, nx: 1, nz: 0, horiz: false },
    ] as const;

    const courtyardFenceGroup = new THREE.Group();
    const addWoodPillar = (
      px: number,
      pz: number,
      postW: number,
      postH: number,
      plinthW: number,
      capScale = 1,
    ) => {
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(plinthW, 0.068, plinthW),
        fenceStonePlinthMat,
      );
      plinth.position.set(px, 0.112, pz);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      courtyardFenceGroup.add(plinth);

      const post = new THREE.Mesh(
        new THREE.BoxGeometry(postW, postH, postW),
        fenceWoodMat,
      );
      post.position.set(px, 0.146 + postH * 0.5, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      courtyardFenceGroup.add(post);

      const collar = new THREE.Mesh(
        new THREE.BoxGeometry(postW + 0.024, 0.026, postW + 0.024),
        fenceTrimWoodMat,
      );
      collar.position.set(px, 0.146 + postH + 0.004, pz);
      collar.castShadow = true;
      courtyardFenceGroup.add(collar);

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.044 * capScale, 12, 10),
        fenceCapMat,
      );
      cap.scale.y = 0.88;
      cap.position.set(px, 0.146 + postH + 0.044 * capScale, pz);
      cap.castShadow = true;
      courtyardFenceGroup.add(cap);
    };

    const addFenceSpan = (
      a: number,
      b: number,
      horiz: boolean,
      fixedX: number,
      fixedZ: number,
    ) => {
      const len = b - a;
      if (len <= 0.12) return;
      const mid = (a + b) * 0.5;
      const sx = horiz ? mid : fixedX;
      const sz = horiz ? fixedZ : mid;

      // 青石压脚条（防潮基座，衔接庭院青石与草坪）
      const stoneCurb = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? len : 0.115, 0.06, horiz ? 0.115 : len),
        fenceStoneBaseMat,
      );
      stoneCurb.position.set(sx, 0.11, sz);
      stoneCurb.castShadow = true;
      stoneCurb.receiveShadow = true;
      courtyardFenceGroup.add(stoneCurb);

      // 下槛 + 腰枋 + 寻杖扶手（浅原木三层清雅栏杆）
      const rails: [number, number, number, THREE.Material][] = [
        [0.16, 0.036, 0.058, fenceWoodMat],
        [0.255, 0.028, 0.048, fenceTrimWoodMat],
        [0.355, 0.04, 0.084, fenceWoodMat],
      ];
      for (const [ry, rh, rw, rMat] of rails) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(horiz ? len : rw, rh, horiz ? rw : len),
          rMat,
        );
        rail.position.set(sx, ry, sz);
        rail.castShadow = true;
        rail.receiveShadow = true;
        courtyardFenceGroup.add(rail);
      }

      // 竖向清雅细木棂
      const innerStart = a + 0.08;
      const innerEnd = b - 0.08;
      const innerSpan = innerEnd - innerStart;
      if (innerSpan > 0.08) {
        const count = Math.max(1, Math.round(innerSpan / 0.3));
        for (let k = 0; k <= count; k++) {
          const t = count === 0 ? innerSpan * 0.5 : (k / count) * innerSpan;
          const pos = innerStart + t;
          const baluster = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.185, 0.032),
            fenceWoodMat,
          );
          baluster.position.set(horiz ? pos : fixedX, 0.258, horiz ? fixedZ : pos);
          baluster.castShadow = true;
          courtyardFenceGroup.add(baluster);
        }
      }
    };

    sides.forEach((s) => {
      const horiz = s.horiz;
      const fixedX = cx + s.ex;
      const fixedZ = cz + s.ez;
      const minEdge = (horiz ? cx : cz) - R + 0.07;
      const maxEdge = (horiz ? cx : cz) + R - 0.07;

      if (s.name === gateOpenSide) {
        const doorCoord = horiz ? gx : gz;
        addFenceSpan(minEdge, doorCoord - 0.5, horiz, fixedX, fixedZ);
        addFenceSpan(doorCoord + 0.5, maxEdge, horiz, fixedX, fixedZ);

        [-0.5, 0.5].forEach((off) => {
          const px = horiz ? doorCoord + off : fixedX;
          const pz = horiz ? fixedZ : doorCoord + off;
          addWoodPillar(px, pz, 0.12, 0.38, 0.155, 1.1);

          // 门侧小青石抱鼓石（外沿点缀，不占门洞通道）
          const drum = new THREE.Mesh(
            new THREE.CylinderGeometry(0.052, 0.058, 0.13, 14),
            fenceStonePlinthMat,
          );
          drum.rotation.z = horiz ? 0 : Math.PI / 2;
          drum.rotation.x = horiz ? Math.PI / 2 : 0;
          drum.position.set(px + s.nx * 0.08, 0.142, pz + s.nz * 0.08);
          drum.castShadow = true;
          drum.receiveShadow = true;
          courtyardFenceGroup.add(drum);
        });
      } else {
        const centerCoord = horiz ? cx : cz;
        addFenceSpan(minEdge, centerCoord - 0.05, horiz, fixedX, fixedZ);
        addFenceSpan(centerCoord + 0.05, maxEdge, horiz, fixedX, fixedZ);
        addWoodPillar(
          horiz ? cx : fixedX,
          horiz ? fixedZ : cz,
          0.1,
          0.31,
          0.135,
          0.9,
        );
      }
    });

    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      addWoodPillar(cx + sx * (R - 0.02), cz + sz * (R - 0.02), 0.115, 0.33, 0.15, 1.0);
    }

    batchStaticGroup(courtyardFenceGroup);
    scene.add(courtyardFenceGroup);

    if (P) {
      const toy = buildRideToy(P, j);
      toy.position.set(slot.toy[0], 0.1, slot.toy[1]);
      toy.rotation.y = Math.atan2(-cx, -cz);
      scene.add(toy);

      const bxCenter = P.base.reduce((s, b) => s + b[0], 0) / 4;
      const bzCenter = P.base.reduce((s, b) => s + b[1], 0) / 4;
      const slabCurb = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.04, 2.36), tileCurbMat);
      slabCurb.position.set(bxCenter, 0.084, bzCenter);
      slabCurb.receiveShadow = true;
      slabCurb.castShadow = true;
      scene.add(slabCurb);

      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.044, 2.22), getTileTopMat(P));
      slab.position.set(bxCenter, 0.092, bzCenter);
      slab.receiveShadow = true;
      slab.castShadow = true;
      scene.add(slab);

      const boxwoodStandMat = mat(0xd4be96, 0.66);
      const standRimMat = new THREE.MeshStandardMaterial({
        color: lineOf(P),
        roughness: 0.48,
        metalness: 0.1,
      });
      P.base.forEach((b) => {
        tagPlayerBoardMaterial(standRimMat,P,'line');
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.41, 0.44, 0.034, 8),
          boxwoodStandMat,
        );
        pad.rotation.y = Math.PI / 8;
        pad.position.set(b[0], 0.125, b[1]);
        pad.receiveShadow = true;
        pad.castShadow = true;
        scene.add(pad);
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.39, 0.024, 10, 32),
          standRimMat,
        );
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(b[0], 0.141, b[1]);
        scene.add(rim);
      });

      const lx = slot.launch[0];
      const lz = slot.launch[1];
      const firstTile = RING[(P.start + 3) % 52];
      const tx = firstTile[0];
      const tz = firstTile[1];
      const gVec = new THREE.Vector3(gx, 0.095, gz);
      const lVec = new THREE.Vector3(lx, 0.095, lz);
      const pathDir = lVec.clone().sub(gVec).normalize();
      const pathStart = gVec.clone().addScaledVector(pathDir, 0.12);
      const pathLen = Math.max(0.18, pathStart.distanceTo(lVec));

      const gateCurb = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.032, pathLen + 0.04),
        tileCurbMat,
      );
      gateCurb.position.copy(pathStart).lerp(lVec, 0.5);
      gateCurb.position.y = 0.086;
      gateCurb.rotation.y = Math.atan2(lx - gx, lz - gz);
      gateCurb.receiveShadow = true;
      scene.add(gateCurb);

      const gatePath = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.034, pathLen),
        getTileTopMat(P),
      );
      gatePath.position.copy(pathStart).lerp(lVec, 0.5);
      gatePath.position.y = 0.094;
      gatePath.rotation.y = Math.atan2(lx - gx, lz - gz);
      gatePath.receiveShadow = true;
      scene.add(gatePath);

      // 八角雕木启程台（老胡桃木底阶 + 漆木鼓座 + 乌木压箍 + 木刻篆印盘面）
      const startPlinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.47, 0.52, 0.056, 8),
        tileCurbMat,
      );
      startPlinth.rotation.y = Math.PI / 8;
      startPlinth.position.set(lx, 0.062, lz);
      startPlinth.castShadow = true;
      startPlinth.receiveShadow = true;
      scene.add(startPlinth);

      const startBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.44, 0.034, 28),
        mat(P.key === 'yier' ? 0xd9c6a3 : darkenToWoodHex(P.color, 0.24), 0.62),
      );
      startBase.position.set(lx, 0.104, lz);
      startBase.castShadow = true;
      tagPlayerBoardMaterial(startBase.material,P,'takeoff-wood');
      startBase.receiveShadow = true;
      scene.add(startBase);

      const startCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.415, 0.018, 8, 28),
        slateTrimMat,
      );
      startCollar.rotation.x = -Math.PI / 2;
      startCollar.position.set(lx, 0.118, lz);
      scene.add(startCollar);

      const startTop = new THREE.Mesh(
        new THREE.CircleGeometry(0.405, 32),
        new THREE.MeshStandardMaterial({
          map: createStartPadTexture(P, anisotropy),
          roughness: 0.58,
        }),
      );
      startTop.rotation.x = -Math.PI / 2;
      startTop.rotation.z = Math.atan2(tx - lx, tz - lz);
      startTop.position.set(lx, 0.123, lz);
      startTop.receiveShadow = true;
      tagPlayerBoardMaterial(startTop.material,P,'start');
      scene.add(startTop);

      // 优化起点方向指示：用平贴地面的精致立体导流箭头替代原先突兀的三角锥
      const dirX = tx - lx;
      const dirZ = tz - lz;
      const dirLen = Math.hypot(dirX, dirZ) || 1;
      const ux = dirX / dirLen;
      const uz = dirZ / dirLen;

      const takeoffArrowShape = new THREE.Shape();
      takeoffArrowShape.moveTo(0, 0.14);
      takeoffArrowShape.lineTo(0.105, 0.01);
      takeoffArrowShape.lineTo(0.045, 0.01);
      takeoffArrowShape.lineTo(0.045, -0.11);
      takeoffArrowShape.lineTo(-0.045, -0.11);
      takeoffArrowShape.lineTo(-0.045, 0.01);
      takeoffArrowShape.lineTo(-0.105, 0.01);
      takeoffArrowShape.closePath();

      const takeoffArrowGeo = new THREE.ExtrudeGeometry(takeoffArrowShape, {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 2,
      });
      takeoffArrowGeo.rotateX(-Math.PI / 2);
      takeoffArrowGeo.rotateY(Math.PI);

      const stepArrow = new THREE.Mesh(
        takeoffArrowGeo,
        new THREE.MeshStandardMaterial({
          color: lineOf(P),
          roughness: 0.36,
          metalness: 0.14,
        }),
      );
      stepArrow.rotation.y = Math.atan2(ux, uz);
      tagPlayerBoardMaterial(stepArrow.material,P,'line');
      // 放置在启程台外缘与首格之间的中点偏外侧，避免与启程台圆环穿插
      const arrowDist = Math.min(dirLen * 0.56, 0.56);
      stepArrow.position.set(lx + ux * arrowDist, 0.118, lz + uz * arrowDist);
      stepArrow.castShadow = true;
      stepArrow.receiveShadow = true;
      scene.add(stepArrow);
    }
  }
}

export function buildCenterAltarAndGoal(
  ctx: WorldBuildContext,
  kit: BoardTileKit,
): void {
  const { scene, players, anisotropy, slotPlayer } = ctx;
  const { hardwoodTex } = kit;

  // 中央终点区（古朴红木榫卯四方台 + 八角檀木螺钿骰盘）
  const darkRosewoodMat = mat(0x6e472d, 0.7);
  const chestnutWoodMat = new THREE.MeshStandardMaterial({
    map: hardwoodTex,
    color: 0xf7e6cf,
    roughness: 0.64,
  });
  const ebonyInlayMat = new THREE.MeshStandardMaterial({
    color: 0x4d2f1c,
    roughness: 0.58,
    metalness: 0.06,
  });
  const boxwoodStudMat = mat(0xdcc69e, 0.58);

  // 底层老红木台基
  addBox(scene, 0, 0, 3.88, 0.1, 3.88, 0x6e472d, 0.05);

  // 外圈花梨木框 + 内嵌乌木压线（传统中式棋盘榫卯框）
  const borderR = 1.83;
  [
    [0, borderR, 3.78, 0.11],
    [0, -borderR, 3.78, 0.11],
    [borderR, 0, 0.11, 3.78],
    [-borderR, 0, 0.11, 3.78],
  ].forEach(([x, z, w, d]) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.034, d), chestnutWoodMat);
    curb.position.set(x, 0.11, z);
    curb.receiveShadow = true;
    curb.castShadow = true;
    scene.add(curb);
  });
  [
    [0, 1.755, 3.55, 0.044],
    [0, -1.755, 3.55, 0.044],
    [1.755, 0, 0.044, 3.55],
    [-1.755, 0, 0.044, 3.55],
  ].forEach(([x, z, w, d]) => {
    const inlayBand = new THREE.Mesh(new THREE.BoxGeometry(w, 0.022, d), ebonyInlayMat);
    inlayBand.position.set(x, 0.118, z);
    inlayBand.receiveShadow = true;
    scene.add(inlayBand);
  });

  // 四隅榫卯木柱墩 + 黄杨木圆顶
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.052, 0.19), darkRosewoodMat);
      pier.position.set(1.82 * sx, 0.118, 1.82 * sz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      scene.add(pier);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.02, 0.145), ebonyInlayMat);
      cap.position.set(1.82 * sx, 0.15, 1.82 * sz);
      cap.castShadow = true;
      scene.add(cap);

      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), boxwoodStudMat);
      bead.scale.y = 0.82;
      bead.position.set(1.82 * sx, 0.178, 1.82 * sz);
      scene.add(bead);
    }
  }

  // 四方大漆木板终点扇区
  const buildGoalBay = (
    p0: Point2D,
    p1: Point2D,
    apex: Point2D,
    P: PlayerConfig | null | undefined,
  ) => {
    const v0 = new THREE.Vector3(p0[0], 0.112, p0[1]);
    const v1 = new THREE.Vector3(p1[0], 0.112, p1[1]);
    const v2 = new THREE.Vector3(apex[0], 0.112, apex[1]);
    const crossY = (v1.x - v0.x) * (v2.z - v0.z) - (v1.z - v0.z) * (v2.x - v0.x);
    const positions =
      crossY < 0
        ? new Float32Array([v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z])
        : new Float32Array([v0.x, v0.y, v0.z, v2.x, v2.y, v2.z, v1.x, v1.y, v1.z]);
    const uvs =
      crossY < 0
        ? new Float32Array([0, 0, 1, 0, 0.5, 1])
        : new Float32Array([0, 0, 0.5, 1, 1, 0]);
    const normals = new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

    const tex = createGoalTriangleTexture(P ? P.color : null, P?.key === 'yier', anisotropy);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: P?.key === 'yier' || !P ? 0.66 : 0.58,
      }),
    );
    tagPlayerBoardMaterial(mesh.material,P,'goal');
    mesh.receiveShadow = true;
    scene.add(mesh);
  };

  buildGoalBay([-1.75, -1.75], [-1.75, 1.75], [0, 0], slotPlayer(0));
  buildGoalBay([1.75, -1.75], [1.75, 1.75], [0, 0], slotPlayer(2));
  buildGoalBay([-1.75, 1.75], [1.75, 1.75], [0, 0], slotPlayer(3));
  buildGoalBay([-1.75, -1.75], [1.75, -1.75], [0, 0], slotPlayer(1));

  // 四条对角乌木镶花梨分界梁
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + Math.PI / 4;
    const rIn = 0.68;
    const rOut = 2.46;
    const midR = (rIn + rOut) * 0.5;
    const len = rOut - rIn;

    const woodRib = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, len), ebonyInlayMat);
    woodRib.position.set(Math.cos(a) * midR, 0.114, Math.sin(a) * midR);
    woodRib.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    woodRib.receiveShadow = true;
    scene.add(woodRib);

    const ridgeRib = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, len - 0.04), chestnutWoodMat);
    ridgeRib.position.set(Math.cos(a) * midR, 0.117, Math.sin(a) * midR);
    ridgeRib.rotation.y = woodRib.rotation.y;
    scene.add(ridgeRib);
  }

  // 终点归位红木莲印垫座（顶面与 y=0.120 严丝合缝）
  players.forEach((P) => {
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.35, 0.014, 8),
      darkRosewoodMat,
    );
    baseDisc.rotation.y = Math.PI / 8;
    baseDisc.position.set(P.final[0], 0.113, P.final[1]);
    baseDisc.receiveShadow = true;
    scene.add(baseDisc);

    const sealRing = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.28, 24),
      new THREE.MeshStandardMaterial({
        color: P.key === 'yier' ? 0x5e3b24 : lineOf(P),
        roughness: 0.48,
        metalness: 0.08,
      }),
    );
    sealRing.rotation.x = -Math.PI / 2;
    tagPlayerBoardMaterial(sealRing.material,P,'final-line');
    sealRing.position.set(P.final[0], 0.1208, P.final[1]);
    scene.add(sealRing);

    const innerWoodRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.215, 24), boxwoodStudMat);
    innerWoodRing.rotation.x = -Math.PI / 2;
    innerWoodRing.position.set(P.final[0], 0.1206, P.final[1]);
    scene.add(innerWoodRing);
  });

  // 中央八角檀木螺钿骰盘（三层红木束腰底座 + 螺钿木纹盘面，顶面高度 y = 0.250）
  const altarGroup = new THREE.Group();
  const altarTier1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.7, 0.052, 8),
    darkRosewoodMat,
  );
  altarTier1.rotation.y = Math.PI / 8;
  altarTier1.position.y = 0.136;
  altarTier1.castShadow = true;
  altarTier1.receiveShadow = true;
  altarGroup.add(altarTier1);

  const altarCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.57, 0.58, 0.014, 8),
    chestnutWoodMat,
  );
  altarCollar.rotation.y = Math.PI / 8;
  altarCollar.position.y = 0.166;
  altarGroup.add(altarCollar);

  const altarWaist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.56, 0.036, 8),
    ebonyInlayMat,
  );
  altarWaist.rotation.y = Math.PI / 8;
  altarWaist.position.y = 0.183;
  altarWaist.castShadow = true;
  altarGroup.add(altarWaist);

  const altarTopWood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.59, 0.56, 0.046, 8),
    chestnutWoodMat,
  );
  altarTopWood.rotation.y = Math.PI / 8;
  altarTopWood.position.y = 0.223;
  altarTopWood.castShadow = true;
  altarTopWood.receiveShadow = true;
  altarGroup.add(altarTopWood);

  const altarPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.49, 0.5, 0.008, 36),
    new THREE.MeshStandardMaterial({
      map: createDiceAltarTexture(anisotropy),
      roughness: 0.56,
      metalness: 0.06,
    }),
  );
  altarPlate.position.y = 0.246;
  altarPlate.receiveShadow = true;
  altarGroup.add(altarPlate);

  // 八角木雕小望柱桩钉（位于骰子旋转包络半径之外）
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.032, 0.018, 8),
      darkRosewoodMat,
    );
    post.position.set(Math.cos(a) * 0.535, 0.252, Math.sin(a) * 0.535);
    altarGroup.add(post);

    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), boxwoodStudMat);
    stud.scale.y = 0.72;
    stud.position.set(Math.cos(a) * 0.535, 0.264, Math.sin(a) * 0.535);
    altarGroup.add(stud);
  }
  scene.add(altarGroup);
}

export function buildBoardNightStrips(
  ctx: WorldBuildContext,
): NonNullable<WorldRefs['boardNightStrips']> {
  const { scene } = ctx;

  // 夜晚棋盘与庭院隐藏式暖光灯带（零点光源，仅夜晚亮起，合并为 2 个 Draw Call）
  const stripGlowCanvas = document.createElement('canvas');
  stripGlowCanvas.width = 16;
  stripGlowCanvas.height = 64;
  const sgc = stripGlowCanvas.getContext('2d')!;
  const sgLin = sgc.createLinearGradient(0, 0, 0, 64);
  sgLin.addColorStop(0, 'rgba(255, 190, 60, 0)');
  sgLin.addColorStop(0.28, 'rgba(255, 198, 72, 0.34)');
  sgLin.addColorStop(0.5, 'rgba(255, 212, 108, 0.82)');
  sgLin.addColorStop(0.72, 'rgba(255, 198, 72, 0.34)');
  sgLin.addColorStop(1, 'rgba(255, 190, 60, 0)');
  sgc.fillStyle = sgLin;
  sgc.fillRect(0, 0, 16, 64);
  const stripGlowTex = new THREE.CanvasTexture(stripGlowCanvas);
  stripGlowTex.wrapS = THREE.ClampToEdgeWrapping;
  stripGlowTex.wrapT = THREE.ClampToEdgeWrapping;

  const stripCoreGeos: THREE.BufferGeometry[] = [];
  const stripGlowGeos: THREE.BufferGeometry[] = [];
  const addBoardStripSeg = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    yCore = 0.086,
    yGlow = 0.0825,
    coreThick = 0.022,
    glowWidth = 0.44,
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.05) return;
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const ang = Math.atan2(z2 - z1, x2 - x1);

    const cg = new THREE.BoxGeometry(len, 0.012, coreThick);
    cg.rotateY(-ang);
    cg.translate(mx, yCore, mz);
    stripCoreGeos.push(cg);

    const gg = new THREE.PlaneGeometry(len, glowWidth);
    gg.rotateX(-Math.PI / 2);
    gg.rotateY(-ang);
    gg.translate(mx, yGlow, mz);
    stripGlowGeos.push(gg);
  };

  // A. 中央终点台基四边隐藏灯带（避开四向终点航道入口）
  const centerEdge = 1.955;
  for (const s of [-1, 1]) {
    addBoardStripSeg(-centerEdge, s * centerEdge, -0.44, s * centerEdge, 0.086, 0.0825, 0.024, 0.48);
    addBoardStripSeg(0.44, s * centerEdge, centerEdge, s * centerEdge, 0.086, 0.0825, 0.024, 0.48);
    addBoardStripSeg(s * centerEdge, -centerEdge, s * centerEdge, -0.44, 0.086, 0.0825, 0.024, 0.48);
    addBoardStripSeg(s * centerEdge, 0.44, s * centerEdge, centerEdge, 0.086, 0.0825, 0.024, 0.48);
  }

  // B. 中央八角骰盘底座环绕暖光带
  for (let k = 0; k < 8; k++) {
    const a1 = k * (Math.PI / 4) + Math.PI / 8;
    const a2 = (k + 1) * (Math.PI / 4) + Math.PI / 8;
    const rAlt = 0.708;
    addBoardStripSeg(
      Math.sin(a1) * rAlt,
      Math.cos(a1) * rAlt,
      Math.sin(a2) * rAlt,
      Math.cos(a2) * rAlt,
      0.115,
      0.1135,
      0.018,
      0.34,
    );
  }

  // C. 四向终点航道两侧隐藏微光带（连接庭院与中央终点区）
  for (let q = 0; q < 4; q++) {
    const rad = (q * Math.PI) / 2;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const rotPt = (lx: number, lz: number): [number, number] => [
      lx * cosA - lz * sinA,
      lx * sinA + lz * cosA,
    ];
    for (const side of [-1, 1]) {
      const [sx1, sz1] = rotPt(-5.64, side * 0.425);
      const [sx2, sz2] = rotPt(-2.0, side * 0.425);
      addBoardStripSeg(sx1, sz1, sx2, sz2, 0.085, 0.082, 0.016, 0.30);
    }
  }

  // D. 四座玩家庭院青石围栏外沿隐藏灯带（自动避开大门通道）
  for (let j = 0; j < 4; j++) {
    const slot = SLOTS[j];
    const cx = slot.court[0];
    const cz = slot.court[1];
    const gx = slot.gate[0];
    const gz = slot.gate[1];
    const gateOpenSide =
      slot.gateAxis === 'z' ? (gz > cz ? 'bottom' : 'top') : gx > cx ? 'right' : 'left';
    const edgeOff = 1.982;
    const cSides = [
      { name: 'top', fixed: cz - edgeOff, horiz: true },
      { name: 'bottom', fixed: cz + edgeOff, horiz: true },
      { name: 'left', fixed: cx - edgeOff, horiz: false },
      { name: 'right', fixed: cx + edgeOff, horiz: false },
    ] as const;
    for (const cs of cSides) {
      const minE = (cs.horiz ? cx : cz) - edgeOff;
      const maxE = (cs.horiz ? cx : cz) + edgeOff;
      if (cs.name === gateOpenSide) {
        const doorC = cs.horiz ? gx : gz;
        if (cs.horiz) {
          addBoardStripSeg(minE, cs.fixed, doorC - 0.56, cs.fixed, 0.086, 0.0825, 0.022, 0.46);
          addBoardStripSeg(doorC + 0.56, cs.fixed, maxE, cs.fixed, 0.086, 0.0825, 0.022, 0.46);
        } else {
          addBoardStripSeg(cs.fixed, minE, cs.fixed, doorC - 0.56, 0.086, 0.0825, 0.022, 0.46);
          addBoardStripSeg(cs.fixed, doorC + 0.56, cs.fixed, maxE, 0.086, 0.0825, 0.022, 0.46);
        }
      } else {
        if (cs.horiz) {
          addBoardStripSeg(minE, cs.fixed, maxE, cs.fixed, 0.086, 0.0825, 0.022, 0.46);
        } else {
          addBoardStripSeg(cs.fixed, minE, cs.fixed, maxE, 0.086, 0.0825, 0.022, 0.46);
        }
      }
    }
  }

  const mergedStripCoreGeo = mergeGeometries(stripCoreGeos, false);
  const mergedStripGlowGeo = mergeGeometries(stripGlowGeos, false);
  stripCoreGeos.forEach((g) => g.dispose());
  stripGlowGeos.forEach((g) => g.dispose());

  const boardStripCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffc64a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const boardStripCoreMesh = new THREE.Mesh(mergedStripCoreGeo, boardStripCoreMat);
  boardStripCoreMesh.visible = false;
  scene.add(boardStripCoreMesh);

  const boardStripGlowMat = new THREE.MeshBasicMaterial({
    map: stripGlowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const boardStripGlowMesh = new THREE.Mesh(mergedStripGlowGeo, boardStripGlowMat);
  boardStripGlowMesh.visible = false;
  scene.add(boardStripGlowMesh);

  return {
    coreMesh: boardStripCoreMesh,
    coreMat: boardStripCoreMat,
    glowMesh: boardStripGlowMesh,
    glowMat: boardStripGlowMat,
  };
}
