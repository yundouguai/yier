/**
 * 跨引擎平台抽象端口（Ports）
 * Web 原型通过 src/game/adapters/web-*.ts 实现；
 * Cocos Creator 3.8.8 通过 AudioSource / sys.localStorage / Component.scheduleOnce 实现。
 */

import type { PresentationEvent } from './events';

/** 语义化音效事件 ID（与 audio.ts 全部 14 类音效一一对应，用于 Cocos AudioClip 映射） */
export type SfxId =
  | 'beep'
  | 'roll'
  | 'hop'
  | 'capture'
  | 'win'
  | 'your_turn'
  | 'weather_wind'
  | 'weather_rain'
  | 'weather_snow'
  | 'lantern_good'
  | 'lantern_random'
  | 'boat_poem_chime'
  | 'shield_break'
  | 'kill_streak';

export interface SfxPlayOptions {
  freq?: number;
  dur?: number;
  wave?: 'sine' | 'triangle' | 'square' | 'sawtooth';
  gain?: number;
  hopStep?: number;
  kills?: number;
  voiceText?: string;
  delaySec?: number;
  lanternTheme?: string;
  lanternEventId?: string;
}

export interface IAudioPort {
  unlock(): void;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  toggleMuted(): boolean;
  play(id: SfxId, opts?: SfxPlayOptions): void;
}

export interface IStoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ITimePort {
  nowMs(): number;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(handle: number): void;
}

export interface IEventPlayer {
  play(event: PresentationEvent): Promise<void>;
  playBatch(events: readonly PresentationEvent[]): Promise<void>;
}
