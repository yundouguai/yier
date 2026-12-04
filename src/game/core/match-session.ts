/**
 * 纯无头对局会话（MatchSession）
 * 零 Three.js / DOM / Cocos 依赖，100% 兼容 Cocos Creator 3.8.8（ES2015 / isolatedModules）。
 *
 * 职责：
 * 1. 维护纯数据棋子状态（PlaneState[]）、回合状态机、确定性 SeededRNG 与回放录制器；
 * 2. 同步接收 GameCommand，瞬时完成规则结算并产出有序 PresentationEvent[] 供双端播放器消费；
 * 3. 提供静态 replay(log) 方法，支持 Web 原型与 Cocos Creator 3.8.8 跨端 stateHash 一致性校验。
 */

import {
  DEFAULT_FLIGHT_FROM,
  DEFAULT_FLIGHT_STEP,
  DEFAULT_HOME_END,
  computePlanesStateHash,
  computeProgressStage,
  computeStepDestination,
  isFlightTriggerPos,
  isSameColorJumpPos,
  toRingIdx,
} from './board-rules';
import { ReplayRecorder } from './commands';
import type { GameCommand, ReplayLog } from './commands';
import { PresentationEventQueue } from './events';
import type { PresentationEvent } from './events';
import { createRng } from './rng';
import type { IRng } from './rng';
import type { GamePhase, ProgressStage, SeatConfig } from './schema';
import type { PlaneState } from './types';

export interface MatchSessionOptions {
  seed?: number;
  seats: readonly SeatConfig[];
  slotStarts?: readonly number[];
  homeEnd?: number;
  flightFrom?: number;
  flightStep?: number;
}

export interface DispatchResult {
  events: PresentationEvent[];
  stateHash: string;
  phase: GamePhase;
  winnerPid: number | null;
}

const DEFAULT_SLOT_STARTS = [0, 13, 26, 39] as const;

export class MatchSession {
  public readonly rng: IRng;
  public readonly eventQueue: PresentationEventQueue;
  public readonly recorder: ReplayRecorder;

  private readonly seats: SeatConfig[];
  private readonly slotStarts: readonly number[];
  private readonly homeEnd: number;
  private readonly flightFrom: number;
  private readonly flightStep: number;

  private readonly planes: PlaneState[] = [];
  private phase: GamePhase = 'idle';
  private turn = 0;
  private turnSeq = 0;
  private die: number | null = null;
  private winnerPid: number | null = null;
  private stage: ProgressStage = 0;
  private enterSeq = 10;

