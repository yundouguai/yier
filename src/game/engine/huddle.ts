import { HOME_END } from '../constants';
import type { PlaneData } from '../pieces';
import type { EngineCtx, ShieldHuddlePlan } from './types';

const STACK_STEP_Y = 0.625;
const lerpAngle = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export function getStartHuddlePts(total: number): { lx: number; lz: number }[] {
  if (total <= 1) return [{ lx: 0, lz: 0 }];
  if (total === 2) {
    // 距离 0.396（< 2*0.243）：双颊正好压扁贴紧在一起，耳朵与腮红完全在安全区不穿模
    return [
      { lx: -0.198, lz: 0 },
      { lx: 0.198, lz: 0 },
    ];
  }
  if (total === 3) {
    return [
      { lx: -0.198, lz: 0.115 },
      { lx: 0.198, lz: 0.115 },
      { lx: 0, lz: -0.215 },
    ];
  }
  if (total === 4) {
    return [
      { lx: -0.198, lz: 0.178 },
      { lx: 0.198, lz: 0.178 },
      { lx: -0.198, lz: -0.178 },
      { lx: 0.198, lz: -0.178 },
    ];
  }
  const pts: { lx: number; lz: number }[] = [];
  const r = 0.255;
  for (let k = 0; k < total; k++) {
    const a = (k / total) * Math.PI * 2;
    pts.push({ lx: Math.cos(a) * r, lz: Math.sin(a) * r });
  }
  return pts;
}

export function getStartHuddlePose(
  idx: number,
  total: number,
  baseYaw: number,
): {
  dx: number;
  dz: number;
  leanRoll: number;
  leanPitch: number;
  yawOff: number;
  pts: { lx: number; lz: number }[];
} {
  const pts = getStartHuddlePts(total);
  if (total <= 1) {
    return { dx: 0, dz: 0, leanRoll: 0, leanPitch: 0, yawOff: 0, pts };
  }
  const me = pts[Math.min(idx, pts.length - 1)];
  const leanRoll = me.lx !== 0 ? Math.sign(me.lx) * 0.04 : 0;
  const leanPitch = me.lz !== 0 ? -Math.sign(me.lz) * 0.04 : 0;
  const yawOff = me.lx !== 0 ? -Math.sign(me.lx) * 0.05 : 0;

  const cosY = Math.cos(baseYaw);
  const sinY = Math.sin(baseYaw);
  const dx = me.lx * cosY + me.lz * sinY;
  const dz = -me.lx * sinY + me.lz * cosY;
  return { dx, dz, leanRoll, leanPitch, yawOff, pts };
}

