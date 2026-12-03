import * as THREE from 'three';
import { CameraMode, HOME_END, Point2D, lineOf } from '../constants';
import type { EngineCtx } from './types';

const _scratchCamOffset = new THREE.Vector3();
const _scratchCamSpherical = new THREE.Spherical();
const _scratchCamPos = new THREE.Vector3();

export function getViewportRigDefaults(): { radius: number; phi: number; targetPull: number } {
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  const aspect = w / h;
  if (h > w) {
    const radius = THREE.MathUtils.clamp(18.6 / Math.max(0.55, aspect * 1.12), 16.4, 21.6);
    return { radius, phi: 0.92, targetPull: 1.0 };
  }
  const radius = aspect < 1.35 ? 16.0 : 14.8;
  return { radius, phi: 0.96, targetPull: 1.3 };
}

export function getHomeCameraPose(ctx: EngineCtx): {
  tx: number;
  ty: number;
  tz: number;
  radius: number;
  phi: number;
  theta: number;
} {
  const { radius, phi, targetPull } = getViewportRigDefaults();
  const anchor = ctx.getAnchorPlayer();
  let theta = 0.18;
  if (anchor) {
    if (anchor.court[1] < 0) {
      theta = anchor.court[0] < 0 ? 0.18 : -0.18;
    } else {
      theta = anchor.court[0] > 0 ? -Math.PI + 0.18 : Math.PI - 0.18;
    }
  }
  const cx = anchor ? anchor.court[0] * 0.05 : 0;
  const cz = anchor ? anchor.court[1] * 0.05 : 0;
  return {
    tx: cx + Math.sin(theta) * targetPull,
    ty: 0.06,
    tz: cz + Math.cos(theta) * targetPull,
    radius,
    phi,
    theta,
  };
}

export function setCamGoal(
  ctx: EngineCtx,
  tx: number,
  ty: number,
  tz: number,
  radius: number,
  phi: number,
  theta: number,
): void {
  if (new URLSearchParams(window.location.search).has('closeup')) return;
  ctx.camGoalTarget.set(tx, ty, tz);
  ctx.camGoalSpherical.set(
    THREE.MathUtils.clamp(radius, 5.5, 38),
    THREE.MathUtils.clamp(phi, 0.14, 1.24),
    theta,
  );
  ctx.camGoalActive = true;
}

export function syncCameraGoalPreserveAzimuth(
  ctx: EngineCtx,
  tx: number,
  ty: number,
  tz: number,
  radius: number,
  phi: number,
): void {
  _scratchCamOffset.copy(ctx.camera.position).sub(ctx.controls.target);
  _scratchCamSpherical.setFromVector3(_scratchCamOffset);
  setCamGoal(ctx, tx, ty, tz, radius, phi, _scratchCamSpherical.theta);
}

export function initCameraPose(ctx: EngineCtx): void {
  const home = getHomeCameraPose(ctx);
  ctx.controls.target.set(home.tx, home.ty, home.tz);
  ctx.camGoalTarget.set(home.tx, home.ty, home.tz);
  ctx.camGoalSpherical.set(home.radius, home.phi, home.theta);
  _scratchCamOffset.setFromSpherical(ctx.camGoalSpherical);
  ctx.camera.position.copy(ctx.controls.target).add(_scratchCamOffset);
}

export function focusDualSwapView(ctx: EngineCtx, a: Point2D, b: Point2D): void {
  ctx.camFollowPlane = null;
  ctx.camFollowObj = null;
  ctx.camFollowCloseup = false;
  ctx.camDualFocusActive = true;
  const home = getHomeCameraPose(ctx);
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  const aspect = w / Math.max(1, h);
  const vFov = THREE.MathUtils.degToRad(ctx.camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * aspect);
  const limitingHalfFov = Math.max(0.28, Math.min(vFov, hFov) * 0.5);
  const midX = (a[0] + b[0]) * 0.5;
  const midZ = (a[1] + b[1]) * 0.5;
  const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const fitRadius = (span * 0.5 + 3.5) / Math.sin(limitingHalfFov);
  const targetRadius = THREE.MathUtils.clamp(
    fitRadius,
    Math.max(home.radius * 0.84, 11.2),
    Math.max(home.radius * 1.28, 22.0),
  );
  const targetPhi = h > w ? 0.78 : 0.84;
  _scratchCamOffset.copy(ctx.camera.position).sub(ctx.controls.target);
  _scratchCamSpherical.setFromVector3(_scratchCamOffset);
  setCamGoal(ctx, midX, 0.55, midZ, targetRadius, targetPhi, _scratchCamSpherical.theta);
}

