import { AudioClip, AudioSource } from 'cc';
import { assertNever } from '../core/events';
import type { IAudioPort, SfxId, SfxPlayOptions } from '../core/ports';

/**
 * Cocos Creator 3.8.8 音频端口实现
 * 将 core 层语义化 SfxId 映射到预加载的 AudioClip 字典并通过 AudioSource.playOneShot 播放。
 */
export class CocosAudioPort implements IAudioPort {
  private muted = false;
  private readonly source: AudioSource;
  private readonly clips: Partial<Record<SfxId, AudioClip>>;

  constructor(source: AudioSource, clips: Partial<Record<SfxId, AudioClip>>) {
    this.source = source;
    this.clips = clips;
  }

  public unlock(): void {
    // Cocos Creator 3.8.8 AudioSource 在首次用户交互后自动解锁
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.source.volume = muted ? 0 : 1;
  }

  public toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public play(id: SfxId, _opts?: SfxPlayOptions): void {
    if (this.muted) return;
    switch (id) {
      case 'beep':
      case 'roll':
      case 'hop':
      case 'capture':
      case 'win':
      case 'your_turn':
      case 'weather_wind':
      case 'weather_rain':
      case 'weather_snow':
      case 'lantern_good':
      case 'lantern_random':
      case 'boat_poem_chime':
      case 'shield_break':
      case 'kill_streak': {
        const clip = this.clips[id];
        if (clip) {
          this.source.playOneShot(clip, 1.0);
        }
        return;
      }
      default:
        assertNever(id, 'SfxId');
    }
  }
}