export function relayout(ctx: EngineCtx): void {
  const groups: Record<string, PlaneData[]> = {};
  ctx.planes.forEach((p) => {
    if (!p.animating) {
      const k = ctx.cellKey(p);
      (groups[k] = groups[k] || []).push(p);
    }
  });
  for (const k in groups) {
    const grp = groups[k];
    const total = grp.length;
    const distinctPids = new Set(grp.map((g) => g.pid)).size;
    const isMixedRingHuddle = k.startsWith('r') && distinctPids >= 2;
    if (grp[0]?.pos === -1) {
      grp.sort((a, b) => a.idx - b.idx);
    } else {
      grp.sort((a, b) => ctx.compareArrivalOrder(a, b));
    }

    if (isMixedRingHuddle) {
      // 多阵营护盾共格：按阵营分组（最多 4 组排 1~4 位），同阵营多只小熊在各自站位垂直叠叠乐；
      // 最底下的小熊（以及相邻阵营同高度层的小熊）保持脸挤脸压平贴紧，绝不穿模变形。
      const byPid = new Map<number, PlaneData[]>();
      for (const p of grp) {
        const list = byPid.get(p.pid) ?? [];
        list.push(p);
        byPid.set(p.pid, list);
      }
      const factionGroups = Array.from(byPid.values())
        .map((list) => list.sort((a, b) => ctx.compareArrivalOrder(a, b)))
        .sort((a, b) => ctx.compareArrivalOrder(a[0], b[0]));
      const factionTotal = factionGroups.length;
      const baseYaw = ctx.faceTravelDir(factionGroups[0][0]);
      const cosY = Math.cos(baseYaw);
      const sinY = Math.sin(baseYaw);

      factionGroups.forEach((faction, fIdx) => {
        const huddle = getStartHuddlePose(fIdx, factionTotal, baseYaw);
        const c = ctx.posToCell(ctx.players[faction[0].pid], faction[0].pos);
        const fx = c[0] + huddle.dx;
        const fz = c[1] + huddle.dz;
        const fyaw = baseYaw + huddle.yawOff;
        const me = huddle.pts[Math.min(fIdx, huddle.pts.length - 1)];
        const cYaw = Math.cos(fyaw);
        const sYaw = Math.sin(fyaw);
        const meshScale = ctx.getPlaneBoardScale(faction[0], faction);
        const stepY = ctx.getStackStepY(meshScale);

        faction.forEach((p, sIdx) => {
          const fy = 0.12 + sIdx * stepY;
          p.mesh.position.set(fx, fy, fz);
          p.mesh.rotation.set(0, fyaw, 0);
          p.mesh.scale.setScalar(meshScale);
          p.mesh.userData.stackBaseX = fx;
          p.mesh.userData.stackBaseY = fy;
          p.mesh.userData.stackBaseZ = fz;
          p.mesh.userData.stackBaseYaw = fyaw;
          p.mesh.userData.stackIdx = sIdx;
          p.mesh.userData.stackTotal = faction.length;
          p.mesh.userData.huddleRoll = sIdx === 0 ? huddle.leanRoll : 0;
          p.mesh.userData.huddlePitch = sIdx === 0 ? huddle.leanPitch : 0;
          p.mesh.userData.huddleTotal = sIdx === 0 ? factionTotal : 1;
          p.mesh.userData.huddleIdx = fIdx;

          const contacts: { nx: number; nz: number; maxProj: number }[] = [];
          for (let j = 0; j < factionTotal; j++) {
            if (j === fIdx) continue;
            if (factionGroups[j].length <= sIdx) continue;
            const nb = huddle.pts[Math.min(j, huddle.pts.length - 1)];
            const dlx = nb.lx - me.lx;
            const dlz = nb.lz - me.lz;
            const wdx = dlx * cosY + dlz * sinY;
            const wdz = -dlx * sinY + dlz * cosY;
            const dist = Math.hypot(wdx, wdz) || 1;
            const lnx = (wdx * cYaw - wdz * sYaw) / dist;
            const lnz = (wdx * sYaw + wdz * cYaw) / dist;
            const maxProj = (dist * 0.5) / meshScale;
            contacts.push({ nx: lnx, nz: lnz, maxProj });
          }
          if (contacts.length > 0) {
            ctx.applyCheekSquishDeform(p, contacts, fIdx % 2 === 0 ? 'w' : 'open');
          } else {
            ctx.applyCheekSquishDeform(p, []);
          }
        });
      });
      continue;
    }

    const groupBoardScale =
      grp[0] && grp[0].pos >= 1 && grp[0].pos < HOME_END
        ? ctx.getPlaneBoardScale(grp[0], grp)
        : 0.92;
    const groupStepY = ctx.getStackStepY(groupBoardScale);
    void STACK_STEP_Y;

    grp.forEach((p, i) => {
      let x: number;
      let y = 0.12;
      let z: number;
      let yaw: number;
      let stackIdx = 0;
      let stackTotal = 1;
      const pScale = p.pos === -1 ? 1.12 : ctx.getPlaneBoardScale(p, p.pos >= 1 && p.pos < HOME_END ? grp : [p]);

      if (p.pos === -1) {
        const b = ctx.players[p.pid].base[p.idx];
        x = b[0];
        z = b[1];
        yaw = Math.atan2(-x, -z + 2);
      } else if (p.pos === 0) {
        const c = ctx.posToCell(ctx.players[p.pid], p.pos);
        const baseYaw = ctx.faceTravelDir(p);
        const huddle = getStartHuddlePose(i, total, baseYaw);
        x = c[0] + huddle.dx;
        z = c[1] + huddle.dz;
        yaw = baseYaw + huddle.yawOff;
        p.mesh.userData.huddleRoll = huddle.leanRoll;
        p.mesh.userData.huddlePitch = huddle.leanPitch;
        p.mesh.userData.huddleTotal = total;
        p.mesh.userData.huddleIdx = i;

        if (total >= 2) {
          const me = huddle.pts[Math.min(i, huddle.pts.length - 1)];
          const cosY = Math.cos(baseYaw);
          const sinY = Math.sin(baseYaw);
          const contacts: { nx: number; nz: number; maxProj: number }[] = [];
          for (let j = 0; j < huddle.pts.length; j++) {
            if (j === i) continue;
            const nb = huddle.pts[j];
            const dlx = nb.lx - me.lx;
            const dlz = nb.lz - me.lz;
            const wdx = dlx * cosY + dlz * sinY;
            const wdz = -dlx * sinY + dlz * cosY;
            const dist = Math.hypot(wdx, wdz) || 1;
            const cYaw = Math.cos(yaw);
            const sYaw = Math.sin(yaw);
            const lnx = (wdx * cYaw - wdz * sYaw) / dist;
            const lnz = (wdx * sYaw + wdz * cYaw) / dist;
            const maxProj = (dist * 0.5) / pScale;
            contacts.push({ nx: lnx, nz: lnz, maxProj });
          }
          ctx.applyCheekSquishDeform(p, contacts, i % 2 === 0 ? 'w' : 'open');
        } else {
          ctx.applyCheekSquishDeform(p, []);
        }
      } else if (p.pos === HOME_END) {
        const c = ctx.posToCell(ctx.players[p.pid], HOME_END);
        const baseYaw = ctx.players[p.pid].finalYaw;
        const formations: Record<number, [number, number][]> = {
          1: [[0, 0]],
          2: [
            [-0.31, 0.04],
            [0.31, 0.04],
          ],
          3: [
            [-0.33, 0.20],
            [0.33, 0.20],
            [0, -0.34],
          ],
          4: [
            [-0.32, 0.26],
            [0.32, 0.26],
            [-0.27, -0.36],
            [0.27, -0.36],
          ],
        };
        const pts = formations[Math.min(4, Math.max(1, total))] ?? formations[4];
        const [lx, lz] = pts[Math.min(i, pts.length - 1)];
        const cosY = Math.cos(baseYaw);
        const sinY = Math.sin(baseYaw);
        x = c[0] + lx * cosY + lz * sinY;
        z = c[1] - lx * sinY + lz * cosY;
        y = 0.12;
        yaw = baseYaw + (lx < -0.05 ? 0.14 : lx > 0.05 ? -0.14 : 0);
        stackIdx = 0;
        stackTotal = 1;
        ctx.applyCheekSquishDeform(p, []);
      } else {
        const c = ctx.posToCell(ctx.players[p.pid], p.pos);
        x = c[0];
        z = c[1];
        y = 0.12 + i * groupStepY;
        yaw = ctx.faceTravelDir(p);
        stackIdx = i;
        stackTotal = total;
      }
      p.mesh.position.set(x, y, z);
      p.mesh.rotation.set(0, yaw, 0);
      p.mesh.scale.setScalar(pScale);
      p.mesh.userData.stackBaseX = x;
      p.mesh.userData.stackBaseY = y;
      p.mesh.userData.stackBaseZ = z;
      p.mesh.userData.stackBaseYaw = yaw;
      p.mesh.userData.stackIdx = stackIdx;
      p.mesh.userData.stackTotal = stackTotal;
      if (p.pos !== 0 && !isMixedRingHuddle) {
        ctx.applyCheekSquishDeform(p, []);
        p.mesh.userData.huddleTotal = 1;
        p.mesh.userData.huddleRoll = 0;
        p.mesh.userData.huddlePitch = 0;
      }
    });
  }
  ctx.syncShieldVisuals();
}

