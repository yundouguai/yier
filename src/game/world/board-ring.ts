import * as THREE from 'three';
import {
  FLIGHT_FROM,
  FLIGHT_STEP,
  NEUTRAL_CELL,
  PlayerConfig,
  Point2D,
  RING,
  RING_TILES,
  SLOTS,
  lineOf,
  ringColor,
} from '../constants';
import { makePlaneModel } from '../pieces';
import {
  createAncientTileTexture,
  createCellMedallionTexture,
  createCrossDangerTexture,
  createFlightTakeoffTexture,
  createHardwoodFrameTexture,
  createLandingPadTexture,
  createShopMedallionTexture,
} from '../textures';
import { batchStaticGroup, mat } from './shared';
import type { BoardTileKit, WorldBuildContext, WorldRefs } from './types';
import {tagPlayerBoardMaterial} from './player-board-skins';

export function buildBoardRingAndPaths(
  ctx: WorldBuildContext,
  trimGold: THREE.MeshStandardMaterial,
): {
  kit: BoardTileKit;
  shopRingIndices: number[];
  shopSignSways: NonNullable<WorldRefs['shopSignSways']>;
  flightHoverPlanes: NonNullable<WorldRefs['flightHoverPlanes']>;
  flightRouteLines: NonNullable<WorldRefs['flightRouteLines']>;
  planeMarks: THREE.Group[];
} {
  const { scene, players, anisotropy, slotPlayer, lanternMats } = ctx;

  /* ================= 4. 古朴红木漆面棋盘格子 ================= */
  const boardTileGroup = new THREE.Group();
  const hardwoodTex = createHardwoodFrameTexture(anisotropy);
  const tileCurbMat = new THREE.MeshStandardMaterial({
    map: hardwoodTex,
    color: 0xeedcc4,
    roughness: 0.72,
  });
  const slateTrimMat = new THREE.MeshStandardMaterial({
    color: 0x5b3a24,
    roughness: 0.62,
    metalness: 0.06,
  });
  const darkenToWoodHex = (hex: number, ratio: number) => {
    const r = Math.round(((hex >> 16) & 255) * (1 - ratio) + 206 * ratio);
    const g = Math.round(((hex >> 8) & 255) * (1 - ratio) + 174 * ratio);
    const b = Math.round((hex & 255) * (1 - ratio) + 134 * ratio);
    return (r << 16) | (g << 8) | b;
  };
  const tileTopMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const triTopMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const medallionMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const shopMedallionMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const shopRingIndices = players.map((P) => (P.start + 40) % 52);
  const shopRingSet = new Set(shopRingIndices);

  const getTileTopMat = (P: PlayerConfig | null | undefined) => {
    const key = P ? P.key : 'neutral';
    let m = tileTopMatCache.get(key);
    if (!m) {
      const tex = createAncientTileTexture(
        P ? P.color : NEUTRAL_CELL,
        !P,
        P?.key === 'yier',
        anisotropy,
      );
      m = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: P?.key === 'yier' || !P ? 0.66 : 0.58,
      });
      tileTopMatCache.set(key, m);
      tagPlayerBoardMaterial(m,P,'tile');
    }
    return m;
  };

  const getTriTopMat = (P: PlayerConfig | null | undefined) => {
    const key = P ? P.key : 'neutral';
    let m = triTopMatCache.get(key);
    if (!m) {
      const col = !P
        ? 0xb6906a
        : P.key === 'yier'
          ? 0xe5d6b8
          : darkenToWoodHex(P.color, 0.24);
      m = new THREE.MeshStandardMaterial({
        color: col,
        roughness: P?.key === 'yier' || !P ? 0.66 : 0.58,
      });
      triTopMatCache.set(key, m);
      tagPlayerBoardMaterial(m,P,'triangle');
    }
    return m;
  };

  const getMedallionMat = (P: PlayerConfig | null | undefined) => {
    const key = P ? P.key : 'neutral';
    let m = medallionMatCache.get(key);
    if (!m) {
      const tex = createCellMedallionTexture(
        P ? ringColor(P) : 0xc6c0b0,
        !P,
        P?.key === 'yier',
        anisotropy,
      );
      m = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      medallionMatCache.set(key, m);
      tagPlayerBoardMaterial(m,P,'medallion');
    }
    return m;
  };

  const getShopMedallionMat = (P: PlayerConfig) => {
    let m = shopMedallionMatCache.get(P.key);
    if (!m) {
      const tex = createShopMedallionTexture(ringColor(P), P.key === 'yier', anisotropy);
      m = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.42,
        metalness: 0.14,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      shopMedallionMatCache.set(P.key, m);
      tagPlayerBoardMaterial(m,P,'shop');
    }
    return m;
  };

  const rectTile = (
    x: number,
    z: number,
    w: number,
    d: number,
    P: PlayerConfig | null | undefined,
  ) => {
    // 外框青石底托 + 内嵌矿彩石砖
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), tileCurbMat);
    base.position.set(x, 0.05, z);
    base.receiveShadow = true;
    base.castShadow = true;
    boardTileGroup.add(base);

    const inlay = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.2, w - 0.065), 0.024, Math.max(0.2, d - 0.065)),
      getTileTopMat(P),
    );
    inlay.position.set(x, 0.108, z);
    inlay.receiveShadow = true;
    boardTileGroup.add(inlay);
    return inlay;
  };

  const makeTriShape = (pts: Point2D[]) => {
    let p = pts.map(([x, z]) => [x, -z] as Point2D);
    const area =
      (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) -
      (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (area < 0) p = [p[0], p[2], p[1]];
    const s = new THREE.Shape();
    s.moveTo(p[0][0], p[0][1]);
    s.lineTo(p[1][0], p[1][1]);
    s.lineTo(p[2][0], p[2][1]);
    s.closePath();
    return s;
  };

  const triTile = (
    ptsXZ: Point2D[],
    cx: number,
    cz: number,
    P: PlayerConfig | null | undefined,
  ) => {
    const outer = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeTriShape(ptsXZ), { depth: 0.1, bevelEnabled: false }),
      tileCurbMat,
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = 0;
    outer.receiveShadow = true;
    outer.castShadow = true;
    boardTileGroup.add(outer);

    // 略微向质心内缩形成倒角青石嵌面
    const insetPts = ptsXZ.map(([x, z]) => {
      const dx = x - cx;
      const dz = z - cz;
      const len = Math.hypot(dx, dz) || 1;
      return [x - (dx / len) * 0.045, z - (dz / len) * 0.045] as Point2D;
    });
    const inlay = new THREE.Mesh(
      new THREE.ExtrudeGeometry(makeTriShape(insetPts), {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.004,
        bevelSegments: 1,
      }),
      getTriTopMat(P),
    );
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = 0.1;
    inlay.receiveShadow = true;
    boardTileGroup.add(inlay);
    return inlay;
  };

  const cellDisc = (
    x: number,
    z: number,
    P: PlayerConfig | null | undefined,
    rOut = 0.31,
  ) => {
    const r = new THREE.Mesh(new THREE.CircleGeometry(rOut, 28), getMedallionMat(P));
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, 0.1215, z);
    r.receiveShadow = true;
    boardTileGroup.add(r);
  };

  // 商店格专属：迷你古风木质甜品宽招幌（大草莓小蛋糕图案）+ 挑灯小摊柱（立于格子外侧青石地，绝不穿帮）
  const shopSignSways: { pivot: THREE.Group; phase: number }[] = [];
  const shopBannerCanvas = document.createElement('canvas');
  shopBannerCanvas.width = 256;
  shopBannerCanvas.height = 224;
  const sbc = shopBannerCanvas.getContext('2d')!;
  // 暖奶油粉底 + 醒目草莓红双边画框，远景一眼识别甜品铺
  const bgGrad = sbc.createLinearGradient(0, 0, 0, 224);
  bgGrad.addColorStop(0, '#fff5f7');
  bgGrad.addColorStop(1, '#ffe4e6');
  sbc.fillStyle = bgGrad;
  sbc.fillRect(0, 0, 256, 224);

  sbc.strokeStyle = '#e11d48';
  sbc.lineWidth = 14;
  sbc.strokeRect(7, 7, 242, 210);
  sbc.strokeStyle = '#f59e0b';
  sbc.lineWidth = 4;
  sbc.strokeRect(20, 20, 216, 184);

  // 托盘底盘
  sbc.fillStyle = '#fbbf24';
  sbc.beginPath();
  sbc.ellipse(128, 184, 78, 14, 0, 0, Math.PI * 2);
  sbc.fill();

  // 大大的双层草莓奶油小蛋糕（占满画幅中心，去掉看不清的小字）
  // 底层海绵蛋糕 + 草莓果酱夹心 + 顶层蛋糕
  sbc.fillStyle = '#f5c27b';
  sbc.beginPath();
  sbc.roundRect(56, 112, 144, 68, 14);
  sbc.fill();
  sbc.fillStyle = '#fb7185';
  sbc.fillRect(58, 142, 140, 14);

  // 蓬松纯白波浪奶油顶
  sbc.fillStyle = '#ffffff';
  sbc.beginPath();
  sbc.roundRect(50, 96, 156, 28, 14);
  sbc.fill();
  for (let sc = 0; sc < 5; sc++) {
    sbc.beginPath();
    sbc.arc(68 + sc * 30, 122, 16, 0, Math.PI * 2);
    sbc.fill();
  }
  // 奶油边描线增强远景清晰度
  sbc.strokeStyle = '#fda4af';
  sbc.lineWidth = 3;
  sbc.strokeRect(56, 112, 144, 68);

  // 中央超大颗亮红草莓 + 翠绿果蒂 + 高光籽点
  sbc.fillStyle = '#ef233c';
  sbc.beginPath();
  sbc.moveTo(128, 42);
  sbc.bezierCurveTo(162, 42, 166, 86, 128, 108);
  sbc.bezierCurveTo(90, 86, 94, 42, 128, 42);
  sbc.fill();
  // 草莓高光与小籽
  sbc.fillStyle = '#ffe5ec';
  for (const [sx, sy] of [[116, 66], [136, 62], [126, 82], [112, 82], [142, 78]] as [number, number][]) {
    sbc.beginPath();
    sbc.arc(sx, sy, 3.2, 0, Math.PI * 2);
    sbc.fill();
  }
  // 翠绿草莓叶
  sbc.fillStyle = '#22c55e';
  sbc.beginPath();
  sbc.ellipse(115, 44, 14, 7, -0.35, 0, Math.PI * 2);
  sbc.fill();
  sbc.beginPath();
  sbc.ellipse(141, 44, 14, 7, 0.35, 0, Math.PI * 2);
  sbc.fill();
  sbc.beginPath();
  sbc.ellipse(128, 39, 9, 6, 0, 0, Math.PI * 2);
  sbc.fill();

  // 两侧点缀两颗小草莓球
  for (const cx of [78, 178]) {
    sbc.fillStyle = '#f43f5e';
    sbc.beginPath();
    sbc.arc(cx, 92, 12, 0, Math.PI * 2);
    sbc.fill();
    sbc.fillStyle = '#22c55e';
    sbc.beginPath();
    sbc.ellipse(cx, 80, 7, 3.5, 0, 0, Math.PI * 2);
    sbc.fill();
  }

  const shopBannerTex = new THREE.CanvasTexture(shopBannerCanvas);
  const shopBannerMat = new THREE.MeshStandardMaterial({
    map: shopBannerTex,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });
  const shopPostWoodMat = mat(0x5b3520, 0.72);
  const shopPostRoofMat = mat(0x3b454f, 0.55);
  const shopPostStoneMat = mat(0x9ca3af, 0.85);
  const shopMiniLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff7b29,
    emissiveIntensity: 0.85,
    roughness: 0.32,
  });
  lanternMats.push(shopMiniLanternMat);

  const buildShopSignPost = (cx: number, cz: number, idx: number) => {
    const outX = Math.abs(cx) > Math.abs(cz) ? Math.sign(cx) : 0;
    const outZ = Math.abs(cz) >= Math.abs(cx) ? Math.sign(cz) : 0;
    // 左右两边的招牌额外朝斜前微偏 30°，避免在主俯视角下侧成一条细边
    const isLeftRight = Math.abs(cx) > Math.abs(cz);
    const baseYaw = Math.atan2(-outX, -outZ) + Math.PI / 2;
    const yaw = isLeftRight ? baseYaw + (outX > 0 ? -0.52 : 0.52) : baseYaw;
    // 立柱沿挑杆反方向偏左 0.42 站在商店格左缘，让宽招幌与灯笼正好居中对应商店格
    const shiftLeft = -0.42;
    const px = cx + outX * 0.82 + Math.sin(baseYaw) * shiftLeft;
    const pz = cz + outZ * 0.82 + Math.cos(baseYaw) * shiftLeft;

    const grp = new THREE.Group();
    grp.position.set(px, 0.08, pz);
    grp.rotation.y = yaw;
    grp.scale.setScalar(1.36);

    // 青石柱础
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.19), shopPostStoneMat);
    plinth.position.y = 0.0275;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    grp.add(plinth);

    // 红木雕柱
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.072, 1.02, 0.072), shopPostWoodMat);
    pole.position.y = 0.54;
    pole.castShadow = true;
    pole.receiveShadow = true;
    grp.add(pole);

    // 柱顶迷你灰瓦小帽 + 金珠顶
    const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.1, 4), shopPostRoofMat);
    roofCap.rotation.y = Math.PI / 4;
    roofCap.position.y = 1.09;
    roofCap.castShadow = true;
    grp.add(roofCap);

    const roofFinial = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), trimGold);
    roofFinial.position.y = 1.15;
    grp.add(roofFinial);

    // 加长挑杆 + 榫卯斜撑
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.62), shopPostWoodMat);
    arm.position.set(0, 0.94, 0.29);
    arm.castShadow = true;
    grp.add(arm);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.24), shopPostWoodMat);
    brace.position.set(0, 0.845, 0.105);
    brace.rotation.x = -Math.PI / 4;
    grp.add(brace);

    // 宽版大草莓蛋糕招幌 + 末端暖灯笼（整体随微风轻摆）
    const swayPivot = new THREE.Group();
    swayPivot.position.set(0, 0.92, 0.27);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.44, 8), trimGold);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, -0.025, 0);
    swayPivot.add(bar);

    // 宽幅大招幌（0.40 宽 × 0.35 高），远景清晰看到大草莓蛋糕
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.35, 0.40), shopBannerMat);
    banner.position.set(0, -0.205, 0);
    banner.castShadow = true;
    swayPivot.add(banner);

    const bottomBar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.43, 8), trimGold);
    bottomBar.rotation.x = Math.PI / 2;
    bottomBar.position.set(0, -0.388, 0);
    swayPivot.add(bottomBar);

    // 挑杆末端暖黄小灯笼（放大更醒目，夜晚自动发光）
    const lantCord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.10, 4), trimGold);
    lantCord.position.set(0, -0.05, 0.295);
    swayPivot.add(lantCord);

    const lantBody = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 9), shopMiniLanternMat);
    lantBody.scale.set(1, 0.88, 1);
    lantBody.position.set(0, -0.145, 0.295);
    swayPivot.add(lantBody);

    for (const ly of [-0.088, -0.202]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 8), trimGold);
      cap.position.set(0, ly, 0.295);
      swayPivot.add(cap);
    }
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.058, 6), trimGold);
    tassel.position.set(0, -0.242, 0.295);
    swayPivot.add(tassel);

    grp.add(swayPivot);
    scene.add(grp);
    shopSignSways.push({ pivot: swayPivot, phase: idx * 1.4 });
  };

  RING_TILES.forEach((t, i) => {
    const P = slotPlayer(i % 4);
    const isShopTile = !!P && shopRingSet.has(i);
    if (t.kind === 'rect') {
      rectTile(t.x, t.z, t.w, t.d, P);
      if (isShopTile && P) {
        const shopDisc = new THREE.Mesh(new THREE.CircleGeometry(0.365, 32), getShopMedallionMat(P));
        shopDisc.rotation.x = -Math.PI / 2;
        shopDisc.rotation.z = -Math.floor(i / 13) * (Math.PI / 2);
        shopDisc.position.set(t.cx, 0.1225, t.cz);
        shopDisc.receiveShadow = true;
        scene.add(shopDisc);

        const goldRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.372, 0.014, 8, 32),
          new THREE.MeshStandardMaterial({
            color: 0xf4c44e,
            emissive: 0xd99b26,
            emissiveIntensity: 0.25,
            roughness: 0.32,
            metalness: 0.55,
          }),
        );
        goldRim.rotation.x = -Math.PI / 2;
        goldRim.position.set(t.cx, 0.123, t.cz);
        scene.add(goldRim);
        buildShopSignPost(t.cx, t.cz, i);
      } else {
        cellDisc(t.cx, t.cz, P, 0.31);
      }
    } else {
      triTile(t.pts, t.cx, t.cz, P);
      cellDisc(t.cx, t.cz, P, 0.245);
    }
    if (i % 13 === 0 && P) {
      // 终点航道拐弯点：使用平贴格面的 90° 圆弧拐弯箭头（从上一格方向弯折指向终点走廊首格）
      const hc = SLOTS[i / 13].home[0];
      const prevTile = RING_TILES[(i + 51) % 52];
      // uVec: 指向来路方向 (prevTile)，vVec: 指向终点走廊入口 (hc)
      const uLen = Math.hypot(prevTile.cx - t.cx, prevTile.cz - t.cz) || 1;
      const uVecX = (prevTile.cx - t.cx) / uLen;
      const uVecZ = (prevTile.cz - t.cz) / uLen;
      const vLen = Math.hypot(hc[0] - t.cx, hc[1] - t.cz) || 1;
      const vVecX = (hc[0] - t.cx) / vLen;
      const vVecZ = (hc[1] - t.cz) / vLen;

      // 在 (u, v) 局部平面构建 90° 圆角弯折箭头轮廓，再映射到世界 (X, -Z) 平面
      const toShapeXY = (u: number, v: number): [number, number] => {
        const wx = u * uVecX + v * vVecX;
        const wz = u * uVecZ + v * vVecZ;
        return [wx, -wz];
      };

      const pts2d: [number, number][] = [];
      // 箭尾底边与外侧直段 (来自 u 正方向)
      pts2d.push(toShapeXY(0.165, -0.008));
      pts2d.push(toShapeXY(0.165, -0.076));
      pts2d.push(toShapeXY(0.036, -0.076));

      // 外侧 90° 圆弧弯折 (围绕圆心 (0.036, 0.036)，半径 0.112)
      const arcSteps = 12;
      for (let k = 1; k <= arcSteps; k++) {
        const ang = -Math.PI / 2 - (k / arcSteps) * (Math.PI / 2);
        const u = 0.036 + Math.cos(ang) * 0.112;
        const v = 0.036 + Math.sin(ang) * 0.112;
        pts2d.push(toShapeXY(u, v));
      }

      // 箭头左侧外翼 -> 箭头尖端 (指向 +v 终点航道) -> 箭头右侧内翼
      pts2d.push(toShapeXY(-0.076, 0.052));
      pts2d.push(toShapeXY(-0.132, 0.052));
      pts2d.push(toShapeXY(-0.042, 0.195));
      pts2d.push(toShapeXY(0.048, 0.052));
      pts2d.push(toShapeXY(-0.008, 0.052));

      // 内侧 90° 圆弧弯折 (围绕圆心 (0.036, 0.036)，半径 0.044)
      for (let k = 0; k <= arcSteps; k++) {
        const ang = -Math.PI + (k / arcSteps) * (Math.PI / 2);
        const u = 0.036 + Math.cos(ang) * 0.044;
        const v = 0.036 + Math.sin(ang) * 0.044;
        pts2d.push(toShapeXY(u, v));
      }

      const turnShape = new THREE.Shape();
      turnShape.moveTo(pts2d[0][0], pts2d[0][1]);
      for (let k = 1; k < pts2d.length; k++) {
        turnShape.lineTo(pts2d[k][0], pts2d[k][1]);
      }
      turnShape.closePath();

      const turnGeo = new THREE.ExtrudeGeometry(turnShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 2,
      });
      turnGeo.rotateX(-Math.PI / 2);

      const turnArrowMesh = new THREE.Mesh(
        turnGeo,
        new THREE.MeshStandardMaterial({
          color: lineOf(P),
          roughness: 0.36,
          metalness: 0.12,
        }),
      );
      turnArrowMesh.position.set(t.cx, 0.123, t.cz);
      tagPlayerBoardMaterial(turnArrowMesh.material,P,'line');
      turnArrowMesh.castShadow = true;
      turnArrowMesh.receiveShadow = true;
      scene.add(turnArrowMesh);
    }
  });

  const planeMarks: THREE.Group[] = [];
  const flightHoverPlanes: NonNullable<WorldRefs['flightHoverPlanes']> = [];
  const flightRouteLines: NonNullable<WorldRefs['flightRouteLines']> = [];
  players.forEach((P, pIdx) => {
    const a = RING[(P.start + 2 + FLIGHT_FROM) % 52];
    const b = RING[(P.start + 2 + FLIGHT_FROM + FLIGHT_STEP) % 52];
    const s = new THREE.Vector3(a[0], 0.15, a[1]);
    const e = new THREE.Vector3(b[0], 0.15, b[1]);
    const mid = s.clone().lerp(e, 0.5);
    mid.y = 1.15;
    const lineMat = new THREE.LineDashedMaterial({
      color: lineOf(P),
      dashSize: 0.3,
      gapSize: 0.18,
      transparent: true,
      opacity: 0.95,
    });
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        new THREE.QuadraticBezierCurve3(s, mid, e).getPoints(36),
      ),
      lineMat,
    );
    line.computeLineDistances();
    tagPlayerBoardMaterial(lineMat,P,'line');
    scene.add(line);
    flightRouteLines.push({ line, mat: lineMat, baseColor: lineOf(P) });

    const fyaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const takeoffPadGroup = new THREE.Group();
    const takeoffTop = new THREE.Mesh(
      new THREE.CircleGeometry(0.225, 32),
      new THREE.MeshStandardMaterial({
        map: createFlightTakeoffTexture(P, anisotropy),
        roughness: 0.48,
      }),
    );
    takeoffTop.rotation.x = -Math.PI / 2;
    takeoffTop.rotation.z = fyaw + Math.PI;
    takeoffTop.position.set(a[0], 0.124, a[1]);
    takeoffTop.receiveShadow = true;
    tagPlayerBoardMaterial(takeoffTop.material,P,'flight-top');
    takeoffPadGroup.add(takeoffTop);

    const takeoffRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.228, 0.012, 8, 32),
      new THREE.MeshStandardMaterial({
        color: lineOf(P),
        roughness: 0.42,
        metalness: 0.15,
      }),
    );
    takeoffRim.rotation.x = -Math.PI / 2;
    takeoffRim.position.set(a[0], 0.125, a[1]);
    takeoffPadGroup.add(takeoffRim);
    tagPlayerBoardMaterial(takeoffRim.material,P,'line');
    scene.add(takeoffPadGroup);

    // 飞机起飞格心悬浮 3D 迷你小飞机（空置时沿航线方向悬停轻晃转桨，有小熊落入时平滑缩小让位零穿帮）
    const hoverRingIdx = (P.start + 2 + FLIGHT_FROM) % 52;
    const hoverWrap = new THREE.Group();
    hoverWrap.position.set(a[0], 0.50, a[1]);
    hoverWrap.rotation.y = fyaw;
    const miniPlane = makePlaneModel(lineOf(P), P.colorLight, anisotropy, true);
    miniPlane.traverse(object=>{
      if(!(object instanceof THREE.Mesh))return;
      for(const material of Array.isArray(object.material)?object.material:[object.material]){
        if(!(material instanceof THREE.MeshStandardMaterial))continue;
        const color=material.color.getHex();
        if(color===lineOf(P))tagPlayerBoardMaterial(material,P,'line');
        else if(color===P.colorLight)tagPlayerBoardMaterial(material,P,'body-light');
        else if(color===P.color)tagPlayerBoardMaterial(material,P,'body-color');
      }
    });
    miniPlane.scale.setScalar(0.48);
    miniPlane.rotation.x = -0.15;
    hoverWrap.add(miniPlane);
    scene.add(hoverWrap);

    const hoverAuraMat = new THREE.MeshBasicMaterial({
      color: lineOf(P),
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const hoverAura = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 28), hoverAuraMat);
    tagPlayerBoardMaterial(hoverAuraMat,P,'line');
    hoverAura.rotation.x = -Math.PI / 2;
    hoverAura.position.set(a[0], 0.128, a[1]);
    scene.add(hoverAura);

    flightHoverPlanes.push({
      group: hoverWrap,
      model: miniPlane,
      ringMat: hoverAuraMat,
      ringIdx: hoverRingIdx,
      baseY: 0.50,
      phase: pIdx * 1.55,
      curScale: 1,
    });

    // 飞机航线落点：使用停机坪「P」字圆盘标识替代原先的八面体三角堆
    const pPadTop = new THREE.Mesh(
      new THREE.CircleGeometry(0.225, 32),
      new THREE.MeshStandardMaterial({
        map: createLandingPadTexture(P, anisotropy),
        roughness: 0.48,
      }),
    );
    pPadTop.rotation.x = -Math.PI / 2;
    pPadTop.position.set(b[0], 0.124, b[1]);
    pPadTop.receiveShadow = true;
    tagPlayerBoardMaterial(pPadTop.material,P,'landing');
    scene.add(pPadTop);

    const pPadRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.228, 0.012, 8, 32),
      new THREE.MeshStandardMaterial({
        color: lineOf(P),
        roughness: 0.42,
        metalness: 0.15,
      }),
    );
    pPadRim.rotation.x = -Math.PI / 2;
    tagPlayerBoardMaterial(pPadRim.material,P,'line');
    pPadRim.position.set(b[0], 0.125, b[1]);
    scene.add(pPadRim);
  });

  const crossDangerLightMat = new THREE.MeshStandardMaterial({
    map: createCrossDangerTexture(false, anisotropy),
    transparent: true,
    depthWrite: false,
    roughness: 0.72,
  });
  const crossDangerYierMat = new THREE.MeshStandardMaterial({
    map: createCrossDangerTexture(true, anisotropy),
    transparent: true,
    depthWrite: false,
    roughness: 0.72,
  });

  players.forEach((P) => {
    const hasOppFlight = players.some((op) => op.slotId === (P.slotId + 2) % 4);
    P.home.forEach((c, idx) => {
      rectTile(c[0], c[1], 0.72, 0.72, P);
      cellDisc(c[0], c[1], P, 0.255);
      // 终点通道第 4 格（pos 54 / 终点前第 2 格）：对家航线穿过点，绘与圆圈同色的纯线条警示标
      if (idx === 3 && hasOppFlight) {
        const dangerMark = new THREE.Mesh(
          new THREE.CircleGeometry(0.225, 32),
          P.key === 'yier' ? crossDangerYierMat : crossDangerLightMat,
        );
        dangerMark.rotation.x = -Math.PI / 2;
        dangerMark.rotation.z = -(Math.PI / 2) * (P.slotId + 1);
        Object.assign(dangerMark.userData,{playerSlot:P.slotId,playerStyle:'danger'});
        dangerMark.position.set(c[0], 0.1235, c[1]);
        dangerMark.receiveShadow = true;
        scene.add(dangerMark);
      }
    });
  });

  batchStaticGroup(boardTileGroup);
  scene.add(boardTileGroup);

  return {
    kit: {
      hardwoodTex,
      tileCurbMat,
      slateTrimMat,
      darkenToWoodHex,
      getTileTopMat,
    },
    shopRingIndices,
    shopSignSways,
    flightHoverPlanes,
    flightRouteLines,
    planeMarks,
  };
}