export function focusTopDown(ctx: EngineCtx): void {
  const home = getHomeCameraPose(ctx);
  setCamGoal(ctx, 0, 0, 0.2, home.radius * 1.04, 0.2, home.theta);
}

export function resetView(ctx: EngineCtx): void {
  if (ctx.camMode === 'top') {
    focusTopDown(ctx);
    return;
  }
  const home = getHomeCameraPose(ctx);
  setCamGoal(ctx, home.tx, home.ty, home.tz, home.radius, home.phi, home.theta);
}

export function setCamMode(ctx: EngineCtx, mode: CameraMode): void {
  ctx.camMode = mode;
  if (mode !== 'follow') {
    ctx.camFollowPlane = null;
    ctx.camFollowObj = null;
    ctx.camFollowCloseup = false;
  }
  if (mode === 'free') {
    ctx.camGoalActive = false;
  } else {
    resetView(ctx);
  }
  ctx.emitSnapshot();
}

export function cycleCamMode(ctx: EngineCtx): void {
  const order: CameraMode[] = ['follow', 'top', 'free'];
  const next = order[(order.indexOf(ctx.camMode) + 1) % order.length];
  setCamMode(ctx, next);
}

export function focusTurn(ctx: EngineCtx): void {
  const P = ctx.cur();
  ctx.turnArrow.userData.home = { x: P.court[0], z: P.court[1] };
  const m = ctx.turnArrow.material as THREE.MeshStandardMaterial;
  m.color.set(lineOf(P));
  m.emissive.set(lineOf(P));

  if (ctx.camMode === 'follow' && !ctx.camUserInteracting && !ctx.camFollowPlane) {
    const home = getHomeCameraPose(ctx);
    _scratchCamOffset.copy(ctx.camera.position).sub(ctx.controls.target);
    _scratchCamSpherical.setFromVector3(_scratchCamOffset);
    const theta = _scratchCamSpherical.theta;
    const myBears = ctx.planesOf(ctx.turn).filter((p) => p.pos < HOME_END);
    const onBoardCount = myBears.filter((p) => p.pos >= 0).length;

    if (myBears.length >= 2 && onBoardCount >= 1) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const b of myBears) {
        const bx = b.mesh.position.x;
        const bz = b.mesh.position.z;
        if (bx < minX) minX = bx;
        if (bx > maxX) maxX = bx;
        if (bz < minZ) minZ = bz;
        if (bz > maxZ) maxZ = bz;
      }
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      let maxRight = 0;
      let maxFwd = 0;
      for (const b of myBears) {
        const dx = b.mesh.position.x - cx;
        const dz = b.mesh.position.z - cz;
        const rProj = Math.abs(dx * cosT - dz * sinT);
        const fProj = Math.abs(dx * sinT + dz * cosT);
        if (rProj > maxRight) maxRight = rProj;
        if (fProj > maxFwd) maxFwd = fProj;
      }
      const halfW = maxRight + 1.8;
      const halfD = maxFwd + 2.0;
      const vFov = THREE.MathUtils.degToRad(ctx.camera.fov);
      const aspect = Math.max(0.5, (window.innerWidth || 1280) / (window.innerHeight || 720));
      const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * aspect);
      const basePhi = home.phi;
      const rH = halfW / Math.tan(hFov * 0.5);
      const rV = (halfD * Math.cos(basePhi)) / Math.tan(vFov * 0.5) + halfD * Math.sin(basePhi);
      const targetRadius = THREE.MathUtils.clamp(
        Math.max(rH, rV) * 1.18,
        home.radius * 0.82,
        24.5,
      );
      const spreadT = THREE.MathUtils.clamp((targetRadius - home.radius * 0.85) / 10, 0, 1);
      const targetPhi = THREE.MathUtils.lerp(home.phi, 0.72, spreadT);
      setCamGoal(ctx, cx, home.ty, cz, targetRadius, targetPhi, theta);
    } else {
      setCamGoal(
        ctx,
        home.tx * 0.55 + P.court[0] * 0.45,
        home.ty,
        home.tz * 0.55 + P.court[1] * 0.45,
        home.radius * 0.78,
        home.phi,
        theta,
      );
    }
  }
}