export function getShieldHuddlePlanForTile(
  ctx: EngineCtx,
  stack: PlaneData[],
  targetPos: number,
): ShieldHuddlePlan | null {
  if (targetPos < 1 || targetPos > 50) return null;
  const P = ctx.players[stack[0].pid];
  const targetRing = (P.start + 2 + targetPos) % 52;
  const enemies = ctx.planes.filter(
    (q) =>
      q.pid !== stack[0].pid &&
      q.pos >= 1 &&
      q.pos <= 50 &&
      ctx.ringIndexOf(q) === targetRing,
  );
  if (!enemies.length) return null;

  const byPid = new Map<number, PlaneData[]>();
  for (const v of enemies) {
    const list = byPid.get(v.pid) ?? [];
    list.push(v);
    byPid.set(v.pid, list);
  }
  const wish = ctx.hasGlobalEvent('wishDirect');
  const stayingFactions = Array.from(byPid.values())
    .filter((grp) => wish || grp.some((v) => v.shielded))
    .map((grp) => grp.sort((a, b) => ctx.compareArrivalOrder(a, b)))
    .sort((a, b) => ctx.compareArrivalOrder(a[0], b[0]));

  if (!stayingFactions.length) return null;
  // 若同时存在未开盾阵营（非许愿期间将被踩走），也等待正常触发 captureAt
  const allStay = wish || stayingFactions.length === byPid.size;
  if (!allStay) return null;

  const factionTotal = stayingFactions.length + 1;
  const baseYaw = ctx.faceTravelDir(stayingFactions[0][0]);
  const c = ctx.posToCell(P, targetPos);
  const defenderMoves = stayingFactions.map((faction, fIdx) => {
    const huddle = getStartHuddlePose(fIdx, factionTotal, baseYaw);
    const scale = ctx.getPlaneBoardScale(faction[0], faction);
    const stepY = ctx.getStackStepY(scale);
    return {
      faction,
      tx: c[0] + huddle.dx,
      tz: c[1] + huddle.dz,
      tyaw: baseYaw + huddle.yawOff,
      stepY,
    };
  });
  const myHuddle = getStartHuddlePose(stayingFactions.length, factionTotal, baseYaw);
  const myScale = ctx.getPlaneBoardScale(stack[0], stack);
  return {
    defenderMoves,
    myX: c[0] + myHuddle.dx,
    myZ: c[1] + myHuddle.dz,
    myYaw: baseYaw + myHuddle.yawOff,
    myStepY: ctx.getStackStepY(myScale),
  };
}

