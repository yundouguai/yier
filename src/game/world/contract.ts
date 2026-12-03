import * as THREE from 'three';

export const WATER_Y = -0.69;

export const HONEY_TREE_ANG = 0.72;

export const moatInnerR = (th: number): number =>
  15.2 + 0.45 * Math.sin(4 * th + 1.25) + 0.25 * Math.sin(8 * th + 2.6);

export const moatOuterR = (th: number): number =>
  20.42 + 0.62 * Math.sin(4 * th + 0.7) + 0.34 * Math.sin(8 * th + 2.1);

export const moatMid = (th: number): number => (moatInnerR(th) + moatOuterR(th)) * 0.5;

export const moatChannelR = (th: number, rOff: number, margin = 0.82): number => {
  const rMin = Math.max(moatInnerR(th) + margin, 16.1);
  const rMax = moatOuterR(th) - margin;
  return THREE.MathUtils.clamp(moatMid(th) + rOff, rMin, rMax);
};

export const HONEY_TREE_R = moatOuterR(HONEY_TREE_ANG) + 1.85;
export const HONEY_TREE_X = Math.cos(HONEY_TREE_ANG) * HONEY_TREE_R;
export const HONEY_TREE_Z = Math.sin(HONEY_TREE_ANG) * HONEY_TREE_R;

export const hillH = (x: number, z: number): number => {
  const r = Math.hypot(x, z);
  const th = Math.atan2(z, x);
  const outerEdge = moatOuterR(th);
  if (r < outerEdge + 0.52) {
    const bankT = THREE.MathUtils.smoothstep(r, outerEdge - 0.55, outerEdge + 0.52);
    return THREE.MathUtils.lerp(-1.18, -0.66, bankT);
  }
  if (r < 22.2) return -0.66;
  const f = THREE.MathUtils.smoothstep(r, 22.2, 45.5);
  const n =
    Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.85 +
    Math.sin(x * 0.27 + z * 0.2) * 0.45;
  return -0.66 + f * (0.62 + Math.max(0, n) * 1.25);
};

export const moatSafeOuter = (x: number, z: number, pad = 1.45): boolean => {
  const r = Math.hypot(x, z);
  const th = Math.atan2(z, x);
  return r >= moatOuterR(th) + pad && Math.hypot(x - HONEY_TREE_X, z - HONEY_TREE_Z) >= 2.85;
};

export const moatSafeInner = (x: number, z: number, pad = 1.2): boolean => {
  const r = Math.hypot(x, z);
  const th = Math.atan2(z, x);
  return (
    r <= moatInnerR(th) - pad &&
    Math.max(Math.abs(x), Math.abs(z)) >= 10.35 &&
    Math.min(Math.abs(x), Math.abs(z)) >= 2.25 &&
    !(Math.abs(x) > 8.8 && Math.abs(z) > 8.8)
  );
};
