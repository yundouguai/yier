import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHARS, PlayerConfig } from '../constants';
import { buildPlaneMesh } from '../pieces';
import { RideToyCakeEatRig } from './types';

export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

export function mat(c: number, r = 0.62): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: c, roughness: r });
}

export function addBox(
  scene: THREE.Scene,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  y: number,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

export function batchStaticGroup(group: THREE.Object3D, shadowMaxRadius?: number): void {
  group.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    { mat: THREE.Material; castShadow: boolean; receiveShadow: boolean; geos: THREE.BufferGeometry[] }
  >();
  const toRemove: THREE.Mesh[] = [];
  const tmpPos = new THREE.Vector3();
  const skipSubtree = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== group) {
      if (cur.userData.dynamic) return true;
      cur = cur.parent;
    }
    return false;
  };
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
    if (skipSubtree(obj)) return;
    if (Array.isArray(obj.material)) return;
    const m = obj.material;
    if (!m) return;
    let cast = obj.castShadow;
    if (cast && shadowMaxRadius !== undefined) {
      obj.getWorldPosition(tmpPos);
      if (Math.hypot(tmpPos.x, tmpPos.z) > shadowMaxRadius) cast = false;
    }
    const recv = obj.receiveShadow;
    const key = `${m.uuid}|${cast ? 1 : 0}|${recv ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) {
      b = { mat: m, castShadow: cast, receiveShadow: recv, geos: [] };
      buckets.set(key, b);
    }
    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    b.geos.push(g);
    toRemove.push(obj);
  });
  toRemove.forEach((m) => m.parent?.remove(m));
  buckets.forEach((b) => {
    if (b.geos.length === 0) return;
    const allHaveUv = b.geos.every((g) => !!g.getAttribute('uv'));
    if (!allHaveUv) {
      b.geos.forEach((g) => g.deleteAttribute('uv'));
    }
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = b.receiveShadow;
    group.add(mesh);
  });
}

export function makeRockerBase(color: number): THREE.Mesh {
  const W = 0.58;
  const H = 0.068;
  const L = 0.9;
  const geo = new THREE.BoxGeometry(W, H, L, 18, 4, 32);
  const pos = geo.attributes.position;
  const hx = W / 2;
  const hz = L / 2;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const u = x / hx;
    const v = z / hz;
    const norm = Math.pow(Math.pow(Math.abs(u), 5) + Math.pow(Math.abs(v), 5), 0.2);
    if (norm > 1) {
      x /= norm;
      z /= norm;
    }
    const edge = Math.min(norm, 1);
    if (edge > 0.76) {
      const k = (edge - 0.76) / 0.24;
      y *= Math.sqrt(Math.max(0.14, 1 - 0.84 * k * k));
    }
    pos.setXYZ(i, x, y + H / 2 + 0.115 * Math.pow(z / hz, 2), z);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.42 }));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildToyRider(P: PlayerConfig): {
  riderPivot: THREE.Group;
  headPivot: THREE.Group;
  restArmGroup: THREE.Group | null;
  eatArmPivot: THREE.Group | null;
  cakeGroup: THREE.Group | null;
  cakeSlice1: THREE.Group | null;
  cakeSlice2: THREE.Group | null;
  mouthClosed: THREE.Mesh | null;
  mouthOpen: THREE.Group | null;
  jawPivot: THREE.Group | null;
  blushMeshes: RideToyCakeEatRig['blushMeshes'];
  normalEyes: RideToyCakeEatRig['normalEyes'];
  happyEyes: RideToyCakeEatRig['happyEyes'];
} {
  const riderPivot = new THREE.Group();
  riderPivot.position.set(0, 0.26, -0.05);
  const panda = P.species === 'panda';
  const M = (c: number, r = 0.52) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const furCol = P.key === 'yier' ? 0xf6f4ef : P.key === 'bubu' ? 0x9e6839 : P.body;
  const darkCol = panda ? (P.key === 'yier' ? 0x2a1d17 : P.ear) : 0x2a1a14;
  const furM = M(furCol, 0.58);
  const darkM = M(darkCol, 0.42);
  const legM = M(panda ? darkCol : furCol, 0.58);

  const raw = [
    [0.15, 0.19],
    [0.175, 0.196],
    [0.196, 0.212],
    [0.218, 0.232],
    [0.233, 0.258],
    [0.243, 0.288],
    [0.245, 0.32],
    [0.24, 0.4],
    [0.228, 0.5],
    [0.19, 0.585],
    [0.14, 0.63],
    [0.08, 0.665],
    [0.035, 0.68],
    [0, 0.683],
  ].map((p) => new THREE.Vector2(p[0], p[1]));

  const pts = new THREE.SplineCurve(raw)
    .getPoints(48)
    .map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const headGeo = new THREE.LatheGeometry(pts, 72, Math.PI, Math.PI * 2);
  const pos = headGeo.attributes.position;
  const vv = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    vv.fromBufferAttribute(pos, i);
    const r = Math.sqrt(vv.x * vv.x + vv.z * vv.z) || 1;
    const f = vv.z / r;
    const band =
      THREE.MathUtils.smoothstep(vv.y, 0.215, 0.24) *
      (1 - THREE.MathUtils.smoothstep(vv.y, 0.285, 0.315));
    const bx = 0.98 + 0.02 * band;
    const bzBand = 1.028 + 0.022 * f;
    const bz = 1 + (bzBand - 1) * band;
    pos.setXYZ(i, vv.x * 1.12 * bx, 0.19 + (vv.y - 0.19) * 0.87, vv.z * 0.95 * bz);
  }
  headGeo.computeVertexNormals();

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.25, 0);
  const headWrap = new THREE.Group();
  headWrap.position.set(0, -0.2, 0);
  headWrap.scale.setScalar(1.16);
  headPivot.add(headWrap);
  const head = new THREE.Mesh(headGeo, furM);
  head.castShadow = true;
  head.receiveShadow = true;
  headWrap.add(head);

  const spl = new THREE.SplineCurve(raw).getPoints(360);
  const radiusAt = (y: number) => {
    for (let i = 0; i < spl.length - 1; i++) {
      if (
        (spl[i].y <= y && y <= spl[i + 1].y) ||
        (spl[i].y >= y && y >= spl[i + 1].y)
      ) {
        const k = (y - spl[i].y) / (spl[i + 1].y - spl[i].y || 1e-6);
        return spl[i].x + (spl[i + 1].x - spl[i].x) * k;
      }
    }
    return 0;
  };
  const surfPt = (ang: number, hy: number, embed: number) => {
    const py = 0.19 + (hy - 0.19) / 0.87;
    const r = radiusAt(py);
    const f = Math.cos(ang);
    const band =
      THREE.MathUtils.smoothstep(py, 0.215, 0.24) *
      (1 - THREE.MathUtils.smoothstep(py, 0.285, 0.315));
    const bzBand = 1.028 + 0.022 * f;
    const bz = 1 + (bzBand - 1) * band;
    const Rx = r * 1.12 * (0.98 + 0.02 * band);
    const Rz = r * 0.95 * bz;
    return {
      x: Rx * Math.sin(ang) * (1 - embed / Rx),
      z: Rz * Math.cos(ang) * (1 - embed / Rz),
    };
  };

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 18, 14),
      panda ? darkM : furM,
    );
    ear.scale.set(1.06, 0.96, 0.78);
    ear.position.set((panda ? 0.172 : 0.158) * s, panda ? 0.568 : 0.578, -0.01);
    ear.rotation.z = -s * (panda ? 0.42 : 0.35);
    headWrap.add(ear);
    if (!panda) {
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), darkM);
      inner.scale.set(1, 0.92, 0.45);
      inner.position.set(0, -0.002, 0.039);
      ear.add(inner);
    }
  }
  const normalEyes: THREE.Mesh[] = [];
  const happyEyes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const th = 0.385 * s;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.023, 18, 14), darkM);
    eye.scale.set(1, 1, 0.45);
    const ep = surfPt(th, 0.322, 0.002);
    eye.position.set(ep.x, 0.322, ep.z);
    eye.rotation.y = th;
    headWrap.add(eye);
    normalEyes.push(eye);

    if (panda) {
      const hPts = [
        new THREE.Vector3(surfPt(th - 0.11, 0.315, -0.002).x, 0.315, surfPt(th - 0.11, 0.315, -0.002).z),
        new THREE.Vector3(surfPt(th, 0.338, -0.0025).x, 0.338, surfPt(th, 0.338, -0.0025).z),
        new THREE.Vector3(surfPt(th + 0.11, 0.315, -0.002).x, 0.315, surfPt(th + 0.11, 0.315, -0.002).z),
      ];
      const hEye = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), 16, 0.0055, 8, false),
        darkM,
      );
      hEye.visible = false;
      headWrap.add(hEye);
      happyEyes.push(hEye);
    }
  }
  const blushCol = panda
    ? P.key === 'yier'
      ? 0xf2937e
      : P.blush
    : P.key === 'bubu'
      ? 0xeab832
      : P.blush;
  const blushM = M(blushCol, 0.72);
  const blushMeshes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const tb = 0.63 * s;
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.048, 20, 14), blushM);
    blush.scale.set(1.04, 1.0, 0.24);
    const bp = surfPt(tb, 0.258, 0.004);
    blush.position.set(bp.x, 0.258, bp.z);
    blush.rotation.y = tb;
    blush.rotation.x = (surfPt(tb, 0.3, 0).z - surfPt(tb, 0.22, 0).z) / 0.08;
    headWrap.add(blush);
    blushMeshes.push(blush);
  }
  let mouthClosed: THREE.Mesh | null = null;
  let mouthOpen: THREE.Group | null = null;
  if (panda) {
    const mz = surfPt(0, 0.308, 0).z;
    // 常态 ω 小嘴
    const wPts = [
      new THREE.Vector3(-0.024, 0.314, surfPt(-0.06, 0.314, 0).z + 0.003),
      new THREE.Vector3(-0.011, 0.305, surfPt(-0.03, 0.305, 0).z + 0.003),
      new THREE.Vector3(0, 0.313, surfPt(0, 0.313, 0).z + 0.003),
      new THREE.Vector3(0.011, 0.305, surfPt(0.03, 0.305, 0).z + 0.003),
      new THREE.Vector3(0.024, 0.314, surfPt(0.06, 0.314, 0).z + 0.003),
    ];
    mouthClosed = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wPts), 18, 0.005, 8, false),
      darkM,
    );
    headWrap.add(mouthClosed);

    // 3D 张嘴立体口腔结构（深色立体口腔内壁 + 上唇轮廓 + 可活动下颌 + 3D 舌头）
    mouthOpen = new THREE.Group();
    mouthOpen.position.set(0, 0.306, mz + 0.002);

    const cavityMat = M(0x22100b, 0.85);
    const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.032, 18, 14), cavityMat);
    cavity.scale.set(1.02, 1.18, 0.68);
    cavity.position.set(0, -0.004, -0.004);
    mouthOpen.add(cavity);

    const upperLip = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.007, 10, 24, Math.PI),
      darkM,
    );
    upperLip.scale.set(1.04, 0.88, 0.9);
    upperLip.position.set(0, 0.006, 0.004);
    mouthOpen.add(upperLip);

    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.004, -0.008);

    const lowerRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.0072, 10, 24, Math.PI),
      darkM,
    );
    lowerRim.rotation.z = Math.PI;
    lowerRim.scale.set(1.02, 1.12, 0.95);
    lowerRim.position.set(0, -0.006, 0.013);
    jawPivot.add(lowerRim);

    const lowerChin = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), furM);
    lowerChin.scale.set(1.06, 0.62, 0.72);
    lowerChin.position.set(0, -0.026, 0.014);
    jawPivot.add(lowerChin);

    const tongue = new THREE.Mesh(
      new THREE.SphereGeometry(0.021, 16, 12),
      M(0xf2798b, 0.52),
    );
    tongue.scale.set(0.92, 0.65, 1.15);
    tongue.position.set(0, -0.016, 0.014);
    jawPivot.add(tongue);

    mouthOpen.add(jawPivot);
    mouthOpen.userData.jawPivot = jawPivot;
    mouthOpen.visible = false;
    headWrap.add(mouthOpen);
  } else {
    const mPts = [
      new THREE.Vector3(-0.026, 0.314, surfPt(-0.06, 0.314, 0).z + 0.003),
      new THREE.Vector3(0, 0.31, surfPt(0, 0.31, 0).z + 0.003),
      new THREE.Vector3(0.026, 0.314, surfPt(0.06, 0.314, 0).z + 0.003),
    ];
    headWrap.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mPts), 12, 0.0065, 8, false),
        darkM,
      ),
    );
  }
  riderPivot.add(headPivot);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.162, 22, 16), furM);
  torso.scale.set(1.02, 1.0, 0.95);
  torso.position.set(0, 0.16, -0.03);
  torso.castShadow = true;
  riderPivot.add(torso);
  if (panda) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.022, 12, 28), darkM);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.27, -0.01);
    riderPivot.add(collar);
  }
  const gripY = panda ? 0.13 : 0.16;
  const gripZ = panda ? 0.17 : 0.18;
  let restArmGroup: THREE.Group | null = null;
  let eatArmPivot: THREE.Group | null = null;
  let cakeGroup: THREE.Group | null = null;
  let cakeSlice1: THREE.Group | null = null;
  let cakeSlice2: THREE.Group | null = null;

  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(0.135 * s, 0.22, -0.01);
    const b = new THREE.Vector3(0.205 * s, gripY, gripZ);
    if (panda && s === 1) {
      // 常态握把右手
      const restGrp = new THREE.Group();
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dir = b.clone().sub(a).normalize();
      const rArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.052, a.distanceTo(b), 12),
        furM,
      );
      rArm.position.copy(mid);
      rArm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      rArm.castShadow = true;
      restGrp.add(rArm);
      const rPaw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), furM);
      rPaw.position.copy(b);
      rPaw.castShadow = true;
      restGrp.add(rPaw);
      riderPivot.add(restGrp);
      restArmGroup = restGrp;

      // 吃蛋糕专用抬起手臂（YXZ旋转顺序，可准确从脸侧送入嘴口中心）
      const armPivot = new THREE.Group();
      armPivot.position.copy(a);
      armPivot.rotation.order = 'YXZ';
      armPivot.visible = false;
      const eatTarget = new THREE.Vector3(0.145, 0.04, 0.27);
      const eatMid = eatTarget.clone().multiplyScalar(0.5);
      const eatDir = eatTarget.clone().normalize();
      const eArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.052, eatTarget.length(), 12),
        furM,
      );
      eArm.position.copy(eatMid);
      eArm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eatDir);
      eArm.castShadow = true;
      armPivot.add(eArm);

      const ePaw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), furM);
      ePaw.position.copy(eatTarget);
      ePaw.castShadow = true;
      armPivot.add(ePaw);

      // 图2款草莓小蛋糕（分成 3 瓣 120° 扇形，分 3 口吃掉且每口都有实心切面）
      const cake = new THREE.Group();
      cake.position.set(eatTarget.x, eatTarget.y + 0.088, eatTarget.z + 0.01);
      cake.scale.setScalar(1.45);
      cake.visible = true;

      const spongeM = new THREE.MeshStandardMaterial({ color: 0xfbe288, roughness: 0.65, side: THREE.DoubleSide });
      const creamM = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.45, side: THREE.DoubleSide });
      const berryM = M(0xe63544, 0.35);
      const leafM = M(0x4ba648, 0.55);

      const slice1 = new THREE.Group();
      const slice2 = new THREE.Group();
      const slice3 = new THREE.Group();
      const segAngle = (Math.PI * 2) / 3;

      const addCutFace = (grp: THREE.Group, angle: number) => {
        const panel = new THREE.Group();
        panel.rotation.y = angle;
        const cSponge = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.064), spongeM);
        cSponge.rotation.y = Math.PI / 2;
        cSponge.position.set(0, 0, 0.03);
        panel.add(cSponge);
        const cMid = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.014), creamM);
        cMid.rotation.y = Math.PI / 2;
        cMid.position.set(0, 0, 0.031);
        panel.add(cMid);
        const cTop = new THREE.Mesh(new THREE.PlaneGeometry(0.063, 0.018), creamM);
        cTop.rotation.y = Math.PI / 2;
        cTop.position.set(0, 0.036, 0.031);
        panel.add(cTop);
        grp.add(panel);
      };

      const addWedge = (grp: THREE.Group, thetaStart: number) => {
        const sponge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.062, 0.058, 0.064, 12, 1, false, thetaStart, segAngle),
          spongeM,
        );
        grp.add(sponge);
        const midCream = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0635, 0.0635, 0.014, 12, 1, false, thetaStart, segAngle),
          creamM,
        );
        grp.add(midCream);
        const topCream = new THREE.Mesh(
          new THREE.CylinderGeometry(0.064, 0.065, 0.018, 12, 1, false, thetaStart, segAngle),
          creamM,
        );
        topCream.position.y = 0.036;
        grp.add(topCream);
        addCutFace(grp, thetaStart);
        addCutFace(grp, thetaStart + segAngle);
      };

      addWedge(slice1, 0);
      addWedge(slice2, segAngle);
      addWedge(slice3, segAngle * 2);

      // 波浪奶油花边球（平均分配到 3 瓣）
      for (let k = 0; k < 9; k++) {
        const ang = (k / 9) * Math.PI * 2 + 0.15;
        const dollop = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), creamM);
        dollop.position.set(Math.sin(ang) * 0.056, 0.032, Math.cos(ang) * 0.056);
        if (k < 3) slice1.add(dollop);
        else if (k < 6) slice2.add(dollop);
        else slice3.add(dollop);
      }

      // 顶部红草莓放在最后一口 (slice3) 上
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 12), berryM);
      berry.scale.set(0.95, 1.15, 0.95);
      berry.position.set(0, 0.064, 0);
      slice3.add(berry);

      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.012, 5), leafM);
      leaf.position.set(0, 0.088, 0);
      leaf.rotation.x = Math.PI;
      slice3.add(leaf);

      cake.add(slice1);
      cake.add(slice2);
      cake.add(slice3);
      armPivot.add(cake);

      riderPivot.add(armPivot);
      eatArmPivot = armPivot;
      cakeGroup = cake;
      cakeSlice1 = slice1;
      cakeSlice2 = slice2;
    } else {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dir = b.clone().sub(a).normalize();
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.052, a.distanceTo(b), 12),
        furM,
      );
      arm.position.copy(mid);
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      arm.castShadow = true;
      riderPivot.add(arm);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), furM);
      paw.position.copy(b);
      paw.castShadow = true;
      riderPivot.add(paw);
    }
  }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), legM);
    leg.scale.set(0.85, 0.82, 1.28);
    leg.position.set(0.185 * s, -0.03, 0.1);
    leg.rotation.y = s * 0.25;
    leg.castShadow = true;
    riderPivot.add(leg);
  }
  return {
    riderPivot,
    headPivot,
    restArmGroup,
    eatArmPivot,
    cakeGroup,
    cakeSlice1,
    cakeSlice2,
    mouthClosed,
    mouthOpen,
    jawPivot: mouthOpen ? (mouthOpen.userData.jawPivot as THREE.Group) : null,
    blushMeshes,
    normalEyes,
    happyEyes,
  };
}

export function makeScenicBearMesh(
  charDef: typeof CHARS.yier,
  anisotropy: number,
  scale: number,
): THREE.Group {
  const fakeSlot = {
    ...charDef,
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
  const m = buildPlaneMesh(fakeSlot, anisotropy);
  m.scale.setScalar(scale);
  return m;
}