export function slideDefendersToHuddle(
  ctx: EngineCtx,
  defenderMoves: ShieldHuddlePlan['defenderMoves'],
  dur = 460,
): Promise<void[]> {
  return Promise.all(
    defenderMoves.flatMap((dm) =>
      dm.faction.map((ep, sIdx) => {
        const sx = ep.mesh.position.x;
        const sy = ep.mesh.position.y;
        const sz = ep.mesh.position.z;
        const syaw = ep.mesh.rotation.y;
        const ty = 0.12 + sIdx * dm.stepY;
        ep.animating = true;
        return ctx.tween(dur, (t) => {
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const nx = sx + (dm.tx - sx) * ease;
          const ny = sy + (ty - sy) * ease;
          const nz = sz + (dm.tz - sz) * ease;
          const nyaw = lerpAngle(syaw, dm.tyaw, ease);
          ep.mesh.position.set(nx, ny, nz);
          ep.mesh.rotation.set(0, nyaw, 0);
          ep.mesh.userData.stackBaseX = nx;
          ep.mesh.userData.stackBaseY = ny;
          ep.mesh.userData.stackBaseZ = nz;
          ep.mesh.userData.stackBaseYaw = nyaw;
        }).then(() => {
          ep.animating = false;
        });
      }),
    ),
  );
}
