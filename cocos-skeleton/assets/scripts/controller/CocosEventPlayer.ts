import { tween, Vec3 } from 'cc';
import { assertNever } from '../core/events';
import type { PresentationEvent } from '../core/events';
import type { IAudioPort, IEventPlayer } from '../core/ports';
import type { CocosBoardView } from './CocosBoardView';

/**
 * Cocos Creator 3.8.8 演出指令播放器
 * 消费 core 层产出的 PresentationEvent[]；末尾使用 assertNever 强制编译期穷尽检查，
 * 当 Web 原型新增演出事件并执行 sync:cocos 后，Cocos 端编译会自动提示缺失分支。
 */
export class CocosEventPlayer implements IEventPlayer {
  private readonly boardView: CocosBoardView;
  private readonly audio: IAudioPort;

  constructor(boardView: CocosBoardView, audio: IAudioPort) {
    this.boardView = boardView;
    this.audio = audio;
  }

  public async playBatch(events: readonly PresentationEvent[]): Promise<void> {
    for (let i = 0; i < events.length; i++) {
      await this.play(events[i]);
    }
  }

  public async play(ev: PresentationEvent): Promise<void> {
    switch (ev.type) {
      case 'MATCH_STARTED':
        return;
      case 'TURN_STARTED':
        this.audio.play('your_turn');
        return;
      case 'DICE_ROLLED':
        this.audio.play('roll');
        return;
      case 'PIECE_LAUNCHED': {
        this.audio.play('hop', { hopStep: 0 });
        const node = this.boardView.getPieceNode(ev.pid, ev.planeIdx);
        if (node) {
          const target = this.boardView.getOuterRingWorldPos(ev.ringIdx);
          await this.tweenMove(node, target, 0.28);
        }
        return;
      }
      case 'PIECE_HOPPED':
        this.audio.play('hop', { hopStep: ev.toPos });
        return;
      case 'PIECE_FLIGHT':
        this.audio.play('hop', { hopStep: 6 });
        return;
      case 'PIECE_CAPTURED':
        this.audio.play('capture');
        return;
      case 'SHIELD_BROKEN':
        this.audio.play('shield_break');
        return;
      case 'MOCHA_RECOIL':
        this.audio.play('capture');
        return;
      case 'ITEM_GRANTED':
      case 'ITEM_USED':
      case 'SHOP_OPENED':
      case 'SHOP_PICKED':
        this.audio.play('beep');
        return;
      case 'LANTERN_SPAWNED':
        return;
      case 'LANTERN_TRIGGERED':
        this.audio.play('lantern_random');
        return;
      case 'GLOBAL_EVENT_EXPIRED':
      case 'HONEY_POT_PLACED':
      case 'HONEY_POT_TRIGGERED':
      case 'HONEY_POT_EXPIRED':
      case 'FIREWORKS_STARTED':
      case 'FIREWORKS_ROLLED':
      case 'FIREWORKS_FINISHED':
      case 'QUEST_COMPLETED':
        return;
      case 'KILL_STREAK_BANNER':
        this.audio.play('kill_streak', { kills: ev.kills, voiceText: ev.voice });
        return;
      case 'STAGE_ADVANCED':
      case 'HUD_TOAST':
      case 'TURN_ENDED':
        return;
      case 'MATCH_WON':
        this.audio.play('win');
        return;
      default:
        assertNever(ev, 'PresentationEvent');
    }
  }

  private tweenMove(node: { getWorldPosition(out?: Vec3): Vec3; setWorldPosition(pos: Vec3): void }, to: Vec3, durSec: number): Promise<void> {
    return new Promise((resolve) => {
      const proxy = node.getWorldPosition(new Vec3());
      tween(proxy)
        .to(durSec, to, {
          onUpdate: () => {
            node.setWorldPosition(proxy);
          },
        })
        .call(() => resolve())
        .start();
    });
  }
}
