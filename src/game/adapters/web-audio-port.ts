/**
 * Web 原型音频适配器：将 core/ports.ts 的语义化 SfxId 映射到 src/game/audio.ts（WebAudio 合成）
 * Cocos Creator 3.8.8 端可平行实现 CocosAudioPort（基于 AudioSource + AudioClip 资源映射）。
 */

import {
  announceKillStreak,
  beep,
  ensureAudio,
  isAudioMuted,
  playWeatherAmbientPulse,
  setAudioMuted,
  sndBoatPoemChime,
  sndCap,
  sndHop,
  sndLanternEvent,
  sndRoll,
  sndWin,
  sndYourTurn,
  toggleAudioMuted,
} from '../audio';
import type { IAudioPort, SfxId, SfxPlayOptions } from '../core/ports';

export class WebAudioPort implements IAudioPort {
  public unlock(): void {
    ensureAudio();
  }

  public isMuted(): boolean {
    return isAudioMuted();
  }

  public setMuted(muted: boolean): void {
    setAudioMuted(muted);
  }

  public toggleMuted(): boolean {
    return toggleAudioMuted();
  }

  public play(id: SfxId, opts?: SfxPlayOptions): void {
    switch (id) {
      case 'beep':
        beep(opts?.freq ?? 440, opts?.dur ?? 0.08, opts?.wave ?? 'sine', opts?.gain ?? 0.08, undefined, opts?.delaySec);
        return;
      case 'roll':
        sndRoll();
        return;
      case 'hop':
        sndHop();
        return;
      case 'capture':
        sndCap();
        return;
      case 'win':
        sndWin();
        return;
      case 'your_turn':
        sndYourTurn();
        return;
      case 'weather_wind':
        playWeatherAmbientPulse('noon');
        return;
      case 'weather_rain':
        playWeatherAmbientPulse('afternoon');
        return;
      case 'weather_snow':
        playWeatherAmbientPulse('evening');
        return;
      case 'lantern_good':
        sndLanternEvent((opts?.lanternTheme as Parameters<typeof sndLanternEvent>[0]) ?? 'auspicious', opts?.lanternEventId as Parameters<typeof sndLanternEvent>[1]);
        return;
      case 'lantern_random':
        sndLanternEvent((opts?.lanternTheme as Parameters<typeof sndLanternEvent>[0]) ?? 'mischief', opts?.lanternEventId as Parameters<typeof sndLanternEvent>[1]);
        return;
      case 'boat_poem_chime':
        sndBoatPoemChime();
        return;
      case 'shield_break':
        beep(520, 0.09, 'triangle', 0.11);
        beep(310, 0.14, 'sine', 0.09);
        return;
      case 'kill_streak':
        announceKillStreak(opts?.kills ?? 2, opts?.voiceText ?? 'Double Kill!');
        return;
    }
  }
}

export function createWebAudioPort(): IAudioPort {
  return new WebAudioPort();
}