  constructor(opts: MatchSessionOptions) {
    this.rng = createRng(opts.seed);
    this.seats = opts.seats.map((s) => ({ ...s }));
    this.slotStarts = opts.slotStarts ?? DEFAULT_SLOT_STARTS;
    this.homeEnd = opts.homeEnd ?? DEFAULT_HOME_END;
    this.flightFrom = opts.flightFrom ?? DEFAULT_FLIGHT_FROM;
    this.flightStep = opts.flightStep ?? DEFAULT_FLIGHT_STEP;
    this.eventQueue = new PresentationEventQueue(true);
    this.recorder = new ReplayRecorder(this.rng.getSeed(), this.seats);

    for (let pid = 0; pid < this.seats.length; pid++) {
      for (let idx = 0; idx < 4; idx++) {
        this.planes.push({
          pid,
          idx,
          pos: -1,
          animating: false,
          phase: 0,
          shielded: false,
          stompCount: 0,
          honeySleep: false,
          enteredSeq: 0,
        });
      }
    }
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public getTurn(): number {
    return this.turn;
  }

  public getDie(): number | null {
    return this.die;
  }

  public getWinnerPid(): number | null {
    return this.winnerPid;
  }

  public getPlanes(): readonly PlaneState[] {
    return this.planes;
  }

  public getStateHash(): string {
    return computePlanesStateHash(this.planes, this.turn, this.die);
  }

  public exportReplayLog(): ReplayLog {
    return this.recorder.exportLog(this.getStateHash());
  }

  public getMovablePlanes(pid: number, rollVal: number): PlaneState[] {
    const out: PlaneState[] = [];
    for (let i = 0; i < this.planes.length; i++) {
      const p = this.planes[i];
      if (p.pid !== pid || p.pos >= this.homeEnd || p.honeySleep) continue;
      if (p.pos < 0 && rollVal === 6) {
        out.push(p);
      } else if (p.pos >= 0) {
        out.push(p);
      }
    }
    return out;
  }

  public dispatch(cmd: GameCommand): DispatchResult {
    switch (cmd.type) {
      case 'START_MATCH': {
        this.phase = 'awaitRoll';
        this.turn = 0;
        this.turnSeq = 1;
        this.die = null;
        this.winnerPid = null;
        this.eventQueue.emit({
          type: 'MATCH_STARTED',
          seed: this.rng.getSeed(),
          playerCount: this.seats.length,
        });
        this.eventQueue.emit({
          type: 'TURN_STARTED',
          pid: this.turn,
          turnSeq: this.turnSeq,
          isBonus: false,
        });
        break;
      }
      case 'TRIGGER_ACTION_POD': {
        if (this.phase !== 'awaitRoll' || this.winnerPid !== null) break;
        const val = this.rng.rollDie();
        this.die = val;
        this.eventQueue.emit({ type: 'DICE_ROLLED', pid: this.turn, value: val });
        const movable = this.getMovablePlanes(this.turn, val);
        if (movable.length === 0) {
          this.advanceTurn(false);
        } else if (movable.length === 1) {
          this.executeMove(movable[0], val);
        } else {
          this.phase = 'awaitMove';
        }
        break;
      }
      case 'PICK_MOVABLE_INDEX': {
        if (this.phase !== 'awaitMove' || this.die === null) break;
        const movable = this.getMovablePlanes(this.turn, this.die);
        const target = movable[cmd.index];
        if (target) {
          this.executeMove(target, this.die);
        }
        break;
      }
      case 'GM_TELEPORT_PLANE': {
        const plane = this.planes.find((p) => p.pid === cmd.pid && p.idx === cmd.planeIdx);
        if (plane) {
          const fromPos = plane.pos;
          plane.pos = Math.max(-1, Math.min(this.homeEnd, cmd.pos));
          plane.enteredSeq = ++this.enterSeq;
          this.eventQueue.emit({
            type: 'PIECE_HOPPED',
            pid: plane.pid,
            planeIdx: plane.idx,
            fromPos,
            toPos: plane.pos,
            isBonusJump: false,
          });
        }
        break;
      }
      default:
        // 其他道具/视图指令由完整对局控制器或扩展子规则处理
        break;
    }

    const hash = this.getStateHash();
    this.recorder.record(cmd, this.turnSeq * 1000, hash);
    return {
      events: this.eventQueue.drain(),
      stateHash: hash,
      phase: this.phase,
      winnerPid: this.winnerPid,
    };
  }

  private executeMove(plane: PlaneState, steps: number): void {
    const slotStart = this.slotStarts[plane.pid] ?? 0;
    if (plane.pos < 0) {
      plane.pos = 0;
      plane.enteredSeq = ++this.enterSeq;
      const ringIdx = toRingIdx(slotStart, 0);
      this.eventQueue.emit({
        type: 'PIECE_LAUNCHED',
        pid: plane.pid,
        planeIdx: plane.idx,
        ringIdx,
      });
    } else {
      const fromPos = plane.pos;
      let nextPos = computeStepDestination(fromPos, steps, this.homeEnd);
      plane.pos = nextPos;
      plane.enteredSeq = ++this.enterSeq;
      this.eventQueue.emit({
        type: 'PIECE_HOPPED',
        pid: plane.pid,
        planeIdx: plane.idx,
        fromPos,
        toPos: nextPos,
        isBonusJump: false,
      });

      this.resolveCaptureAt(plane);

      // 超级航线飞跃
      if (isFlightTriggerPos(plane.pos, this.flightFrom)) {
        const fFrom = plane.pos;
        plane.pos = fFrom + this.flightStep;
        plane.enteredSeq = ++this.enterSeq;
        this.eventQueue.emit({
          type: 'PIECE_FLIGHT',
          pid: plane.pid,
          planeIdx: plane.idx,
          fromPos: fFrom,
          toPos: plane.pos,
        });
        this.resolveCaptureAt(plane);
      } else if (isSameColorJumpPos(plane.pos)) {
        const jFrom = plane.pos;
        plane.pos = Math.min(this.homeEnd, jFrom + 4);
        plane.enteredSeq = ++this.enterSeq;
        this.eventQueue.emit({
          type: 'PIECE_HOPPED',
          pid: plane.pid,
          planeIdx: plane.idx,
          fromPos: jFrom,
          toPos: plane.pos,
          isBonusJump: true,
        });
        this.resolveCaptureAt(plane);
      }
    }

    // 阶段推进检测
    const nextStage = computeProgressStage(this.planes, this.seats.length, this.homeEnd);
    if (nextStage > this.stage) {
      this.eventQueue.emit({
        type: 'STAGE_ADVANCED',
        prevStage: this.stage,
        nextStage,
      });
      this.stage = nextStage;
    }

    // 胜利判定
    const doneCount = this.planes.filter((p) => p.pid === plane.pid && p.pos === this.homeEnd).length;
    if (doneCount >= 4) {
      this.winnerPid = plane.pid;
      this.phase = 'over';
      this.eventQueue.emit({
        type: 'MATCH_WON',
        winnerPid: plane.pid,
        winnerCharKey: this.seats[plane.pid]?.char ?? 'yier',
        totalTurns: this.turnSeq,
      });
      return;
    }

    this.advanceTurn(steps === 6);
  }

  private resolveCaptureAt(attacker: PlaneState): void {
    const attackerStart = this.slotStarts[attacker.pid] ?? 0;
    const ringIdx = toRingIdx(attackerStart, attacker.pos);
    if (ringIdx < 0) return;

    for (let i = 0; i < this.planes.length; i++) {
      const other = this.planes[i];
      if (other.pid === attacker.pid || other.pos < 0 || other.pos > 50) continue;
      const otherRing = toRingIdx(this.slotStarts[other.pid] ?? 0, other.pos);
      if (otherRing !== ringIdx) continue;

      if (other.shielded) {
        other.shielded = false;
        this.eventQueue.emit({
          type: 'SHIELD_BROKEN',
          pid: other.pid,
          planeIdx: other.idx,
          ringIdx,
        });
      } else {
        other.pos = -1;
        other.honeySleep = false;
        attacker.stompCount += 1;
        this.eventQueue.emit({
          type: 'PIECE_CAPTURED',
          attackerPid: attacker.pid,
          victimPid: other.pid,
          victimIdx: other.idx,
          ringIdx,
          sentHome: true,
        });
      }
    }
  }

  private advanceTurn(bonusRoll: boolean): void {
    const prevPid = this.turn;
    const nextPid = bonusRoll ? prevPid : (prevPid + 1) % this.seats.length;
    this.turn = nextPid;
    this.turnSeq += 1;
    this.die = null;
    this.phase = 'awaitRoll';
    this.eventQueue.emit({ type: 'TURN_ENDED', pid: prevPid, nextPid });
    this.eventQueue.emit({
      type: 'TURN_STARTED',
      pid: nextPid,
      turnSeq: this.turnSeq,
      isBonus: bonusRoll,
    });
  }

  /** 静态确定性回放校验：在 Web 原型与 Cocos Creator 3.8.8 上核对终局 stateHash */
  public static replay(log: ReplayLog): { finalStateHash: string; matched: boolean | null } {
    const session = new MatchSession({ seed: log.seed, seats: log.seats });
    for (let i = 0; i < log.entries.length; i++) {
      session.dispatch(log.entries[i].command);
    }
    const finalStateHash = session.getStateHash();
    const matched = log.finalStateHash ? finalStateHash === log.finalStateHash : null;
    return { finalStateHash, matched };
  }
}