export function updateCameraRig(ctx: EngineCtx, dt: number): void {
  if (ctx.camUserInteracting || new URLSearchParams(window.location.search).has('closeup')) {
    return;
  }

  if (ctx.camFollowPlane && ctx.camMode === 'follow') {
    const targetObj = ctx.camFollowObj ?? ctx.camFollowPlane.mesh;
    const pos = targetObj.position;
    const home = getHomeCameraPose(ctx);
    _scratchCamOffset.copy(ctx.camera.position).sub(ctx.controls.target);
    _scratchCamSpherical.setFromVector3(_scratchCamOffset);
    ctx.camGoalTarget.set(
      pos.x,
      0.25 + Math.min(Math.max(pos.y - 0.12, 0) * 0.55, 1.1),
      pos.z,
    );
    const targetRadius = ctx.camFollowCloseup
      ? THREE.MathUtils.clamp(home.radius * 0.34, 5.5, 6.2)
      : THREE.MathUtils.clamp(home.radius * 0.48, 6.8, 9.2);
    const targetPhi = ctx.camFollowCloseup ? 1.04 : 0.94;
    ctx.camGoalSpherical.set(targetRadius, targetPhi, _scratchCamSpherical.theta);
    ctx.camGoalActive = true;
  }

  if (!ctx.camGoalActive) return;

  const rate =
    ctx.camMode === 'follow' && (ctx.camFollowPlane || ctx.camDualFocusActive)
      ? ctx.camFollowCloseup
        ? 8.5
        : 7.0
      : 3.8;
  const alpha = 1 - Math.exp(-rate * Math.min(dt, 0.1));
  ctx.controls.target.lerp(ctx.camGoalTarget, alpha);

  _scratchCamOffset.copy(ctx.camera.position).sub(ctx.controls.target);
  _scratchCamSpherical.setFromVector3(_scratchCamOffset);

  let dTheta = ctx.camGoalSpherical.theta - _scratchCamSpherical.theta;
  while (dTheta > Math.PI) dTheta -= Math.PI * 2;
  while (dTheta < -Math.PI) dTheta += Math.PI * 2;

  _scratchCamSpherical.theta += dTheta * alpha;
  _scratchCamSpherical.phi = THREE.MathUtils.lerp(
    _scratchCamSpherical.phi,
    ctx.camGoalSpherical.phi,
    alpha,
  );
  _scratchCamSpherical.radius = THREE.MathUtils.lerp(
    _scratchCamSpherical.radius,
    ctx.camGoalSpherical.radius,
    alpha,
  );

  _scratchCamPos.setFromSpherical(_scratchCamSpherical).add(ctx.controls.target);
  ctx.camera.position.copy(_scratchCamPos);

  const settled =
    !ctx.camFollowPlane &&
    ctx.controls.target.distanceToSquared(ctx.camGoalTarget) < 0.0004 &&
    Math.abs(dTheta) < 0.004 &&
    Math.abs(ctx.camGoalSpherical.phi - _scratchCamSpherical.phi) < 0.004 &&
    Math.abs(ctx.camGoalSpherical.radius - _scratchCamSpherical.radius) < 0.02;

  if (settled) {
    ctx.controls.target.copy(ctx.camGoalTarget);
    _scratchCamOffset.setFromSpherical(ctx.camGoalSpherical);
    ctx.camera.position.copy(ctx.controls.target).add(_scratchCamOffset);
    ctx.camGoalActive = false;
  }
}
